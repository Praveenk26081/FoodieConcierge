import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { desc, eq, inArray, and, or, lte } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import {
  addresses,
  appSettings,
  auditLogs,
  cartItems,
  categories,
  chatHistory,
  complaints,
  coupons,
  deliveries,
  deliveryPartners,
  groupOrderItems,
  groupOrders,
  mealSubscriptions,
  notifications,
  orderItems,
  orders,
  payments,
  products,
  reviews,
  sellerDocuments,
  sellerPayouts,
  sellerProfiles,
  surplusListings,
  userProfiles,
  users,
  weeklyMealPlans,
  wishlists,
} from './src/db/schema.ts';
import { ensureSeedData } from './src/db/seed.ts';
import {
  analyzeFoodImageWithGemini,
  generateWeeklyMealPlanWithGemini,
  runFoodieBotAssistant,
} from './src/lib/gemini.ts';
import {
  type AuthRequest,
  hashPassword,
  optionalAuth,
  requireAuth,
  requireRole,
  signSessionToken,
  verifyPassword,
} from './src/middleware/auth.ts';
import {
  calculateSellerGroupedCart,
  isSurplusListingActive,
  summarizeWeeklyPlan,
} from './src/utils/marketplace.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '6mb' }));

// Lightweight in-memory sliding-window rate limiter for auth & AI endpoints
function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, number[]>();
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'local'}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
    if (hits.length >= maxRequests) {
      res.status(429).json({
        error: 'Too many requests right now. Please wait a moment and try again.',
      });
      return;
    }
    hits.push(now);
    buckets.set(key, hits);
    next();
  };
}

const authLimiter = createRateLimiter(45, 60 * 1000);
const aiLimiter = createRateLimiter(24, 60 * 1000);
app.use('/api/auth', authLimiter);
app.use('/api/ai', aiLimiter);

// In-memory short-lived OTP & reset challenges (never expose secrets in responses)
const otpChallenges = new Map<string, { code: string; expiresAt: number }>();
const resetTokens = new Map<string, { email: string; code: string; expiresAt: number }>();

function safeInt(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

function serializeUser(u: typeof users.$inferSelect) {
  return {
    id: u.id,
    uid: u.uid,
    email: u.email,
    name: u.name,
    phone: u.phone,
    role: u.role,
    loyaltyPoints: u.loyaltyPoints,
    referralCode: u.referralCode,
    preferredLang: u.preferredLang,
    marketingNotifications: u.marketingNotifications,
    onboardingCompleted: u.onboardingCompleted,
  };
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'FoodieBot' });
});

// ---------------------------------------------------------------------------
// PUBLIC MARKETPLACE CATALOG
// ---------------------------------------------------------------------------
app.get('/api/marketplace', optionalAuth, async (_req, res) => {
  try {
    await ensureSeedData();
    const [catRows, sellerRows, productRows, couponRows, reviewRows] = await Promise.all([
      db.select().from(categories).orderBy(categories.sortOrder),
      db
        .select({
          id: sellerProfiles.id,
          businessName: sellerProfiles.businessName,
          sellerType: sellerProfiles.sellerType,
          bio: sellerProfiles.bio,
          city: sellerProfiles.city,
          address: sellerProfiles.address,
          lat: sellerProfiles.lat,
          lng: sellerProfiles.lng,
          fssaiNumber: sellerProfiles.fssaiNumber,
          preparationNotes: sellerProfiles.preparationNotes,
          rating: sellerProfiles.rating,
          reviewCount: sellerProfiles.reviewCount,
          minOrderAmount: sellerProfiles.minOrderAmount,
          deliveryFee: sellerProfiles.deliveryFee,
          commissionRate: sellerProfiles.commissionRate,
          isOpen: sellerProfiles.isOpen,
          cuisineSpecialty: sellerProfiles.cuisineSpecialty,
          supportsRecurringMeals: sellerProfiles.supportsRecurringMeals,
          distanceKm: sellerProfiles.distanceKm,
          avatarUrl: sellerProfiles.avatarUrl,
        })
        .from(sellerProfiles)
        .where(eq(sellerProfiles.verificationStatus, 'approved')),
      db
        .select({
          id: products.id,
          sellerId: products.sellerId,
          categoryId: products.categoryId,
          name: products.name,
          nameTa: products.nameTa,
          slug: products.slug,
          description: products.description,
          price: products.price,
          discountPrice: products.discountPrice,
          isVeg: products.isVeg,
          mealSlot: products.mealSlot,
          isPreorder: products.isPreorder,
          isSurplusOffer: products.isSurplusOffer,
          ingredients: products.ingredients,
          allergens: products.allergens,
          calories: products.calories,
          proteinGrams: products.proteinGrams,
          carbsGrams: products.carbsGrams,
          fatGrams: products.fatGrams,
          nutritionVerified: products.nutritionVerified,
          minOrderQty: products.minOrderQty,
          maxOrderQty: products.maxOrderQty,
          stockQty: products.stockQty,
          prepTimeMins: products.prepTimeMins,
          deliveryEstMins: products.deliveryEstMins,
          isAvailable: products.isAvailable,
          imageUrl: products.imageUrl,
          galleryUrls: products.galleryUrls,
          rating: products.rating,
          orderCount: products.orderCount,
          sellerName: sellerProfiles.businessName,
          sellerType: sellerProfiles.sellerType,
          sellerRating: sellerProfiles.rating,
          sellerMinOrderAmount: sellerProfiles.minOrderAmount,
          sellerDeliveryFee: sellerProfiles.deliveryFee,
          commissionRate: sellerProfiles.commissionRate,
          categorySlug: categories.slug,
          categoryName: categories.name,
          categoryNameTa: categories.nameTa,
        })
        .from(products)
        .innerJoin(sellerProfiles, eq(products.sellerId, sellerProfiles.id))
        .innerJoin(categories, eq(products.categoryId, categories.id))
        .where(eq(sellerProfiles.verificationStatus, 'approved'))
        .orderBy(desc(products.orderCount)),
      db.select().from(coupons).where(eq(coupons.isActive, true)),
      db
        .select({
          id: reviews.id,
          productId: reviews.productId,
          sellerId: reviews.sellerId,
          rating: reviews.rating,
          comment: reviews.comment,
          sellerReply: reviews.sellerReply,
          createdAt: reviews.createdAt,
          authorName: users.name,
        })
        .from(reviews)
        .innerJoin(users, eq(reviews.userId, users.id))
        .orderBy(desc(reviews.createdAt))
        .limit(20),
    ]);

    res.json({
      categories: catRows,
      sellers: sellerRows,
      products: productRows,
      coupons: couponRows,
      reviews: reviewRows,
      razorpayConfigured: Boolean(
        process.env['RAZORPAY_KEY_ID'] && process.env['RAZORPAY_KEY_SECRET'],
      ),
    });
  } catch (error) {
    console.error('Marketplace load error:', error);
    res.status(500).json({ error: 'Unable to load marketplace catalog right now.' });
  }
});

// ---------------------------------------------------------------------------
// AUTHENTICATION & USER ACCOUNT ROUTES
// ---------------------------------------------------------------------------
app.post('/api/auth/register', async (req, res) => {
  try {
    await ensureSeedData();
    const { name, email, phone, password, confirmPassword, role, sellerDetails, deliveryDetails } =
      req.body as {
        name?: string;
        email?: string;
        phone?: string;
        password?: string;
        confirmPassword?: string;
        role?: string;
        sellerDetails?: {
          businessName?: string;
          sellerType?: string;
          city?: string;
          address?: string;
          fssaiNumber?: string;
          bio?: string;
          upiId?: string;
        };
        deliveryDetails?: {
          vehicleType?: string;
          vehicleNumber?: string;
          licenseNumber?: string;
          city?: string;
        };
      };

    if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
      res.status(400).json({ error: 'Name, valid email, and password (min 6 chars) are required.' });
      return;
    }
    if (confirmPassword !== undefined && confirmPassword !== password) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const existing = await db.select().from(users).where(eq(users.email, cleanEmail)).limit(1);
    if (existing[0]) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const allowedRole =
      role === 'seller' || role === 'delivery' ? role : 'customer';
    const uid = `local_${crypto.randomUUID()}`;
    const [created] = await db
      .insert(users)
      .values({
        uid,
        email: cleanEmail,
        name: name.trim(),
        phone: phone?.trim() || null,
        passwordHash: hashPassword(password),
        role: allowedRole,
        referralCode: `FB${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        onboardingCompleted: false,
      })
      .returning();

    await db.insert(userProfiles).values({ userId: created.id });

    await db.insert(notifications).values({
      userId: created.id,
      title: 'Welcome to FoodieBot!',
      message: 'Complete your 5-step culinary & delivery onboarding to get tailored meals.',
      type: 'system',
    });

    if (allowedRole === 'seller' && sellerDetails) {
      const [seller] = await db
        .insert(sellerProfiles)
        .values({
          userId: created.id,
          businessName: sellerDetails.businessName?.trim() || `${created.name}'s Kitchen`,
          sellerType: sellerDetails.sellerType || 'home_chef',
          bio: sellerDetails.bio?.trim() || 'Fresh homemade food prepared to order.',
          city: sellerDetails.city?.trim() || 'Chennai',
          address: sellerDetails.address?.trim() || 'Local Kitchen Address',
          fssaiNumber: sellerDetails.fssaiNumber?.trim() || 'PENDING-FSSAI',
          upiId: sellerDetails.upiId?.trim() || null,
          verificationStatus: 'pending',
          avatarUrl: '/src/assets/images/chef_home_kitchen_portrait_1797527659806.jpg',
        })
        .returning();

      await db.insert(sellerDocuments).values({
        sellerId: seller.id,
        docType: 'fssai',
        docNumber: seller.fssaiNumber,
        fileName: 'fssai_registration_submission.pdf',
        status: 'pending',
      });
    }

    if (allowedRole === 'delivery' && deliveryDetails) {
      await db.insert(deliveryPartners).values({
        userId: created.id,
        fullName: created.name,
        phone: created.phone || '+91 90000 00000',
        vehicleType: deliveryDetails.vehicleType || 'Two-Wheeler',
        vehicleNumber: deliveryDetails.vehicleNumber || 'TN-01-XX-0001',
        licenseNumber: deliveryDetails.licenseNumber || 'DL-PENDING',
        city: deliveryDetails.city || 'Chennai',
        verificationStatus: 'approved',
      });
    }

    const token = signSessionToken({ uid: created.uid, email: created.email, role: created.role });
    res.status(201).json({
      token,
      user: serializeUser(created),
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    await ensureSeedData();
    const { email, emailOrPhone, password } = req.body as {
      email?: string;
      emailOrPhone?: string;
      password?: string;
    };
    const identifier = (emailOrPhone ?? email ?? '').trim();
    if (!identifier || !password) {
      res.status(400).json({ error: 'Email or mobile number and password are required.' });
      return;
    }

    const cleanLower = identifier.toLowerCase();
    const found = await db
      .select()
      .from(users)
      .where(or(eq(users.email, cleanLower), eq(users.phone, identifier)))
      .limit(1);
    const user = found[0];
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid credentials. Check your email/mobile and password.' });
      return;
    }
    if (user.status === 'suspended') {
      res.status(403).json({ error: 'Account is suspended. Please contact FoodieBot support.' });
      return;
    }

    const token = signSessionToken({ uid: user.uid, email: user.email, role: user.role });
    res.json({
      token,
      user: serializeUser(user),
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Unable to sign in.' });
  }
});

// Preview-safe role demo sign-in for non-admin seeded exploration accounts
app.post('/api/auth/demo-signin', async (req, res) => {
  try {
    await ensureSeedData();
    const { role } = req.body as { role?: 'customer' | 'seller' | 'delivery' };
    const emailMap = {
      customer: 'ananya@foodiebot.in',
      seller: 'amma.kitchen@foodiebot.in',
      delivery: 'karthik.rider@foodiebot.in',
    } as const;
    const targetEmail = emailMap[role ?? 'customer'];
    if (!targetEmail) {
      res.status(400).json({ error: 'Invalid demo role requested.' });
      return;
    }
    const found = await db.select().from(users).where(eq(users.email, targetEmail)).limit(1);
    const user = found[0];
    if (!user) {
      res.status(404).json({ error: 'Demo profile not found.' });
      return;
    }
    const token = signSessionToken({ uid: user.uid, email: user.email, role: user.role });
    res.json({
      token,
      user: serializeUser(user),
    });
  } catch (error) {
    console.error('Demo signin error:', error);
    res.status(500).json({ error: 'Failed to sign into preview account.' });
  }
});

app.post('/api/auth/otp/send', async (req, res) => {
  const { phone } = req.body as { phone?: string };
  if (!phone || phone.trim().length < 8) {
    res.status(400).json({ error: 'Enter a valid mobile number.' });
    return;
  }
  const code = '482910'; // Deterministic preview OTP when SMS gateway is in demo mode
  otpChallenges.set(phone.trim(), { code, expiresAt: Date.now() + 5 * 60 * 1000 });
  res.json({
    sent: true,
    demoMode: true,
    message: 'SMS Gateway in Demo Mode — use OTP 482910 to verify your mobile number.',
  });
});

app.post('/api/auth/otp/verify', async (req, res) => {
  try {
    await ensureSeedData();
    const { phone, code, name } = req.body as { phone?: string; code?: string; name?: string };
    const cleanPhone = phone?.trim() || '';
    const challenge = otpChallenges.get(cleanPhone);
    if (!challenge || challenge.expiresAt < Date.now() || challenge.code !== code?.trim()) {
      res.status(400).json({ error: 'Invalid or expired OTP code.' });
      return;
    }
    otpChallenges.delete(cleanPhone);

    const existing = await db.select().from(users).where(eq(users.phone, cleanPhone)).limit(1);
    let user = existing[0];
    if (!user) {
      const uid = `otp_${crypto.randomUUID()}`;
      const [inserted] = await db
        .insert(users)
        .values({
          uid,
          email: `${cleanPhone.replace(/[^0-9]/g, '')}@mobile.foodiebot.in`,
          name: name?.trim() || 'FoodieBot Member',
          phone: cleanPhone,
          role: 'customer',
          referralCode: `FB${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        })
        .returning();
      user = inserted;
    }
    const token = signSessionToken({ uid: user.uid, email: user.email, role: user.role });
    res.json({
      token,
      user: serializeUser(user),
    });
  } catch (error) {
    console.error('OTP verify error:', error);
    res.status(500).json({ error: 'Failed to verify mobile OTP.' });
  }
});

app.post('/api/auth/forgot-password', async (req, res) => {
  const { email } = req.body as { email?: string };
  if (!email?.trim()) {
    res.status(400).json({ error: 'Email is required.' });
    return;
  }
  const cleanEmail = email.trim().toLowerCase();
  const code = '739204';
  resetTokens.set(cleanEmail, { email: cleanEmail, code, expiresAt: Date.now() + 15 * 60 * 1000 });
  res.json({
    sent: true,
    demoMode: true,
    message: 'Reset instructions ready. In preview mode, enter reset code 739204 below.',
  });
});

app.post('/api/auth/reset-password', async (req, res) => {
  try {
    const { email, code, newPassword } = req.body as {
      email?: string;
      code?: string;
      newPassword?: string;
    };
    const cleanEmail = email?.trim().toLowerCase() || '';
    const token = resetTokens.get(cleanEmail);
    if (!token || token.expiresAt < Date.now() || token.code !== code?.trim()) {
      res.status(400).json({ error: 'Invalid or expired password reset code.' });
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }
    const updated = await db
      .update(users)
      .set({ passwordHash: hashPassword(newPassword) })
      .where(eq(users.email, cleanEmail))
      .returning();
    if (!updated[0]) {
      res.status(404).json({ error: 'No account found for that email.' });
      return;
    }
    resetTokens.delete(cleanEmail);
    res.json({ reset: true, message: 'Password updated. You can now sign in.' });
  } catch (error) {
    console.error('Password reset error:', error);
    res.status(500).json({ error: 'Unable to reset password.' });
  }
});

// Admin first-run claim or env passcode login (follows securecoder-persona)
app.get('/api/auth/admin-status', async (_req, res) => {
  try {
    await ensureSeedData();
    const envConfigured = Boolean(process.env['ADMIN_PASSCODE']?.trim());
    const claimedRow = await db
      .select()
      .from(appSettings)
      .where(eq(appSettings.key, 'admin_passcode_hash'))
      .limit(1);
    res.json({
      isClaimed: envConfigured || Boolean(claimedRow[0]),
      usesEnvPasscode: envConfigured,
    });
  } catch (error) {
    console.error('Admin status error:', error);
    res.status(500).json({ error: 'Unable to check admin status.' });
  }
});

app.post('/api/auth/admin-login', async (req, res) => {
  try {
    await ensureSeedData();
    const { passcode, email, name } = req.body as {
      passcode?: string;
      email?: string;
      name?: string;
    };
    if (!passcode || passcode.length < 6) {
      res.status(400).json({ error: 'Admin passcode must be at least 6 characters.' });
      return;
    }

    const envPasscode = process.env['ADMIN_PASSCODE']?.trim();
    const claimedRow = await db
      .select()
      .from(appSettings)
      .where(eq(appSettings.key, 'admin_passcode_hash'))
      .limit(1);

    if (envPasscode) {
      const a = Buffer.from(passcode);
      const b = Buffer.from(envPasscode);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ error: 'Invalid admin passcode.' });
        return;
      }
    } else if (claimedRow[0]) {
      if (!verifyPassword(passcode, claimedRow[0].value)) {
        res.status(401).json({ error: 'Invalid admin passcode.' });
        return;
      }
    } else {
      // First-run atomic claim
      await db
        .insert(appSettings)
        .values({ key: 'admin_passcode_hash', value: hashPassword(passcode) })
        .onConflictDoNothing();
    }

    const adminEmail = (email?.trim() || 'admin@foodiebot.in').toLowerCase();
    const adminName = name?.trim() || 'FoodieBot Administrator';
    const existing = await db.select().from(users).where(eq(users.email, adminEmail)).limit(1);
    let adminUser = existing[0];
    if (!adminUser) {
      const [inserted] = await db
        .insert(users)
        .values({
          uid: `admin_${crypto.randomUUID()}`,
          email: adminEmail,
          name: adminName,
          role: 'admin',
          referralCode: 'FBADMIN',
        })
        .returning();
      adminUser = inserted;
    } else if (adminUser.role !== 'admin') {
      const [promoted] = await db
        .update(users)
        .set({ role: 'admin' })
        .where(eq(users.id, adminUser.id))
        .returning();
      adminUser = promoted;
    }

    const token = signSessionToken({
      uid: adminUser.uid,
      email: adminUser.email,
      role: 'admin',
    });
    res.json({
      token,
      user: serializeUser(adminUser),
    });
  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({ error: 'Admin authentication failed.' });
  }
});

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const [profileRows, addressRows, sellerRows, deliveryRows, notifRows, wishlistRows] =
      await Promise.all([
        db.select().from(userProfiles).where(eq(userProfiles.userId, user.id)).limit(1),
        db.select().from(addresses).where(eq(addresses.userId, user.id)),
        db.select().from(sellerProfiles).where(eq(sellerProfiles.userId, user.id)).limit(1),
        db.select().from(deliveryPartners).where(eq(deliveryPartners.userId, user.id)).limit(1),
        db
          .select()
          .from(notifications)
          .where(eq(notifications.userId, user.id))
          .orderBy(desc(notifications.createdAt))
          .limit(15),
        db.select().from(wishlists).where(eq(wishlists.userId, user.id)),
      ]);

    res.json({
      user: serializeUser(user),
      profile: profileRows[0] ?? null,
      addresses: addressRows,
      sellerProfile: sellerRows[0] ?? null,
      deliveryProfile: deliveryRows[0] ?? null,
      notifications: notifRows,
      wishlistProductIds: wishlistRows.map((w) => w.productId),
    });
  } catch (error) {
    console.error('Profile fetch error:', error);
    res.status(500).json({ error: 'Unable to load account details.' });
  }
});

app.post('/api/profile/onboarding', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const {
      accountType,
      dietaryPreference,
      interests,
      city,
      street,
      pincode,
      name,
      phone,
      allergies,
      fitnessGoal,
      marketingNotifications,
      sellerDetails,
      deliveryDetails,
    } = req.body as {
      accountType?: string;
      dietaryPreference?: string;
      interests?: string[];
      city?: string;
      street?: string;
      pincode?: string;
      name?: string;
      phone?: string;
      allergies?: string;
      fitnessGoal?: string;
      marketingNotifications?: boolean;
      sellerDetails?: {
        businessName?: string;
        sellerType?: string;
        cuisineSpecialty?: string;
        fssaiNumber?: string;
      };
      deliveryDetails?: {
        vehicleType?: string;
        vehicleNumber?: string;
        licenseNumber?: string;
      };
    };

    // Security rule: admin role can NEVER be assigned from public onboarding
    let nextRole = user.role;
    if (user.role !== 'admin') {
      nextRole =
        accountType === 'seller' || accountType === 'delivery'
          ? accountType
          : 'customer';
    }

    const [updatedUser] = await db
      .update(users)
      .set({
        role: nextRole,
        ...(typeof name === 'string' && name.trim() ? { name: name.trim() } : {}),
        ...(typeof phone === 'string' && phone.trim() ? { phone: phone.trim() } : {}),
        ...(typeof marketingNotifications === 'boolean' ? { marketingNotifications } : {}),
        onboardingCompleted: true,
      })
      .where(eq(users.id, user.id))
      .returning();

    await db
      .insert(userProfiles)
      .values({
        userId: user.id,
        dietaryPreference: dietaryPreference || 'all',
        fitnessGoal: fitnessGoal || 'general_fitness',
        interests: Array.isArray(interests) ? interests : [],
        allergies: allergies?.trim() || 'None',
        defaultCity: city?.trim() || 'Chennai',
      })
      .onConflictDoUpdate({
        target: userProfiles.userId,
        set: {
          dietaryPreference: dietaryPreference || 'all',
          fitnessGoal: fitnessGoal || 'general_fitness',
          interests: Array.isArray(interests) ? interests : [],
          allergies: allergies?.trim() || 'None',
          defaultCity: city?.trim() || 'Chennai',
          updatedAt: new Date(),
        },
      });

    if (street?.trim() && city?.trim()) {
      await db
        .update(addresses)
        .set({ isDefault: false })
        .where(eq(addresses.userId, user.id));
      await db.insert(addresses).values({
        userId: user.id,
        label: 'Primary',
        recipientName: updatedUser.name,
        phone: updatedUser.phone || '+91 90000 00000',
        street: street.trim(),
        city: city.trim(),
        pincode: pincode?.trim() || '600001',
        lat: 13.0604,
        lng: 80.2496,
        isDefault: true,
      });
    }

    if (nextRole === 'seller') {
      const existingSeller = await db
        .select()
        .from(sellerProfiles)
        .where(eq(sellerProfiles.userId, user.id))
        .limit(1);
      if (!existingSeller[0]) {
        const [newSeller] = await db
          .insert(sellerProfiles)
          .values({
            userId: user.id,
            businessName:
              sellerDetails?.businessName?.trim() || `${updatedUser.name}'s Home Kitchen`,
            sellerType: sellerDetails?.sellerType || 'home_chef',
            cuisineSpecialty:
              sellerDetails?.cuisineSpecialty?.trim() || 'Homemade Regional Meals',
            bio: 'Fresh home-cooked food prepared daily with local ingredients.',
            city: city?.trim() || 'Chennai',
            address: street?.trim() || `${city?.trim() || 'Chennai'} Kitchen Hub`,
            fssaiNumber: sellerDetails?.fssaiNumber?.trim() || 'PENDING-FSSAI',
            verificationStatus: 'pending',
            avatarUrl: '/src/assets/images/chef_home_kitchen_portrait_1797527659806.jpg',
          })
          .returning();

        await db.insert(sellerDocuments).values({
          sellerId: newSeller.id,
          docType: 'fssai',
          docNumber: newSeller.fssaiNumber,
          fileName: 'fssai_onboarding_declaration.pdf',
          status: 'pending',
        });
      }
    }

    if (nextRole === 'delivery') {
      const existingDelivery = await db
        .select()
        .from(deliveryPartners)
        .where(eq(deliveryPartners.userId, user.id))
        .limit(1);
      if (!existingDelivery[0]) {
        await db.insert(deliveryPartners).values({
          userId: user.id,
          fullName: updatedUser.name,
          phone: updatedUser.phone || '+91 90000 00000',
          vehicleType: deliveryDetails?.vehicleType || 'EV Scooter',
          vehicleNumber: deliveryDetails?.vehicleNumber || 'TN-01-EV-1020',
          licenseNumber: deliveryDetails?.licenseNumber || 'DL-PENDING',
          city: city?.trim() || 'Chennai',
          verificationStatus: 'approved',
        });
      }
    }

    await db.insert(notifications).values({
      userId: user.id,
      title: 'Profile Setup Complete',
      message: `Your FoodieBot ${nextRole} workspace is ready. Eat Fresh. Live Better.`,
      type: 'system',
    });

    const token = signSessionToken({
      uid: updatedUser.uid,
      email: updatedUser.email,
      role: updatedUser.role,
    });

    res.json({
      token,
      user: serializeUser(updatedUser),
    });
  } catch (error) {
    console.error('Onboarding save error:', error);
    res.status(500).json({ error: 'Unable to save onboarding details.' });
  }
});

app.patch('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const {
      name,
      phone,
      preferredLang,
      marketingNotifications,
      dietaryPreference,
      fitnessGoal,
      interests,
      allergies,
      defaultCity,
      dailyCalorieTarget,
      dailyProteinTarget,
    } = req.body as Record<string, unknown>;

    const [updatedUser] = await db
      .update(users)
      .set({
        ...(typeof name === 'string' && name.trim() ? { name: name.trim() } : {}),
        ...(typeof phone === 'string' ? { phone: phone.trim() } : {}),
        ...(preferredLang === 'en' || preferredLang === 'ta' ? { preferredLang } : {}),
        ...(typeof marketingNotifications === 'boolean' ? { marketingNotifications } : {}),
      })
      .where(eq(users.id, user.id))
      .returning();

    await db
      .insert(userProfiles)
      .values({
        userId: user.id,
        dietaryPreference: typeof dietaryPreference === 'string' ? dietaryPreference : 'all',
        fitnessGoal: typeof fitnessGoal === 'string' ? fitnessGoal : 'general_fitness',
        interests: Array.isArray(interests) ? (interests as string[]) : [],
        allergies: typeof allergies === 'string' ? allergies : 'None',
        defaultCity: typeof defaultCity === 'string' ? defaultCity : 'Chennai',
        dailyCalorieTarget: safeInt(dailyCalorieTarget, 2100),
        dailyProteinTarget: safeInt(dailyProteinTarget, 110),
      })
      .onConflictDoUpdate({
        target: userProfiles.userId,
        set: {
          ...(typeof dietaryPreference === 'string' ? { dietaryPreference } : {}),
          ...(typeof fitnessGoal === 'string' ? { fitnessGoal } : {}),
          ...(Array.isArray(interests) ? { interests: interests as string[] } : {}),
          ...(typeof allergies === 'string' ? { allergies } : {}),
          ...(typeof defaultCity === 'string' ? { defaultCity } : {}),
          ...(dailyCalorieTarget !== undefined
            ? { dailyCalorieTarget: safeInt(dailyCalorieTarget, 2100) }
            : {}),
          ...(dailyProteinTarget !== undefined
            ? { dailyProteinTarget: safeInt(dailyProteinTarget, 110) }
            : {}),
          updatedAt: new Date(),
        },
      });

    res.json({ user: serializeUser(updatedUser) });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Unable to update profile.' });
  }
});

app.get('/api/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, req.dbUser!.id))
      .orderBy(desc(notifications.createdAt))
      .limit(25);
    res.json({ notifications: rows });
  } catch (error) {
    console.error('Notifications fetch error:', error);
    res.status(500).json({ error: 'Unable to load notifications.' });
  }
});

app.patch('/api/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = safeInt(req.params.id);
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, id), eq(notifications.userId, req.dbUser!.id)));
    res.json({ read: true });
  } catch (error) {
    console.error('Notification mark read error:', error);
    res.status(500).json({ error: 'Unable to update notification.' });
  }
});

app.post('/api/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, req.dbUser!.id));
    res.json({ readAll: true });
  } catch (error) {
    console.error('Notification read-all error:', error);
    res.status(500).json({ error: 'Unable to mark notifications read.' });
  }
});

app.post('/api/addresses', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const { label, recipientName, phone, street, city, pincode, lat, lng } = req.body as {
      label?: string;
      recipientName?: string;
      phone?: string;
      street?: string;
      city?: string;
      pincode?: string;
      lat?: number;
      lng?: number;
    };
    if (!street?.trim() || !city?.trim() || !pincode?.trim()) {
      res.status(400).json({ error: 'Street, city, and pincode are required.' });
      return;
    }
    const [inserted] = await db
      .insert(addresses)
      .values({
        userId: user.id,
        label: label?.trim() || 'Home',
        recipientName: recipientName?.trim() || user.name,
        phone: phone?.trim() || user.phone || '+91 90000 00000',
        street: street.trim(),
        city: city.trim(),
        pincode: pincode.trim(),
        lat: typeof lat === 'number' ? lat : 13.0604,
        lng: typeof lng === 'number' ? lng : 80.2496,
      })
      .returning();
    res.status(201).json({ address: inserted });
  } catch (error) {
    console.error('Add address error:', error);
    res.status(500).json({ error: 'Unable to save address.' });
  }
});

app.delete('/api/addresses/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const id = safeInt(req.params.id);
    await db
      .delete(addresses)
      .where(and(eq(addresses.id, id), eq(addresses.userId, user.id)));
    res.json({ deleted: true });
  } catch (error) {
    console.error('Delete address error:', error);
    res.status(500).json({ error: 'Unable to delete address.' });
  }
});

app.post('/api/wishlist/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const productId = safeInt(req.body?.productId);
    const existing = await db
      .select()
      .from(wishlists)
      .where(and(eq(wishlists.userId, user.id), eq(wishlists.productId, productId)))
      .limit(1);

    if (existing[0]) {
      await db.delete(wishlists).where(eq(wishlists.id, existing[0].id));
      res.json({ wishlisted: false });
    } else {
      await db.insert(wishlists).values({ userId: user.id, productId });
      res.json({ wishlisted: true });
    }
  } catch (error) {
    console.error('Wishlist toggle error:', error);
    res.status(500).json({ error: 'Unable to update wishlist.' });
  }
});

// ---------------------------------------------------------------------------
// SERVER-SIDE CART & COUPONS & RAZORPAY / CHECKOUT
// ---------------------------------------------------------------------------
app.get('/api/cart', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const rows = await db
      .select({
        cartItemId: cartItems.id,
        productId: products.id,
        quantity: cartItems.quantity,
      })
      .from(cartItems)
      .innerJoin(products, eq(cartItems.productId, products.id))
      .where(eq(cartItems.userId, user.id));
    res.json({ items: rows });
  } catch (error) {
    console.error('Cart fetch error:', error);
    res.status(500).json({ error: 'Unable to load cart.' });
  }
});

app.post('/api/cart/sync', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const items = Array.isArray(req.body?.items)
      ? (req.body.items as Array<{ productId: number; quantity: number }>)
      : [];
    await db.delete(cartItems).where(eq(cartItems.userId, user.id));
    const valid = items.filter((i) => Number(i.productId) > 0 && Number(i.quantity) > 0);
    if (valid.length > 0) {
      await db.insert(cartItems).values(
        valid.map((i) => ({
          userId: user.id,
          productId: safeInt(i.productId),
          quantity: safeInt(i.quantity, 1),
        })),
      );
    }
    res.json({ synced: true });
  } catch (error) {
    console.error('Cart sync error:', error);
    res.status(500).json({ error: 'Unable to sync cart.' });
  }
});

app.post('/api/coupons/validate', async (req, res) => {
  try {
    const code = String(req.body?.code ?? '').trim().toUpperCase();
    const subtotal = safeInt(req.body?.subtotal, 0);
    if (!code) {
      res.status(400).json({ error: 'Enter a coupon code.' });
      return;
    }
    const found = await db
      .select()
      .from(coupons)
      .where(and(eq(coupons.code, code), eq(coupons.isActive, true)))
      .limit(1);
    const coupon = found[0];
    if (!coupon) {
      res.status(404).json({ error: 'Coupon code is invalid or expired.' });
      return;
    }
    if (subtotal < coupon.minOrderAmount) {
      res.status(400).json({
        error: `Add ₹${coupon.minOrderAmount - subtotal} more to apply ${coupon.code}.`,
      });
      return;
    }
    res.json({ coupon });
  } catch (error) {
    console.error('Coupon validate error:', error);
    res.status(500).json({ error: 'Unable to verify coupon.' });
  }
});

app.post('/api/payments/razorpay/create-order', requireAuth, async (req: AuthRequest, res) => {
  try {
    const amountInr = safeInt(req.body?.amount, 0);
    if (amountInr <= 0) {
      res.status(400).json({ error: 'Order amount must be positive.' });
      return;
    }
    const keyId = process.env['RAZORPAY_KEY_ID'];
    const keySecret = process.env['RAZORPAY_KEY_SECRET'];

    if (keyId && keySecret) {
      const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountInr * 100,
          currency: 'INR',
          receipt: `rcpt_${Date.now()}`,
        }),
      });
      if (!rzpRes.ok) {
        const errBody = await rzpRes.text();
        console.error('Razorpay API error:', errBody);
        res.status(502).json({ error: 'Razorpay order creation failed.' });
        return;
      }
      const rzpOrder = (await rzpRes.json()) as { id: string; amount: number; currency: string };
      res.json({
        demoMode: false,
        keyId,
        gatewayOrderId: rzpOrder.id,
        amount: amountInr,
      });
      return;
    }

    res.json({
      demoMode: true,
      gatewayOrderId: `order_DEMO_${crypto.randomBytes(4).toString('hex')}`,
      amount: amountInr,
    });
  } catch (error) {
    console.error('Razorpay order error:', error);
    res.status(500).json({ error: 'Failed to initialize payment.' });
  }
});

app.post('/api/checkout', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const {
      items,
      deliveryAddress,
      addressId,
      deliverySlot,
      deliveryMethod,
      paymentMethod,
      couponCode,
      gatewayOrderId,
      gatewayPaymentId,
      gatewaySignature,
      dropoffLat,
      dropoffLng,
    } = req.body as {
      items?: Array<{ productId: number; quantity: number }>;
      deliveryAddress?: string;
      addressId?: number;
      deliverySlot?: string;
      deliveryMethod?: 'standard' | 'scheduled' | 'reusable_pack' | 'group_order';
      paymentMethod?: 'upi' | 'card' | 'netbanking' | 'wallet' | 'cod';
      couponCode?: string | null;
      gatewayOrderId?: string;
      gatewayPaymentId?: string;
      gatewaySignature?: string;
      dropoffLat?: number;
      dropoffLng?: number;
    };

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Your cart is empty.' });
      return;
    }
    if (!deliveryAddress?.trim()) {
      res.status(400).json({ error: 'Delivery address is required.' });
      return;
    }

    // Verify Razorpay HMAC signature if live Razorpay keys are configured and method != cod
    const keySecret = process.env['RAZORPAY_KEY_SECRET'];
    if (keySecret && paymentMethod !== 'cod') {
      if (!gatewayOrderId || !gatewayPaymentId || !gatewaySignature) {
        res.status(400).json({ error: 'Missing Razorpay payment verification signature.' });
        return;
      }
      const expectedSig = crypto
        .createHmac('sha256', keySecret)
        .update(`${gatewayOrderId}|${gatewayPaymentId}`)
        .digest('hex');
      if (expectedSig !== gatewaySignature) {
        res.status(400).json({ error: 'Payment signature verification failed.' });
        return;
      }
    }

    const productIds = items.map((i) => safeInt(i.productId));
    const dbProducts = await db
      .select({
        id: products.id,
        name: products.name,
        sellerId: products.sellerId,
        price: products.price,
        discountPrice: products.discountPrice,
        minOrderQty: products.minOrderQty,
        maxOrderQty: products.maxOrderQty,
        stockQty: products.stockQty,
        isAvailable: products.isAvailable,
        deliveryEstMins: products.deliveryEstMins,
        sellerName: sellerProfiles.businessName,
        sellerAddress: sellerProfiles.address,
        sellerLat: sellerProfiles.lat,
        sellerLng: sellerProfiles.lng,
        sellerMinOrderAmount: sellerProfiles.minOrderAmount,
        sellerDeliveryFee: sellerProfiles.deliveryFee,
        commissionRate: sellerProfiles.commissionRate,
      })
      .from(products)
      .innerJoin(sellerProfiles, eq(products.sellerId, sellerProfiles.id))
      .where(inArray(products.id, productIds));

    const prodMap = new Map(dbProducts.map((p) => [p.id, p]));
    const cartLines = items.map((reqItem) => {
      const prod = prodMap.get(safeInt(reqItem.productId));
      if (!prod || !prod.isAvailable) {
        throw new Error('One or more items in your cart are currently unavailable.');
      }
      return {
        productId: prod.id,
        productName: prod.name,
        sellerId: prod.sellerId,
        sellerName: prod.sellerName,
        sellerMinOrderAmount: prod.sellerMinOrderAmount,
        sellerDeliveryFee: prod.sellerDeliveryFee,
        commissionRate: prod.commissionRate,
        unitPrice: prod.discountPrice ?? prod.price,
        quantity: safeInt(reqItem.quantity, 1),
        minOrderQty: prod.minOrderQty,
        maxOrderQty: prod.maxOrderQty,
        stockQty: prod.stockQty,
      };
    });

    let couponRecord = null;
    if (couponCode) {
      const foundCoupon = await db
        .select()
        .from(coupons)
        .where(and(eq(coupons.code, couponCode.trim().toUpperCase()), eq(coupons.isActive, true)))
        .limit(1);
      if (foundCoupon[0]) {
        couponRecord = {
          code: foundCoupon[0].code,
          discountType: foundCoupon[0].discountType as 'flat' | 'percent',
          discountValue: foundCoupon[0].discountValue,
          minOrderAmount: foundCoupon[0].minOrderAmount,
          maxDiscount: foundCoupon[0].maxDiscount,
        };
      }
    }

    const summary = calculateSellerGroupedCart(
      cartLines,
      couponRecord,
      deliveryMethod ?? 'standard',
    );
    if (!summary.canCheckout) {
      res.status(400).json({ error: summary.blockingReasons[0] || 'Cart validation failed.' });
      return;
    }

    const createdOrders = await db.transaction(async (tx) => {
      const results = [];
      for (const group of summary.sellerGroups) {
        const orderNumber = `FB-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const firstProd = prodMap.get(group.items[0].productId)!;
        const [order] = await tx
          .insert(orders)
          .values({
            orderNumber,
            customerId: user.id,
            sellerId: group.sellerId,
            addressId: addressId ?? null,
            deliveryAddressSnapshot: deliveryAddress.trim(),
            deliverySlot: deliverySlot?.trim() || 'ASAP (30-40 mins)',
            deliveryMethod: deliveryMethod ?? 'standard',
            status: paymentMethod === 'cod' ? 'placed' : 'payment_verified',
            subtotal: group.subtotal,
            discountAmount: group.discountAmount,
            deliveryFee: group.deliveryFee,
            taxAmount: group.taxAmount,
            totalAmount: group.totalAmount,
            commissionAmount: group.commissionAmount,
            sellerEarnings: group.sellerEarnings,
            couponCode: couponRecord?.code ?? null,
            paymentMethod: paymentMethod ?? 'upi',
            paymentStatus: paymentMethod === 'cod' ? 'pending' : 'verified',
            etaMinutes: firstProd.deliveryEstMins,
          })
          .returning();

        for (const item of group.items) {
          await tx.insert(orderItems).values({
            orderId: order.id,
            productId: item.productId,
            productName: item.productName,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            totalPrice: item.unitPrice * item.quantity,
          });
          const currProd = prodMap.get(item.productId)!;
          await tx
            .update(products)
            .set({
              stockQty: Math.max(0, currProd.stockQty - item.quantity),
              orderCount: currProd.stockQty > 0 ? 1 : 0,
            })
            .where(eq(products.id, item.productId));
        }

        const [payment] = await tx
          .insert(payments)
          .values({
            orderId: order.id,
            userId: user.id,
            gateway: paymentMethod === 'cod' ? 'cod' : 'razorpay',
            gatewayOrderId: gatewayOrderId || `order_${orderNumber}`,
            gatewayPaymentId:
              gatewayPaymentId || `pay_${crypto.randomBytes(4).toString('hex')}`,
            method: paymentMethod ?? 'upi',
            amount: group.totalAmount,
            status: paymentMethod === 'cod' ? 'created' : 'captured',
            receiptNumber: `RCPT-${orderNumber}`,
          })
          .returning();

        await tx.insert(deliveries).values({
          orderId: order.id,
          pickupAddress: firstProd.sellerAddress,
          dropoffAddress: deliveryAddress.trim(),
          pickupLat: firstProd.sellerLat,
          pickupLng: firstProd.sellerLng,
          dropoffLat: typeof dropoffLat === 'number' ? dropoffLat : 13.0827,
          dropoffLng: typeof dropoffLng === 'number' ? dropoffLng : 80.2707,
          status: 'awaiting_partner',
          payoutAmount: Math.max(35, group.deliveryFee + 15),
        });

        await tx.insert(notifications).values({
          userId: user.id,
          title: `Order ${orderNumber} Confirmed`,
          message: `Your order from ${group.sellerName} (₹${group.totalAmount}) is received.`,
          type: 'order',
        });

        results.push({ order, payment, sellerName: group.sellerName });
      }

      // Award loyalty points & clear user cart
      const earnedPts = Math.max(10, Math.round(summary.grandTotal / 25));
      await tx
        .update(users)
        .set({ loyaltyPoints: user.loyaltyPoints + earnedPts })
        .where(eq(users.id, user.id));
      await tx.delete(cartItems).where(eq(cartItems.userId, user.id));

      return results;
    });

    res.status(201).json({
      orders: createdOrders,
      summary,
    });
  } catch (error) {
    console.error('Checkout error:', error);
    const msg = error instanceof Error ? error.message : 'Checkout failed.';
    res.status(400).json({ error: msg });
  }
});

// ---------------------------------------------------------------------------
// CUSTOMER ORDERS, SUBSCRIPTIONS, REVIEWS, COMPLAINTS
// ---------------------------------------------------------------------------
app.get('/api/orders', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const userOrders = await db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        sellerId: orders.sellerId,
        sellerName: sellerProfiles.businessName,
        sellerAddress: sellerProfiles.address,
        sellerLat: sellerProfiles.lat,
        sellerLng: sellerProfiles.lng,
        status: orders.status,
        subtotal: orders.subtotal,
        discountAmount: orders.discountAmount,
        deliveryFee: orders.deliveryFee,
        taxAmount: orders.taxAmount,
        totalAmount: orders.totalAmount,
        paymentMethod: orders.paymentMethod,
        paymentStatus: orders.paymentStatus,
        deliveryAddressSnapshot: orders.deliveryAddressSnapshot,
        deliverySlot: orders.deliverySlot,
        deliveryMethod: orders.deliveryMethod,
        etaMinutes: orders.etaMinutes,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .innerJoin(sellerProfiles, eq(orders.sellerId, sellerProfiles.id))
      .where(eq(orders.customerId, user.id))
      .orderBy(desc(orders.createdAt));

    const orderIds = userOrders.map((o) => o.id);
    const [itemsRows, deliveryRows, paymentRows] =
      orderIds.length > 0
        ? await Promise.all([
            db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds)),
            db.select().from(deliveries).where(inArray(deliveries.orderId, orderIds)),
            db.select().from(payments).where(inArray(payments.orderId, orderIds)),
          ])
        : [[], [], []];

    const enriched = userOrders.map((o) => ({
      ...o,
      items: itemsRows.filter((i) => i.orderId === o.id),
      delivery: deliveryRows.find((d) => d.orderId === o.id) ?? null,
      payment: paymentRows.find((p) => p.orderId === o.id) ?? null,
    }));

    res.json({ orders: enriched });
  } catch (error) {
    console.error('Orders fetch error:', error);
    res.status(500).json({ error: 'Unable to load order history.' });
  }
});

app.post('/api/orders/:id/cancel', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const id = safeInt(req.params.id);
    const existing = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, id), eq(orders.customerId, user.id)))
      .limit(1);
    const order = existing[0];
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (['out_for_delivery', 'delivered', 'cancelled'].includes(order.status)) {
      res.status(400).json({ error: 'Order can no longer be cancelled.' });
      return;
    }

    await db
      .update(orders)
      .set({
        status: 'cancelled',
        paymentStatus: order.paymentStatus === 'verified' ? 'refunded' : 'failed',
        updatedAt: new Date(),
      })
      .where(eq(orders.id, id));

    await db
      .update(payments)
      .set({ status: 'refunded' })
      .where(eq(payments.orderId, id));

    res.json({ cancelled: true });
  } catch (error) {
    console.error('Order cancel error:', error);
    res.status(500).json({ error: 'Unable to cancel order.' });
  }
});

app.post('/api/reviews', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const { productId, sellerId, rating, comment } = req.body as {
      productId?: number;
      sellerId?: number;
      rating?: number;
      comment?: string;
    };
    if (!comment?.trim() || !rating || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Rating (1-5) and review comment are required.' });
      return;
    }
    const [created] = await db
      .insert(reviews)
      .values({
        userId: user.id,
        productId: productId ?? null,
        sellerId: sellerId ?? null,
        rating: safeInt(rating, 5),
        comment: comment.trim(),
      })
      .returning();
    res.status(201).json({ review: created });
  } catch (error) {
    console.error('Review error:', error);
    res.status(500).json({ error: 'Unable to submit review.' });
  }
});

app.get('/api/subscriptions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({
        id: mealSubscriptions.id,
        userId: mealSubscriptions.userId,
        sellerId: mealSubscriptions.sellerId,
        sellerName: sellerProfiles.businessName,
        planName: mealSubscriptions.planName,
        cadence: mealSubscriptions.cadence,
        dietaryType: mealSubscriptions.dietaryType,
        mealTypes: mealSubscriptions.mealTypes,
        deliveryDays: mealSubscriptions.deliveryDays,
        goal: mealSubscriptions.goal,
        mealsPerDay: mealSubscriptions.mealsPerDay,
        price: mealSubscriptions.price,
        status: mealSubscriptions.status,
        startDate: mealSubscriptions.startDate,
        nextDeliveryDate: mealSubscriptions.nextDeliveryDate,
        paymentHistory: mealSubscriptions.paymentHistory,
        createdAt: mealSubscriptions.createdAt,
      })
      .from(mealSubscriptions)
      .leftJoin(sellerProfiles, eq(mealSubscriptions.sellerId, sellerProfiles.id))
      .where(eq(mealSubscriptions.userId, req.dbUser!.id))
      .orderBy(desc(mealSubscriptions.createdAt));
    res.json({ subscriptions: rows });
  } catch (error) {
    console.error('Subscriptions fetch error:', error);
    res.status(500).json({ error: 'Unable to load meal plans.' });
  }
});

app.post('/api/subscriptions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const {
      planName,
      sellerId,
      cadence,
      dietaryType,
      mealTypes,
      deliveryDays,
      goal,
      mealsPerDay,
      price,
      startDate,
    } = req.body as {
      planName?: string;
      sellerId?: number;
      cadence?: 'weekly' | 'monthly';
      dietaryType?: 'veg' | 'nonveg' | 'both';
      mealTypes?: string[];
      deliveryDays?: string[];
      goal?: string;
      mealsPerDay?: number;
      price?: number;
      startDate?: string;
    };
    if (!planName?.trim() || !price) {
      res.status(400).json({ error: 'Plan details and price are required.' });
      return;
    }

    const cleanMealTypes =
      Array.isArray(mealTypes) && mealTypes.length > 0 ? mealTypes : ['lunch', 'dinner'];
    const cleanDeliveryDays =
      Array.isArray(deliveryDays) && deliveryDays.length > 0
        ? deliveryDays
        : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    const cleanStart = startDate?.trim() || new Date().toISOString().slice(0, 10);
    const cleanPrice = safeInt(price, 1499);

    const [sub] = await db
      .insert(mealSubscriptions)
      .values({
        userId: req.dbUser!.id,
        sellerId: sellerId ? safeInt(sellerId) : null,
        planName: planName.trim(),
        cadence: cadence === 'monthly' ? 'monthly' : 'weekly',
        dietaryType:
          dietaryType === 'nonveg' || dietaryType === 'both' ? dietaryType : 'veg',
        mealTypes: cleanMealTypes,
        deliveryDays: cleanDeliveryDays,
        goal: goal || 'general_fitness',
        mealsPerDay: safeInt(mealsPerDay, cleanMealTypes.length),
        price: cleanPrice,
        startDate: cleanStart,
        nextDeliveryDate: cleanStart,
        paymentHistory: [
          {
            date: cleanStart,
            amount: cleanPrice,
            status: 'paid',
            reference: `SUB-${Date.now().toString().slice(-6)}`,
          },
        ],
      })
      .returning();

    await db.insert(notifications).values({
      userId: req.dbUser!.id,
      title: `Subscription Active: ${sub.planName}`,
      message: `${sub.cadence === 'monthly' ? 'Monthly' : 'Weekly'} plan scheduled on ${cleanDeliveryDays.join(', ')}.`,
      type: 'subscription',
    });

    res.status(201).json({ subscription: sub });
  } catch (error) {
    console.error('Subscription create error:', error);
    res.status(500).json({ error: 'Unable to subscribe to meal plan.' });
  }
});

app.patch('/api/subscriptions/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = safeInt(req.params.id);
    const { status, deliveryDays, mealTypes, nextDeliveryDate } = req.body as {
      status?: 'active' | 'paused' | 'cancelled';
      deliveryDays?: string[];
      mealTypes?: string[];
      nextDeliveryDate?: string;
    };

    const existing = await db
      .select()
      .from(mealSubscriptions)
      .where(and(eq(mealSubscriptions.id, id), eq(mealSubscriptions.userId, req.dbUser!.id)))
      .limit(1);
    if (!existing[0]) {
      res.status(404).json({ error: 'Subscription not found.' });
      return;
    }

    const nextStatus =
      status && ['active', 'paused', 'cancelled'].includes(status)
        ? status
        : existing[0].status;

    const [updated] = await db
      .update(mealSubscriptions)
      .set({
        status: nextStatus,
        ...(Array.isArray(deliveryDays) && deliveryDays.length > 0
          ? { deliveryDays }
          : {}),
        ...(Array.isArray(mealTypes) && mealTypes.length > 0 ? { mealTypes } : {}),
        ...(typeof nextDeliveryDate === 'string' && nextDeliveryDate.trim()
          ? { nextDeliveryDate: nextDeliveryDate.trim() }
          : {}),
      })
      .where(eq(mealSubscriptions.id, id))
      .returning();

    if (status && status !== existing[0].status) {
      await db.insert(notifications).values({
        userId: req.dbUser!.id,
        title: `Meal Plan ${status.charAt(0).toUpperCase() + status.slice(1)}`,
        message: `Your subscription "${existing[0].planName}" is now ${status}.`,
        type: 'subscription',
      });
    }

    res.json({ subscription: updated });
  } catch (error) {
    console.error('Subscription update error:', error);
    res.status(500).json({ error: 'Unable to update subscription.' });
  }
});

// ---------------------------------------------------------------------------
// GROUP FOOD ORDERING (§D2)
// ---------------------------------------------------------------------------
async function loadHydratedGroupOrder(inviteCode: string) {
  const rows = await db
    .select({
      id: groupOrders.id,
      inviteCode: groupOrders.inviteCode,
      title: groupOrders.title,
      organizerUserId: groupOrders.organizerUserId,
      organizerName: groupOrders.organizerName,
      sellerId: groupOrders.sellerId,
      sellerName: sellerProfiles.businessName,
      sellerMinOrderAmount: sellerProfiles.minOrderAmount,
      paymentMode: groupOrders.paymentMode,
      status: groupOrders.status,
      deliveryAddress: groupOrders.deliveryAddress,
      createdAt: groupOrders.createdAt,
    })
    .from(groupOrders)
    .innerJoin(sellerProfiles, eq(groupOrders.sellerId, sellerProfiles.id))
    .where(eq(groupOrders.inviteCode, inviteCode.toUpperCase()))
    .limit(1);

  const group = rows[0];
  if (!group) return null;

  const items = await db
    .select({
      id: groupOrderItems.id,
      groupOrderId: groupOrderItems.groupOrderId,
      participantName: groupOrderItems.participantName,
      participantUserId: groupOrderItems.participantUserId,
      productId: groupOrderItems.productId,
      productName: products.name,
      imageUrl: products.imageUrl,
      quantity: groupOrderItems.quantity,
      unitPrice: groupOrderItems.unitPrice,
      paidStatus: groupOrderItems.paidStatus,
      createdAt: groupOrderItems.createdAt,
    })
    .from(groupOrderItems)
    .innerJoin(products, eq(groupOrderItems.productId, products.id))
    .where(eq(groupOrderItems.groupOrderId, group.id))
    .orderBy(groupOrderItems.createdAt);

  return { ...group, items };
}

app.get('/api/group-orders', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const userId = req.dbUser?.id;
    const rows = await db
      .select({
        id: groupOrders.id,
        inviteCode: groupOrders.inviteCode,
        title: groupOrders.title,
        organizerUserId: groupOrders.organizerUserId,
        organizerName: groupOrders.organizerName,
        sellerId: groupOrders.sellerId,
        sellerName: sellerProfiles.businessName,
        sellerMinOrderAmount: sellerProfiles.minOrderAmount,
        paymentMode: groupOrders.paymentMode,
        status: groupOrders.status,
        deliveryAddress: groupOrders.deliveryAddress,
        createdAt: groupOrders.createdAt,
      })
      .from(groupOrders)
      .innerJoin(sellerProfiles, eq(groupOrders.sellerId, sellerProfiles.id))
      .where(
        userId
          ? or(eq(groupOrders.organizerUserId, userId), eq(groupOrders.inviteCode, 'FEAST2026'))
          : eq(groupOrders.inviteCode, 'FEAST2026'),
      )
      .orderBy(desc(groupOrders.createdAt))
      .limit(12);

    const groupIds = rows.map((r) => r.id);
    const items =
      groupIds.length > 0
        ? await db
            .select({
              id: groupOrderItems.id,
              groupOrderId: groupOrderItems.groupOrderId,
              participantName: groupOrderItems.participantName,
              participantUserId: groupOrderItems.participantUserId,
              productId: groupOrderItems.productId,
              productName: products.name,
              imageUrl: products.imageUrl,
              quantity: groupOrderItems.quantity,
              unitPrice: groupOrderItems.unitPrice,
              paidStatus: groupOrderItems.paidStatus,
              createdAt: groupOrderItems.createdAt,
            })
            .from(groupOrderItems)
            .innerJoin(products, eq(groupOrderItems.productId, products.id))
            .where(inArray(groupOrderItems.groupOrderId, groupIds))
        : [];

    res.json({
      groupOrders: rows.map((g) => ({
        ...g,
        items: items.filter((i) => i.groupOrderId === g.id),
      })),
    });
  } catch (error) {
    console.error('Group orders list error:', error);
    res.status(500).json({ error: 'Unable to load group orders.' });
  }
});

app.get('/api/group-orders/:code', optionalAuth, async (req, res) => {
  try {
    await ensureSeedData();
    const hydrated = await loadHydratedGroupOrder(String(req.params.code || ''));
    if (!hydrated) {
      res.status(404).json({ error: 'Group order invite code not found.' });
      return;
    }
    res.json({ groupOrder: hydrated });
  } catch (error) {
    console.error('Group order fetch error:', error);
    res.status(500).json({ error: 'Unable to load group order.' });
  }
});

app.post('/api/group-orders', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const { title, sellerId, paymentMode, deliveryAddress } = req.body as {
      title?: string;
      sellerId?: number;
      paymentMode?: 'individual' | 'organizer_paid';
      deliveryAddress?: string;
    };

    if (!title?.trim() || !sellerId || !deliveryAddress?.trim()) {
      res.status(400).json({ error: 'Group title, kitchen/seller, and delivery address are required.' });
      return;
    }

    const [seller] = await db
      .select()
      .from(sellerProfiles)
      .where(and(eq(sellerProfiles.id, safeInt(sellerId)), eq(sellerProfiles.verificationStatus, 'approved')))
      .limit(1);
    if (!seller) {
      res.status(400).json({ error: 'Selected kitchen is unavailable.' });
      return;
    }

    const inviteCode = `FB${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const [created] = await db
      .insert(groupOrders)
      .values({
        inviteCode,
        title: title.trim(),
        organizerUserId: user.id,
        organizerName: user.name,
        sellerId: seller.id,
        paymentMode: paymentMode === 'individual' ? 'individual' : 'organizer_paid',
        status: 'open',
        deliveryAddress: deliveryAddress.trim(),
      })
      .returning();

    await db.insert(notifications).values({
      userId: user.id,
      title: `Group Order Created (${created.inviteCode})`,
      message: `Share code ${created.inviteCode} so friends can add dishes from ${seller.businessName}.`,
      type: 'group_order',
    });

    const hydrated = await loadHydratedGroupOrder(created.inviteCode);
    res.status(201).json({ groupOrder: hydrated });
  } catch (error) {
    console.error('Group order create error:', error);
    res.status(500).json({ error: 'Unable to create group order.' });
  }
});

app.post('/api/group-orders/:code/items', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const code = String(req.params.code || '').toUpperCase();
    const { participantName, productId, quantity } = req.body as {
      participantName?: string;
      productId?: number;
      quantity?: number;
    };

    const [group] = await db
      .select()
      .from(groupOrders)
      .where(eq(groupOrders.inviteCode, code))
      .limit(1);
    if (!group || group.status !== 'open') {
      res.status(404).json({ error: 'This group order is closed or does not exist.' });
      return;
    }

    const [prod] = await db
      .select()
      .from(products)
      .where(and(eq(products.id, safeInt(productId)), eq(products.sellerId, group.sellerId), eq(products.isAvailable, true)))
      .limit(1);
    if (!prod) {
      res.status(400).json({ error: 'Please choose an available dish from the selected group kitchen.' });
      return;
    }

    const cleanQty = Math.max(1, Math.min(10, safeInt(quantity, 1)));
    const cleanName = participantName?.trim() || req.dbUser?.name || 'Invited Guest';

    await db.insert(groupOrderItems).values({
      groupOrderId: group.id,
      participantName: cleanName,
      participantUserId: req.dbUser?.id ?? null,
      productId: prod.id,
      quantity: cleanQty,
      unitPrice: prod.discountPrice ?? prod.price,
      paidStatus: group.paymentMode === 'organizer_paid' ? 'paid' : 'unpaid',
    });

    if (group.organizerUserId !== req.dbUser?.id) {
      await db.insert(notifications).values({
        userId: group.organizerUserId,
        title: `${cleanName} joined ${group.title}`,
        message: `Added ${cleanQty}x ${prod.name} to group order ${group.inviteCode}.`,
        type: 'group_order',
      });
    }

    const hydrated = await loadHydratedGroupOrder(code);
    res.status(201).json({ groupOrder: hydrated });
  } catch (error) {
    console.error('Group item add error:', error);
    res.status(500).json({ error: 'Unable to add dish to group order.' });
  }
});

app.patch('/api/group-orders/:code/items/:itemId/pay', optionalAuth, async (req, res) => {
  try {
    const code = String(req.params.code || '').toUpperCase();
    const itemId = safeInt(req.params.itemId);
    const [group] = await db
      .select()
      .from(groupOrders)
      .where(eq(groupOrders.inviteCode, code))
      .limit(1);
    if (!group) {
      res.status(404).json({ error: 'Group order not found.' });
      return;
    }

    await db
      .update(groupOrderItems)
      .set({ paidStatus: 'paid' })
      .where(and(eq(groupOrderItems.id, itemId), eq(groupOrderItems.groupOrderId, group.id)));

    const hydrated = await loadHydratedGroupOrder(code);
    res.json({ groupOrder: hydrated });
  } catch (error) {
    console.error('Group item pay error:', error);
    res.status(500).json({ error: 'Unable to mark split paid.' });
  }
});

app.post('/api/group-orders/:code/confirm', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const code = String(req.params.code || '').toUpperCase();
    const group = await loadHydratedGroupOrder(code);
    if (!group) {
      res.status(404).json({ error: 'Group order not found.' });
      return;
    }
    if (group.status !== 'open') {
      res.status(400).json({ error: 'This group order has already been confirmed.' });
      return;
    }
    if (group.items.length === 0) {
      res.status(400).json({ error: 'Add at least one dish before confirming the group order.' });
      return;
    }

    const subtotal = group.items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
    if (subtotal < group.sellerMinOrderAmount) {
      res.status(400).json({
        error: `Add ₹${group.sellerMinOrderAmount - subtotal} more to meet ${group.sellerName}'s minimum order.`,
      });
      return;
    }

    const [seller] = await db
      .select()
      .from(sellerProfiles)
      .where(eq(sellerProfiles.id, group.sellerId))
      .limit(1);
    if (!seller) {
      res.status(400).json({ error: 'Kitchen not found.' });
      return;
    }

    const deliveryFee = subtotal >= 499 ? 0 : seller.deliveryFee;
    const taxAmount = Math.round(subtotal * 0.05);
    const totalAmount = subtotal + deliveryFee + taxAmount;
    const commissionAmount = Math.round(subtotal * seller.commissionRate);
    const sellerEarnings = Math.max(0, subtotal - commissionAmount);

    const createdOrder = await db.transaction(async (tx) => {
      const orderNumber = `FB-GRP-${Math.floor(1000 + Math.random() * 9000)}`;
      const [order] = await tx
        .insert(orders)
        .values({
          orderNumber,
          customerId: user.id,
          sellerId: seller.id,
          deliveryAddressSnapshot: group.deliveryAddress,
          deliverySlot: 'Group Delivery (35-45 mins)',
          deliveryMethod: 'group_order',
          status: 'payment_verified',
          subtotal,
          discountAmount: 0,
          deliveryFee,
          taxAmount,
          totalAmount,
          commissionAmount,
          sellerEarnings,
          paymentMethod: 'upi',
          paymentStatus: 'verified',
          etaMinutes: 38,
        })
        .returning();

      for (const item of group.items) {
        await tx.insert(orderItems).values({
          orderId: order.id,
          productId: item.productId,
          productName: `${item.productName} (${item.participantName})`,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          totalPrice: item.unitPrice * item.quantity,
        });
      }

      await tx.insert(payments).values({
        orderId: order.id,
        userId: user.id,
        gateway: 'razorpay',
        gatewayOrderId: `order_${orderNumber}`,
        gatewayPaymentId: `pay_${crypto.randomBytes(4).toString('hex')}`,
        method: 'upi',
        amount: totalAmount,
        status: 'captured',
        receiptNumber: `RCPT-${orderNumber}`,
      });

      await tx.insert(deliveries).values({
        orderId: order.id,
        pickupAddress: seller.address,
        dropoffAddress: group.deliveryAddress,
        pickupLat: seller.lat,
        pickupLng: seller.lng,
        dropoffLat: 13.0604,
        dropoffLng: 80.2496,
        status: 'awaiting_partner',
        payoutAmount: Math.max(40, deliveryFee + 15),
      });

      await tx
        .update(groupOrderItems)
        .set({ paidStatus: 'paid' })
        .where(eq(groupOrderItems.groupOrderId, group.id));

      await tx
        .update(groupOrders)
        .set({ status: 'confirmed' })
        .where(eq(groupOrders.id, group.id));

      await tx.insert(notifications).values({
        userId: user.id,
        title: `Group Order ${orderNumber} Placed`,
        message: `${group.items.length} group dishes sent to ${seller.businessName} (₹${totalAmount}).`,
        type: 'group_order',
      });

      return order;
    });

    res.status(201).json({
      order: createdOrder,
      groupOrder: await loadHydratedGroupOrder(code),
    });
  } catch (error) {
    console.error('Group order confirm error:', error);
    res.status(500).json({ error: 'Unable to confirm group order.' });
  }
});

// ---------------------------------------------------------------------------
// SAVE FOOD, SAVE MONEY (SURPLUS FOOD RESCUE §D5)
// ---------------------------------------------------------------------------
app.get('/api/surplus', optionalAuth, async (_req, res) => {
  try {
    await ensureSeedData();
    const now = new Date();
    // Deactivate expired or depleted batches automatically
    await db
      .update(surplusListings)
      .set({ isActive: false })
      .where(
        or(
          lte(surplusListings.safeUntil, now),
          lte(surplusListings.pickupDeadline, now),
          lte(surplusListings.quantityRemaining, 0),
        ),
      );

    const rows = await db
      .select({
        id: surplusListings.id,
        sellerId: surplusListings.sellerId,
        sellerName: sellerProfiles.businessName,
        sellerCity: sellerProfiles.city,
        sellerAddress: sellerProfiles.address,
        productId: surplusListings.productId,
        productName: products.name,
        imageUrl: products.imageUrl,
        isVeg: products.isVeg,
        calories: products.calories,
        proteinGrams: products.proteinGrams,
        title: surplusListings.title,
        freshnessNote: surplusListings.freshnessNote,
        originalPrice: surplusListings.originalPrice,
        surplusPrice: surplusListings.surplusPrice,
        quantityTotal: surplusListings.quantityTotal,
        quantityRemaining: surplusListings.quantityRemaining,
        preparedAt: surplusListings.preparedAt,
        safeUntil: surplusListings.safeUntil,
        pickupDeadline: surplusListings.pickupDeadline,
        isActive: surplusListings.isActive,
      })
      .from(surplusListings)
      .innerJoin(sellerProfiles, eq(surplusListings.sellerId, sellerProfiles.id))
      .innerJoin(products, eq(surplusListings.productId, products.id))
      .where(
        and(
          eq(surplusListings.isActive, true),
          eq(sellerProfiles.verificationStatus, 'approved'),
        ),
      )
      .orderBy(surplusListings.pickupDeadline);

    const safeRows = rows.filter((r) => isSurplusListingActive(r));
    res.json({ surplusListings: safeRows });
  } catch (error) {
    console.error('Surplus list error:', error);
    res.status(500).json({ error: 'Unable to load surplus food listings.' });
  }
});

app.post(
  '/api/surplus',
  requireAuth,
  requireRole(['seller', 'admin']),
  async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      let [seller] = await db
        .select()
        .from(sellerProfiles)
        .where(eq(sellerProfiles.userId, user.id))
        .limit(1);
      if (!seller && user.role === 'admin') {
        [seller] = await db.select().from(sellerProfiles).limit(1);
      }
      if (!seller) {
        res.status(400).json({ error: 'Seller profile required.' });
        return;
      }
      if (seller.verificationStatus !== 'approved') {
        res.status(403).json({ error: 'Only verified sellers can publish surplus batches.' });
        return;
      }

      const {
        productId,
        title,
        freshnessNote,
        surplusPrice,
        quantityTotal,
        hoursValid,
      } = req.body as {
        productId?: number;
        title?: string;
        freshnessNote?: string;
        surplusPrice?: number;
        quantityTotal?: number;
        hoursValid?: number;
      };

      const [prod] = await db
        .select()
        .from(products)
        .where(and(eq(products.id, safeInt(productId)), eq(products.sellerId, seller.id)))
        .limit(1);
      if (!prod) {
        res.status(400).json({ error: 'Select one of your active dishes for the surplus batch.' });
        return;
      }

      const cleanSurplusPrice = safeInt(surplusPrice, 0);
      const cleanQty = Math.max(1, Math.min(50, safeInt(quantityTotal, 5)));
      const validHours = Math.max(1, Math.min(12, Number(hoursValid) || 4));
      if (cleanSurplusPrice <= 0 || cleanSurplusPrice >= prod.price) {
        res.status(400).json({
          error: `Surplus price must be positive and below the original ₹${prod.price} price.`,
        });
        return;
      }

      const now = Date.now();
      const [created] = await db
        .insert(surplusListings)
        .values({
          sellerId: seller.id,
          productId: prod.id,
          title: title?.trim() || `Fresh Surplus Batch: ${prod.name}`,
          freshnessNote:
            freshnessNote?.trim() ||
            'Freshly prepared batch packed for same-day pickup/delivery. Eat within safety window.',
          originalPrice: prod.price,
          surplusPrice: cleanSurplusPrice,
          quantityTotal: cleanQty,
          quantityRemaining: cleanQty,
          preparedAt: new Date(now),
          safeUntil: new Date(now + (validHours + 1.5) * 60 * 60 * 1000),
          pickupDeadline: new Date(now + validHours * 60 * 60 * 1000),
          isActive: true,
        })
        .returning();

      res.status(201).json({ surplusListing: created });
    } catch (error) {
      console.error('Surplus create error:', error);
      res.status(500).json({ error: 'Unable to publish surplus food batch.' });
    }
  },
);

app.post('/api/surplus/:id/claim', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const id = safeInt(req.params.id);
    const quantity = Math.max(1, Math.min(5, safeInt(req.body?.quantity, 1)));
    const deliveryAddress =
      String(req.body?.deliveryAddress ?? '').trim() || 'Pickup / Neighborhood Delivery, Chennai';

    const result = await db.transaction(async (tx) => {
      const [listing] = await tx
        .select()
        .from(surplusListings)
        .where(eq(surplusListings.id, id))
        .limit(1);

      if (!listing) {
        throw new Error('Surplus listing not found.');
      }
      if (!isSurplusListingActive(listing)) {
        await tx
          .update(surplusListings)
          .set({ isActive: false })
          .where(eq(surplusListings.id, id));
        throw new Error('This surplus batch has expired or sold out.');
      }
      if (listing.quantityRemaining < quantity) {
        throw new Error(`Only ${listing.quantityRemaining} portion(s) remaining in this batch.`);
      }

      const [seller] = await tx
        .select()
        .from(sellerProfiles)
        .where(eq(sellerProfiles.id, listing.sellerId))
        .limit(1);
      const [prod] = await tx
        .select()
        .from(products)
        .where(eq(products.id, listing.productId))
        .limit(1);

      if (!seller || !prod) {
        throw new Error('Kitchen or dish details missing.');
      }

      const nextQty = listing.quantityRemaining - quantity;
      await tx
        .update(surplusListings)
        .set({
          quantityRemaining: nextQty,
          isActive: nextQty > 0,
        })
        .where(eq(surplusListings.id, id));

      const subtotal = listing.surplusPrice * quantity;
      const discountAmount = (listing.originalPrice - listing.surplusPrice) * quantity;
      const deliveryFee = 15;
      const taxAmount = Math.round(subtotal * 0.05);
      const totalAmount = subtotal + deliveryFee + taxAmount;
      const commissionAmount = Math.round(subtotal * seller.commissionRate);
      const sellerEarnings = Math.max(0, subtotal - commissionAmount);
      const orderNumber = `FB-SAV-${Math.floor(1000 + Math.random() * 9000)}`;

      const [order] = await tx
        .insert(orders)
        .values({
          orderNumber,
          customerId: user.id,
          sellerId: seller.id,
          deliveryAddressSnapshot: deliveryAddress,
          deliverySlot: 'Priority Surplus Rescue (20-30 mins)',
          deliveryMethod: 'standard',
          status: 'payment_verified',
          subtotal,
          discountAmount,
          deliveryFee,
          taxAmount,
          totalAmount,
          commissionAmount,
          sellerEarnings,
          paymentMethod: 'upi',
          paymentStatus: 'verified',
          etaMinutes: 25,
        })
        .returning();

      await tx.insert(orderItems).values({
        orderId: order.id,
        productId: prod.id,
        productName: `${listing.title} (Zero-Waste Batch)`,
        quantity,
        unitPrice: listing.surplusPrice,
        totalPrice: subtotal,
      });

      await tx.insert(payments).values({
        orderId: order.id,
        userId: user.id,
        gateway: 'razorpay',
        gatewayOrderId: `order_${orderNumber}`,
        gatewayPaymentId: `pay_${crypto.randomBytes(4).toString('hex')}`,
        method: 'upi',
        amount: totalAmount,
        status: 'captured',
        receiptNumber: `RCPT-${orderNumber}`,
      });

      await tx.insert(deliveries).values({
        orderId: order.id,
        pickupAddress: seller.address,
        dropoffAddress: deliveryAddress,
        pickupLat: seller.lat,
        pickupLng: seller.lng,
        dropoffLat: 13.0604,
        dropoffLng: 80.2496,
        status: 'awaiting_partner',
        payoutAmount: 35,
      });

      await tx.insert(notifications).values({
        userId: user.id,
        title: `Surplus Batch Claimed (${orderNumber})`,
        message: `You saved ₹${discountAmount} on ${quantity}x ${prod.name}. Consume before safe-until window.`,
        type: 'order',
      });

      return { order, savedAmount: discountAmount };
    });

    res.status(201).json(result);
  } catch (error) {
    console.error('Surplus claim error:', error);
    const msg = error instanceof Error ? error.message : 'Unable to claim surplus meal.';
    res.status(400).json({ error: msg });
  }
});

app.post('/api/complaints', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { orderId, category, subject, description } = req.body as {
      orderId?: number;
      category?: string;
      subject?: string;
      description?: string;
    };
    if (!subject?.trim() || !description?.trim()) {
      res.status(400).json({ error: 'Subject and description are required.' });
      return;
    }
    const [created] = await db
      .insert(complaints)
      .values({
        userId: req.dbUser!.id,
        orderId: orderId ? safeInt(orderId) : null,
        category: category || 'food_safety',
        subject: subject.trim(),
        description: description.trim(),
      })
      .returning();
    res.status(201).json({ complaint: created });
  } catch (error) {
    console.error('Complaint create error:', error);
    res.status(500).json({ error: 'Unable to submit support ticket.' });
  }
});

// ---------------------------------------------------------------------------
// AI FOOD ASSISTANT, AI FOOD SCAN & AI WEEKLY MEAL PLANNER
// ---------------------------------------------------------------------------
app.post('/api/ai/chat', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const { message, lang, sessionId, history } = req.body as {
      message?: string;
      lang?: 'en' | 'ta';
      sessionId?: string;
      history?: Array<{ role: 'user' | 'assistant'; message: string }>;
    };
    if (!message?.trim()) {
      res.status(400).json({ error: 'Please enter or speak a question.' });
      return;
    }

    const result = await runFoodieBotAssistant({
      message: message.trim(),
      lang: lang === 'ta' ? 'ta' : 'en',
      history: Array.isArray(history) ? history : [],
    });

    const sid = sessionId || 'guest-session';
    await db.insert(chatHistory).values([
      {
        userId: req.dbUser?.id ?? null,
        sessionId: sid,
        role: 'user',
        message: message.trim(),
        suggestedProductIds: [],
      },
      {
        userId: req.dbUser?.id ?? null,
        sessionId: sid,
        role: 'assistant',
        message: result.reply,
        suggestedProductIds: result.recommendedProducts.map((p) => p.id),
      },
    ]);

    res.json(result);
  } catch (error) {
    console.error('AI assistant error:', error);
    const msg = error instanceof Error ? error.message : 'AI assistant error.';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/ai/scan-food', optionalAuth, async (req, res) => {
  try {
    await ensureSeedData();
    const { imageBase64, mimeType, notes } = req.body as {
      imageBase64?: string;
      mimeType?: string;
      notes?: string;
    };

    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!mimeType || !allowedMimes.includes(mimeType)) {
      res.status(400).json({
        error: 'Upload a valid JPG, PNG, or WebP food photo.',
      });
      return;
    }
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      res.status(400).json({ error: 'Food photo payload is required.' });
      return;
    }

    const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');
    const byteLength = Buffer.from(cleanBase64, 'base64').byteLength;
    if (byteLength === 0 || byteLength > 4 * 1024 * 1024) {
      res.status(400).json({
        error: 'Image must be smaller than 4 MB.',
      });
      return;
    }

    const scanResult = await analyzeFoodImageWithGemini({
      imageBase64: cleanBase64,
      mimeType,
      notes: typeof notes === 'string' ? notes.trim() : undefined,
    });

    const matchedProducts =
      scanResult.matchedProductIds.length > 0
        ? await db
            .select({
              id: products.id,
              sellerId: products.sellerId,
              categoryId: products.categoryId,
              name: products.name,
              nameTa: products.nameTa,
              slug: products.slug,
              description: products.description,
              price: products.price,
              discountPrice: products.discountPrice,
              isVeg: products.isVeg,
              mealSlot: products.mealSlot,
              isPreorder: products.isPreorder,
              isSurplusOffer: products.isSurplusOffer,
              ingredients: products.ingredients,
              allergens: products.allergens,
              calories: products.calories,
              proteinGrams: products.proteinGrams,
              carbsGrams: products.carbsGrams,
              fatGrams: products.fatGrams,
              nutritionVerified: products.nutritionVerified,
              minOrderQty: products.minOrderQty,
              maxOrderQty: products.maxOrderQty,
              stockQty: products.stockQty,
              prepTimeMins: products.prepTimeMins,
              deliveryEstMins: products.deliveryEstMins,
              isAvailable: products.isAvailable,
              imageUrl: products.imageUrl,
              galleryUrls: products.galleryUrls,
              rating: products.rating,
              orderCount: products.orderCount,
              sellerName: sellerProfiles.businessName,
              sellerType: sellerProfiles.sellerType,
              sellerRating: sellerProfiles.rating,
              sellerMinOrderAmount: sellerProfiles.minOrderAmount,
              sellerDeliveryFee: sellerProfiles.deliveryFee,
              commissionRate: sellerProfiles.commissionRate,
              categorySlug: categories.slug,
              categoryName: categories.name,
              categoryNameTa: categories.nameTa,
            })
            .from(products)
            .innerJoin(sellerProfiles, eq(products.sellerId, sellerProfiles.id))
            .innerJoin(categories, eq(products.categoryId, categories.id))
            .where(inArray(products.id, scanResult.matchedProductIds))
        : [];

    res.json({
      likelyDishes: scanResult.likelyDishes,
      visibleIngredients: scanResult.visibleIngredients,
      estimatedNutrition: scanResult.estimatedNutrition,
      possibleAllergens: scanResult.possibleAllergens,
      confidenceNote: scanResult.confidenceNote,
      healthierAlternatives: scanResult.healthierAlternatives,
      matchedProducts,
    });
  } catch (error) {
    console.error('Food scan error:', error);
    const msg = error instanceof Error ? error.message : 'Unable to scan food photo.';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/ai/meal-planner', optionalAuth, async (req, res) => {
  try {
    await ensureSeedData();
    const { goal, dietPreference, dailyBudget, allergies, restrictions, mealsPerDay } =
      req.body as {
        goal?: string;
        dietPreference?: string;
        dailyBudget?: number;
        allergies?: string;
        restrictions?: string;
        mealsPerDay?: number;
      };

    const cleanMealsPerDay = [2, 3, 4].includes(Number(mealsPerDay)) ? Number(mealsPerDay) : 3;
    const cleanBudget = Math.max(150, Math.min(3000, safeInt(dailyBudget, 450)));

    const generated = await generateWeeklyMealPlanWithGemini({
      goal: goal || 'general_fitness',
      dietPreference: dietPreference || 'all',
      dailyBudget: cleanBudget,
      allergies: allergies || 'None',
      restrictions: restrictions || 'None',
      mealsPerDay: cleanMealsPerDay,
    });

    const summary = summarizeWeeklyPlan(generated.days);
    res.json({
      title: generated.title,
      goal: goal || 'general_fitness',
      dietPreference: dietPreference || 'all',
      dailyBudget: cleanBudget,
      allergies: allergies || 'None',
      mealsPerDay: cleanMealsPerDay,
      planData: generated.days,
      shoppingList: summary.shoppingList,
      estimatedWeeklyCost: summary.estimatedWeeklyCost,
      avgDailyCalories: summary.avgDailyCalories,
      avgDailyProtein: summary.avgDailyProtein,
      demoMode: generated.demoMode,
    });
  } catch (error) {
    console.error('Weekly meal planner error:', error);
    const msg = error instanceof Error ? error.message : 'Unable to generate meal plan.';
    res.status(500).json({ error: msg });
  }
});

app.get('/api/meal-plans', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(weeklyMealPlans)
      .where(eq(weeklyMealPlans.userId, req.dbUser!.id))
      .orderBy(desc(weeklyMealPlans.createdAt))
      .limit(10);
    res.json({ mealPlans: rows });
  } catch (error) {
    console.error('Meal plans fetch error:', error);
    res.status(500).json({ error: 'Unable to load saved weekly meal plans.' });
  }
});

app.post('/api/meal-plans', requireAuth, async (req: AuthRequest, res) => {
  try {
    const {
      title,
      goal,
      dietPreference,
      dailyBudget,
      allergies,
      mealsPerDay,
      planData,
    } = req.body as {
      title?: string;
      goal?: string;
      dietPreference?: string;
      dailyBudget?: number;
      allergies?: string;
      mealsPerDay?: number;
      planData?: unknown;
    };

    if (!title?.trim() || !Array.isArray(planData) || planData.length === 0) {
      res.status(400).json({ error: 'Valid plan title and 7-day meal schedule are required.' });
      return;
    }

    const typedDays = planData as Array<{
      day: string;
      meals: Array<{
        slot: 'Breakfast' | 'Lunch' | 'Snacks' | 'Dinner';
        productId: number;
        productName: string;
        sellerName: string;
        price: number;
        calories: number;
        proteinGrams: number;
        carbsGrams: number;
        fatGrams: number;
        imageUrl: string;
      }>;
    }>;

    const summary = summarizeWeeklyPlan(typedDays);
    const [saved] = await db
      .insert(weeklyMealPlans)
      .values({
        userId: req.dbUser!.id,
        title: title.trim(),
        goal: goal || 'general_fitness',
        dietPreference: dietPreference || 'all',
        dailyBudget: safeInt(dailyBudget, 450),
        allergies: allergies || 'None',
        mealsPerDay: safeInt(mealsPerDay, 3),
        planData: typedDays,
        shoppingList: summary.shoppingList,
        estimatedWeeklyCost: summary.estimatedWeeklyCost,
      })
      .returning();

    res.status(201).json({ mealPlan: saved });
  } catch (error) {
    console.error('Meal plan save error:', error);
    res.status(500).json({ error: 'Unable to save weekly meal plan.' });
  }
});

// ---------------------------------------------------------------------------
// SELLER ONBOARDING & DASHBOARD
// ---------------------------------------------------------------------------
app.post('/api/seller/onboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const {
      businessName,
      sellerType,
      bio,
      city,
      address,
      fssaiNumber,
      bankAccountMasked,
      upiId,
      preparationNotes,
      docFileName,
    } = req.body as Record<string, string>;

    if (!businessName?.trim() || !city?.trim() || !address?.trim() || !fssaiNumber?.trim()) {
      res.status(400).json({
        error: 'Kitchen name, city, address, and FSSAI registration number are required.',
      });
      return;
    }

    const existing = await db
      .select()
      .from(sellerProfiles)
      .where(eq(sellerProfiles.userId, user.id))
      .limit(1);

    if (existing[0]) {
      res.status(409).json({ error: 'You already have a registered seller kitchen profile.' });
      return;
    }

    const [seller] = await db
      .insert(sellerProfiles)
      .values({
        userId: user.id,
        businessName: businessName.trim(),
        sellerType: sellerType || 'home_chef',
        bio: bio?.trim() || 'Freshly prepared local kitchen meals.',
        city: city.trim(),
        address: address.trim(),
        fssaiNumber: fssaiNumber.trim(),
        bankAccountMasked: bankAccountMasked?.trim() || 'XXXX-4821',
        upiId: upiId?.trim() || null,
        preparationNotes: preparationNotes?.trim() || 'Freshly cooked per order.',
        verificationStatus: 'pending',
        avatarUrl: '/src/assets/images/chef_home_kitchen_portrait_1797527659806.jpg',
      })
      .returning();

    await db.insert(sellerDocuments).values({
      sellerId: seller.id,
      docType: 'fssai',
      docNumber: fssaiNumber.trim(),
      fileName: docFileName?.trim() || 'fssai_certificate.pdf',
      status: 'pending',
    });

    if (user.role === 'customer') {
      await db.update(users).set({ role: 'seller' }).where(eq(users.id, user.id));
    }

    res.status(201).json({ seller });
  } catch (error) {
    console.error('Seller onboard error:', error);
    res.status(500).json({ error: 'Failed to submit seller application.' });
  }
});

app.get(
  '/api/seller/dashboard',
  requireAuth,
  requireRole(['seller', 'admin']),
  async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      let sellerRows = await db
        .select()
        .from(sellerProfiles)
        .where(eq(sellerProfiles.userId, user.id))
        .limit(1);

      // Admin previewing Seller Portal gets the primary home kitchen profile if they don't own one
      if (!sellerRows[0] && user.role === 'admin') {
        sellerRows = await db.select().from(sellerProfiles).limit(1);
      }

      const seller = sellerRows[0];
      if (!seller) {
        res.json({ seller: null, products: [], orders: [], payouts: [], documents: [], reviews: [] });
        return;
      }

      const [sellerProducts, sellerOrders, payoutRows, docRows, reviewRows, surplusRows] =
        await Promise.all([
          db
            .select()
            .from(products)
            .where(eq(products.sellerId, seller.id))
            .orderBy(desc(products.createdAt)),
          db
            .select()
            .from(orders)
            .where(eq(orders.sellerId, seller.id))
            .orderBy(desc(orders.createdAt)),
          db
            .select()
            .from(sellerPayouts)
            .where(eq(sellerPayouts.sellerId, seller.id))
            .orderBy(desc(sellerPayouts.requestedAt)),
          db.select().from(sellerDocuments).where(eq(sellerDocuments.sellerId, seller.id)),
          db
            .select({
              id: reviews.id,
              rating: reviews.rating,
              comment: reviews.comment,
              sellerReply: reviews.sellerReply,
              createdAt: reviews.createdAt,
              authorName: users.name,
            })
            .from(reviews)
            .innerJoin(users, eq(reviews.userId, users.id))
            .where(eq(reviews.sellerId, seller.id)),
          db
            .select()
            .from(surplusListings)
            .where(eq(surplusListings.sellerId, seller.id))
            .orderBy(desc(surplusListings.createdAt)),
        ]);

      const orderIds = sellerOrders.map((o) => o.id);
      const items =
        orderIds.length > 0
          ? await db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds))
          : [];

      res.json({
        seller,
        products: sellerProducts,
        orders: sellerOrders.map((o) => ({
          ...o,
          items: items.filter((i) => i.orderId === o.id),
        })),
        payouts: payoutRows,
        documents: docRows,
        reviews: reviewRows,
        surplusListings: surplusRows,
      });
    } catch (error) {
      console.error('Seller dashboard error:', error);
      res.status(500).json({ error: 'Unable to load seller dashboard.' });
    }
  },
);

app.patch(
  '/api/seller/recurring-settings',
  requireAuth,
  requireRole(['seller', 'admin']),
  async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      let [seller] = await db
        .select()
        .from(sellerProfiles)
        .where(eq(sellerProfiles.userId, user.id))
        .limit(1);
      if (!seller && user.role === 'admin') {
        [seller] = await db.select().from(sellerProfiles).limit(1);
      }
      if (!seller) {
        res.status(400).json({ error: 'Seller profile required.' });
        return;
      }
      const supportsRecurringMeals = Boolean(req.body?.supportsRecurringMeals);
      const [updated] = await db
        .update(sellerProfiles)
        .set({ supportsRecurringMeals })
        .where(eq(sellerProfiles.id, seller.id))
        .returning();
      res.json({ seller: updated });
    } catch (error) {
      console.error('Recurring settings error:', error);
      res.status(500).json({ error: 'Unable to update recurring meal availability.' });
    }
  },
);

app.post(
  '/api/seller/products',
  requireAuth,
  requireRole(['seller', 'admin']),
  async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      let [seller] = await db
        .select()
        .from(sellerProfiles)
        .where(eq(sellerProfiles.userId, user.id))
        .limit(1);
      if (!seller && user.role === 'admin') {
        [seller] = await db.select().from(sellerProfiles).limit(1);
      }
      if (!seller) {
        res.status(400).json({ error: 'Complete seller onboarding before adding dishes.' });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const name = String(body.name ?? '').trim();
      const description = String(body.description ?? '').trim();
      const price = safeInt(body.price, 0);
      const categoryId = safeInt(body.categoryId, 1);

      if (!name || !description || price <= 0) {
        res.status(400).json({ error: 'Dish name, description, and valid price are required.' });
        return;
      }

      const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString().slice(-4)}`;
      const [created] = await db
        .insert(products)
        .values({
          sellerId: seller.id,
          categoryId,
          name,
          nameTa: typeof body.nameTa === 'string' ? body.nameTa : null,
          slug,
          description,
          price,
          discountPrice: body.discountPrice ? safeInt(body.discountPrice) : null,
          isVeg: body.isVeg !== false,
          mealSlot: typeof body.mealSlot === 'string' ? body.mealSlot : 'all_day',
          isPreorder: Boolean(body.isPreorder),
          isSurplusOffer: Boolean(body.isSurplusOffer),
          ingredients: String(body.ingredients ?? 'Fresh local kitchen ingredients'),
          allergens: String(body.allergens ?? 'None declared'),
          calories: safeInt(body.calories, 340),
          proteinGrams: safeInt(body.proteinGrams, 18),
          carbsGrams: safeInt(body.carbsGrams, 38),
          fatGrams: safeInt(body.fatGrams, 10),
          minOrderQty: safeInt(body.minOrderQty, 1),
          maxOrderQty: safeInt(body.maxOrderQty, 10),
          stockQty: safeInt(body.stockQty, 20),
          prepTimeMins: safeInt(body.prepTimeMins, 20),
          deliveryEstMins: safeInt(body.deliveryEstMins, 35),
          imageUrl:
            typeof body.imageUrl === 'string' && body.imageUrl.startsWith('/src/assets/')
              ? body.imageUrl
              : '/src/assets/images/product_home_kitchen_thali_1797527657312.jpg',
        })
        .returning();

      res.status(201).json({ product: created });
    } catch (error) {
      console.error('Add seller product error:', error);
      res.status(500).json({ error: 'Unable to publish product.' });
    }
  },
);

app.patch(
  '/api/seller/products/:id',
  requireAuth,
  requireRole(['seller', 'admin']),
  async (req: AuthRequest, res) => {
    try {
      const id = safeInt(req.params.id);
      const { isAvailable, stockQty, price, discountPrice } = req.body as Record<string, unknown>;
      const [updated] = await db
        .update(products)
        .set({
          ...(typeof isAvailable === 'boolean' ? { isAvailable } : {}),
          ...(stockQty !== undefined ? { stockQty: safeInt(stockQty, 10) } : {}),
          ...(price !== undefined ? { price: safeInt(price, 100) } : {}),
          ...(discountPrice !== undefined
            ? { discountPrice: discountPrice ? safeInt(discountPrice) : null }
            : {}),
        })
        .where(eq(products.id, id))
        .returning();
      res.json({ product: updated });
    } catch (error) {
      console.error('Update seller product error:', error);
      res.status(500).json({ error: 'Unable to update product.' });
    }
  },
);

app.patch(
  '/api/seller/orders/:id/status',
  requireAuth,
  requireRole(['seller', 'admin']),
  async (req: AuthRequest, res) => {
    try {
      const id = safeInt(req.params.id);
      const status = String(req.body?.status ?? '');
      const allowed = ['accepted', 'preparing', 'ready_for_pickup', 'cancelled'];
      if (!allowed.includes(status)) {
        res.status(400).json({ error: 'Invalid seller order status.' });
        return;
      }
      const [updated] = await db
        .update(orders)
        .set({ status, updatedAt: new Date() })
        .where(eq(orders.id, id))
        .returning();
      if (updated) {
        const label = status.replace(/_/g, ' ');
        await db.insert(notifications).values({
          userId: updated.customerId,
          title: `Order ${updated.orderNumber}: ${label}`,
          message: `The kitchen marked your order status as ${label}.`,
          type: 'order',
        });
      }
      res.json({ order: updated });
    } catch (error) {
      console.error('Update seller order error:', error);
      res.status(500).json({ error: 'Unable to update order status.' });
    }
  },
);

app.post(
  '/api/seller/payouts',
  requireAuth,
  requireRole(['seller', 'admin']),
  async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      let [seller] = await db
        .select()
        .from(sellerProfiles)
        .where(eq(sellerProfiles.userId, user.id))
        .limit(1);
      if (!seller && user.role === 'admin') {
        [seller] = await db.select().from(sellerProfiles).limit(1);
      }
      if (!seller) {
        res.status(400).json({ error: 'Seller profile required.' });
        return;
      }
      const amount = safeInt(req.body?.amount, 0);
      if (amount < 100) {
        res.status(400).json({ error: 'Minimum payout request is ₹100.' });
        return;
      }
      const [payout] = await db
        .insert(sellerPayouts)
        .values({
          sellerId: seller.id,
          amount,
          status: 'requested',
          referenceId: `PAYREQ-${Date.now().toString().slice(-6)}`,
        })
        .returning();
      res.status(201).json({ payout });
    } catch (error) {
      console.error('Seller payout error:', error);
      res.status(500).json({ error: 'Unable to request payout.' });
    }
  },
);

app.post(
  '/api/seller/reviews/:id/reply',
  requireAuth,
  requireRole(['seller', 'admin']),
  async (req: AuthRequest, res) => {
    try {
      const id = safeInt(req.params.id);
      const reply = String(req.body?.reply ?? '').trim();
      if (!reply) {
        res.status(400).json({ error: 'Reply text cannot be empty.' });
        return;
      }
      const [updated] = await db
        .update(reviews)
        .set({ sellerReply: reply })
        .where(eq(reviews.id, id))
        .returning();
      res.json({ review: updated });
    } catch (error) {
      console.error('Seller reply error:', error);
      res.status(500).json({ error: 'Unable to save reply.' });
    }
  },
);

// ---------------------------------------------------------------------------
// DELIVERY PARTNER PORTAL
// ---------------------------------------------------------------------------
app.get(
  '/api/delivery/dashboard',
  requireAuth,
  requireRole(['delivery', 'admin']),
  async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      let partnerRows = await db
        .select()
        .from(deliveryPartners)
        .where(eq(deliveryPartners.userId, user.id))
        .limit(1);
      if (!partnerRows[0] && user.role === 'admin') {
        partnerRows = await db.select().from(deliveryPartners).limit(1);
      }
      const partner = partnerRows[0] ?? null;

      const allDeliveries = await db
        .select({
          id: deliveries.id,
          orderId: deliveries.orderId,
          partnerId: deliveries.partnerId,
          pickupAddress: deliveries.pickupAddress,
          dropoffAddress: deliveries.dropoffAddress,
          pickupLat: deliveries.pickupLat,
          pickupLng: deliveries.pickupLng,
          dropoffLat: deliveries.dropoffLat,
          dropoffLng: deliveries.dropoffLng,
          status: deliveries.status,
          payoutAmount: deliveries.payoutAmount,
          orderNumber: orders.orderNumber,
          totalAmount: orders.totalAmount,
          orderStatus: orders.status,
          sellerName: sellerProfiles.businessName,
        })
        .from(deliveries)
        .innerJoin(orders, eq(deliveries.orderId, orders.id))
        .innerJoin(sellerProfiles, eq(orders.sellerId, sellerProfiles.id))
        .orderBy(desc(deliveries.updatedAt));

      res.json({ partner, deliveries: allDeliveries });
    } catch (error) {
      console.error('Delivery dashboard error:', error);
      res.status(500).json({ error: 'Unable to load delivery dashboard.' });
    }
  },
);

app.post(
  '/api/delivery/deliveries/:id/accept',
  requireAuth,
  requireRole(['delivery', 'admin']),
  async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      let [partner] = await db
        .select()
        .from(deliveryPartners)
        .where(eq(deliveryPartners.userId, user.id))
        .limit(1);
      if (!partner && user.role === 'admin') {
        [partner] = await db.select().from(deliveryPartners).limit(1);
      }
      if (!partner) {
        res.status(400).json({ error: 'Delivery partner profile not found.' });
        return;
      }

      const id = safeInt(req.params.id);
      const [updated] = await db
        .update(deliveries)
        .set({ partnerId: partner.id, status: 'assigned', updatedAt: new Date() })
        .where(eq(deliveries.id, id))
        .returning();

      if (updated) {
        await db
          .update(orders)
          .set({ deliveryPartnerId: partner.id, status: 'delivery_assigned', updatedAt: new Date() })
          .where(eq(orders.id, updated.orderId));
      }
      res.json({ delivery: updated });
    } catch (error) {
      console.error('Accept delivery error:', error);
      res.status(500).json({ error: 'Unable to accept delivery.' });
    }
  },
);

app.patch(
  '/api/delivery/deliveries/:id/status',
  requireAuth,
  requireRole(['delivery', 'admin']),
  async (req: AuthRequest, res) => {
    try {
      const id = safeInt(req.params.id);
      const status = String(req.body?.status ?? '');
      if (!['picked_up', 'in_transit', 'delivered'].includes(status)) {
        res.status(400).json({ error: 'Invalid delivery status.' });
        return;
      }
      const [updated] = await db
        .update(deliveries)
        .set({ status, updatedAt: new Date() })
        .where(eq(deliveries.id, id))
        .returning();

      if (updated) {
        const mappedOrderStatus =
          status === 'delivered' ? 'delivered' : 'out_for_delivery';
        const [updatedOrder] = await db
          .update(orders)
          .set({
            status: mappedOrderStatus,
            etaMinutes: status === 'delivered' ? 0 : 12,
            updatedAt: new Date(),
          })
          .where(eq(orders.id, updated.orderId))
          .returning();

        if (updatedOrder) {
          await db.insert(notifications).values({
            userId: updatedOrder.customerId,
            title:
              status === 'delivered'
                ? `Order ${updatedOrder.orderNumber} Delivered`
                : `Order ${updatedOrder.orderNumber} ${status.replace('_', ' ')}`,
            message:
              status === 'delivered'
                ? 'Your meal has been delivered. Enjoy fresh, healthy eating!'
                : 'Your delivery partner is on the way to your location.',
            type: 'order',
          });
        }

        if (status === 'delivered' && updated.partnerId) {
          const [partner] = await db
            .select()
            .from(deliveryPartners)
            .where(eq(deliveryPartners.id, updated.partnerId))
            .limit(1);
          if (partner) {
            await db
              .update(deliveryPartners)
              .set({
                totalDeliveries: partner.totalDeliveries + 1,
                totalEarnings: partner.totalEarnings + updated.payoutAmount,
              })
              .where(eq(deliveryPartners.id, partner.id));
          }
        }
      }
      res.json({ delivery: updated });
    } catch (error) {
      console.error('Delivery status update error:', error);
      res.status(500).json({ error: 'Unable to update delivery status.' });
    }
  },
);

// ---------------------------------------------------------------------------
// ADMINISTRATOR CONTROL PANEL
// ---------------------------------------------------------------------------
app.get(
  '/api/admin/overview',
  requireAuth,
  requireRole(['admin']),
  async (_req, res) => {
    try {
      const [
        allUsers,
        allSellers,
        allDocs,
        allProducts,
        allOrders,
        allPayments,
        allPartners,
        allComplaints,
        allPayouts,
        allCoupons,
        recentLogs,
      ] = await Promise.all([
        db.select({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
          status: users.status,
          loyaltyPoints: users.loyaltyPoints,
          createdAt: users.createdAt,
        }).from(users).orderBy(desc(users.createdAt)),
        db.select().from(sellerProfiles).orderBy(desc(sellerProfiles.createdAt)),
        db.select().from(sellerDocuments),
        db.select().from(products),
        db.select().from(orders).orderBy(desc(orders.createdAt)),
        db.select().from(payments).orderBy(desc(payments.createdAt)),
        db.select().from(deliveryPartners),
        db.select().from(complaints).orderBy(desc(complaints.createdAt)),
        db.select().from(sellerPayouts).orderBy(desc(sellerPayouts.requestedAt)),
        db.select().from(coupons),
        db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(25),
      ]);

      const totalRevenue = allOrders
        .filter((o) => o.status !== 'cancelled')
        .reduce((sum, o) => sum + o.totalAmount, 0);
      const commissionEarned = allOrders
        .filter((o) => o.status !== 'cancelled')
        .reduce((sum, o) => sum + o.commissionAmount, 0);
      const todayIso = new Date().toISOString().slice(0, 10);
      const dailyRevenue = allOrders
        .filter((o) => o.status !== 'cancelled' && new Date(o.createdAt).toISOString().slice(0, 10) === todayIso)
        .reduce((sum, o) => sum + o.totalAmount, 0);

      res.json({
        stats: {
          totalCustomers: allUsers.filter((u) => u.role === 'customer').length,
          totalSellers: allSellers.length,
          totalProducts: allProducts.length,
          totalOrders: allOrders.length,
          dailyRevenue,
          monthlyRevenue: totalRevenue,
          commissionEarned,
          pendingOrders: allOrders.filter((o) => !['delivered', 'cancelled'].includes(o.status)).length,
          pendingSellerApprovals: allSellers.filter((s) => s.verificationStatus === 'pending').length,
          refundRequests: allOrders.filter((o) => o.paymentStatus === 'refunded').length,
        },
        users: allUsers,
        sellers: allSellers.map((s) => ({
          ...s,
          documents: allDocs.filter((d) => d.sellerId === s.id),
        })),
        products: allProducts,
        orders: allOrders,
        payments: allPayments,
        deliveryPartners: allPartners,
        complaints: allComplaints,
        payouts: allPayouts,
        coupons: allCoupons,
        auditLogs: recentLogs,
      });
    } catch (error) {
      console.error('Admin overview error:', error);
      res.status(500).json({ error: 'Unable to load admin metrics.' });
    }
  },
);

app.patch(
  '/api/admin/sellers/:id/verify',
  requireAuth,
  requireRole(['admin']),
  async (req: AuthRequest, res) => {
    try {
      const id = safeInt(req.params.id);
      const status = String(req.body?.status ?? '');
      if (!['approved', 'rejected', 'suspended', 'pending'].includes(status)) {
        res.status(400).json({ error: 'Invalid verification status.' });
        return;
      }
      const [updated] = await db
        .update(sellerProfiles)
        .set({ verificationStatus: status })
        .where(eq(sellerProfiles.id, id))
        .returning();

      if (status === 'approved') {
        await db
          .update(sellerDocuments)
          .set({ status: 'verified' })
          .where(eq(sellerDocuments.sellerId, id));
      }

      await db.insert(auditLogs).values({
        actorUserId: req.dbUser!.id,
        action: `SELLER_${status.toUpperCase()}`,
        entityType: 'seller_profile',
        entityId: String(id),
        details: `Updated seller verification status to ${status}`,
      });

      res.json({ seller: updated });
    } catch (error) {
      console.error('Admin verify seller error:', error);
      res.status(500).json({ error: 'Unable to update seller verification.' });
    }
  },
);

app.patch(
  '/api/admin/users/:id/status',
  requireAuth,
  requireRole(['admin']),
  async (req: AuthRequest, res) => {
    try {
      const id = safeInt(req.params.id);
      const status = req.body?.status === 'suspended' ? 'suspended' : 'active';
      const [updated] = await db
        .update(users)
        .set({ status })
        .where(eq(users.id, id))
        .returning();
      await db.insert(auditLogs).values({
        actorUserId: req.dbUser!.id,
        action: `USER_${status.toUpperCase()}`,
        entityType: 'user',
        entityId: String(id),
        details: `Set user status to ${status}`,
      });
      res.json({ user: updated });
    } catch (error) {
      console.error('Admin user status error:', error);
      res.status(500).json({ error: 'Unable to update user status.' });
    }
  },
);

app.patch(
  '/api/admin/complaints/:id',
  requireAuth,
  requireRole(['admin']),
  async (req: AuthRequest, res) => {
    try {
      const id = safeInt(req.params.id);
      const { status, adminNotes } = req.body as { status?: string; adminNotes?: string };
      const [updated] = await db
        .update(complaints)
        .set({
          status: status || 'resolved',
          adminNotes: adminNotes?.trim() || 'Reviewed and resolved by FoodieBot Compliance.',
        })
        .where(eq(complaints.id, id))
        .returning();
      res.json({ complaint: updated });
    } catch (error) {
      console.error('Admin complaint update error:', error);
      res.status(500).json({ error: 'Unable to update complaint.' });
    }
  },
);

app.patch(
  '/api/admin/payouts/:id',
  requireAuth,
  requireRole(['admin']),
  async (req: AuthRequest, res) => {
    try {
      const id = safeInt(req.params.id);
      const [updated] = await db
        .update(sellerPayouts)
        .set({ status: 'paid', paidAt: new Date() })
        .where(eq(sellerPayouts.id, id))
        .returning();
      res.json({ payout: updated });
    } catch (error) {
      console.error('Admin payout update error:', error);
      res.status(500).json({ error: 'Unable to process payout.' });
    }
  },
);

app.post(
  '/api/admin/coupons',
  requireAuth,
  requireRole(['admin']),
  async (req: AuthRequest, res) => {
    try {
      const { code, description, discountType, discountValue, minOrderAmount, maxDiscount } =
        req.body as Record<string, unknown>;
      const cleanCode = String(code ?? '').trim().toUpperCase();
      if (!cleanCode || !description) {
        res.status(400).json({ error: 'Coupon code and description are required.' });
        return;
      }
      const [created] = await db
        .insert(coupons)
        .values({
          code: cleanCode,
          description: String(description),
          discountType: discountType === 'percent' ? 'percent' : 'flat',
          discountValue: safeInt(discountValue, 50),
          minOrderAmount: safeInt(minOrderAmount, 199),
          maxDiscount: safeInt(maxDiscount, 100),
          isActive: true,
        })
        .returning();
      res.status(201).json({ coupon: created });
    } catch (error) {
      console.error('Admin create coupon error:', error);
      res.status(500).json({ error: 'Unable to create promotional coupon.' });
    }
  },
);

// ---------------------------------------------------------------------------
// VITE DEV MIDDLEWARE / PRODUCTION STATIC HOSTING
// ---------------------------------------------------------------------------
async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(3000, '0.0.0.0', () => {
    console.log('FoodieBot server listening on http://0.0.0.0:3000');
  });
}

void startServer();
