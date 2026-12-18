import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  phone: text('phone'),
  passwordHash: text('password_hash'),
  role: text('role').notNull().default('customer'), // customer | seller | delivery | admin
  loyaltyPoints: integer('loyalty_points').notNull().default(120),
  referralCode: text('referral_code').notNull().default('FOODIE100'),
  preferredLang: text('preferred_lang').notNull().default('en'),
  status: text('status').notNull().default('active'), // active | suspended
  marketingNotifications: boolean('marketing_notifications').notNull().default(true),
  onboardingCompleted: boolean('onboarding_completed').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const userProfiles = pgTable('user_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  dietaryPreference: text('dietary_preference').default('all'), // all | veg | non_veg | vegan | healthy | high_protein | low_cal
  fitnessGoal: text('fitness_goal').default('general_fitness'), // muscle_gain | weight_management | general_fitness
  interests: jsonb('interests').$type<string[]>().notNull().default([]),
  allergies: text('allergies').default('None'),
  defaultCity: text('default_city').default('Chennai'),
  dailyCalorieTarget: integer('daily_calorie_target').default(2100),
  dailyProteinTarget: integer('daily_protein_target').default(110),
  avatarUrl: text('avatar_url'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const addresses = pgTable('addresses', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  label: text('label').notNull(),
  recipientName: text('recipient_name').notNull(),
  phone: text('phone').notNull(),
  street: text('street').notNull(),
  city: text('city').notNull(),
  pincode: text('pincode').notNull(),
  lat: doublePrecision('lat').notNull().default(13.0827),
  lng: doublePrecision('lng').notNull().default(80.2707),
  isDefault: boolean('is_default').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  nameTa: text('name_ta').notNull(),
  groupType: text('group_type').notNull().default('marketplace'), // marketplace | fitfuel
  description: text('description').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const sellerProfiles = pgTable('seller_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  businessName: text('business_name').notNull(),
  sellerType: text('seller_type').notNull().default('home_chef'), // restaurant | home_chef | farm | fitfuel_kitchen
  bio: text('bio').notNull(),
  city: text('city').notNull(),
  address: text('address').notNull(),
  lat: doublePrecision('lat').notNull().default(13.0604),
  lng: doublePrecision('lng').notNull().default(80.2496),
  fssaiNumber: text('fssai_number').notNull(),
  bankAccountMasked: text('bank_account_masked').notNull().default('XXXX-4821'),
  upiId: text('upi_id'),
  preparationNotes: text('preparation_notes'),
  rating: doublePrecision('rating').notNull().default(4.8),
  reviewCount: integer('review_count').notNull().default(0),
  minOrderAmount: integer('min_order_amount').notNull().default(99),
  deliveryFee: integer('delivery_fee').notNull().default(25),
  commissionRate: doublePrecision('commission_rate').notNull().default(0.12),
  verificationStatus: text('verification_status').notNull().default('pending'), // pending | approved | rejected | suspended
  isOpen: boolean('is_open').notNull().default(true),
  cuisineSpecialty: text('cuisine_specialty').notNull().default('South Indian & Millets'),
  supportsRecurringMeals: boolean('supports_recurring_meals').notNull().default(true),
  distanceKm: doublePrecision('distance_km').notNull().default(2.4),
  avatarUrl: text('avatar_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const sellerDocuments = pgTable('seller_documents', {
  id: serial('id').primaryKey(),
  sellerId: integer('seller_id')
    .references(() => sellerProfiles.id, { onDelete: 'cascade' })
    .notNull(),
  docType: text('doc_type').notNull(), // fssai | hygiene_cert | id_proof
  docNumber: text('doc_number').notNull(),
  fileName: text('file_name').notNull(),
  status: text('status').notNull().default('pending'), // pending | verified | rejected
  uploadedAt: timestamp('uploaded_at').defaultNow().notNull(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  sellerId: integer('seller_id')
    .references(() => sellerProfiles.id, { onDelete: 'cascade' })
    .notNull(),
  categoryId: integer('category_id')
    .references(() => categories.id)
    .notNull(),
  name: text('name').notNull(),
  nameTa: text('name_ta'),
  slug: text('slug').notNull().unique(),
  description: text('description').notNull(),
  price: integer('price').notNull(),
  discountPrice: integer('discount_price'),
  isVeg: boolean('is_veg').notNull().default(true),
  mealSlot: text('meal_slot').notNull().default('all_day'), // breakfast | lunch | dinner | snacks | all_day
  isPreorder: boolean('is_preorder').notNull().default(false),
  isSurplusOffer: boolean('is_surplus_offer').notNull().default(false),
  ingredients: text('ingredients').notNull(),
  allergens: text('allergens').notNull().default('None declared'),
  calories: integer('calories').notNull().default(320),
  proteinGrams: integer('protein_grams').notNull().default(18),
  carbsGrams: integer('carbs_grams').notNull().default(36),
  fatGrams: integer('fat_grams').notNull().default(10),
  nutritionVerified: boolean('nutrition_verified').notNull().default(false),
  minOrderQty: integer('min_order_qty').notNull().default(1),
  maxOrderQty: integer('max_order_qty').notNull().default(10),
  stockQty: integer('stock_qty').notNull().default(25),
  prepTimeMins: integer('prep_time_mins').notNull().default(20),
  deliveryEstMins: integer('delivery_est_mins').notNull().default(35),
  isAvailable: boolean('is_available').notNull().default(true),
  imageUrl: text('image_url').notNull(),
  galleryUrls: jsonb('gallery_urls').$type<string[]>().notNull().default([]),
  rating: doublePrecision('rating').notNull().default(4.7),
  orderCount: integer('order_count').notNull().default(45),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const cartItems = pgTable('cart_items', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  quantity: integer('quantity').notNull().default(1),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const wishlists = pgTable('wishlists', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const coupons = pgTable('coupons', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  description: text('description').notNull(),
  discountType: text('discount_type').notNull().default('flat'), // flat | percent
  discountValue: integer('discount_value').notNull(),
  minOrderAmount: integer('min_order_amount').notNull().default(199),
  maxDiscount: integer('max_discount').notNull().default(150),
  isActive: boolean('is_active').notNull().default(true),
  expiresAt: timestamp('expires_at'),
});

export const deliveryPartners = pgTable('delivery_partners', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  fullName: text('full_name').notNull(),
  phone: text('phone').notNull(),
  vehicleType: text('vehicle_type').notNull().default('EV Scooter'),
  vehicleNumber: text('vehicle_number').notNull(),
  licenseNumber: text('license_number').notNull(),
  city: text('city').notNull(),
  currentLat: doublePrecision('current_lat').notNull().default(13.0732),
  currentLng: doublePrecision('current_lng').notNull().default(80.2609),
  isAvailable: boolean('is_available').notNull().default(true),
  verificationStatus: text('verification_status').notNull().default('approved'), // pending | approved | suspended
  totalDeliveries: integer('total_deliveries').notNull().default(0),
  totalEarnings: integer('total_earnings').notNull().default(0),
  rating: doublePrecision('rating').notNull().default(4.9),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderNumber: text('order_number').notNull().unique(),
  customerId: integer('customer_id')
    .references(() => users.id)
    .notNull(),
  sellerId: integer('seller_id')
    .references(() => sellerProfiles.id)
    .notNull(),
  deliveryPartnerId: integer('delivery_partner_id').references(() => deliveryPartners.id),
  addressId: integer('address_id').references(() => addresses.id),
  deliveryAddressSnapshot: text('delivery_address_snapshot').notNull(),
  deliverySlot: text('delivery_slot').notNull().default('ASAP (30-40 mins)'),
  deliveryMethod: text('delivery_method').notNull().default('standard'), // standard | scheduled | reusable_pack | group_order
  status: text('status').notNull().default('placed'), // placed | payment_verified | received | accepted | preparing | ready_for_pickup | delivery_assigned | out_for_delivery | delivered | cancelled
  subtotal: integer('subtotal').notNull(),
  discountAmount: integer('discount_amount').notNull().default(0),
  deliveryFee: integer('delivery_fee').notNull().default(25),
  taxAmount: integer('tax_amount').notNull().default(0),
  totalAmount: integer('total_amount').notNull(),
  commissionAmount: integer('commission_amount').notNull().default(0),
  sellerEarnings: integer('seller_earnings').notNull().default(0),
  couponCode: text('coupon_code'),
  paymentMethod: text('payment_method').notNull().default('upi'), // upi | card | netbanking | wallet | cod
  paymentStatus: text('payment_status').notNull().default('verified'), // pending | verified | failed | refunded
  etaMinutes: integer('eta_minutes').notNull().default(32),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id)
    .notNull(),
  productName: text('product_name').notNull(),
  quantity: integer('quantity').notNull(),
  unitPrice: integer('unit_price').notNull(),
  totalPrice: integer('total_price').notNull(),
});

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  gateway: text('gateway').notNull().default('razorpay'), // razorpay | cod
  gatewayOrderId: text('gateway_order_id').notNull(),
  gatewayPaymentId: text('gateway_payment_id').notNull(),
  method: text('method').notNull(),
  amount: integer('amount').notNull(),
  status: text('status').notNull().default('captured'), // created | captured | failed | refunded
  receiptNumber: text('receipt_number').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const deliveries = pgTable('deliveries', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  partnerId: integer('partner_id').references(() => deliveryPartners.id),
  pickupAddress: text('pickup_address').notNull(),
  dropoffAddress: text('dropoff_address').notNull(),
  pickupLat: doublePrecision('pickup_lat').notNull().default(13.0604),
  pickupLng: doublePrecision('pickup_lng').notNull().default(80.2496),
  dropoffLat: doublePrecision('dropoff_lat').notNull().default(13.0827),
  dropoffLng: doublePrecision('dropoff_lng').notNull().default(80.2707),
  status: text('status').notNull().default('awaiting_partner'), // awaiting_partner | assigned | picked_up | in_transit | delivered
  payoutAmount: integer('payout_amount').notNull().default(40),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  productId: integer('product_id').references(() => products.id, { onDelete: 'cascade' }),
  sellerId: integer('seller_id').references(() => sellerProfiles.id, { onDelete: 'cascade' }),
  rating: integer('rating').notNull(),
  comment: text('comment').notNull(),
  sellerReply: text('seller_reply'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  type: text('type').notNull().default('order'), // order | promo | system
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const chatHistory = pgTable('chat_history', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  sessionId: text('session_id').notNull(),
  role: text('role').notNull(), // user | assistant
  message: text('message').notNull(),
  suggestedProductIds: jsonb('suggested_product_ids').$type<number[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const sellerPayouts = pgTable('seller_payouts', {
  id: serial('id').primaryKey(),
  sellerId: integer('seller_id')
    .references(() => sellerProfiles.id, { onDelete: 'cascade' })
    .notNull(),
  amount: integer('amount').notNull(),
  status: text('status').notNull().default('requested'), // requested | processing | paid
  referenceId: text('reference_id').notNull(),
  requestedAt: timestamp('requested_at').defaultNow().notNull(),
  paidAt: timestamp('paid_at'),
});

export const mealSubscriptions = pgTable('meal_subscriptions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  sellerId: integer('seller_id').references(() => sellerProfiles.id),
  planName: text('plan_name').notNull(),
  cadence: text('cadence').notNull().default('weekly'), // weekly | monthly
  dietaryType: text('dietary_type').notNull().default('veg'), // veg | nonveg | both
  mealTypes: jsonb('meal_types').$type<string[]>().notNull().default(['lunch', 'dinner']),
  deliveryDays: jsonb('delivery_days').$type<string[]>().notNull().default(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']),
  goal: text('goal').notNull().default('general_fitness'),
  mealsPerDay: integer('meals_per_day').notNull().default(2),
  price: integer('price').notNull(),
  status: text('status').notNull().default('active'), // active | paused | cancelled
  startDate: text('start_date').notNull(),
  nextDeliveryDate: text('next_delivery_date'),
  paymentHistory: jsonb('payment_history')
    .$type<Array<{ date: string; amount: number; status: string; reference: string }>>()
    .notNull()
    .default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const complaints = pgTable('complaints', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  orderId: integer('order_id').references(() => orders.id),
  category: text('category').notNull().default('food_safety'),
  subject: text('subject').notNull(),
  description: text('description').notNull(),
  status: text('status').notNull().default('open'), // open | investigating | resolved
  adminNotes: text('admin_notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorUserId: integer('actor_user_id').references(() => users.id),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  details: text('details').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const appSettings = pgTable('app_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const groupOrders = pgTable('group_orders', {
  id: serial('id').primaryKey(),
  inviteCode: text('invite_code').notNull().unique(),
  title: text('title').notNull(),
  organizerUserId: integer('organizer_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  organizerName: text('organizer_name').notNull(),
  sellerId: integer('seller_id')
    .references(() => sellerProfiles.id)
    .notNull(),
  paymentMode: text('payment_mode').notNull().default('organizer_paid'), // individual | organizer_paid
  status: text('status').notNull().default('open'), // open | confirmed | cancelled
  deliveryAddress: text('delivery_address').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const groupOrderItems = pgTable('group_order_items', {
  id: serial('id').primaryKey(),
  groupOrderId: integer('group_order_id')
    .references(() => groupOrders.id, { onDelete: 'cascade' })
    .notNull(),
  participantName: text('participant_name').notNull(),
  participantUserId: integer('participant_user_id').references(() => users.id),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  quantity: integer('quantity').notNull().default(1),
  unitPrice: integer('unit_price').notNull(),
  paidStatus: text('paid_status').notNull().default('unpaid'), // unpaid | paid
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const surplusListings = pgTable('surplus_listings', {
  id: serial('id').primaryKey(),
  sellerId: integer('seller_id')
    .references(() => sellerProfiles.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  freshnessNote: text('freshness_note').notNull(),
  originalPrice: integer('original_price').notNull(),
  surplusPrice: integer('surplus_price').notNull(),
  quantityTotal: integer('quantity_total').notNull().default(8),
  quantityRemaining: integer('quantity_remaining').notNull().default(8),
  preparedAt: timestamp('prepared_at').defaultNow().notNull(),
  safeUntil: timestamp('safe_until').notNull(),
  pickupDeadline: timestamp('pickup_deadline').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const weeklyMealPlans = pgTable('weekly_meal_plans', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  goal: text('goal').notNull(),
  dietPreference: text('diet_preference').notNull(),
  dailyBudget: integer('daily_budget').notNull(),
  allergies: text('allergies').notNull().default('None'),
  mealsPerDay: integer('meals_per_day').notNull().default(3),
  planData: jsonb('plan_data')
    .$type<
      Array<{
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
      }>
    >()
    .notNull(),
  shoppingList: jsonb('shopping_list')
    .$type<Array<{ productId: number; productName: string; count: number; unitPrice: number }>>()
    .notNull(),
  estimatedWeeklyCost: integer('estimated_weekly_cost').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
