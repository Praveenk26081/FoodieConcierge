import React, { useMemo, useState } from 'react';
import { Activity, CheckCircle2, Dumbbell, Flame, ShieldAlert } from 'lucide-react';
import { apiFetch } from '../lib/firebase';
import type { Product, UserAccount } from '../types';
import { calculateFitnessMetrics } from '../utils/marketplace';
import { ProductCard } from './ProductCard';

interface FitFuelViewProps {
  products: Product[];
  lang: 'en' | 'ta';
  user: UserAccount | null;
  wishlistIds: number[];
  compareList: Product[];
  onToggleWishlist: (id: number) => void;
  onToggleCompare: (p: Product) => void;
  onAddToCart: (p: Product) => void;
  onViewProduct: (p: Product) => void;
  onRequireAuth: () => void;
  onToast: (msg: string) => void;
}

const MEAL_PLANS = [
  {
    id: 'weekly_muscle',
    name: 'FitFuel Muscle Gain Weekly Pack',
    cadence: 'weekly' as const,
    goal: 'muscle_gain',
    mealsPerDay: 2,
    price: 1890,
    summary: '14 high-protein chicken/paneer bowls (~35-42g protein each) over 7 days.',
  },
  {
    id: 'weekly_lean',
    name: 'Weight Management Salad & Millet Plan',
    cadence: 'weekly' as const,
    goal: 'weight_management',
    mealsPerDay: 2,
    price: 1450,
    summary: '14 portion-controlled low-calorie salads, sprouts, and millet bowls.',
  },
  {
    id: 'monthly_lunch',
    name: 'Monthly Office & Gym Lunch Subscription',
    cadence: 'monthly' as const,
    goal: 'general_fitness',
    mealsPerDay: 1,
    price: 3990,
    summary: '26 balanced weekday lunches with zero refined sugar and eco-pack delivery.',
  },
];

export const FitFuelView: React.FC<FitFuelViewProps> = ({
  products,
  lang,
  user,
  wishlistIds,
  compareList,
  onToggleWishlist,
  onToggleCompare,
  onAddToCart,
  onViewProduct,
  onRequireAuth,
  onToast,
}) => {
  const [goal, setGoal] = useState<'muscle_gain' | 'general_fitness' | 'weight_management'>('muscle_gain');
  const [vegOnly, setVegOnly] = useState(false);
  const [budgetMax, setBudgetMax] = useState(300);

  // Calculator inputs
  const [weightKg, setWeightKg] = useState(70);
  const [heightCm, setHeightCm] = useState(174);
  const [age, setAge] = useState(28);
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [activityLevel, setActivityLevel] = useState<'sedentary' | 'moderate' | 'active'>('moderate');
  const [subscribingId, setSubscribingId] = useState<string | null>(null);

  const metrics = useMemo(
    () =>
      calculateFitnessMetrics({
        weightKg,
        heightCm,
        age,
        gender,
        activityLevel,
        goal,
      }),
    [weightKg, heightCm, age, gender, activityLevel, goal],
  );

  const healthyProducts = useMemo(() => {
    return products
      .filter((p) => {
        if (vegOnly && !p.isVeg) return false;
        const price = p.discountPrice ?? p.price;
        if (price > budgetMax) return false;
        if (goal === 'muscle_gain') return p.proteinGrams >= 16;
        if (goal === 'weight_management') return p.calories <= 420;
        return ['protein-foods', 'salads', 'healthy-meals', 'smoothies', 'millet-meals'].includes(
          p.categorySlug,
        );
      })
      .sort((a, b) =>
        goal === 'muscle_gain' ? b.proteinGrams - a.proteinGrams : a.calories - b.calories,
      );
  }, [products, vegOnly, budgetMax, goal]);

  const handleSubscribe = async (plan: (typeof MEAL_PLANS)[number]) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setSubscribingId(plan.id);
    try {
      await apiFetch('/api/subscriptions', {
        method: 'POST',
        body: JSON.stringify({
          planName: plan.name,
          cadence: plan.cadence,
          goal: plan.goal,
          mealsPerDay: plan.mealsPerDay,
          price: plan.price,
        }),
      });
      onToast(`Subscribed to ${plan.name}. View it in your Profile.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Subscription failed.');
    } finally {
      setSubscribingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Header Banner */}
      <section className="rounded-2xl border border-[#DED4C1] bg-[#171717] p-7 text-[#F5F0E6] sm:p-10 dark:border-[#2E2E2E] dark:bg-[#202020]">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold tracking-wider uppercase text-[#D4AF37]">
              FitFuel by FoodieBot
            </p>
            <h1 className="font-display mt-2 text-3xl font-bold sm:text-4xl">
              Precision Nutrition &amp; High-Protein Kitchens
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#F5F0E6]/80">
              Explore chicken, paneer, egg, millet, salad, and smoothie bowls filtered by your
              protein target, calorie ceiling, and budget.
            </p>

            {/* Goal Selector */}
            <div className="mt-6 flex flex-wrap gap-2">
              {(
                [
                  ['muscle_gain', 'Muscle Gain'],
                  ['general_fitness', 'General Fitness'],
                  ['weight_management', 'Weight Management'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setGoal(key)}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                    goal === key
                      ? 'bg-[#D4AF37] text-[#171717]'
                      : 'border border-white/20 bg-white/5 text-[#F5F0E6] hover:border-[#D4AF37]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Live Calorie, BMI & Protein Calculator */}
          <div className="rounded-2xl border border-[#DED4C1] bg-white p-5 text-[#171717] lg:col-span-5 dark:border-[#2E2E2E] dark:bg-[#171717] dark:text-[#F5F0E6]">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#171717] dark:text-[#F5F0E6]">
                BMI, Calorie &amp; Protein Estimator
              </h2>
              <Activity className="h-5 w-5 text-[#D4AF37]" />
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
              <div>
                <label className="block font-medium opacity-75">Weight (kg)</label>
                <input
                  type="number"
                  min={35}
                  max={200}
                  value={weightKg}
                  onChange={(e) => setWeightKg(Number(e.target.value) || 70)}
                  className="font-mono-num mt-1 w-full rounded-lg border border-[#DED4C1] bg-[#F5F0E6]/50 px-2 py-1.5 dark:border-[#2E2E2E] dark:bg-[#202020]"
                />
              </div>
              <div>
                <label className="block font-medium opacity-75">Height (cm)</label>
                <input
                  type="number"
                  min={120}
                  max={220}
                  value={heightCm}
                  onChange={(e) => setHeightCm(Number(e.target.value) || 170)}
                  className="font-mono-num mt-1 w-full rounded-lg border border-[#DED4C1] bg-[#F5F0E6]/50 px-2 py-1.5 dark:border-[#2E2E2E] dark:bg-[#202020]"
                />
              </div>
              <div>
                <label className="block font-medium opacity-75">Age</label>
                <input
                  type="number"
                  min={14}
                  max={90}
                  value={age}
                  onChange={(e) => setAge(Number(e.target.value) || 28)}
                  className="font-mono-num mt-1 w-full rounded-lg border border-[#DED4C1] bg-[#F5F0E6]/50 px-2 py-1.5 dark:border-[#2E2E2E] dark:bg-[#202020]"
                />
              </div>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
              <select
                aria-label="Gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as 'male' | 'female')}
                className="rounded-lg border border-[#DED4C1] bg-[#F5F0E6]/50 px-2 py-1.5 dark:border-[#2E2E2E] dark:bg-[#202020]"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
              <select
                aria-label="Activity level"
                value={activityLevel}
                onChange={(e) =>
                  setActivityLevel(e.target.value as 'sedentary' | 'moderate' | 'active')
                }
                className="rounded-lg border border-[#DED4C1] bg-[#F5F0E6]/50 px-2 py-1.5 dark:border-[#2E2E2E] dark:bg-[#202020]"
              >
                <option value="sedentary">Light / Desk Work</option>
                <option value="moderate">Moderate Exercise</option>
                <option value="active">High Activity / Gym</option>
              </select>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-[#DED4C1] bg-[#F5F0E6] p-3 text-center dark:border-[#2E2E2E] dark:bg-[#202020]">
              <div>
                <p className="font-mono-num text-lg font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                  {metrics.bmi}
                </p>
                <p className="text-[11px] opacity-75">BMI · {metrics.bmiCategory}</p>
              </div>
              <div>
                <p className="font-mono-num text-lg font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                  {metrics.dailyCalories}
                </p>
                <p className="text-[11px] opacity-75">Est. kcal/day</p>
              </div>
              <div>
                <p className="font-mono-num text-lg font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                  {metrics.dailyProteinGrams}g
                </p>
                <p className="text-[11px] opacity-75">Protein/day</p>
              </div>
            </div>

            <p className="mt-2.5 flex items-start gap-1.5 text-[11px] text-[#171717]/65 dark:text-[#F5F0E6]/65">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
              <span>
                Estimated daily targets for informational meal planning only — not medical advice.
              </span>
            </p>
          </div>
        </div>
      </section>

      {/* Goal-Matched Meals + Budget/Veg Controls */}
      <section className="mt-10">
        <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
              Goal-Matched FitFuel Meals
            </h2>
            <p className="text-sm text-[#171717]/70 dark:text-[#F5F0E6]/70">
              Filtered for {goal.replace('_', ' ')} · Nutritional values marked as verified or estimated per kitchen
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={vegOnly}
                onChange={(e) => setVegOnly(e.target.checked)}
                className="h-4 w-4 accent-[#D4AF37]"
              />
              <span>Vegetarian Only</span>
            </label>
            <select
              aria-label="Budget ceiling"
              value={budgetMax}
              onChange={(e) => setBudgetMax(Number(e.target.value))}
              className="rounded-xl border border-[#DED4C1] bg-white px-3 py-1.5 text-xs font-medium dark:border-[#2E2E2E] dark:bg-[#202020]"
            >
              <option value={150}>Budget: Under ₹150</option>
              <option value={250}>Budget: Under ₹250</option>
              <option value={300}>Budget: Under ₹300</option>
              <option value={600}>All Budgets</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {healthyProducts.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              lang={lang}
              isWishlisted={wishlistIds.includes(p.id)}
              isCompared={compareList.some((c) => c.id === p.id)}
              onToggleWishlist={onToggleWishlist}
              onToggleCompare={onToggleCompare}
              onAddToCart={onAddToCart}
              onViewDetails={onViewProduct}
            />
          ))}
        </div>
      </section>

      {/* Weekly & Monthly Healthy Subscriptions */}
      <section className="mt-12">
        <div className="mb-4 flex items-center gap-2">
          <Dumbbell className="h-5 w-5 text-[#D4AF37]" />
          <h2 className="font-display text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            Weekly &amp; Monthly Healthy Meal Subscriptions
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {MEAL_PLANS.map((plan) => (
            <div
              key={plan.id}
              className="flex flex-col justify-between rounded-2xl border border-[#DED4C1] bg-white p-6 dark:border-[#2E2E2E] dark:bg-[#202020]"
            >
              <div>
                <p className="text-xs font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                  {plan.cadence === 'weekly' ? '7-Day Scheduled Plan' : 'Monthly Weekday Plan'}
                </p>
                <h3 className="font-display mt-1 text-xl font-bold text-[#171717] dark:text-[#F5F0E6]">
                  {plan.name}
                </h3>
                <p className="mt-2 text-sm text-[#171717]/75 dark:text-[#F5F0E6]/75">
                  {plan.summary}
                </p>
                <ul className="mt-4 space-y-1.5 text-xs text-[#171717]/80 dark:text-[#F5F0E6]/80">
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span>{plan.mealsPerDay} freshly prepared meals/day</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Flame className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span>Pause or skip delivery slots anytime</span>
                  </li>
                </ul>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-[#DED4C1] pt-4 dark:border-[#2E2E2E]">
                <div className="font-mono-num">
                  <span className="text-xl font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                    ₹{plan.price}
                  </span>
                  <span className="text-xs opacity-65">/{plan.cadence}</span>
                </div>
                <button
                  type="button"
                  disabled={subscribingId === plan.id}
                  onClick={() => handleSubscribe(plan)}
                  className="rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c] disabled:opacity-60"
                >
                  {subscribingId === plan.id ? 'Activating...' : 'Start Plan'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
