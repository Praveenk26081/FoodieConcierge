import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateFitnessMetrics,
  calculateGroupOrderSummary,
  calculateSellerGroupedCart,
  isSurplusListingActive,
  summarizeWeeklyPlan,
} from './marketplace.ts';

test('multi-seller cart separates MOQ and delivery fees per seller', () => {
  const summary = calculateSellerGroupedCart([
    {
      productId: 1,
      productName: 'Millet Pongal Box',
      sellerId: 10,
      sellerName: 'Amma Home Kitchen',
      sellerMinOrderAmount: 150,
      sellerDeliveryFee: 25,
      commissionRate: 0.12,
      unitPrice: 120,
      quantity: 1,
      minOrderQty: 1,
      maxOrderQty: 5,
      stockQty: 10,
    },
    {
      productId: 2,
      productName: 'Grilled Chicken Quinoa Bowl',
      sellerId: 20,
      sellerName: 'FitFuel Kitchen',
      sellerMinOrderAmount: 180,
      sellerDeliveryFee: 30,
      commissionRate: 0.15,
      unitPrice: 240,
      quantity: 1,
      minOrderQty: 1,
      maxOrderQty: 8,
      stockQty: 15,
    },
  ]);

  assert.equal(summary.sellerGroups.length, 2);
  assert.equal(summary.sellerGroups[0].meetsSellerMinOrder, false);
  assert.equal(summary.sellerGroups[1].meetsSellerMinOrder, true);
  assert.equal(summary.canCheckout, false);
  assert.equal(summary.grandSubtotal, 360);
  assert.equal(summary.totalDeliveryFee, 55);
});

test('coupon and reusable packaging discount apply cleanly when MOQ passes', () => {
  const summary = calculateSellerGroupedCart(
    [
      {
        productId: 1,
        productName: 'Millet Pongal Box',
        sellerId: 10,
        sellerName: 'Amma Home Kitchen',
        sellerMinOrderAmount: 100,
        sellerDeliveryFee: 25,
        commissionRate: 0.12,
        unitPrice: 150,
        quantity: 2,
        minOrderQty: 1,
        maxOrderQty: 5,
        stockQty: 10,
      },
    ],
    {
      code: 'FRESH50',
      discountType: 'flat',
      discountValue: 50,
      minOrderAmount: 199,
      maxDiscount: 50,
    },
    'reusable_pack',
  );

  assert.equal(summary.canCheckout, true);
  assert.equal(summary.grandSubtotal, 300);
  assert.equal(summary.reusablePackDiscount, 15);
  assert.equal(summary.totalDiscountAmount, 65);
  assert.equal(summary.totalTaxAmount, Math.round((300 - 65) * 0.05));
});

test('FitFuel BMI and protein estimator computes expected ranges', () => {
  const res = calculateFitnessMetrics({
    weightKg: 70,
    heightCm: 175,
    age: 28,
    gender: 'male',
    activityLevel: 'moderate',
    goal: 'muscle_gain',
  });
  assert.equal(res.bmi, 22.9);
  assert.equal(res.bmiCategory, 'Healthy Weight');
  assert.equal(res.dailyProteinGrams, 126);
  assert.ok(res.dailyCalories > 2400);
});

test('isSurplusListingActive rejects expired or depleted surplus batches', () => {
  const now = new Date('2026-12-17T12:00:00Z').getTime();
  assert.equal(
    isSurplusListingActive(
      {
        isActive: true,
        quantityRemaining: 4,
        safeUntil: '2026-12-17T16:00:00Z',
        pickupDeadline: '2026-12-17T15:00:00Z',
      },
      now,
    ),
    true,
  );
  assert.equal(
    isSurplusListingActive(
      {
        isActive: true,
        quantityRemaining: 0,
        safeUntil: '2026-12-17T16:00:00Z',
        pickupDeadline: '2026-12-17T15:00:00Z',
      },
      now,
    ),
    false,
  );
  assert.equal(
    isSurplusListingActive(
      {
        isActive: true,
        quantityRemaining: 3,
        safeUntil: '2026-12-17T11:30:00Z',
        pickupDeadline: '2026-12-17T15:00:00Z',
      },
      now,
    ),
    false,
  );
});

test('calculateGroupOrderSummary splits participant totals and checks MOQ progress', () => {
  const summary = calculateGroupOrderSummary(
    [
      { participantName: 'Ananya', unitPrice: 135, quantity: 1, paidStatus: 'paid' },
      { participantName: 'Rohan', unitPrice: 100, quantity: 2, paidStatus: 'unpaid' },
      { participantName: 'Ananya', unitPrice: 120, quantity: 1, paidStatus: 'unpaid' },
    ],
    400,
  );

  assert.equal(summary.subtotal, 455);
  assert.equal(summary.totalItems, 4);
  assert.equal(summary.meetsMinimumOrder, true);
  assert.equal(summary.amountRemainingForMinOrder, 0);
  assert.equal(summary.progressPercent, 100);
  assert.equal(summary.unpaidAmount, 320);
  assert.equal(summary.participantTotals.length, 2);
  const ananya = summary.participantTotals.find((p) => p.participantName === 'Ananya');
  assert.equal(ananya?.totalAmount, 255);
  assert.equal(ananya?.allPaid, false);
});

test('summarizeWeeklyPlan totals cost, average daily nutrition, and shopping list counts', () => {
  const res = summarizeWeeklyPlan([
    {
      day: 'Monday',
      meals: [
        { productId: 1, productName: 'Millet Thali', price: 135, calories: 440, proteinGrams: 16 },
        { productId: 2, productName: 'Paneer Salad', price: 120, calories: 360, proteinGrams: 24 },
      ],
    },
    {
      day: 'Tuesday',
      meals: [
        { productId: 1, productName: 'Millet Thali', price: 135, calories: 440, proteinGrams: 16 },
      ],
    },
  ]);

  assert.equal(res.estimatedWeeklyCost, 390);
  assert.equal(res.avgDailyCalories, Math.round((800 + 440) / 2));
  assert.equal(res.avgDailyProtein, Math.round((40 + 16) / 2));
  assert.equal(res.shoppingList.find((i) => i.productId === 1)?.count, 2);
});
