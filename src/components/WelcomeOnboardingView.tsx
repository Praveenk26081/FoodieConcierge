import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChefHat,
  Chrome,
  Compass,
  Mail,
  MapPin,
  Smartphone,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import { apiFetch, setSessionToken } from '../lib/firebase';
import type { UserAccount } from '../types';

interface WelcomeScreenProps {
  onLogin: () => void;
  onCreateAccount: () => void;
  onGoogle: () => void;
  onEmail: () => void;
  onMobile: () => void;
  onExploreGuest: () => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  onLogin,
  onCreateAccount,
  onGoogle,
  onEmail,
  onMobile,
  onExploreGuest,
}) => {
  return (
    <section className="min-h-screen bg-[#F5F0E6] text-[#171717] dark:bg-[#171717] dark:text-[#F5F0E6]">
      <div className="mx-auto grid min-h-screen max-w-7xl grid-cols-1 items-center gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-6">
          <div>
            <span className="font-display text-3xl font-bold tracking-tight text-[#171717] dark:text-[#D4AF37]">
              FoodieBot
            </span>
            <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-[#8B6B15] dark:text-[#D4AF37]/80">
              Luxury Dining · Artisan Kitchens · AI Ordering
            </p>
          </div>

          <h1 className="font-display text-balance text-4xl font-bold leading-tight text-[#171717] sm:text-5xl dark:text-[#F5F0E6]">
            Elevated Gastronomy, Home Kitchens &amp; Intelligent Dining in One Place.
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-[#57534E] dark:text-[#B8B2A6]">
            Order signature plates from FSSAI-verified kitchens, converse with our AI Voice Chef,
            plan bespoke weekly menus, or share group dining tables with effortless billing.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={onLogin}
              className="flex items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-3.5 text-sm font-semibold text-[#171717] transition-colors hover:bg-[#e1be4c]"
            >
              <span>Login</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onCreateAccount}
              className="flex items-center justify-center gap-2 rounded-xl border border-[#DED4C1] bg-white px-5 py-3.5 text-sm font-semibold text-[#171717] transition-colors hover:border-[#D4AF37] dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]"
            >
              <span>Create Account</span>
            </button>
          </div>

          <div className="space-y-2.5 rounded-2xl border border-[#DED4C1] bg-white p-4 dark:border-[#2E2E2E] dark:bg-[#202020]">
            <p className="text-xs font-semibold text-[#57534E] dark:text-[#A8A29E]">
              Quick Access Options
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={onGoogle}
                className="flex items-center justify-center gap-2 rounded-lg border border-[#DED4C1] px-3 py-2.5 text-xs font-semibold text-[#171717] hover:border-[#D4AF37] dark:border-[#2E2E2E] dark:text-[#F5F0E6] dark:hover:bg-[#171717]"
              >
                <Chrome className="h-4 w-4 text-[#D4AF37]" />
                <span>Continue with Google</span>
              </button>
              <button
                type="button"
                onClick={onEmail}
                className="flex items-center justify-center gap-2 rounded-lg border border-[#DED4C1] px-3 py-2.5 text-xs font-semibold text-[#171717] hover:border-[#D4AF37] dark:border-[#2E2E2E] dark:text-[#F5F0E6] dark:hover:bg-[#171717]"
              >
                <Mail className="h-4 w-4 text-[#D4AF37]" />
                <span>Continue with Email</span>
              </button>
              <button
                type="button"
                onClick={onMobile}
                className="flex items-center justify-center gap-2 rounded-lg border border-[#DED4C1] px-3 py-2.5 text-xs font-semibold text-[#171717] hover:border-[#D4AF37] dark:border-[#2E2E2E] dark:text-[#F5F0E6] dark:hover:bg-[#171717]"
              >
                <Smartphone className="h-4 w-4 text-[#D4AF37]" />
                <span>Continue with Mobile</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <button
              type="button"
              onClick={onExploreGuest}
              className="flex items-center gap-2 text-sm font-semibold text-[#8B6B15] underline-offset-4 hover:underline dark:text-[#D4AF37]"
            >
              <Compass className="h-4 w-4" />
              <span>Explore as Guest (Browse menu &amp; AI tools without signing in)</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-3xl border border-[#DED4C1] bg-white shadow-xl dark:border-[#2E2E2E] dark:bg-[#202020]">
            <img
              src="/src/assets/images/hero_luxury_restaurant_1797582057471.jpg"
              alt="FoodieBot luxury fine-dining table spread with plated dishes and candlelight"
              referrerPolicy="no-referrer"
              className="h-80 w-full object-cover sm:h-[460px]"
            />
            <div className="grid grid-cols-3 divide-x divide-[#DED4C1] px-4 py-4 text-center text-xs dark:divide-[#2E2E2E]">
              <div>
                <p className="font-mono-num font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                  100% FSSAI
                </p>
                <p className="mt-0.5 text-[#57534E] dark:text-[#A8A29E]">Verified Kitchens</p>
              </div>
              <div>
                <p className="font-mono-num font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                  AI Voice Chef
                </p>
                <p className="mt-0.5 text-[#57534E] dark:text-[#A8A29E]">Photo &amp; Meal Plans</p>
              </div>
              <div>
                <p className="font-mono-num font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                  Tax Invoice
                </p>
                <p className="mt-0.5 text-[#57534E] dark:text-[#A8A29E]">Instant Billing Desk</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

interface OnboardingWizardModalProps {
  open: boolean;
  user: UserAccount | null;
  onClose: () => void;
  onCompleted: (updatedUser: UserAccount) => void;
  onToast: (msg: string) => void;
}

const FOOD_PREFS = [
  { id: 'veg', label: 'Vegetarian' },
  { id: 'non_veg', label: 'Non-vegetarian' },
  { id: 'vegan', label: 'Vegan' },
  { id: 'healthy', label: 'Healthy food' },
  { id: 'high_protein', label: 'Protein-rich meals' },
  { id: 'all', label: 'No preference' },
];

const INTEREST_OPTIONS = [
  'Homemade food',
  'Restaurants',
  'Salads',
  'Fruits',
  'Gym nutrition',
  'Meal subscriptions',
];

export const OnboardingWizardModal: React.FC<OnboardingWizardModalProps> = ({
  open,
  user,
  onClose,
  onCompleted,
  onToast,
}) => {
  const [step, setStep] = useState(1);
  const [accountType, setAccountType] = useState<'customer' | 'seller' | 'delivery'>(
    user?.role === 'seller' || user?.role === 'delivery' ? user.role : 'customer',
  );
  const [dietaryPreference, setDietaryPreference] = useState('veg');
  const [interests, setInterests] = useState<string[]>(['Homemade food', 'Salads']);
  const [city, setCity] = useState('Chennai');
  const [street, setStreet] = useState('');
  const [pincode, setPincode] = useState('600086');
  const [fullName, setFullName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [allergies, setAllergies] = useState('None');
  const [fitnessGoal, setFitnessGoal] = useState<'general_fitness' | 'muscle_gain' | 'weight_management'>('general_fitness');
  const [marketingNotifications, setMarketingNotifications] = useState(true);
  const [businessName, setBusinessName] = useState('');
  const [fssaiNumber, setFssaiNumber] = useState('');
  const [cuisineSpecialty, setCuisineSpecialty] = useState('South Indian Homestyle');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open || !user) return null;

  const toggleInterest = (item: string) => {
    setInterests((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item],
    );
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      const res = await apiFetch<{ token: string; user: UserAccount }>(
        '/api/profile/onboarding',
        {
          method: 'POST',
          body: JSON.stringify({
            accountType,
            dietaryPreference,
            interests,
            city,
            street: street || 'Cathedral Road, Gopalapuram',
            pincode,
            name: fullName || user.name,
            phone,
            allergies,
            fitnessGoal,
            marketingNotifications,
            sellerDetails:
              accountType === 'seller'
                ? { businessName, fssaiNumber, cuisineSpecialty, sellerType: 'home_chef' }
                : undefined,
            deliveryDetails:
              accountType === 'delivery'
                ? { vehicleType: 'EV Scooter', vehicleNumber, licenseNumber: 'TN-DL-PENDING' }
                : undefined,
          }),
        },
      );
      if (res.token) setSessionToken(res.token);
      onToast('Onboarding complete! Welcome to FoodieBot.');
      onCompleted(res.user);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save onboarding steps.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="FoodieBot 5-Step Onboarding"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
    >
      <div className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#DED4C1] bg-white p-6 text-[#171717] shadow-2xl dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Skip onboarding for now"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[#171717]/60 hover:bg-[#F5F0E6] dark:text-[#F5F0E6]/60 dark:hover:bg-[#171717]"
        >
          <X className="h-5 w-5" />
        </button>

        <p className="font-mono-num text-xs font-semibold uppercase tracking-wider text-[#8B6B15] dark:text-[#D4AF37]">
          Step {step} of 5 · Personalize FoodieBot
        </p>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#DED4C1] dark:bg-[#171717]">
          <div
            className="h-full bg-[#D4AF37] transition-all"
            style={{ width: `${(step / 5) * 100}%` }}
          />
        </div>

        {/* Step 1: Account Type (never Admin) */}
        {step === 1 && (
          <div className="mt-5 space-y-3">
            <h2 className="font-display text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
              Select your account type
            </h2>
            <p className="text-sm text-[#171717]/70 dark:text-[#F5F0E6]/70">
              Choose how you plan to use FoodieBot today.
            </p>
            <div className="grid grid-cols-1 gap-3 pt-2">
              {(
                [
                  {
                    id: 'customer',
                    title: 'Customer',
                    desc: 'Order homemade meals, restaurant dishes, FitFuel plans, and surplus deals.',
                    icon: UserCheck,
                  },
                  {
                    id: 'seller',
                    title: 'Home Chef / Seller',
                    desc: 'Sell homemade food or fresh produce with FSSAI compliance & payout tracking.',
                    icon: ChefHat,
                  },
                  {
                    id: 'delivery',
                    title: 'Delivery Partner',
                    desc: 'Accept neighborhood deliveries and track route payouts.',
                    icon: Truck,
                  },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                const active = accountType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAccountType(opt.id)}
                    className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                      active
                        ? 'border-[#D4AF37] bg-[#F5F0E6] dark:bg-[#171717]'
                        : 'border-[#DED4C1] hover:bg-[#F5F0E6]/60 dark:border-[#2E2E2E] dark:hover:bg-[#171717]/70'
                    }`}
                  >
                    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[#8B6B15] dark:text-[#D4AF37]" />
                    <div className="flex-1">
                      <p className="text-sm font-bold text-[#171717] dark:text-[#F5F0E6]">
                        {opt.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[#171717]/70 dark:text-[#F5F0E6]/70">
                        {opt.desc}
                      </p>
                    </div>
                    {active && <Check className="h-5 w-5 text-[#8B6B15] dark:text-[#D4AF37]" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 2: Food Preferences */}
        {step === 2 && (
          <div className="mt-5 space-y-3">
            <h2 className="font-display text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
              Select your food preferences
            </h2>
            <p className="text-sm text-[#171717]/70 dark:text-[#F5F0E6]/70">
              We tailor home-chef recommendations and AI meal plans to your diet.
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              {FOOD_PREFS.map((pref) => (
                <button
                  key={pref.id}
                  type="button"
                  onClick={() => setDietaryPreference(pref.id)}
                  className={`rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors ${
                    dietaryPreference === pref.id
                      ? 'border-[#D4AF37] bg-[#D4AF37] text-[#171717]'
                      : 'border-[#DED4C1] bg-[#F5F0E6]/60 text-[#171717] dark:border-[#2E2E2E] dark:bg-[#171717] dark:text-[#F5F0E6]'
                  }`}
                >
                  {pref.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 3: Interests */}
        {step === 3 && (
          <div className="mt-5 space-y-3">
            <h2 className="font-display text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
              What are you most interested in?
            </h2>
            <p className="text-sm text-[#171717]/70 dark:text-[#F5F0E6]/70">
              Choose one or more categories for your personalized dining homepage.
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              {INTEREST_OPTIONS.map((item) => {
                const selected = interests.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleInterest(item)}
                    className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors ${
                      selected
                        ? 'border-[#D4AF37] bg-[#D4AF37] text-[#171717]'
                        : 'border-[#DED4C1] bg-[#F5F0E6]/60 text-[#171717] dark:border-[#2E2E2E] dark:bg-[#171717] dark:text-[#F5F0E6]'
                    }`}
                  >
                    <span>{item}</span>
                    {selected && <Check className="h-4 w-4" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 4: Delivery Location */}
        {step === 4 && (
          <div className="mt-5 space-y-3">
            <h2 className="font-display flex items-center gap-2 text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
              <MapPin className="h-5 w-5 text-[#D4AF37]" />
              <span>Add your delivery location</span>
            </h2>
            <div className="space-y-3 pt-1">
              <div>
                <label className="text-xs font-semibold">City / Hub</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Street &amp; Landmark</label>
                <input
                  type="text"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="42 Cathedral Road, Gopalapuram"
                  className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Pincode</label>
                <input
                  type="text"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  className="font-mono-num mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
              </div>
            </div>
          </div>
        )}

        {/* Step 5: Complete Profile */}
        {step === 5 && (
          <div className="mt-5 space-y-3">
            <h2 className="font-display text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
              Complete your profile
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Mobile Number</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98400 00000"
                  className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Allergies (if any)</label>
                <input
                  type="text"
                  value={allergies}
                  onChange={(e) => setAllergies(e.target.value)}
                  placeholder="e.g., Peanuts, Dairy, None"
                  className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Fitness Focus</label>
                <select
                  value={fitnessGoal}
                  onChange={(e) =>
                    setFitnessGoal(
                      e.target.value as 'general_fitness' | 'muscle_gain' | 'weight_management',
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                >
                  <option value="general_fitness">General Wellness</option>
                  <option value="muscle_gain">Muscle Gain &amp; High Protein</option>
                  <option value="weight_management">Weight Management</option>
                </select>
              </div>
            </div>

            {accountType === 'seller' && (
              <div className="space-y-2 rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 p-3 dark:border-[#2E2E2E] dark:bg-[#171717]">
                <p className="text-xs font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                  Home Kitchen Details (Pending FSSAI Verification)
                </p>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Kitchen Name"
                  className="w-full rounded-xl border border-[#DED4C1] bg-white px-3 py-1.5 text-sm dark:border-[#2E2E2E] dark:bg-[#202020]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={fssaiNumber}
                    onChange={(e) => setFssaiNumber(e.target.value)}
                    placeholder="FSSAI Number"
                    className="w-full rounded-xl border border-[#DED4C1] bg-white px-3 py-1.5 text-sm dark:border-[#2E2E2E] dark:bg-[#202020]"
                  />
                  <input
                    type="text"
                    value={cuisineSpecialty}
                    onChange={(e) => setCuisineSpecialty(e.target.value)}
                    placeholder="Specialty Cuisine"
                    className="w-full rounded-xl border border-[#DED4C1] bg-white px-3 py-1.5 text-sm dark:border-[#2E2E2E] dark:bg-[#202020]"
                  />
                </div>
              </div>
            )}

            {accountType === 'delivery' && (
              <div className="space-y-2 rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 p-3 dark:border-[#2E2E2E] dark:bg-[#171717]">
                <p className="text-xs font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                  Delivery Vehicle Info
                </p>
                <input
                  type="text"
                  value={vehicleNumber}
                  onChange={(e) => setVehicleNumber(e.target.value)}
                  placeholder="Vehicle Registration (e.g., TN-09-EV-1122)"
                  className="w-full rounded-xl border border-[#DED4C1] bg-white px-3 py-1.5 text-sm dark:border-[#2E2E2E] dark:bg-[#202020]"
                />
              </div>
            )}

            <label className="flex items-center gap-2 pt-1 text-xs">
              <input
                type="checkbox"
                checked={marketingNotifications}
                onChange={(e) => setMarketingNotifications(e.target.checked)}
              />
              <span>Send me surplus-saver alerts &amp; personalized weekly offer notifications</span>
            </label>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-[#DED4C1] pt-4 dark:border-[#2E2E2E]">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="rounded-xl border border-[#DED4C1] px-4 py-2 text-xs font-semibold text-[#171717] disabled:opacity-40 dark:border-[#2E2E2E] dark:text-[#F5F0E6]"
          >
            Back
          </button>

          {step < 5 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(5, s + 1))}
              className="rounded-xl bg-[#D4AF37] px-5 py-2 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c]"
            >
              Continue →
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleFinish()}
              className="rounded-xl bg-[#D4AF37] px-5 py-2 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c] disabled:opacity-60"
            >
              {saving ? 'Saving Setup...' : 'Finish & Enter FoodieBot'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
