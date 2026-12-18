import React, { useEffect, useState } from 'react';
import {
  Award,
  Bell,
  CalendarClock,
  CalendarDays,
  Heart,
  MapPin,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import { apiFetch } from '../lib/firebase';
import type {
  ActivePage,
  Address,
  Product,
  SubscriptionRecord,
  UserAccount,
  UserProfile,
  WeeklyMealPlan,
} from '../types';
import { ProductCard } from './ProductCard';

interface CustomerProfileViewProps {
  user: UserAccount | null;
  profile: UserProfile | null;
  addresses: Address[];
  products: Product[];
  wishlistIds: number[];
  compareList: Product[];
  lang: 'en' | 'ta';
  onOpenAuth: () => void;
  onOpenOnboarding: () => void;
  onNavigate: (page: ActivePage) => void;
  onRefreshAccount: () => void;
  onToggleWishlist: (productId: number) => void;
  onToggleCompare: (p: Product) => void;
  onAddToCart: (p: Product) => void;
  onViewProduct: (p: Product) => void;
  onToast: (msg: string) => void;
}

export const CustomerProfileView: React.FC<CustomerProfileViewProps> = ({
  user,
  profile,
  addresses,
  products,
  wishlistIds,
  compareList,
  lang,
  onOpenAuth,
  onOpenOnboarding,
  onNavigate,
  onRefreshAccount,
  onToggleWishlist,
  onToggleCompare,
  onAddToCart,
  onViewProduct,
  onToast,
}) => {
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [marketingNotifications, setMarketingNotifications] = useState<boolean>(
    user?.marketingNotifications ?? true,
  );
  const [dietaryPreference, setDietaryPreference] = useState(profile?.dietaryPreference ?? 'all');
  const [fitnessGoal, setFitnessGoal] = useState<string>(profile?.fitnessGoal ?? 'general_fitness');
  const [allergies, setAllergies] = useState(profile?.allergies ?? 'None');
  const [dailyCalorieTarget, setDailyCalorieTarget] = useState(
    String(profile?.dailyCalorieTarget ?? 2100),
  );
  const [dailyProteinTarget, setDailyProteinTarget] = useState(
    String(profile?.dailyProteinTarget ?? 110),
  );
  const [saving, setSaving] = useState(false);

  const [label, setLabel] = useState('Home');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('Chennai');
  const [pincode, setPincode] = useState('600004');
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [savedMealPlans, setSavedMealPlans] = useState<WeeklyMealPlan[]>([]);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone ?? '');
      setMarketingNotifications(user.marketingNotifications ?? true);
      void apiFetch<{ subscriptions: SubscriptionRecord[] }>('/api/subscriptions')
        .then((res) => setSubscriptions(res.subscriptions))
        .catch(() => setSubscriptions([]));
      void apiFetch<{ mealPlans: WeeklyMealPlan[] }>('/api/meal-plans')
        .then((res) => setSavedMealPlans(res.mealPlans))
        .catch(() => setSavedMealPlans([]));
    }
  }, [user?.id]);

  useEffect(() => {
    if (profile) {
      setDietaryPreference(profile.dietaryPreference);
      setFitnessGoal(profile.fitnessGoal);
      setAllergies(profile.allergies ?? 'None');
      setDailyCalorieTarget(String(profile.dailyCalorieTarget));
      setDailyProteinTarget(String(profile.dailyProteinTarget));
    }
  }, [profile?.id]);

  const wishlistedProducts = products.filter((p) => wishlistIds.includes(p.id));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name,
          phone,
          marketingNotifications,
          dietaryPreference,
          fitnessGoal,
          allergies,
          dailyCalorieTarget: Number(dailyCalorieTarget),
          dailyProteinTarget: Number(dailyProteinTarget),
        }),
      });
      onToast('Profile & FitFuel goals updated.');
      onRefreshAccount();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/addresses', {
        method: 'POST',
        body: JSON.stringify({ label, street, city, pincode }),
      });
      setStreet('');
      onToast('Delivery address saved.');
      onRefreshAccount();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save address.');
    }
  };

  const handleDeleteAddress = async (id: number) => {
    try {
      await apiFetch(`/api/addresses/${id}`, { method: 'DELETE' });
      onToast('Address removed.');
      onRefreshAccount();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to remove address.');
    }
  };

  if (!user) {
    return (
      <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-[#DED4C1] bg-white p-8 text-center shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]">
          <User className="mx-auto h-10 w-10 text-[#8B6B15] dark:text-[#D4AF37]" />
          <h1 className="font-display mt-3 text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            Your FoodieBot Account &amp; Wishlist
          </h1>
          <p className="mt-2 text-sm text-[#171717]/70 dark:text-[#F5F0E6]/70">
            Sign in to save delivery addresses, sync your nutrition goals, manage meal subscriptions,
            and earn FoodieBot loyalty points.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="mt-5 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-sm font-semibold text-[#171717] hover:bg-[#e1be4c]"
          >
            Sign In / Create Account
          </button>
        </div>

        {wishlistedProducts.length > 0 && (
          <div className="mt-8">
            <h2 className="font-display mb-4 text-xl font-bold text-[#171717] dark:text-[#F5F0E6]">Saved Wishlist Items</h2>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {wishlistedProducts.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  lang={lang}
                  isWishlisted
                  isCompared={compareList.some((c) => c.id === p.id)}
                  onToggleWishlist={onToggleWishlist}
                  onToggleCompare={onToggleCompare}
                  onAddToCart={onAddToCart}
                  onViewDetails={onViewProduct}
                />
              ))}
            </div>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      {/* Loyalty & Referral Header */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[#DED4C1] bg-white p-6 shadow-sm md:grid-cols-3 dark:border-[#2E2E2E] dark:bg-[#202020]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8B6B15] dark:text-[#D4AF37]">
            Account ({user.role})
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            {user.name}
          </h1>
          <p className="text-xs text-[#171717]/70 dark:text-[#F5F0E6]/70">{user.email}</p>
          <button
            type="button"
            onClick={onOpenOnboarding}
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#8B6B15] underline-offset-2 hover:underline dark:text-[#D4AF37]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Customize Preferences (5-Step Wizard)</span>
          </button>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-[#DED4C1]/60 bg-[#F5F0E6]/60 p-4 dark:border-[#2E2E2E] dark:bg-[#171717]">
          <Award className="h-7 w-7 text-[#8B6B15] dark:text-[#D4AF37]" />
          <div>
            <p className="text-xs text-[#171717]/65 dark:text-[#F5F0E6]/65">Loyalty Balance</p>
            <p className="font-mono-num text-xl font-bold text-[#171717] dark:text-[#F5F0E6]">
              {user.loyaltyPoints} pts
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-[#DED4C1]/60 bg-[#F5F0E6]/60 p-4 dark:border-[#2E2E2E] dark:bg-[#171717]">
          <div>
            <p className="text-xs text-[#171717]/65 dark:text-[#F5F0E6]/65">Invite &amp; Earn Code</p>
            <p className="font-mono-num text-lg font-bold text-[#8B6B15] dark:text-[#D4AF37]">
              {user.referralCode}
            </p>
          </div>
          <span className="text-xs font-medium text-[#8B6B15] dark:text-[#D4AF37]">Share for ₹100 credit</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Profile & Fitness Form */}
        <form
          onSubmit={handleSaveProfile}
          className="space-y-4 rounded-2xl border border-[#DED4C1] bg-white p-6 shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]"
        >
          <h2 className="font-display text-xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            Personal &amp; FitFuel Preferences
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Mobile Phone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Dietary Preference</label>
              <select
                value={dietaryPreference}
                onChange={(e) => setDietaryPreference(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              >
                <option value="all">Balanced (Veg &amp; Non-Veg)</option>
                <option value="veg">Pure Vegetarian</option>
                <option value="vegan">Vegan</option>
                <option value="high_protein">High-Protein Fitness</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold">Fitness Goal</label>
              <select
                value={fitnessGoal}
                onChange={(e) => setFitnessGoal(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              >
                <option value="muscle_gain">Muscle Gain</option>
                <option value="weight_management">Weight Management</option>
                <option value="general_fitness">General Wellness</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold">Daily Calorie Target (kcal)</label>
              <input
                type="number"
                value={dailyCalorieTarget}
                onChange={(e) => setDailyCalorieTarget(e.target.value)}
                className="font-mono-num mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Daily Protein Target (g)</label>
              <input
                type="number"
                value={dailyProteinTarget}
                onChange={(e) => setDailyProteinTarget(e.target.value)}
                className="font-mono-num mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold">Food Allergies / Exclusions</label>
              <input
                type="text"
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                placeholder="e.g., Peanuts, Dairy, None"
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3.5 py-2.5 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]">
            <input
              type="checkbox"
              checked={marketingNotifications}
              onChange={(e) => setMarketingNotifications(e.target.checked)}
            />
            <Bell className="h-3.5 w-3.5 text-[#8B6B15] dark:text-[#D4AF37]" />
            <span>
              Receive promotional offers &amp; local surplus food alerts (order updates always stay on)
            </span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#D4AF37] px-5 py-2 text-sm font-semibold text-[#171717] hover:bg-[#e1be4c]"
          >
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </form>

        {/* Saved Addresses */}
        <div className="space-y-4 rounded-2xl border border-[#DED4C1] bg-white p-6 shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]">
          <h2 className="font-display flex items-center gap-2 text-xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            <MapPin className="h-5 w-5 text-[#8B6B15] dark:text-[#D4AF37]" />
            <span>Saved Delivery Addresses</span>
          </h2>
          <div className="space-y-2">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className="flex items-center justify-between rounded-xl border border-[#DED4C1] px-3.5 py-2.5 text-xs dark:border-[#2E2E2E]"
              >
                <div>
                  <span className="font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                    {addr.label}:
                  </span>{' '}
                  {addr.street}, {addr.city} - {addr.pincode}
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteAddress(addr.id)}
                  aria-label="Delete address"
                  className="text-red-500 hover:text-red-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddAddress} className="grid grid-cols-1 gap-2 pt-2 sm:grid-cols-3">
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Label (Home/Work)"
              className="rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-2.5 py-2 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]"
            />
            <input
              type="text"
              required
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              placeholder="Street & Door No."
              className="rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-2.5 py-2 text-xs sm:col-span-2 dark:border-[#2E2E2E] dark:bg-[#171717]"
            />
            <input
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City"
              className="rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-2.5 py-2 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]"
            />
            <input
              type="text"
              required
              value={pincode}
              onChange={(e) => setPincode(e.target.value)}
              placeholder="Pincode"
              className="rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-2.5 py-2 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c]"
            >
              Add Address
            </button>
          </form>
        </div>
      </div>

      {/* Meal Subscriptions & Saved Weekly Meal Plans */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#DED4C1] bg-white p-6 shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]">
          <div className="flex items-center justify-between">
            <h2 className="font-display flex items-center gap-2 text-xl font-bold text-[#171717] dark:text-[#F5F0E6]">
              <CalendarClock className="h-5 w-5 text-[#8B6B15] dark:text-[#D4AF37]" />
              <span>Meal Subscriptions ({subscriptions.length})</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('subscriptions')}
              className="text-xs font-semibold text-[#8B6B15] hover:underline dark:text-[#D4AF37]"
            >
              Manage Plans →
            </button>
          </div>
          {subscriptions.length === 0 ? (
            <p className="mt-3 text-xs text-[#171717]/70 dark:text-[#F5F0E6]/70">
              No meal subscriptions yet. Start a weekly or monthly home-chef tiffin anytime.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {subscriptions.slice(0, 3).map((sub) => (
                <div
                  key={sub.id}
                  className="flex items-center justify-between rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 p-3.5 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]"
                >
                  <div>
                    <p className="font-bold text-[#171717] dark:text-[#F5F0E6]">{sub.planName}</p>
                    <p className="font-mono-num mt-0.5">
                      ₹{sub.price} / {sub.cadence} · {sub.mealsPerDay} meals/day
                    </p>
                  </div>
                  <span className="font-semibold uppercase text-[#8B6B15] dark:text-[#D4AF37]">{sub.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#DED4C1] bg-white p-6 shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]">
          <div className="flex items-center justify-between">
            <h2 className="font-display flex items-center gap-2 text-xl font-bold text-[#171717] dark:text-[#F5F0E6]">
              <CalendarDays className="h-5 w-5 text-[#8B6B15] dark:text-[#D4AF37]" />
              <span>Saved Weekly Meal Plans ({savedMealPlans.length})</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('meal-planner')}
              className="text-xs font-semibold text-[#8B6B15] hover:underline dark:text-[#D4AF37]"
            >
              Open Planner →
            </button>
          </div>
          {savedMealPlans.length === 0 ? (
            <p className="mt-3 text-xs text-[#171717]/70 dark:text-[#F5F0E6]/70">
              Generate a personalized Monday–Sunday meal plan with AI and save it here.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {savedMealPlans.slice(0, 3).map((plan) => (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => onNavigate('meal-planner')}
                  className="flex w-full items-center justify-between rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 p-3.5 text-left text-xs hover:border-[#D4AF37] dark:border-[#2E2E2E] dark:bg-[#171717]"
                >
                  <div>
                    <p className="font-bold text-[#171717] dark:text-[#F5F0E6]">{plan.title}</p>
                    <p className="font-mono-num mt-0.5">
                      {plan.mealsPerDay} meals/day · Est. ₹{plan.estimatedWeeklyCost}/wk
                    </p>
                  </div>
                  <span className="font-semibold text-[#8B6B15] dark:text-[#D4AF37]">View →</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Wishlist */}
      <div>
        <h2 className="font-display mb-4 flex items-center gap-2 text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
          <Heart className="h-5 w-5 text-[#8B6B15] dark:text-[#D4AF37]" />
          <span>Saved Wishlist Dishes ({wishlistedProducts.length})</span>
        </h2>
        {wishlistedProducts.length === 0 ? (
          <p className="text-sm text-[#171717]/65 dark:text-[#F5F0E6]/65">
            Tap the heart icon on any dish card to bookmark favorites here.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {wishlistedProducts.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                lang={lang}
                isWishlisted
                isCompared={compareList.some((c) => c.id === p.id)}
                onToggleWishlist={onToggleWishlist}
                onToggleCompare={onToggleCompare}
                onAddToCart={onAddToCart}
                onViewDetails={onViewProduct}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
