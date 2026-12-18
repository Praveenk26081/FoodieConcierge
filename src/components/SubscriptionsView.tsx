import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, PauseCircle, PlayCircle, Receipt, XCircle } from 'lucide-react';
import { apiFetch } from '../lib/firebase';
import type { Seller, SubscriptionRecord, UserAccount } from '../types';

interface SubscriptionsViewProps {
  user: UserAccount | null;
  sellers: Seller[];
  onRequireAuth: () => void;
  onToast: (msg: string) => void;
}

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MEAL_SLOTS = [
  { id: 'breakfast', label: 'Breakfast (8:00 AM)' },
  { id: 'lunch', label: 'Lunch (12:45 PM)' },
  { id: 'dinner', label: 'Dinner (7:45 PM)' },
];

export const SubscriptionsView: React.FC<SubscriptionsViewProps> = ({
  user,
  sellers,
  onRequireAuth,
  onToast,
}) => {
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [loading, setLoading] = useState(false);

  // Builder state
  const recurringChefs = sellers.filter((s) => s.supportsRecurringMeals !== false);
  const [cadence, setCadence] = useState<'weekly' | 'monthly'>('monthly');
  const [dietaryType, setDietaryType] = useState<'veg' | 'nonveg' | 'both'>('veg');
  const [selectedMeals, setSelectedMeals] = useState<string[]>(['lunch', 'dinner']);
  const [selectedDays, setSelectedDays] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  const [selectedChefId, setSelectedChefId] = useState<number>(
    recurringChefs[0]?.id ?? sellers[0]?.id ?? 1,
  );
  const [startDate, setStartDate] = useState<string>(
    new Date(Date.now() + 86400000).toISOString().slice(0, 10),
  );
  const [submitting, setSubmitting] = useState(false);

  const loadSubscriptions = async () => {
    if (!user) {
      setSubscriptions([]);
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ subscriptions: SubscriptionRecord[] }>('/api/subscriptions');
      setSubscriptions(res.subscriptions);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load subscriptions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSubscriptions();
  }, [user?.id]);

  const toggleMeal = (id: string) => {
    setSelectedMeals((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id],
    );
  };

  const toggleDay = (d: string) => {
    setSelectedDays((prev) =>
      prev.includes(d) ? (prev.length > 1 ? prev.filter((x) => x !== d) : prev) : [...prev, d],
    );
  };

  const perMealCost = dietaryType === 'veg' ? 115 : dietaryType === 'nonveg' ? 155 : 135;
  const weeksMultiplier = cadence === 'monthly' ? 4 : 1;
  const monthlyDiscount = cadence === 'monthly' ? 0.9 : 1;
  const computedPrice = Math.round(
    perMealCost * selectedMeals.length * selectedDays.length * weeksMultiplier * monthlyDiscount,
  );

  const chosenChef = recurringChefs.find((s) => s.id === selectedChefId) ?? sellers[0];

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setSubmitting(true);
    try {
      const planName = `${chosenChef?.businessName ?? 'Home Chef'} · ${
        cadence === 'monthly' ? 'Monthly' : 'Weekly'
      } ${dietaryType.toUpperCase()} Tiffin`;
      await apiFetch('/api/subscriptions', {
        method: 'POST',
        body: JSON.stringify({
          planName,
          sellerId: selectedChefId,
          cadence,
          dietaryType,
          mealTypes: selectedMeals,
          deliveryDays: selectedDays,
          mealsPerDay: selectedMeals.length,
          price: computedPrice,
          startDate,
        }),
      });
      onToast('Meal subscription activated!');
      await loadSubscriptions();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to create subscription.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusUpdate = async (
    id: number,
    status: 'active' | 'paused' | 'cancelled',
  ) => {
    try {
      await apiFetch(`/api/subscriptions/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      onToast(`Subscription ${status}.`);
      await loadSubscriptions();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update subscription.');
    }
  };

  return (
    <section className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      <div className="rounded-2xl border border-[#DED4C1] bg-white p-6 text-[#171717] sm:p-8 dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#8B6B15] dark:text-[#D4AF37]">
          Recurring Home Chef &amp; FitFuel Plans
        </p>
        <h1 className="font-display mt-1 text-3xl font-bold text-[#171717] dark:text-[#F5F0E6]">
          Monthly &amp; Weekly Meal Subscriptions
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#171717]/75 dark:text-[#F5F0E6]/75">
          Subscribe to daily breakfast, lunch, or dinner cooked fresh by your preferred local chef.
          Pause, resume, or customize delivery days anytime with zero cancellation penalty.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Subscription Builder */}
        <form
          onSubmit={handleSubscribe}
          className="space-y-4 rounded-2xl border border-[#DED4C1] bg-white p-6 text-[#171717] lg:col-span-5 dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]"
        >
          <h2 className="font-display text-xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            Customize Your Meal Plan
          </h2>

          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['weekly', 'Weekly Plan'],
                ['monthly', 'Monthly (10% Off)'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setCadence(val)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                  cadence === val
                    ? 'border-[#D4AF37] bg-[#D4AF37] text-[#171717]'
                    : 'border-[#DED4C1] bg-[#F5F0E6]/60 dark:border-[#2E2E2E] dark:bg-[#171717]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div>
            <label className="text-xs font-semibold">Preferred Home Chef / Kitchen</label>
            <select
              value={selectedChefId}
              onChange={(e) => setSelectedChefId(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
            >
              {recurringChefs.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.businessName} · {s.cuisineSpecialty || s.city}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold">Meal Slots Included</label>
            <div className="mt-1.5 space-y-1.5">
              {MEAL_SLOTS.map((slot) => (
                <label
                  key={slot.id}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-[#DED4C1] px-3 py-2 text-xs dark:border-[#2E2E2E]"
                >
                  <span>{slot.label}</span>
                  <input
                    type="checkbox"
                    checked={selectedMeals.includes(slot.id)}
                    onChange={() => toggleMeal(slot.id)}
                    className="accent-[#D4AF37]"
                  />
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold">Dietary Preference</label>
            <div className="mt-1 grid grid-cols-3 gap-2">
              {(
                [
                  ['veg', 'Pure Veg'],
                  ['nonveg', 'Non-Veg'],
                  ['both', 'Balanced'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setDietaryType(val)}
                  className={`rounded-xl border px-2 py-2 text-xs font-semibold ${
                    dietaryType === val
                      ? 'border-[#D4AF37] bg-[#D4AF37] text-[#171717]'
                      : 'border-[#DED4C1] bg-[#F5F0E6]/60 dark:border-[#2E2E2E] dark:bg-[#171717]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold">Delivery Days</label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {WEEK_DAYS.map((day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(day)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                    selectedDays.includes(day)
                      ? 'bg-[#D4AF37] text-[#171717]'
                      : 'border border-[#DED4C1] bg-[#F5F0E6]/60 text-[#171717]/70 dark:border-[#2E2E2E] dark:bg-[#171717] dark:text-[#F5F0E6]/70'
                  }`}
                >
                  {day}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="font-mono-num mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
            />
          </div>

          <div className="rounded-xl border border-[#DED4C1] bg-[#F5F0E6] p-4 dark:border-[#2E2E2E] dark:bg-[#171717]">
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-[#171717]/70 dark:text-[#F5F0E6]/70">
                Total {cadence === 'monthly' ? 'Monthly' : 'Weekly'} Plan Price
              </span>
              <span className="font-mono-num text-2xl font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                ₹{computedPrice}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[#171717]/60 dark:text-[#F5F0E6]/60">
              {selectedMeals.length} meals/day · {selectedDays.length} days/week · Pause anytime
            </p>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#D4AF37] py-3 text-sm font-semibold text-[#171717] hover:bg-[#e1be4c] disabled:opacity-60"
          >
            {submitting
              ? 'Activating Subscription...'
              : user
              ? `Activate Subscription · ₹${computedPrice}`
              : 'Sign In to Subscribe'}
          </button>
        </form>

        {/* Active & Upcoming Subscriptions */}
        <div className="space-y-4 lg:col-span-7">
          <h2 className="font-display text-xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            Your Subscriptions &amp; Upcoming Deliveries
          </h2>

          {!user ? (
            <div className="rounded-2xl border border-[#DED4C1] bg-white p-8 text-center dark:border-[#2E2E2E] dark:bg-[#202020]">
              <Calendar className="mx-auto h-9 w-9 text-[#D4AF37]" />
              <p className="mt-3 text-sm font-medium">
                Sign in to manage active meal plans, pause dates, and view billing receipts.
              </p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="mt-4 rounded-xl bg-[#D4AF37] px-5 py-2 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c]"
              >
                Sign In Now
              </button>
            </div>
          ) : loading ? (
            <div className="h-40 animate-pulse rounded-2xl bg-[#DED4C1]/50 dark:bg-[#202020]" />
          ) : subscriptions.length === 0 ? (
            <div className="rounded-2xl border border-[#DED4C1] bg-white p-8 text-center text-sm text-[#171717]/70 dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]/70">
              No active meal subscriptions yet. Customize a weekly or monthly plan on the left!
            </div>
          ) : (
            <div className="space-y-4">
              {subscriptions.map((sub) => (
                <div
                  key={sub.id}
                  className="rounded-2xl border border-[#DED4C1] bg-white p-5 dark:border-[#2E2E2E] dark:bg-[#202020]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-lg font-bold text-[#171717] dark:text-[#F5F0E6]">
                          {sub.planName}
                        </h3>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold uppercase ${
                            sub.status === 'active'
                              ? 'bg-[#D4AF37]/20 text-[#8B6B15] dark:text-[#D4AF37]'
                              : sub.status === 'paused'
                              ? 'bg-[#171717]/10 text-[#171717] dark:bg-white/10 dark:text-[#F5F0E6]'
                              : 'bg-red-500/15 text-red-700 dark:text-red-300'
                          }`}
                        >
                          {sub.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#171717]/70 dark:text-[#F5F0E6]/70">
                        {sub.sellerName || 'Verified FoodieBot Kitchen'} ·{' '}
                        {(sub.mealTypes || ['lunch', 'dinner']).join(', ')} ·{' '}
                        {(sub.deliveryDays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']).join(', ')}
                      </p>
                      <p className="font-mono-num mt-1 text-xs font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                        ₹{sub.price} / {sub.cadence} · Starts {sub.startDate}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {sub.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => void handleStatusUpdate(sub.id, 'paused')}
                          className="flex items-center gap-1 rounded-xl border border-[#DED4C1] px-3 py-1.5 text-xs font-semibold hover:border-[#D4AF37] dark:border-[#2E2E2E]"
                        >
                          <PauseCircle className="h-3.5 w-3.5 text-[#D4AF37]" />
                          <span>Pause</span>
                        </button>
                      )}
                      {sub.status === 'paused' && (
                        <button
                          type="button"
                          onClick={() => void handleStatusUpdate(sub.id, 'active')}
                          className="flex items-center gap-1 rounded-xl bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#171717]"
                        >
                          <PlayCircle className="h-3.5 w-3.5" />
                          <span>Resume</span>
                        </button>
                      )}
                      {sub.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => void handleStatusUpdate(sub.id, 'cancelled')}
                          className="flex items-center gap-1 rounded-xl border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:text-red-300"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Cancel</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Upcoming Meals Preview & Payment History */}
                  <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#DED4C1]/70 pt-3 sm:grid-cols-2 dark:border-[#2E2E2E]">
                    <div>
                      <p className="flex items-center gap-1 text-[11px] font-semibold uppercase text-[#171717]/60 dark:text-[#F5F0E6]/60">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#D4AF37]" />
                        <span>Upcoming Deliveries</span>
                      </p>
                      <p className="mt-1 text-xs text-[#171717]/80 dark:text-[#F5F0E6]/80">
                        {sub.status === 'active'
                          ? `Next dispatch: ${sub.nextDeliveryDate || sub.startDate} (${(
                              sub.mealTypes || ['lunch']
                            ).join(' + ')})`
                          : `Deliveries currently ${sub.status}.`}
                      </p>
                    </div>
                    <div>
                      <p className="flex items-center gap-1 text-[11px] font-semibold uppercase text-[#171717]/60 dark:text-[#F5F0E6]/60">
                        <Receipt className="h-3.5 w-3.5 text-[#D4AF37]" />
                        <span>Recent Payment History</span>
                      </p>
                      {(sub.paymentHistory && sub.paymentHistory.length > 0
                        ? sub.paymentHistory
                        : [{ date: sub.startDate, amount: sub.price, status: 'paid', reference: `SUB-${sub.id}` }]
                      ).map((pay, idx) => (
                        <p
                          key={idx}
                          className="font-mono-num mt-1 text-xs text-[#171717]/80 dark:text-[#F5F0E6]/80"
                        >
                          {pay.date} · ₹{pay.amount} ({pay.status.toUpperCase()}) · {pay.reference}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
