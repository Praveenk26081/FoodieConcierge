export interface CartLineInput {
  productId: number;
  productName: string;
  sellerId: number;
  sellerName: string;
  sellerMinOrderAmount: number;
  sellerDeliveryFee: number;
  commissionRate: number;
  unitPrice: number;
  quantity: number;
  minOrderQty: number;
  maxOrderQty: number;
  stockQty: number;
}

export interface SellerCartGroup {
  sellerId: number;
  sellerName: string;
  items: CartLineInput[];
  subtotal: number;
  deliveryFee: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  commissionAmount: number;
  sellerEarnings: number;
  sellerMinOrderAmount: number;
  meetsSellerMinOrder: boolean;
  itemViolations: string[];
}

export interface CartSummary {
  sellerGroups: SellerCartGroup[];
  grandSubtotal: number;
  totalDeliveryFee: number;
  totalTaxAmount: number;
  totalDiscountAmount: number;
  reusablePackDiscount: number;
  grandTotal: number;
  canCheckout: boolean;
  blockingReasons: string[];
}

export interface CouponInput {
  code: string;
  discountType: 'flat' | 'percent';
  discountValue: number;
  minOrderAmount: number;
  maxDiscount: number;
}

export function calculateSellerGroupedCart(
  lines: CartLineInput[],
  coupon?: CouponInput | null,
  deliveryMethod: 'standard' | 'scheduled' | 'reusable_pack' | 'group_order' = 'standard',
): CartSummary {
  const grouped = new Map<number, CartLineInput[]>();
  for (const line of lines) {
    const existing = grouped.get(line.sellerId) ?? [];
    existing.push(line);
    grouped.set(line.sellerId, existing);
  }

  const grandSubtotalRaw = lines.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0);

  let totalCouponDiscount = 0;
  if (coupon && grandSubtotalRaw >= coupon.minOrderAmount) {
    if (coupon.discountType === 'flat') {
      totalCouponDiscount = Math.min(coupon.discountValue, grandSubtotalRaw);
    } else {
      const pct = Math.round((grandSubtotalRaw * coupon.discountValue) / 100);
      totalCouponDiscount = Math.min(pct, coupon.maxDiscount, grandSubtotalRaw);
    }
  }

  const reusablePackDiscount =
    deliveryMethod === 'reusable_pack' && grandSubtotalRaw >= 150 ? 15 : 0;

  const sellerGroups: SellerCartGroup[] = [];
  const blockingReasons: string[] = [];

  for (const [sellerId, items] of grouped.entries()) {
    const first = items[0];
    const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const itemViolations: string[] = [];

    for (const item of items) {
      if (item.quantity < item.minOrderQty) {
        itemViolations.push(`${item.productName} requires minimum ${item.minOrderQty} qty`);
      }
      if (item.quantity > item.maxOrderQty) {
        itemViolations.push(`${item.productName} allows max ${item.maxOrderQty} qty`);
      }
      if (item.quantity > item.stockQty) {
        itemViolations.push(`${item.productName} has only ${item.stockQty} left in stock`);
      }
    }

    const meetsSellerMinOrder = subtotal >= first.sellerMinOrderAmount;
    if (!meetsSellerMinOrder) {
      itemViolations.push(
        `${first.sellerName} requires ₹${first.sellerMinOrderAmount} minimum order (₹${first.sellerMinOrderAmount - subtotal} more)`,
      );
    }

    const proportionalCoupon =
      grandSubtotalRaw > 0 ? Math.round((subtotal / grandSubtotalRaw) * totalCouponDiscount) : 0;
    const proportionalEco =
      grandSubtotalRaw > 0 ? Math.round((subtotal / grandSubtotalRaw) * reusablePackDiscount) : 0;
    const discountAmount = Math.min(subtotal, proportionalCoupon + proportionalEco);

    const deliveryFee = subtotal >= 499 ? 0 : first.sellerDeliveryFee;
    const taxable = Math.max(0, subtotal - discountAmount);
    const taxAmount = Math.round(taxable * 0.05);
    const totalAmount = taxable + deliveryFee + taxAmount;
    const commissionAmount = Math.round(taxable * first.commissionRate);
    const sellerEarnings = Math.max(0, taxable - commissionAmount);

    if (itemViolations.length > 0) {
      blockingReasons.push(...itemViolations);
    }

    sellerGroups.push({
      sellerId,
      sellerName: first.sellerName,
      items,
      subtotal,
      deliveryFee,
      taxAmount,
      discountAmount,
      totalAmount,
      commissionAmount,
      sellerEarnings,
      sellerMinOrderAmount: first.sellerMinOrderAmount,
      meetsSellerMinOrder,
      itemViolations,
    });
  }

  const grandSubtotal = sellerGroups.reduce((s, g) => s + g.subtotal, 0);
  const totalDeliveryFee = sellerGroups.reduce((s, g) => s + g.deliveryFee, 0);
  const totalTaxAmount = sellerGroups.reduce((s, g) => s + g.taxAmount, 0);
  const totalDiscountAmount = sellerGroups.reduce((s, g) => s + g.discountAmount, 0);
  const grandTotal = sellerGroups.reduce((s, g) => s + g.totalAmount, 0);

  return {
    sellerGroups,
    grandSubtotal,
    totalDeliveryFee,
    totalTaxAmount,
    totalDiscountAmount,
    reusablePackDiscount,
    grandTotal,
    canCheckout: lines.length > 0 && blockingReasons.length === 0,
    blockingReasons,
  };
}

export interface FitnessMetricsInput {
  weightKg: number;
  heightCm: number;
  age: number;
  gender: 'male' | 'female';
  activityLevel: 'sedentary' | 'moderate' | 'active';
  goal: 'weight_management' | 'general_fitness' | 'muscle_gain';
}

export interface FitnessMetricsResult {
  bmi: number;
  bmiCategory: string;
  dailyCalories: number;
  dailyProteinGrams: number;
}

export function calculateFitnessMetrics(input: FitnessMetricsInput): FitnessMetricsResult {
  const heightM = Math.max(0.5, input.heightCm / 100);
  const bmi = Number((input.weightKg / (heightM * heightM)).toFixed(1));
  let bmiCategory = 'Healthy Weight';
  if (bmi < 18.5) bmiCategory = 'Underweight';
  else if (bmi >= 25 && bmi < 30) bmiCategory = 'Overweight';
  else if (bmi >= 30) bmiCategory = 'Obese';

  // Mifflin-St Jeor BMR estimation
  const s = input.gender === 'male' ? 5 : -161;
  const bmr = 10 * input.weightKg + 6.25 * input.heightCm - 5 * input.age + s;
  const activityMult =
    input.activityLevel === 'sedentary' ? 1.25 : input.activityLevel === 'moderate' ? 1.5 : 1.725;
  const maintenance = bmr * activityMult;

  const goalAdjustment =
    input.goal === 'weight_management' ? -350 : input.goal === 'muscle_gain' ? 300 : 0;
  const dailyCalories = Math.max(1200, Math.round(maintenance + goalAdjustment));

  const proteinPerKg =
    input.goal === 'muscle_gain' ? 1.8 : input.goal === 'weight_management' ? 1.4 : 1.2;
  const dailyProteinGrams = Math.round(input.weightKg * proteinPerKg);

  return {
    bmi,
    bmiCategory,
    dailyCalories,
    dailyProteinGrams,
  };
}

export interface SurplusSafetyInput {
  isActive: boolean;
  quantityRemaining: number;
  safeUntil: string | Date;
  pickupDeadline: string | Date;
}

export function isSurplusListingActive(
  listing: SurplusSafetyInput,
  nowMs: number = Date.now(),
): boolean {
  if (!listing.isActive || listing.quantityRemaining <= 0) return false;
  const safeUntilMs = new Date(listing.safeUntil).getTime();
  const pickupDeadlineMs = new Date(listing.pickupDeadline).getTime();
  if (!Number.isFinite(safeUntilMs) || !Number.isFinite(pickupDeadlineMs)) return false;
  return safeUntilMs > nowMs && pickupDeadlineMs > nowMs;
}

export interface GroupOrderLineInput {
  participantName: string;
  unitPrice: number;
  quantity: number;
  paidStatus: 'unpaid' | 'paid';
}

export interface GroupOrderSummary {
  subtotal: number;
  totalItems: number;
  meetsMinimumOrder: boolean;
  amountRemainingForMinOrder: number;
  progressPercent: number;
  participantTotals: Array<{
    participantName: string;
    totalAmount: number;
    itemCount: number;
    allPaid: boolean;
  }>;
  unpaidAmount: number;
}

export function calculateGroupOrderSummary(
  items: GroupOrderLineInput[],
  sellerMinOrderAmount: number,
): GroupOrderSummary {
  const byPerson = new Map<
    string,
    { totalAmount: number; itemCount: number; allPaid: boolean }
  >();

  let subtotal = 0;
  let totalItems = 0;
  let unpaidAmount = 0;

  for (const item of items) {
    const lineTotal = Math.max(0, item.unitPrice) * Math.max(1, item.quantity);
    subtotal += lineTotal;
    totalItems += Math.max(1, item.quantity);
    if (item.paidStatus !== 'paid') {
      unpaidAmount += lineTotal;
    }

    const key = item.participantName.trim() || 'Guest';
    const existing = byPerson.get(key) ?? {
      totalAmount: 0,
      itemCount: 0,
      allPaid: true,
    };
    existing.totalAmount += lineTotal;
    existing.itemCount += Math.max(1, item.quantity);
    if (item.paidStatus !== 'paid') {
      existing.allPaid = false;
    }
    byPerson.set(key, existing);
  }

  const minAmt = Math.max(0, sellerMinOrderAmount);
  const meetsMinimumOrder = subtotal >= minAmt && totalItems > 0;
  const amountRemainingForMinOrder = Math.max(0, minAmt - subtotal);
  const progressPercent =
    minAmt <= 0 ? (totalItems > 0 ? 100 : 0) : Math.min(100, Math.round((subtotal / minAmt) * 100));

  const participantTotals = Array.from(byPerson.entries()).map(([participantName, stats]) => ({
    participantName,
    totalAmount: stats.totalAmount,
    itemCount: stats.itemCount,
    allPaid: stats.allPaid,
  }));

  return {
    subtotal,
    totalItems,
    meetsMinimumOrder,
    amountRemainingForMinOrder,
    progressPercent,
    participantTotals,
    unpaidAmount,
  };
}

export interface MealPlanDaySummaryInput {
  day: string;
  meals: Array<{
    productId: number;
    productName: string;
    price: number;
    calories: number;
    proteinGrams: number;
  }>;
}

export interface WeeklyPlanSummaryResult {
  estimatedWeeklyCost: number;
  avgDailyCalories: number;
  avgDailyProtein: number;
  shoppingList: Array<{
    productId: number;
    productName: string;
    count: number;
    unitPrice: number;
  }>;
}

export function summarizeWeeklyPlan(days: MealPlanDaySummaryInput[]): WeeklyPlanSummaryResult {
  const counts = new Map<number, { productName: string; count: number; unitPrice: number }>();
  let totalCost = 0;
  let totalCalories = 0;
  let totalProtein = 0;

  for (const day of days) {
    for (const meal of day.meals) {
      totalCost += meal.price;
      totalCalories += meal.calories;
      totalProtein += meal.proteinGrams;
      const existing = counts.get(meal.productId);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(meal.productId, {
          productName: meal.productName,
          count: 1,
          unitPrice: meal.price,
        });
      }
    }
  }

  const dayCount = Math.max(1, days.length);
  return {
    estimatedWeeklyCost: totalCost,
    avgDailyCalories: Math.round(totalCalories / dayCount),
    avgDailyProtein: Math.round(totalProtein / dayCount),
    shoppingList: Array.from(counts.entries()).map(([productId, item]) => ({
      productId,
      productName: item.productName,
      count: item.count,
      unitPrice: item.unitPrice,
    })),
  };
}
