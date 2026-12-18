import React, { useEffect, useMemo, useState } from 'react';
import {
  BookmarkCheck,
  CalendarDays,
  Loader2,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { apiFetch } from '../lib/firebase';
import type {
  Product,
  UserAccount,
  UserProfile,
  WeeklyMealPlan,
  WeeklyMealPlanDay,
  WeeklyMealSlotItem,
} from '../types';
import { summarizeWeeklyPlan } from '../utils/marketplace';

interface WeeklyMealPlannerViewProps {
  user: UserAccount | null;
  profile: UserProfile | null;
  products: Product[];
  onAddMultipleToCart: (items: Array<{ productId: number; quantity: number }>) => void;
  onRequireAuth: () => void;
  onToast: (msg: string) => void;
}

export const WeeklyMealPlannerView: React.FC<WeeklyMealPlannerViewProps> = ({
  user,
  profile,
  products,
  onAddMultipleToCart,
  onRequireAuth,
  onToast,
}) => {
  const [dietPreference, setDietPreference] = useState(profile?.dietaryPreference || 'all');
  const [goal, setGoal] = useState<string>(profile?.fitnessGoal || 'general_fitness');
  const [dailyBudget, setDailyBudget] = useState('450');
  const [allergies, setAllergies] = useState(profile?.allergies || 'None');
  const [restrictions, setRestrictions] = useState('');
  const [mealsPerDay, setMealsPerDay] = useState<number>(3);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activePlan, setActivePlan] = useState<{
    title: string;
    planData: WeeklyMealPlanDay[];
  } | null>(null);
  const [savedPlans, setSavedPlans] = useState<WeeklyMealPlan[]>([]);
  const [editingSlot, setEditingSlot] = useState<{ dayIdx: number; mealIdx: number } | null>(null);

  useEffect(() => {
    if (profile) {
      setDietPreference(profile.dietaryPreference || 'all');
      setGoal(profile.fitnessGoal || 'general_fitness');
      if (profile.allergies) setAllergies(profile.allergies);
    }
  }, [profile?.id]);

  const loadSavedPlans = async () => {
    if (!user) return;
    try {
      const res = await apiFetch<{ mealPlans: WeeklyMealPlan[] }>('/api/meal-plans');
      setSavedPlans(res.mealPlans);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadSavedPlans();
  }, [user?.id]);

  const summary = useMemo(() => {
    if (!activePlan) return null;
    return summarizeWeeklyPlan(activePlan.planData);
  }, [activePlan]);

  const handleGenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setGenerating(true);
    try {
      const res = await apiFetch<{
        title: string;
        planData: WeeklyMealPlanDay[];
      }>('/api/ai/meal-planner', {
        method: 'POST',
        body: JSON.stringify({
          goal,
          dietPreference,
          dailyBudget: Number(dailyBudget) || 450,
          allergies,
          restrictions,
          mealsPerDay,
        }),
      });
      setActivePlan({ title: res.title, planData: res.planData });
      setEditingSlot(null);
      onToast('7-day personalized meal plan generated.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to generate meal plan.');
    } finally {
      setGenerating(false);
    }
  };

  const handleReplaceMeal = (dayIdx: number, mealIdx: number, nextProductId: number) => {
    if (!activePlan) return;
    const prod = products.find((p) => p.id === nextProductId);
    if (!prod) return;

    setActivePlan((prev) => {
      if (!prev) return prev;
      const nextDays = prev.planData.map((d, dIdx) => {
        if (dIdx !== dayIdx) return d;
        return {
          ...d,
          meals: d.meals.map((m, mIdx): WeeklyMealSlotItem => {
            if (mIdx !== mealIdx) return m;
            return {
              slot: m.slot,
              productId: prod.id,
              productName: prod.name,
              sellerName: prod.sellerName,
              price: prod.discountPrice ?? prod.price,
              calories: prod.calories,
              proteinGrams: prod.proteinGrams,
              carbsGrams: prod.carbsGrams,
              fatGrams: prod.fatGrams,
              imageUrl: prod.imageUrl,
            };
          }),
        };
      });
      return { ...prev, planData: nextDays };
    });
    setEditingSlot(null);
    onToast(`Replaced meal with ${prod.name}.`);
  };

  const handleSavePlan = async () => {
    if (!activePlan) return;
    if (!user) {
      onRequireAuth();
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/meal-plans', {
        method: 'POST',
        body: JSON.stringify({
          title: activePlan.title,
          goal,
          dietPreference,
          dailyBudget: Number(dailyBudget) || 450,
          allergies,
          mealsPerDay,
          planData: activePlan.planData,
        }),
      });
      onToast('Weekly meal plan saved to your FoodieBot profile.');
      await loadSavedPlans();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save meal plan.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddWeekToCart = () => {
    if (!summary) return;
    const items = summary.shoppingList.map((entry) => ({
      productId: entry.productId,
      quantity: Math.min(8, entry.count),
    }));
    onAddMultipleToCart(items);
  };

  return (
    <section className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      {/* Header & Controls */}
      <div className="rounded-2xl border border-[#DED4C1] bg-white p-6 shadow-sm sm:p-8 dark:border-[#2E2E2E] dark:bg-[#202020]">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8B6B15] dark:text-[#D4AF37]">
          AI Weekly Meal Planner
        </p>
        <h1 className="font-display mt-1 text-3xl font-bold text-[#171717] dark:text-[#F5F0E6]">
          Personalized Monday–Sunday Meal Schedule
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#171717]/75 dark:text-[#F5F0E6]/75">
          Generate a balanced 7-day meal schedule built directly from fresh dishes across FoodieBot
          home kitchens and FitFuel bowls—with one-click dish swaps, weekly grocery summary, and
          cart ordering.
        </p>

        <form onSubmit={handleGenerate} className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label className="text-xs font-semibold text-[#171717] dark:text-[#F5F0E6]">Dietary Preference</label>
            <select
              value={dietPreference}
              onChange={(e) => setDietPreference(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-xs text-[#171717] dark:border-[#2E2E2E] dark:bg-[#171717] dark:text-[#F5F0E6]"
            >
              <option value="all">Balanced (Veg & Non-Veg)</option>
              <option value="veg">Pure Vegetarian</option>
              <option value="vegan">Plant-Based / Vegan</option>
              <option value="high_protein">Protein-Rich Meals</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-[#171717] dark:text-[#F5F0E6]">Health Goal</label>
            <select
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-xs text-[#171717] dark:border-[#2E2E2E] dark:bg-[#171717] dark:text-[#F5F0E6]"
            >
              <option value="general_fitness">Balanced Wellness</option>
              <option value="muscle_gain">Muscle Gain & Protein</option>
              <option value="weight_management">Weight Management</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-[#171717] dark:text-[#F5F0E6]">Daily Budget (₹)</label>
            <input
              type="number"
              min={150}
              max={3000}
              value={dailyBudget}
              onChange={(e) => setDailyBudget(e.target.value)}
              className="font-mono-num mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-xs text-[#171717] dark:border-[#2E2E2E] dark:bg-[#171717] dark:text-[#F5F0E6]"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#171717] dark:text-[#F5F0E6]">Meals / Day</label>
            <select
              value={mealsPerDay}
              onChange={(e) => setMealsPerDay(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-xs text-[#171717] dark:border-[#2E2E2E] dark:bg-[#171717] dark:text-[#F5F0E6]"
            >
              <option value={2}>2 Meals (Lunch + Dinner)</option>
              <option value={3}>3 Meals (B + L + D)</option>
              <option value={4}>4 Meals (Incl. Snacks)</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-[#171717] dark:text-[#F5F0E6]">Allergies / Avoid</label>
            <input
              type="text"
              value={allergies}
              onChange={(e) => setAllergies(e.target.value)}
              placeholder="e.g., Peanuts, Dairy"
              className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-xs text-[#171717] dark:border-[#2E2E2E] dark:bg-[#171717] dark:text-[#F5F0E6]"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={generating}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#171717] transition-colors hover:bg-[#e1be4c] disabled:opacity-50"
            >
              {generating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Planning...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Generate Plan</span>
                </>
              )}
            </button>
          </div>
          <div className="sm:col-span-2 lg:col-span-6">
            <input
              type="text"
              value={restrictions}
              onChange={(e) => setRestrictions(e.target.value)}
              placeholder="Additional notes (optional): e.g., low oil, South Indian breakfast, extra greens"
              className="w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-xs text-[#171717] dark:border-[#2E2E2E] dark:bg-[#171717] dark:text-[#F5F0E6]"
            />
          </div>
        </form>
      </div>

      {/* Active Plan Display */}
      {activePlan && summary && (
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#DED4C1] bg-white p-5 shadow-sm sm:flex-row sm:items-center dark:border-[#2E2E2E] dark:bg-[#202020]">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
                {activePlan.title}
              </h2>
              <p className="font-mono-num mt-1 text-xs text-[#171717]/70 dark:text-[#F5F0E6]/70">
                Est. Weekly Cost: ₹{summary.estimatedWeeklyCost} · Avg Daily: ~
                {summary.avgDailyCalories} kcal · {summary.avgDailyProtein}g protein
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={generating}
                onClick={() => void handleGenerate()}
                className="flex items-center gap-1.5 rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/70 px-3.5 py-2 text-xs font-semibold text-[#171717] hover:border-[#D4AF37] dark:border-[#2E2E2E] dark:bg-[#171717] dark:text-[#F5F0E6]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Regenerate</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSavePlan()}
                className="flex items-center gap-1.5 rounded-xl border border-[#8B6B15] px-3.5 py-2 text-xs font-semibold text-[#8B6B15] hover:bg-[#F5F0E6]/70 dark:border-[#D4AF37] dark:text-[#D4AF37] dark:hover:bg-[#171717]"
              >
                <BookmarkCheck className="h-3.5 w-3.5" />
                <span>{saving ? 'Saving...' : 'Save Plan'}</span>
              </button>
              <button
                type="button"
                onClick={handleAddWeekToCart}
                className="flex items-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c]"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>Add Weekly Meals to Cart</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Monday-Sunday Schedule */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:col-span-8">
              {activePlan.planData.map((dayPlan, dayIdx) => {
                const dayCals = dayPlan.meals.reduce((s, m) => s + m.calories, 0);
                const dayPro = dayPlan.meals.reduce((s, m) => s + m.proteinGrams, 0);
                const dayCost = dayPlan.meals.reduce((s, m) => s + m.price, 0);

                return (
                  <div
                    key={dayPlan.day}
                    className="rounded-2xl border border-[#DED4C1] bg-white p-4 shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]"
                  >
                    <div className="flex items-center justify-between border-b border-[#DED4C1]/70 pb-2 dark:border-[#2E2E2E]">
                      <span className="font-display flex items-center gap-1.5 text-base font-bold text-[#171717] dark:text-[#F5F0E6]">
                        <CalendarDays className="h-4 w-4 text-[#8B6B15] dark:text-[#D4AF37]" />
                        {dayPlan.day}
                      </span>
                      <span className="font-mono-num text-[11px] font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                        ₹{dayCost} · {dayCals} kcal · {dayPro}g P
                      </span>
                    </div>

                    <div className="mt-3 space-y-2.5">
                      {dayPlan.meals.map((meal, mealIdx) => {
                        const isEditing =
                          editingSlot?.dayIdx === dayIdx && editingSlot?.mealIdx === mealIdx;
                        return (
                          <div
                            key={`${dayPlan.day}-${meal.slot}-${mealIdx}`}
                            className="rounded-xl border border-[#DED4C1]/70 bg-[#F5F0E6]/60 p-2.5 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                                {meal.slot}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingSlot(isEditing ? null : { dayIdx, mealIdx })
                                }
                                className="text-[11px] font-semibold text-[#8B6B15] underline-offset-2 hover:underline dark:text-[#D4AF37]"
                              >
                                {isEditing ? 'Cancel' : 'Replace'}
                              </button>
                            </div>
                            <p className="mt-0.5 font-semibold text-[#171717] dark:text-[#F5F0E6]">
                              {meal.productName}
                            </p>
                            <p className="font-mono-num text-[11px] text-[#171717]/65 dark:text-[#F5F0E6]/65">
                              {meal.sellerName} · ₹{meal.price} · {meal.calories} kcal ·{' '}
                              {meal.proteinGrams}g P
                            </p>

                            {isEditing && (
                              <select
                                aria-label={`Choose replacement dish for ${dayPlan.day} ${meal.slot}`}
                                defaultValue={meal.productId}
                                onChange={(e) =>
                                  handleReplaceMeal(dayIdx, mealIdx, Number(e.target.value))
                                }
                                className="mt-2 w-full rounded-lg border border-[#D4AF37]/60 bg-white px-2 py-1.5 text-xs text-[#171717] dark:bg-[#202020] dark:text-[#F5F0E6]"
                              >
                                {products
                                  .filter((p) => p.isAvailable)
                                  .map((p) => (
                                    <option key={p.id} value={p.id}>
                                      {p.name} (₹{p.discountPrice ?? p.price}, {p.proteinGrams}g P)
                                    </option>
                                  ))}
                              </select>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Weekly Shopping List & Saved Plans */}
            <div className="space-y-4 lg:col-span-4">
              <div className="rounded-2xl border border-[#DED4C1] bg-white p-5 shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]">
                <h3 className="font-display flex items-center gap-2 text-lg font-bold text-[#171717] dark:text-[#F5F0E6]">
                  <UtensilsCrossed className="h-4 w-4 text-[#8B6B15] dark:text-[#D4AF37]" />
                  <span>Weekly Dish & Grocery List</span>
                </h3>
                <div className="mt-3 space-y-2">
                  {summary.shoppingList.map((item) => (
                    <div
                      key={item.productId}
                      className="flex items-center justify-between border-b border-[#DED4C1]/60 pb-1.5 text-xs dark:border-[#2E2E2E]"
                    >
                      <span className="truncate font-medium">
                        {item.productName}{' '}
                        <span className="font-mono-num text-[#8B6B15] dark:text-[#D4AF37]">×{item.count}</span>
                      </span>
                      <span className="font-mono-num ml-2 shrink-0 font-semibold">
                        ₹{item.unitPrice * item.count}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex items-center justify-between pt-2 text-sm font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                  <span>Total Weekly Estimate</span>
                  <span className="font-mono-num">₹{summary.estimatedWeeklyCost}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Saved Weekly Plans */}
      {savedPlans.length > 0 && (
        <div className="rounded-2xl border border-[#DED4C1] bg-white p-6 shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]">
          <h2 className="font-display text-xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            Your Saved Weekly Plans ({savedPlans.length})
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
            {savedPlans.map((plan) => (
              <button
                key={plan.id}
                type="button"
                onClick={() => setActivePlan({ title: plan.title, planData: plan.planData })}
                className="rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 p-4 text-left transition-colors hover:border-[#D4AF37] dark:border-[#2E2E2E] dark:bg-[#171717]"
              >
                <p className="font-semibold text-[#171717] dark:text-[#F5F0E6]">{plan.title}</p>
                <p className="font-mono-num mt-1 text-xs text-[#171717]/70 dark:text-[#F5F0E6]/70">
                  {plan.mealsPerDay} meals/day · Est. ₹{plan.estimatedWeeklyCost}
                </p>
                <p className="mt-1 text-[11px] font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                  Click to load into planner →
                </p>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
