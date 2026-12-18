import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { NextFunction, Request, Response } from 'express';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env['SESSION_SECRET'] || EPHEMERAL_SESSION_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export interface SessionPayload {
  uid: string;
  email: string;
  role: string;
  exp: number;
}

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `fb_sess_${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (!token.startsWith('fb_sess_')) return null;
  const raw = token.slice('fb_sess_'.length);
  const dotIdx = raw.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.uid || !parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export type DbUser = typeof users.$inferSelect;

export interface AuthRequest extends Request {
  dbUser?: DbUser;
}

export async function resolveUserFromRequest(req: Request): Promise<DbUser | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  // 1. Check custom HMAC session token
  if (token.startsWith('fb_sess_')) {
    const payload = verifySessionToken(token);
    if (!payload) return null;
    const found = await db.select().from(users).where(eq(users.uid, payload.uid)).limit(1);
    return found[0] ?? null;
  }

  // 2. Verify Firebase ID Token cryptographically
  const decoded = await adminAuth.verifyIdToken(token);
  const uid = decoded.uid;
  const email = (decoded.email ?? `${uid}@firebase.user`).toLowerCase();
  const displayName = decoded.name ?? email.split('@')[0];

  const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
  if (existing[0]) {
    return existing[0];
  }

  // Also check if email already exists (link Firebase UID to existing seeded/registered email)
  const byEmail = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (byEmail[0]) {
    const updated = await db
      .update(users)
      .set({ uid })
      .where(eq(users.id, byEmail[0].id))
      .returning();
    return updated[0];
  }

  const defaultAdminEmail = (process.env['ADMIN_EMAIL'] || 'praveenkumar.mpdr@gmail.com').toLowerCase();
  const role = email === defaultAdminEmail ? 'admin' : 'customer';

  const inserted = await db
    .insert(users)
    .values({
      uid,
      email,
      name: displayName,
      role,
      referralCode: `FB${uid.slice(0, 6).toUpperCase()}`,
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: { email, name: displayName },
    })
    .returning();

  return inserted[0] ?? null;
}

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await resolveUserFromRequest(req);
    if (user && user.status !== 'suspended') {
      req.dbUser = user;
    }
  } catch {
    // Ignore invalid optional auth token
  }
  next();
};

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await resolveUserFromRequest(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    if (user.status === 'suspended') {
      res.status(403).json({ error: 'This account is suspended. Contact support.' });
      return;
    }
    req.dbUser = user;
    next();
  } catch (error) {
    console.error('Auth verification error:', error);
    res.status(401).json({ error: 'Invalid or expired authentication session.' });
  }
};

export const requireRole = (allowedRoles: Array<'customer' | 'seller' | 'delivery' | 'admin'>) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.dbUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.dbUser.role as 'customer' | 'seller' | 'delivery' | 'admin')) {
      res.status(403).json({
        error: `Access denied. Requires ${allowedRoles.join(' or ')} permissions.`,
      });
      return;
    }
    next();
  };
};
