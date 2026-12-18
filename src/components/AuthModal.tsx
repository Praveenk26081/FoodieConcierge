import React, { useEffect, useState } from 'react';
import { X, Shield, Smartphone, Mail, Chrome, Eye, EyeOff, CheckCircle2 } from 'lucide-react';
import { apiFetch, setSessionToken, signInWithGoogle } from '../lib/firebase';
import type { UserAccount } from '../types';

interface AuthModalProps {
  open: boolean;
  defaultTab?: 'login' | 'register' | 'otp' | 'admin';
  onClose: () => void;
  onAuthenticated: (user: UserAccount) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  defaultTab = 'login',
  onClose,
  onAuthenticated,
}) => {
  const [tab, setTab] = useState<'login' | 'register' | 'otp' | 'forgot' | 'admin'>(defaultTab);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Login / Register state
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [regRole, setRegRole] = useState<'customer' | 'seller' | 'delivery'>('customer');

  // Seller onboarding fields
  const [businessName, setBusinessName] = useState('');
  const [fssaiNumber, setFssaiNumber] = useState('');
  const [kitchenAddress, setKitchenAddress] = useState('');

  // Delivery fields
  const [vehicleType, setVehicleType] = useState('EV Scooter');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');

  // OTP & Reset
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Admin state
  const [adminClaimed, setAdminClaimed] = useState(true);
  const [adminPasscode, setAdminPasscode] = useState('');

  useEffect(() => {
    setTab(defaultTab);
    setError(null);
    setNotice(null);
  }, [defaultTab, open]);

  useEffect(() => {
    if (open && tab === 'admin') {
      apiFetch<{ isClaimed: boolean }>('/api/auth/admin-status')
        .then((res) => setAdminClaimed(res.isClaimed))
        .catch(() => {});
    }
  }, [open, tab]);

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
      setSessionToken(null);
      const me = await apiFetch<{ user: UserAccount }>('/api/auth/me');
      onAuthenticated(me.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoRole = async (role: 'customer' | 'seller' | 'delivery') => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ token: string; user: UserAccount }>('/api/auth/demo-signin', {
        method: 'POST',
        body: JSON.stringify({ role }),
      });
      setSessionToken(res.token);
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Preview sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ token: string; user: UserAccount }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ emailOrPhone: identifier, password }),
      });
      if (rememberMe) {
        try {
          window.localStorage.setItem('foodiebot_remember_id', identifier.trim());
        } catch {
          // ignore
        }
      }
      setSessionToken(res.token);
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }
    if (!acceptedTerms) {
      setError('Please accept the Terms of Service and Privacy Policy to continue.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: UserAccount }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name,
          email,
          phone,
          password,
          confirmPassword,
          role: regRole,
          sellerDetails:
            regRole === 'seller'
              ? {
                  businessName,
                  fssaiNumber,
                  address: kitchenAddress,
                  city: 'Chennai',
                  sellerType: 'home_chef',
                }
              : undefined,
          deliveryDetails:
            regRole === 'delivery'
              ? { vehicleType, vehicleNumber, licenseNumber, city: 'Chennai' }
              : undefined,
        }),
      });
      setSessionToken(res.token);
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/otp/send', {
        method: 'POST',
        body: JSON.stringify({ phone }),
      });
      setOtpSent(true);
      setNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ token: string; user: UserAccount }>('/api/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ phone, code: otpCode, name }),
      });
      setSessionToken(res.token);
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (!resetSent) {
        const res = await apiFetch<{ message: string }>('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setResetSent(true);
        setNotice(res.message);
      } else {
        const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ email, code: resetCode, newPassword }),
        });
        setNotice(res.message);
        setResetSent(false);
        setTab('login');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ token: string; user: UserAccount }>('/api/auth/admin-login', {
        method: 'POST',
        body: JSON.stringify({ passcode: adminPasscode, email: email || undefined, name }),
      });
      setSessionToken(res.token);
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="FoodieBot Account Sign In"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
    >
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#DED4C1] bg-white p-6 text-[#171717] shadow-2xl dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[#171717]/60 hover:bg-[#F5F0E6] dark:text-[#F5F0E6]/60 dark:hover:bg-[#171717]"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="font-display text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
          Welcome to FoodieBot
        </h2>
        <p className="mt-1 text-sm text-[#8B6B15] dark:text-[#D4AF37]">
          Signature Fine Dining &amp; Curated Wellness
        </p>

        {/* Auth Method Tabs */}
        <div className="mt-4 flex flex-wrap gap-1 rounded-xl border border-[#DED4C1] bg-[#F5F0E6] p-1 dark:border-[#2E2E2E] dark:bg-[#171717]">
          {(
            [
              ['login', 'Sign In'],
              ['register', 'Create Account'],
              ['otp', 'Mobile OTP'],
              ['admin', 'Admin'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setError(null);
                setNotice(null);
              }}
              className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === id
                  ? 'bg-[#D4AF37] text-[#171717] shadow-xs'
                  : 'text-[#171717]/70 hover:text-[#171717] dark:text-[#F5F0E6]/70 dark:hover:text-[#F5F0E6]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}
        {notice && (
          <div className="mt-3 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-2 text-xs font-medium text-[#8B6B15] dark:text-[#D4AF37]">
            {notice}
          </div>
        )}

        {/* Google Auth + Quick Preview Accounts */}
        {(tab === 'login' || tab === 'register') && (
          <div className="mt-4 space-y-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleSignIn}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-4 py-2.5 text-sm font-semibold text-[#171717] transition-colors hover:border-[#D4AF37] dark:border-[#2E2E2E] dark:bg-[#171717] dark:text-[#F5F0E6]"
            >
              <Chrome className="h-4 w-4 text-[#D4AF37]" />
              <span>Continue with Google</span>
            </button>

            <div className="rounded-xl border border-[#DED4C1] bg-[#F5F0E6] p-3 dark:border-[#2E2E2E] dark:bg-[#171717]">
              <p className="text-xs font-semibold text-[#171717]/75 dark:text-[#F5F0E6]/75">
                Instant Preview Accounts (One-Click Demo Exploration)
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoRole('customer')}
                  className="rounded-lg border border-[#DED4C1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#171717] transition-colors hover:border-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#171717] dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6] dark:hover:text-[#171717]"
                >
                  Customer
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoRole('seller')}
                  className="rounded-lg border border-[#DED4C1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#171717] transition-colors hover:border-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#171717] dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6] dark:hover:text-[#171717]"
                >
                  Home Chef
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoRole('delivery')}
                  className="rounded-lg border border-[#DED4C1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#171717] transition-colors hover:border-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#171717] dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6] dark:hover:text-[#171717]"
                >
                  Delivery
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'login' && (
          <form onSubmit={handleLoginSubmit} className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#171717]/80 dark:text-[#F5F0E6]/80">
                Email or Mobile Number
              </label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@example.com or +91 98400 00000"
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm focus:border-[#D4AF37] focus:outline-none dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#171717]/80 dark:text-[#F5F0E6]/80">
                Password
              </label>
              <div className="relative mt-1">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 pr-10 text-sm focus:border-[#D4AF37] focus:outline-none dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-2 text-[#171717]/60 hover:text-[#D4AF37] dark:text-[#F5F0E6]/60"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-1.5 text-[#171717]/80 dark:text-[#F5F0E6]/80">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span>Remember me</span>
              </label>
              <button
                type="button"
                onClick={() => setTab('forgot')}
                className="font-medium text-[#8B6B15] underline-offset-2 hover:underline dark:text-[#D4AF37]"
              >
                Forgot password?
              </button>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-2.5 text-sm font-semibold text-[#171717] transition-colors hover:bg-[#e1be4c] disabled:opacity-60"
            >
              <Mail className="h-4 w-4" />
              <span>{loading ? 'Signing in...' : 'Sign In'}</span>
            </button>
            <p className="pt-1 text-center text-xs text-[#171717]/70 dark:text-[#F5F0E6]/70">
              New to FoodieBot?{' '}
              <button
                type="button"
                onClick={() => setTab('register')}
                className="font-semibold text-[#8B6B15] hover:underline dark:text-[#D4AF37]"
              >
                Create Account
              </button>
            </p>
          </form>
        )}

        {tab === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-medium">Account Role</label>
              <select
                value={regRole}
                onChange={(e) => setRegRole(e.target.value as 'customer' | 'seller' | 'delivery')}
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              >
                <option value="customer">Customer (Order Food &amp; FitFuel)</option>
                <option value="seller">Home Chef / Food Seller (Requires FSSAI)</option>
                <option value="delivery">Delivery Partner</option>
              </select>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Priya Karthik"
                  className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">Mobile Number</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98400 00000"
                  className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="priya@example.com"
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium">Password (min 6 chars)</label>
                <div className="relative mt-1">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 pr-9 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-2 text-[#171717]/60 dark:text-[#F5F0E6]/60"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium">Confirm Password</label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
              </div>
            </div>

            {phone.trim().length >= 8 && (
              <div className="flex items-center justify-between rounded-xl bg-[#F5F0E6] px-3 py-2 text-xs dark:bg-[#171717]">
                <span className="text-[#171717]/75 dark:text-[#F5F0E6]/75">
                  Prefer instant mobile OTP signup instead?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setTab('otp');
                    void handleSendOtp();
                  }}
                  className="font-semibold text-[#8B6B15] hover:underline dark:text-[#D4AF37]"
                >
                  Verify via OTP
                </button>
              </div>
            )}

            {regRole === 'seller' && (
              <div className="space-y-2 rounded-xl border border-[#DED4C1] p-3 dark:border-[#2E2E2E]">
                <p className="text-xs font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                  Home Kitchen / Seller Details
                </p>
                <input
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Kitchen / Business Name"
                  className="w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
                <input
                  type="text"
                  required
                  value={fssaiNumber}
                  onChange={(e) => setFssaiNumber(e.target.value)}
                  placeholder="FSSAI Registration / License Number"
                  className="w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
                <input
                  type="text"
                  required
                  value={kitchenAddress}
                  onChange={(e) => setKitchenAddress(e.target.value)}
                  placeholder="Kitchen Street Address"
                  className="w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
              </div>
            )}

            {regRole === 'delivery' && (
              <div className="space-y-2 rounded-xl border border-[#DED4C1] p-3 dark:border-[#2E2E2E]">
                <p className="text-xs font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                  Delivery Partner Vehicle Details
                </p>
                <input
                  type="text"
                  required
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value)}
                  placeholder="Vehicle Type (e.g. EV Scooter)"
                  className="w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={vehicleNumber}
                    onChange={(e) => setVehicleNumber(e.target.value)}
                    placeholder="Vehicle No. (TN-09-...)"
                    className="w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                  />
                  <input
                    type="text"
                    required
                    value={licenseNumber}
                    onChange={(e) => setLicenseNumber(e.target.value)}
                    placeholder="Driving License No."
                    className="w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                  />
                </div>
              </div>
            )}

            <label className="flex items-start gap-2 text-xs text-[#171717]/80 dark:text-[#F5F0E6]/80">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                I agree to FoodieBot&apos;s Terms of Service, Privacy Policy, and verified FSSAI food
                safety standards.
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-2.5 text-sm font-semibold text-[#171717] hover:bg-[#e1be4c] disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{loading ? 'Creating account...' : 'Create FoodieBot Account'}</span>
            </button>
          </form>
        )}

        {tab === 'otp' && (
          <form onSubmit={handleVerifyOtp} className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-medium">Mobile Number</label>
              <div className="mt-1 flex gap-2">
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98401 11223"
                  className="flex-1 rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleSendOtp}
                  className="rounded-xl border border-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#8B6B15] hover:bg-[#D4AF37]/10 dark:text-[#D4AF37]"
                >
                  Send OTP
                </button>
              </div>
            </div>
            {otpSent && (
              <>
                <div>
                  <label className="block text-xs font-medium">Your Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Optional for existing users"
                    className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium">6-Digit OTP</label>
                  <input
                    type="text"
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="482910"
                    className="font-mono-num mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-2.5 text-sm font-semibold text-[#171717] hover:bg-[#e1be4c]"
                >
                  <Smartphone className="h-4 w-4" />
                  <span>Verify &amp; Sign In</span>
                </button>
              </>
            )}
          </form>
        )}

        {tab === 'forgot' && (
          <form onSubmit={handleForgotSubmit} className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-medium">Account Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            {resetSent && (
              <>
                <div>
                  <label className="block text-xs font-medium">Reset Code</label>
                  <input
                    type="text"
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    placeholder="739204"
                    className="font-mono-num mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium">New Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                  />
                </div>
              </>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#D4AF37] px-4 py-2.5 text-sm font-semibold text-[#171717] hover:bg-[#e1be4c]"
            >
              {resetSent ? 'Reset Password' : 'Send Reset Code'}
            </button>
          </form>
        )}

        {tab === 'admin' && (
          <form onSubmit={handleAdminLogin} className="mt-4 space-y-3">
            <div className="rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 p-3 text-xs text-[#171717] dark:text-[#F5F0E6]">
              <div className="flex items-center gap-2 font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                <Shield className="h-4 w-4" />
                <span>
                  {adminClaimed
                    ? 'Private Administrator Sign-In'
                    : 'First-Run Admin Setup — Set Your Admin Passcode'}
                </span>
              </div>
              <p className="mt-1 opacity-80">
                {adminClaimed
                  ? 'Admin accounts are privately provisioned and never created through public registration.'
                  : 'No admin passcode is set yet. Enter a passcode (min 6 chars) to claim the primary Admin Portal.'}
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium">Admin Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@foodiebot.in"
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">
                {adminClaimed ? 'Admin Passcode' : 'Create Admin Passcode'}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={adminPasscode}
                onChange={(e) => setAdminPasscode(e.target.value)}
                placeholder="Enter passcode..."
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#D4AF37] px-4 py-2.5 text-sm font-semibold text-[#171717] hover:bg-[#e1be4c]"
            >
              {adminClaimed ? 'Unlock Admin Console' : 'Claim & Enter Admin Console'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
