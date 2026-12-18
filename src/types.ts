export type UserRole = 'customer' | 'seller' | 'delivery' | 'admin';

export interface UserAccount {
  id: number;
  uid: string;
  email: string;
  name: string;
  phone?: string | null;
  role: UserRole;
  loyaltyPoints: number;
  referralCode: string;
  preferredLang: 'en' | 'ta';
  marketingNotifications?: boolean;
  onboardingCompleted?: boolean;
}

export interface UserProfile {
  id: number;
  userId: number;
  dietaryPreference: string;
  fitnessGoal: 'muscle_gain' | 'weight_management' | 'general_fitness';
  interests?: string[];
  allergies?: string;
  defaultCity?: string;
  dailyCalorieTarget: number;
  dailyProteinTarget: number;
}

export interface Address {
  id: number;
  userId: number;
  label: string;
  recipientName: string;
  phone: string;
  street: string;
  city: string;
  pincode: string;
  lat: number;
  lng: number;
  isDefault: boolean;
}

export interface Category {
  id: number;
  slug: string;
  name: string;
  nameTa: string;
  groupType: 'marketplace' | 'fitfuel';
  description: string;
  sortOrder: number;
}

export interface Seller {
  id: number;
  businessName: string;
  sellerType: 'restaurant' | 'home_chef' | 'farm' | 'fitfuel_kitchen';
  bio: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  fssaiNumber: string;
  preparationNotes?: string | null;
  rating: number;
  reviewCount: number;
  minOrderAmount: number;
  deliveryFee: number;
  commissionRate: number;
  isOpen: boolean;
  cuisineSpecialty?: string;
  supportsRecurringMeals?: boolean;
  distanceKm?: number;
  avatarUrl?: string | null;
}

export interface Product {
  id: number;
  sellerId: number;
  categoryId: number;
  name: string;
  nameTa?: string | null;
  slug: string;
  description: string;
  price: number;
  discountPrice: number | null;
  isVeg: boolean;
  mealSlot: 'breakfast' | 'lunch' | 'dinner' | 'snacks' | 'all_day';
  isPreorder: boolean;
  isSurplusOffer: boolean;
  ingredients: string;
  allergens: string;
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  nutritionVerified: boolean;
  minOrderQty: number;
  maxOrderQty: number;
  stockQty: number;
  prepTimeMins: number;
  deliveryEstMins: number;
  isAvailable: boolean;
  imageUrl: string;
  galleryUrls: string[];
  rating: number;
  orderCount: number;
  sellerName: string;
  sellerType: string;
  sellerRating: number;
  sellerMinOrderAmount: number;
  sellerDeliveryFee: number;
  commissionRate: number;
  categorySlug: string;
  categoryName: string;
  categoryNameTa: string;
}

export interface Coupon {
  id: number;
  code: string;
  description: string;
  discountType: 'flat' | 'percent';
  discountValue: number;
  minOrderAmount: number;
  maxDiscount: number;
}

export interface ReviewItem {
  id: number;
  productId: number | null;
  sellerId: number | null;
  rating: number;
  comment: string;
  sellerReply?: string | null;
  createdAt: string;
  authorName: string;
}

export interface NotificationItem {
  id: number;
  userId: number;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export interface CartItemState {
  productId: number;
  quantity: number;
}

export interface OrderRecord {
  id: number;
  orderNumber: string;
  sellerId: number;
  sellerName: string;
  sellerAddress: string;
  sellerLat: number;
  sellerLng: number;
  status: string;
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  taxAmount: number;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  deliveryAddressSnapshot: string;
  deliverySlot: string;
  deliveryMethod: string;
  etaMinutes: number;
  createdAt: string;
  items: Array<{
    id: number;
    productId: number;
    productName: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  }>;
  delivery: {
    id: number;
    status: string;
    pickupAddress: string;
    dropoffAddress: string;
    pickupLat: number;
    pickupLng: number;
    dropoffLat: number;
    dropoffLng: number;
    payoutAmount: number;
  } | null;
  payment: {
    receiptNumber: string;
    gateway: string;
    gatewayPaymentId: string;
    method: string;
    status: string;
    amount: number;
  } | null;
}

export interface SubscriptionRecord {
  id: number;
  userId: number;
  sellerId?: number | null;
  sellerName?: string | null;
  planName: string;
  cadence: 'weekly' | 'monthly';
  dietaryType: 'veg' | 'nonveg' | 'both';
  mealTypes: string[];
  deliveryDays: string[];
  goal: string;
  mealsPerDay: number;
  price: number;
  status: 'active' | 'paused' | 'cancelled';
  startDate: string;
  nextDeliveryDate?: string | null;
  paymentHistory: Array<{
    date: string;
    amount: number;
    status: string;
    reference: string;
  }>;
  createdAt: string;
}

export interface GroupOrderItem {
  id: number;
  groupOrderId: number;
  participantName: string;
  participantUserId?: number | null;
  productId: number;
  productName: string;
  imageUrl?: string;
  quantity: number;
  unitPrice: number;
  paidStatus: 'unpaid' | 'paid';
  createdAt: string;
}

export interface GroupOrder {
  id: number;
  inviteCode: string;
  title: string;
  organizerUserId: number;
  organizerName: string;
  sellerId: number;
  sellerName: string;
  sellerMinOrderAmount: number;
  paymentMode: 'individual' | 'organizer_paid';
  status: 'open' | 'confirmed' | 'cancelled';
  deliveryAddress: string;
  createdAt: string;
  items: GroupOrderItem[];
}

export interface SurplusListing {
  id: number;
  sellerId: number;
  sellerName: string;
  sellerCity: string;
  sellerAddress: string;
  productId: number;
  productName: string;
  imageUrl: string;
  isVeg: boolean;
  calories: number;
  proteinGrams: number;
  title: string;
  freshnessNote: string;
  originalPrice: number;
  surplusPrice: number;
  quantityTotal: number;
  quantityRemaining: number;
  preparedAt: string;
  safeUntil: string;
  pickupDeadline: string;
  isActive: boolean;
}

export interface WeeklyMealSlotItem {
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
}

export interface WeeklyMealPlanDay {
  day: string;
  meals: WeeklyMealSlotItem[];
}

export interface WeeklyMealPlan {
  id?: number;
  title: string;
  goal: string;
  dietPreference: string;
  dailyBudget: number;
  allergies: string;
  mealsPerDay: number;
  planData: WeeklyMealPlanDay[];
  shoppingList: Array<{
    productId: number;
    productName: string;
    count: number;
    unitPrice: number;
  }>;
  estimatedWeeklyCost: number;
  createdAt?: string;
}

export interface FoodScanResult {
  likelyDishes: string[];
  visibleIngredients: string[];
  estimatedNutrition: {
    calories: number;
    proteinGrams: number;
    carbsGrams: number;
    fatGrams: number;
  };
  possibleAllergens: string[];
  confidenceNote: string;
  healthierAlternatives: string[];
  matchedProducts: Product[];
}

export type ActivePage =
  | 'welcome'
  | 'home'
  | 'marketplace'
  | 'home-kitchens'
  | 'billing'
  | 'fitfuel'
  | 'subscriptions'
  | 'group-order'
  | 'food-scan'
  | 'save-food'
  | 'meal-planner'
  | 'ai-assistant'
  | 'orders'
  | 'profile'
  | 'seller'
  | 'delivery'
  | 'admin'
  | 'about'
  | 'support'
  | 'privacy'
  | 'terms';
