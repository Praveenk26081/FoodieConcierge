import { count, eq } from 'drizzle-orm';
import { hashPassword } from '../middleware/auth.ts';
import { db } from './index.ts';
import {
  addresses,
  categories,
  complaints,
  coupons,
  deliveries,
  deliveryPartners,
  groupOrderItems,
  groupOrders,
  mealSubscriptions,
  notifications,
  orderItems,
  orders,
  payments,
  products,
  reviews,
  sellerDocuments,
  sellerPayouts,
  sellerProfiles,
  surplusListings,
  userProfiles,
  users,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeedData(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeedIfEmpty().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeedIfEmpty(): Promise<void> {
  const [{ value: categoryCount }] = await db.select({ value: count() }).from(categories);
  if (Number(categoryCount) > 0) {
    await ensureEnhancementSeedData();
    return;
  }

  const demoPasswordHash = hashPassword('FoodieBot#2026');

  const insertedUsers = await db
    .insert(users)
    .values([
      {
        uid: 'demo_customer_ananya',
        email: 'ananya@foodiebot.in',
        name: 'Ananya Sundaram',
        phone: '+91 98401 11223',
        passwordHash: demoPasswordHash,
        role: 'customer',
        loyaltyPoints: 420,
        referralCode: 'ANANYA50',
      },
      {
        uid: 'demo_seller_amma',
        email: 'amma.kitchen@foodiebot.in',
        name: 'Meenakshi Amma',
        phone: '+91 98402 22334',
        passwordHash: demoPasswordHash,
        role: 'seller',
        loyaltyPoints: 180,
        referralCode: 'AMMAHOME',
      },
      {
        uid: 'demo_seller_fitfuel',
        email: 'fitfuel.kitchen@foodiebot.in',
        name: 'Vikram Menon',
        phone: '+91 98403 33445',
        passwordHash: demoPasswordHash,
        role: 'seller',
        loyaltyPoints: 250,
        referralCode: 'FITFUELPRO',
      },
      {
        uid: 'demo_seller_farm',
        email: 'greenharvest@foodiebot.in',
        name: 'Senthil Nathan',
        phone: '+91 98404 44556',
        passwordHash: demoPasswordHash,
        role: 'seller',
        loyaltyPoints: 150,
        referralCode: 'FARMFRESH',
      },
      {
        uid: 'demo_seller_pending',
        email: 'kavitha.homefoods@foodiebot.in',
        name: 'Kavitha Rajan',
        phone: '+91 98405 55667',
        passwordHash: demoPasswordHash,
        role: 'seller',
        loyaltyPoints: 100,
        referralCode: 'KAVITHA20',
      },
      {
        uid: 'demo_delivery_karthik',
        email: 'karthik.rider@foodiebot.in',
        name: 'Karthik Subramanian',
        phone: '+91 98406 66778',
        passwordHash: demoPasswordHash,
        role: 'delivery',
        loyaltyPoints: 310,
        referralCode: 'KARTHIKGO',
      },
    ])
    .returning();

  const [customerUser, sellerAmma, sellerFitFuel, sellerFarm, sellerPending, deliveryUser] =
    insertedUsers;

  await db.insert(userProfiles).values({
    userId: customerUser.id,
    dietaryPreference: 'high_protein',
    fitnessGoal: 'muscle_gain',
    dailyCalorieTarget: 2250,
    dailyProteinTarget: 125,
  });

  const [defaultAddress] = await db
    .insert(addresses)
    .values([
      {
        userId: customerUser.id,
        label: 'Home',
        recipientName: 'Ananya Sundaram',
        phone: '+91 98401 11223',
        street: '42 Cathedral Road, Gopalapuram',
        city: 'Chennai',
        pincode: '600086',
        lat: 13.0499,
        lng: 80.2565,
        isDefault: true,
      },
      {
        userId: customerUser.id,
        label: 'Office',
        recipientName: 'Ananya Sundaram',
        phone: '+91 98401 11223',
        street: 'Tidel Park, Taramani OMR',
        city: 'Chennai',
        pincode: '600113',
        lat: 12.9897,
        lng: 80.2489,
        isDefault: false,
      },
    ])
    .returning();

  const insertedCategories = await db
    .insert(categories)
    .values([
      {
        slug: 'homemade-food',
        name: 'Homemade Food',
        nameTa: 'வீட்டு உணவு',
        groupType: 'marketplace',
        description: 'Warm, FSSAI-registered meals prepared fresh in local neighborhood kitchens.',
        sortOrder: 1,
      },
      {
        slug: 'restaurants',
        name: 'Restaurants',
        nameTa: 'உணவகங்கள்',
        groupType: 'marketplace',
        description: 'Chef-led artisanal kitchens and curated neighbourhood dining.',
        sortOrder: 2,
      },
      {
        slug: 'healthy-meals',
        name: 'Healthy Meals',
        nameTa: 'ஆரோக்கிய உணவு',
        groupType: 'fitfuel',
        description: 'Macro-balanced plates built for sustained energy and wellness.',
        sortOrder: 3,
      },
      {
        slug: 'fruits-vegetables',
        name: 'Fruits & Vegetables',
        nameTa: 'பழங்கள் & காய்கறிகள்',
        groupType: 'marketplace',
        description: 'Harvest-morning farm produce, seasonal mangoes, greens, and organic baskets.',
        sortOrder: 4,
      },
      {
        slug: 'salads',
        name: 'Salads',
        nameTa: 'சாலடுகள்',
        groupType: 'fitfuel',
        description: 'Crisp microgreens, sprouted bowls, and cold-pressed dressings.',
        sortOrder: 5,
      },
      {
        slug: 'protein-foods',
        name: 'Protein Foods',
        nameTa: 'புரத உணவுகள்',
        groupType: 'fitfuel',
        description: 'High-protein chicken, paneer, and egg bowls tailored for strength training.',
        sortOrder: 6,
      },
      {
        slug: 'smoothies',
        name: 'Smoothies',
        nameTa: 'ஸ்மூத்திகள்',
        groupType: 'fitfuel',
        description: 'Zero-refined-sugar cold smoothies and fresh botanical juices.',
        sortOrder: 7,
      },
      {
        slug: 'millet-meals',
        name: 'Millet Meals',
        nameTa: 'சிறுதானிய உணவுகள்',
        groupType: 'fitfuel',
        description: 'Traditional foxtail, little millet, and ragi bowls for slow-release carbs.',
        sortOrder: 8,
      },
    ])
    .returning();

  const catMap = Object.fromEntries(insertedCategories.map((c) => [c.slug, c.id]));

  const insertedSellers = await db
    .insert(sellerProfiles)
    .values([
      {
        userId: sellerAmma.id,
        businessName: "Amma's Heritage Home Kitchen",
        sellerType: 'home_chef',
        bio: 'Small-batch South Indian millet tiffins, wood-pressed oils, and zero-preservative home meals.',
        city: 'Chennai',
        address: '14 Luz Church Road, Mylapore, Chennai',
        lat: 13.0338,
        lng: 80.2677,
        fssaiNumber: '22426541000891',
        bankAccountMasked: 'HDFC-XXXX-8812',
        upiId: 'ammakitchen@okhdfcbank',
        preparationNotes: 'Cooked fresh per meal slot in stainless steel & brassware.',
        rating: 4.9,
        reviewCount: 312,
        minOrderAmount: 99,
        deliveryFee: 20,
        commissionRate: 0.1,
        verificationStatus: 'approved',
        isOpen: true,
        avatarUrl: '/src/assets/images/chef_home_kitchen_portrait_1797527659806.jpg',
      },
      {
        userId: sellerFitFuel.id,
        businessName: 'FitFuel Macro Kitchen',
        sellerType: 'fitfuel_kitchen',
        bio: 'Precision-portioned high-protein chicken, paneer, and quinoa bowls for athletes.',
        city: 'Chennai',
        address: '88 Nungambakkam High Road, Chennai',
        lat: 13.0569,
        lng: 80.2425,
        fssaiNumber: '12426009001452',
        bankAccountMasked: 'ICICI-XXXX-4410',
        upiId: 'fitfuel@icici',
        preparationNotes: 'Sous-vide & grilled protein batches prepared every 2 hours.',
        rating: 4.8,
        reviewCount: 248,
        minOrderAmount: 120,
        deliveryFee: 25,
        commissionRate: 0.12,
        verificationStatus: 'approved',
        isOpen: true,
        avatarUrl: '/src/assets/images/product_fitfuel_protein_bowl_1797527657963.jpg',
      },
      {
        userId: sellerFarm.id,
        businessName: 'GreenHarvest Organic Farms',
        sellerType: 'farm',
        bio: 'Direct-from-orchard Alphonso mangoes, leafy greens, sprouts, and cold-pressed blends.',
        city: 'Chennai',
        address: '21 ECR Farm Hub, Thiruvanmiyur, Chennai',
        lat: 12.983,
        lng: 80.2594,
        fssaiNumber: '12426112002901',
        bankAccountMasked: 'SBI-XXXX-3109',
        upiId: 'greenharvest@sbi',
        preparationNotes: 'Harvested at 5:30 AM daily; zero wax coating.',
        rating: 4.7,
        reviewCount: 189,
        minOrderAmount: 100,
        deliveryFee: 15,
        commissionRate: 0.08,
        verificationStatus: 'approved',
        isOpen: true,
        avatarUrl: '/src/assets/images/product_fresh_produce_basket_1797527659014.jpg',
      },
      {
        userId: sellerPending.id,
        businessName: 'Kavitha Millet & Tiffin Studio',
        sellerType: 'home_chef',
        bio: 'Authentic Chettinad snacks, palm-jaggery sweets, and dinner millet boxes.',
        city: 'Chennai',
        address: '9 Besant Nagar 4th Avenue, Chennai',
        lat: 13.0002,
        lng: 80.2668,
        fssaiNumber: '22426991004412',
        bankAccountMasked: 'AXIS-XXXX-7743',
        upiId: 'kavithakitchen@axisbank',
        preparationNotes: '100% cold-pressed sesame oil & heirloom rice varieties.',
        rating: 4.8,
        reviewCount: 12,
        minOrderAmount: 110,
        deliveryFee: 25,
        commissionRate: 0.12,
        verificationStatus: 'pending',
        isOpen: true,
        avatarUrl: '/src/assets/images/product_home_kitchen_thali_1797527657312.jpg',
      },
    ])
    .returning();

  const [ammaSeller, fitFuelSeller, farmSeller, pendingSeller] = insertedSellers;

  await db.insert(sellerDocuments).values([
    {
      sellerId: ammaSeller.id,
      docType: 'fssai',
      docNumber: '22426541000891',
      fileName: 'amma_fssai_registration.pdf',
      status: 'verified',
    },
    {
      sellerId: fitFuelSeller.id,
      docType: 'fssai',
      docNumber: '12426009001452',
      fileName: 'fitfuel_fssai_license.pdf',
      status: 'verified',
    },
    {
      sellerId: pendingSeller.id,
      docType: 'fssai',
      docNumber: '22426991004412',
      fileName: 'kavitha_fssai_certificate.pdf',
      status: 'pending',
    },
  ]);

  const insertedProducts = await db
    .insert(products)
    .values([
      {
        sellerId: ammaSeller.id,
        categoryId: catMap['homemade-food'],
        name: 'Homemade Foxtail Millet Thali & Idli Box',
        nameTa: 'தினை அரிசி வீட்டு உணவு பெட்டி',
        slug: 'homemade-foxtail-millet-thali',
        description:
          'Steamed soft idlis, foxtail millet pongal, slow-simmered vegetable sambar, seasonal poriyal, and fresh mint chutney prepared in a home kitchen.',
        price: 160,
        discountPrice: 135,
        isVeg: true,
        mealSlot: 'lunch',
        isPreorder: false,
        isSurplusOffer: false,
        ingredients: 'Foxtail millet, parboiled idli rice, moong dal, drumstick, carrots, cold-pressed gingelly oil, curry leaves, mint.',
        allergens: 'Cashews (garnish), Mustard',
        calories: 440,
        proteinGrams: 16,
        carbsGrams: 68,
        fatGrams: 11,
        nutritionVerified: false,
        minOrderQty: 1,
        maxOrderQty: 8,
        stockQty: 30,
        prepTimeMins: 20,
        deliveryEstMins: 32,
        imageUrl: '/src/assets/images/product_home_kitchen_thali_1797527657312.jpg',
        galleryUrls: [
          '/src/assets/images/product_home_kitchen_thali_1797527657312.jpg',
          '/src/assets/images/hero_foodiebot_marketplace_1797527656970.jpg',
        ],
        rating: 4.9,
        orderCount: 420,
      },
      {
        sellerId: fitFuelSeller.id,
        categoryId: catMap['protein-foods'],
        name: 'Herb Grilled Chicken & Quinoa Protein Bowl',
        nameTa: 'புரத சிக்கன் குயினோவா பவுல்',
        slug: 'herb-grilled-chicken-quinoa-bowl',
        description:
          '42g complete protein from herb-roasted chicken breast paired with fluffy quinoa, roasted sweet potatoes, hass avocado, steamed broccoli, and tahini drizzle.',
        price: 260,
        discountPrice: 229,
        isVeg: false,
        mealSlot: 'all_day',
        isPreorder: false,
        isSurplusOffer: false,
        ingredients: 'Chicken breast (180g), organic white quinoa, sweet potato, broccoli, avocado, sesame tahini, rosemary, olive oil.',
        allergens: 'Sesame',
        calories: 510,
        proteinGrams: 42,
        carbsGrams: 44,
        fatGrams: 16,
        nutritionVerified: true,
        minOrderQty: 1,
        maxOrderQty: 10,
        stockQty: 40,
        prepTimeMins: 18,
        deliveryEstMins: 28,
        imageUrl: '/src/assets/images/product_fitfuel_protein_bowl_1797527657963.jpg',
        galleryUrls: [
          '/src/assets/images/product_fitfuel_protein_bowl_1797527657963.jpg',
          '/src/assets/images/hero_foodiebot_marketplace_1797527656970.jpg',
        ],
        rating: 4.9,
        orderCount: 510,
      },
      {
        sellerId: fitFuelSeller.id,
        categoryId: catMap['salads'],
        name: 'Charred Paneer & Pomegranate Superfood Salad',
        nameTa: 'பன்னீர் மாதுளை சாலட்',
        slug: 'charred-paneer-pomegranate-salad',
        description:
          'High-protein grilled malai paneer cubes over baby spinach, arugula, ruby pomegranate pearls, toasted almonds, and cold-pressed lemon dressing.',
        price: 150,
        discountPrice: 120,
        isVeg: true,
        mealSlot: 'dinner',
        isPreorder: false,
        isSurplusOffer: false,
        ingredients: 'Fresh cottage cheese (130g), baby spinach, rocket leaves, pomegranate, cherry tomatoes, cucumber, roasted almonds, lime.',
        allergens: 'Dairy, Tree Nuts (Almonds)',
        calories: 360,
        proteinGrams: 24,
        carbsGrams: 22,
        fatGrams: 18,
        nutritionVerified: true,
        minOrderQty: 1,
        maxOrderQty: 10,
        stockQty: 35,
        prepTimeMins: 12,
        deliveryEstMins: 25,
        imageUrl: '/src/assets/images/product_fresh_salad_fruit_1797527662676.jpg',
        galleryUrls: ['/src/assets/images/product_fresh_salad_fruit_1797527662676.jpg'],
        rating: 4.8,
        orderCount: 380,
      },
      {
        sellerId: farmSeller.id,
        categoryId: catMap['fruits-vegetables'],
        name: 'Organic Harvest Box (Mangoes, Avocado & Greens)',
        nameTa: 'இயற்கை பழங்கள் & காய்கறி பெட்டி',
        slug: 'organic-harvest-produce-box',
        description:
          'Farm-morning harvest crate with 1kg ripe Alphonso mangoes, 2 Hass avocados, 2 pomegranates, vine cherry tomatoes, fresh baby spinach, and lemons.',
        price: 399,
        discountPrice: 329,
        isVeg: true,
        mealSlot: 'all_day',
        isPreorder: false,
        isSurplusOffer: false,
        ingredients: 'Alphonso mangoes, baby spinach, pomegranate, avocados, vine cherry tomatoes, unwaxed lemons.',
        allergens: 'None',
        calories: 620,
        proteinGrams: 11,
        carbsGrams: 118,
        fatGrams: 22,
        nutritionVerified: false,
        minOrderQty: 1,
        maxOrderQty: 5,
        stockQty: 20,
        prepTimeMins: 10,
        deliveryEstMins: 38,
        imageUrl: '/src/assets/images/product_fresh_produce_basket_1797527659014.jpg',
        galleryUrls: ['/src/assets/images/product_fresh_produce_basket_1797527659014.jpg'],
        rating: 4.8,
        orderCount: 275,
      },
      {
        sellerId: ammaSeller.id,
        categoryId: catMap['millet-meals'],
        name: 'Warm Millet Vegetable Dinner Bowl',
        nameTa: 'சிறுதானிய காய்கறி இரவு உணவு',
        slug: 'warm-millet-vegetable-dinner-bowl',
        description:
          'Light, comforting dinner bowl of little millet khichdi tossed with seasonal beans, carrots, green peas, and roasted cumin ghee.',
        price: 120,
        discountPrice: 100,
        isVeg: true,
        mealSlot: 'dinner',
        isPreorder: false,
        isSurplusOffer: false,
        ingredients: 'Little millet (samai), yellow moong dal, carrots, french beans, peas, cow ghee, cumin, black pepper.',
        allergens: 'Dairy (Ghee)',
        calories: 310,
        proteinGrams: 13,
        carbsGrams: 48,
        fatGrams: 7,
        nutritionVerified: false,
        minOrderQty: 1,
        maxOrderQty: 10,
        stockQty: 40,
        prepTimeMins: 15,
        deliveryEstMins: 30,
        imageUrl: '/src/assets/images/hero_foodiebot_marketplace_1797527656970.jpg',
        galleryUrls: ['/src/assets/images/hero_foodiebot_marketplace_1797527656970.jpg'],
        rating: 4.9,
        orderCount: 495,
      },
      {
        sellerId: farmSeller.id,
        categoryId: catMap['smoothies'],
        name: 'Alphonso Mango & Chia Protein Smoothie',
        nameTa: 'மாம்பழம் சியா ஸ்மூத்தி',
        slug: 'alphonso-mango-chia-smoothie',
        description:
          'Cold-blended fresh Alphonso mango, Greek yogurt, soaked chia seeds, toasted coconut flakes, and garden mint. Zero added sugar.',
        price: 145,
        discountPrice: 125,
        isVeg: true,
        mealSlot: 'breakfast',
        isPreorder: false,
        isSurplusOffer: false,
        ingredients: 'Alphonso mango pulp, strained Greek yogurt, organic chia seeds, coconut water, fresh mint.',
        allergens: 'Dairy',
        calories: 240,
        proteinGrams: 14,
        carbsGrams: 34,
        fatGrams: 6,
        nutritionVerified: true,
        minOrderQty: 1,
        maxOrderQty: 8,
        stockQty: 28,
        prepTimeMins: 8,
        deliveryEstMins: 24,
        imageUrl: '/src/assets/images/product_fresh_salad_fruit_1797527662676.jpg',
        galleryUrls: ['/src/assets/images/product_fresh_salad_fruit_1797527662676.jpg'],
        rating: 4.8,
        orderCount: 310,
      },
      {
        sellerId: fitFuelSeller.id,
        categoryId: catMap['healthy-meals'],
        name: 'Pepper Egg White & Sprouts Power Platter',
        nameTa: 'முட்டை வெள்ளை முளைக்கட்டிய பயறு தட்டு',
        slug: 'pepper-egg-white-sprouts-platter',
        description:
          'Five spiced egg whites with steamed green moong sprouts, roasted bell peppers, and sweet corn. Designed for lean recovery.',
        price: 165,
        discountPrice: 130,
        isVeg: false,
        mealSlot: 'dinner',
        isPreorder: false,
        isSurplusOffer: true,
        ingredients: 'Egg whites (5), green gram sprouts, red & yellow bell peppers, sweet corn, crushed black pepper, olive oil.',
        allergens: 'Eggs',
        calories: 265,
        proteinGrams: 31,
        carbsGrams: 22,
        fatGrams: 5,
        nutritionVerified: true,
        minOrderQty: 1,
        maxOrderQty: 12,
        stockQty: 22,
        prepTimeMins: 14,
        deliveryEstMins: 26,
        imageUrl: '/src/assets/images/product_fitfuel_protein_bowl_1797527657963.jpg',
        galleryUrls: ['/src/assets/images/product_fitfuel_protein_bowl_1797527657963.jpg'],
        rating: 4.7,
        orderCount: 215,
      },
      {
        sellerId: ammaSeller.id,
        categoryId: catMap['restaurants'],
        name: 'Family Sunday Feast Meal Combo (Serves 4)',
        nameTa: 'குடும்ப சிறப்பு உணவு காம்போ',
        slug: 'family-sunday-feast-combo',
        description:
          'Complete family meal box with 4 portions of herbal millet pulao, paneer masala, vegetable korma, raita, and palm-jaggery payasam.',
        price: 540,
        discountPrice: 460,
        isVeg: true,
        mealSlot: 'dinner',
        isPreorder: true,
        isSurplusOffer: false,
        ingredients: 'Seeraga samba millet, farm paneer, seasonal vegetables, curd, palm jaggery, cardamom, ghee.',
        allergens: 'Dairy, Cashews',
        calories: 1680,
        proteinGrams: 52,
        carbsGrams: 210,
        fatGrams: 48,
        nutritionVerified: false,
        minOrderQty: 1,
        maxOrderQty: 4,
        stockQty: 12,
        prepTimeMins: 35,
        deliveryEstMins: 48,
        imageUrl: '/src/assets/images/product_home_kitchen_thali_1797527657312.jpg',
        galleryUrls: ['/src/assets/images/product_home_kitchen_thali_1797527657312.jpg'],
        rating: 4.9,
        orderCount: 168,
      },
      {
        sellerId: farmSeller.id,
        categoryId: catMap['salads'],
        name: 'Zero-Waste Evening Fresh Fruit & Sprouts Bowl',
        nameTa: 'மாலை பழம் & முளைக்கட்டிய பயறு கிண்ணம்',
        slug: 'evening-fresh-fruit-sprouts-bowl',
        description:
          'Surplus-saver fresh cut mango, pomegranate, cucumber, and sprouted moong tossed with chaat spice and lime — 30% off evening harvest.',
        price: 170,
        discountPrice: 119,
        isVeg: true,
        mealSlot: 'snacks',
        isPreorder: false,
        isSurplusOffer: true,
        ingredients: 'Cut mango, pomegranate arils, moong sprouts, cucumber, pink salt, fresh lime juice.',
        allergens: 'None',
        calories: 215,
        proteinGrams: 9,
        carbsGrams: 41,
        fatGrams: 2,
        nutritionVerified: false,
        minOrderQty: 1,
        maxOrderQty: 6,
        stockQty: 14,
        prepTimeMins: 8,
        deliveryEstMins: 22,
        imageUrl: '/src/assets/images/hero_foodiebot_marketplace_1797527656970.jpg',
        galleryUrls: ['/src/assets/images/hero_foodiebot_marketplace_1797527656970.jpg'],
        rating: 4.8,
        orderCount: 190,
      },
      {
        sellerId: fitFuelSeller.id,
        categoryId: catMap['smoothies'],
        name: 'Spinach Avocado Spirulina Green Smoothie',
        nameTa: 'கீரை அவகேடோ கிரீன் ஸ்மூத்தி',
        slug: 'spinach-avocado-green-smoothie',
        description:
          'Nutrient-dense recovery shake with organic baby spinach, Hass avocado, banana, chia seeds, and chilled almond milk.',
        price: 155,
        discountPrice: 139,
        isVeg: true,
        mealSlot: 'breakfast',
        isPreorder: false,
        isSurplusOffer: false,
        ingredients: 'Baby spinach, Hass avocado, Cavendish banana, unsweetened almond milk, chia seeds, mint.',
        allergens: 'Tree Nuts (Almonds)',
        calories: 230,
        proteinGrams: 8,
        carbsGrams: 26,
        fatGrams: 11,
        nutritionVerified: true,
        minOrderQty: 1,
        maxOrderQty: 8,
        stockQty: 25,
        prepTimeMins: 7,
        deliveryEstMins: 22,
        imageUrl: '/src/assets/images/hero_foodiebot_marketplace_1797527656970.jpg',
        galleryUrls: ['/src/assets/images/hero_foodiebot_marketplace_1797527656970.jpg'],
        rating: 4.7,
        orderCount: 142,
      },
    ])
    .returning();

  await db.insert(coupons).values([
    {
      code: 'FRESH50',
      description: 'Flat ₹50 off on orders above ₹199',
      discountType: 'flat',
      discountValue: 50,
      minOrderAmount: 199,
      maxDiscount: 50,
      isActive: true,
    },
    {
      code: 'FITFUEL20',
      description: '20% off (up to ₹120) on healthy protein bowls',
      discountType: 'percent',
      discountValue: 20,
      minOrderAmount: 249,
      maxDiscount: 120,
      isActive: true,
    },
    {
      code: 'HOMECHEF15',
      description: '15% off homemade tiffins & millet boxes',
      discountType: 'percent',
      discountValue: 15,
      minOrderAmount: 149,
      maxDiscount: 80,
      isActive: true,
    },
  ]);

  const [partner] = await db
    .insert(deliveryPartners)
    .values({
      userId: deliveryUser.id,
      fullName: 'Karthik Subramanian',
      phone: '+91 98406 66778',
      vehicleType: 'Ather EV Scooter',
      vehicleNumber: 'TN-09-EV-4821',
      licenseNumber: 'TN0920190044123',
      city: 'Chennai',
      currentLat: 13.045,
      currentLng: 80.262,
      isAvailable: true,
      verificationStatus: 'approved',
      totalDeliveries: 148,
      totalEarnings: 7420,
      rating: 4.9,
    })
    .returning();

  // Seed one active order in transit + one delivered order for immediate live tracking & analytics
  const [activeOrder] = await db
    .insert(orders)
    .values([
      {
        orderNumber: 'FB-2026-1042',
        customerId: customerUser.id,
        sellerId: fitFuelSeller.id,
        deliveryPartnerId: partner.id,
        addressId: defaultAddress.id,
        deliveryAddressSnapshot: '42 Cathedral Road, Gopalapuram, Chennai 600086',
        deliverySlot: 'ASAP (25-30 mins)',
        deliveryMethod: 'reusable_pack',
        status: 'out_for_delivery',
        subtotal: 349,
        discountAmount: 15,
        deliveryFee: 25,
        taxAmount: 17,
        totalAmount: 376,
        commissionAmount: 40,
        sellerEarnings: 294,
        paymentMethod: 'upi',
        paymentStatus: 'verified',
        etaMinutes: 14,
      },
      {
        orderNumber: 'FB-2026-1019',
        customerId: customerUser.id,
        sellerId: ammaSeller.id,
        deliveryPartnerId: partner.id,
        addressId: defaultAddress.id,
        deliveryAddressSnapshot: '42 Cathedral Road, Gopalapuram, Chennai 600086',
        deliverySlot: 'Lunch 12:30 PM',
        deliveryMethod: 'standard',
        status: 'delivered',
        subtotal: 235,
        discountAmount: 0,
        deliveryFee: 20,
        taxAmount: 12,
        totalAmount: 267,
        commissionAmount: 24,
        sellerEarnings: 211,
        paymentMethod: 'card',
        paymentStatus: 'verified',
        etaMinutes: 0,
      },
    ])
    .returning();

  await db.insert(orderItems).values([
    {
      orderId: activeOrder.id,
      productId: insertedProducts[1].id,
      productName: insertedProducts[1].name,
      quantity: 1,
      unitPrice: 229,
      totalPrice: 229,
    },
    {
      orderId: activeOrder.id,
      productId: insertedProducts[2].id,
      productName: insertedProducts[2].name,
      quantity: 1,
      unitPrice: 120,
      totalPrice: 120,
    },
  ]);

  await db.insert(payments).values({
    orderId: activeOrder.id,
    userId: customerUser.id,
    gateway: 'razorpay',
    gatewayOrderId: 'order_RZP_1042',
    gatewayPaymentId: 'pay_RZP_998124',
    method: 'upi',
    amount: 376,
    status: 'captured',
    receiptNumber: 'RCPT-FB-1042',
  });

  await db.insert(deliveries).values({
    orderId: activeOrder.id,
    partnerId: partner.id,
    pickupAddress: fitFuelSeller.address,
    dropoffAddress: '42 Cathedral Road, Gopalapuram, Chennai 600086',
    pickupLat: fitFuelSeller.lat,
    pickupLng: fitFuelSeller.lng,
    dropoffLat: defaultAddress.lat,
    dropoffLng: defaultAddress.lng,
    status: 'in_transit',
    payoutAmount: 45,
  });

  await db.insert(reviews).values([
    {
      userId: customerUser.id,
      productId: insertedProducts[0].id,
      sellerId: ammaSeller.id,
      rating: 5,
      comment:
        'Tastes exactly like homemade millet pongal with zero heaviness. Warm brass-style eco packaging arrived right on time.',
      sellerReply: 'Thank you Ananya! Cooked fresh this morning with heirloom foxtail millet.',
    },
    {
      userId: customerUser.id,
      productId: insertedProducts[1].id,
      sellerId: fitFuelSeller.id,
      rating: 5,
      comment:
        'Consistent 42g protein after evening gym sessions and the tahini dressing is clean and fresh.',
    },
  ]);

  await db.insert(mealSubscriptions).values({
    userId: customerUser.id,
    planName: 'FitFuel High-Protein Weekday Plan',
    cadence: 'weekly',
    goal: 'muscle_gain',
    mealsPerDay: 2,
    price: 1890,
    status: 'active',
    startDate: '2026-12-14',
  });

  await db.insert(sellerPayouts).values({
    sellerId: ammaSeller.id,
    amount: 4850,
    status: 'paid',
    referenceId: 'UTR-99412031',
    paidAt: new Date(),
  });

  await db.insert(notifications).values({
    userId: customerUser.id,
    title: 'Order FB-2026-1042 Out for Delivery',
    message: 'Karthik is 1.4 km away on Ather EV Scooter with your FitFuel bowl.',
    type: 'order',
  });

  await db.insert(complaints).values({
    userId: customerUser.id,
    orderId: activeOrder.id,
    category: 'delivery',
    subject: 'Requesting contactless doorstep drop-off note',
    description: 'Please instruct delivery partners to ring once and place eco-pack on lobby shelf.',
    status: 'open',
  });

  await ensureEnhancementSeedData();
}

async function ensureEnhancementSeedData(): Promise<void> {
  // Ensure demo users have onboardingCompleted = true so preview sign-ins open dashboards directly
  await db
    .update(users)
    .set({ onboardingCompleted: true })
    .where(eq(users.email, 'ananya@foodiebot.in'));
  await db
    .update(users)
    .set({ onboardingCompleted: true })
    .where(eq(users.email, 'amma.kitchen@foodiebot.in'));
  await db
    .update(users)
    .set({ onboardingCompleted: true })
    .where(eq(users.email, 'fitfuel.kitchen@foodiebot.in'));
  await db
    .update(users)
    .set({ onboardingCompleted: true })
    .where(eq(users.email, 'greenharvest@foodiebot.in'));
  await db
    .update(users)
    .set({ onboardingCompleted: true })
    .where(eq(users.email, 'karthik.rider@foodiebot.in'));

  // Populate cuisine specialties and realistic distances for seeded sellers
  const sellerMeta = [
    {
      name: "Amma's Heritage Home Kitchen",
      cuisineSpecialty: 'South Indian Millets & Homestyle Tiffins',
      distanceKm: 1.2,
    },
    {
      name: 'FitFuel Macro Kitchen',
      cuisineSpecialty: 'High-Protein Bowls & Lean Nutrition',
      distanceKm: 1.8,
    },
    {
      name: 'GreenHarvest Organic Farms',
      cuisineSpecialty: 'Organic Orchard Produce & Cold Smoothies',
      distanceKm: 3.1,
    },
    {
      name: 'Kavitha Millet & Tiffin Studio',
      cuisineSpecialty: 'Chettinad Snacks & Millet Dinners',
      distanceKm: 2.5,
    },
  ];
  for (const meta of sellerMeta) {
    await db
      .update(sellerProfiles)
      .set({
        cuisineSpecialty: meta.cuisineSpecialty,
        distanceKm: meta.distanceKm,
        supportsRecurringMeals: true,
      })
      .where(eq(sellerProfiles.businessName, meta.name));
  }

  // Ensure demo subscription has sellerId & schedule metadata
  const [ammaSeller] = await db
    .select()
    .from(sellerProfiles)
    .where(eq(sellerProfiles.businessName, "Amma's Heritage Home Kitchen"))
    .limit(1);
  if (ammaSeller) {
    await db
      .update(mealSubscriptions)
      .set({
        sellerId: ammaSeller.id,
        dietaryType: 'both',
        mealTypes: ['lunch', 'dinner'],
        deliveryDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
        nextDeliveryDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
        paymentHistory: [
          {
            date: '2026-12-14',
            amount: 1890,
            status: 'paid',
            reference: 'SUB-RZP-88410',
          },
        ],
      })
      .where(eq(mealSubscriptions.planName, 'FitFuel High-Protein Weekday Plan'));
  }

  // Seed fresh Surplus Food batches if none exist
  const [{ value: surplusCount }] = await db.select({ value: count() }).from(surplusListings);
  if (Number(surplusCount) === 0) {
    const allProds = await db.select().from(products);
    const allSellers = await db.select().from(sellerProfiles);
    const now = Date.now();
    const fruitBowl = allProds.find((p) => p.slug === 'evening-fresh-fruit-sprouts-bowl') ?? allProds[0];
    const milletBowl = allProds.find((p) => p.slug === 'warm-millet-vegetable-dinner-bowl') ?? allProds[1] ?? allProds[0];
    const eggPlatter = allProds.find((p) => p.slug === 'pepper-egg-white-sprouts-platter') ?? allProds[2] ?? allProds[0];

    const batchesToInsert = [];
    if (fruitBowl) {
      batchesToInsert.push({
        sellerId: fruitBowl.sellerId,
        productId: fruitBowl.id,
        title: 'Fresh Evening Fruit & Sprouts Harvest Batch',
        freshnessNote: 'Cut and packed at 4:00 PM today from morning farm harvest. Keep chilled.',
        originalPrice: fruitBowl.price,
        surplusPrice: Math.max(69, Math.round(fruitBowl.price * 0.55)),
        quantityTotal: 10,
        quantityRemaining: 7,
        preparedAt: new Date(now - 90 * 60 * 1000),
        safeUntil: new Date(now + 6 * 60 * 60 * 1000),
        pickupDeadline: new Date(now + 4 * 60 * 60 * 1000),
        isActive: true,
      });
    }
    if (milletBowl) {
      batchesToInsert.push({
        sellerId: milletBowl.sellerId,
        productId: milletBowl.id,
        title: 'Evening Batch: Warm Little Millet Khichdi',
        freshnessNote: 'Prepared in fresh clay-pot batch 1 hour ago; extra portions packed hot.',
        originalPrice: milletBowl.price,
        surplusPrice: Math.max(60, Math.round(milletBowl.price * 0.6)),
        quantityTotal: 8,
        quantityRemaining: 5,
        preparedAt: new Date(now - 60 * 60 * 1000),
        safeUntil: new Date(now + 5 * 60 * 60 * 1000),
        pickupDeadline: new Date(now + 3 * 60 * 60 * 1000),
        isActive: true,
      });
    }
    if (eggPlatter && allSellers.length > 0) {
      batchesToInsert.push({
        sellerId: eggPlatter.sellerId,
        productId: eggPlatter.id,
        title: 'Gym Evening Surplus: Pepper Egg White & Sprouts',
        freshnessNote: 'High-protein post-workout batch made at 5:30 PM. Same-evening consumption.',
        originalPrice: eggPlatter.price,
        surplusPrice: Math.max(75, Math.round(eggPlatter.price * 0.58)),
        quantityTotal: 6,
        quantityRemaining: 4,
        preparedAt: new Date(now - 45 * 60 * 1000),
        safeUntil: new Date(now + 4.5 * 60 * 60 * 1000),
        pickupDeadline: new Date(now + 3 * 60 * 60 * 1000),
        isActive: true,
      });
    }
    if (batchesToInsert.length > 0) {
      await db.insert(surplusListings).values(batchesToInsert);
    }
  }

  // Seed one open sample Group Order if none exist
  const [{ value: groupCount }] = await db.select({ value: count() }).from(groupOrders);
  if (Number(groupCount) === 0 && ammaSeller) {
    const [ananya] = await db
      .select()
      .from(users)
      .where(eq(users.email, 'ananya@foodiebot.in'))
      .limit(1);
    const ammaProds = await db
      .select()
      .from(products)
      .where(eq(products.sellerId, ammaSeller.id));
    if (ananya && ammaProds.length > 0) {
      const [group] = await db
        .insert(groupOrders)
        .values({
          inviteCode: 'FEAST2026',
          title: 'Gopalapuram Studio Lunch Table',
          organizerUserId: ananya.id,
          organizerName: ananya.name,
          sellerId: ammaSeller.id,
          paymentMode: 'individual',
          status: 'open',
          deliveryAddress: '42 Cathedral Road, Gopalapuram, Chennai 600086',
        })
        .returning();

      const firstDish = ammaProds[0];
      const secondDish = ammaProds[1] ?? firstDish;
      await db.insert(groupOrderItems).values([
        {
          groupOrderId: group.id,
          participantName: 'Ananya Sundaram',
          participantUserId: ananya.id,
          productId: firstDish.id,
          quantity: 1,
          unitPrice: firstDish.discountPrice ?? firstDish.price,
          paidStatus: 'paid',
        },
        {
          groupOrderId: group.id,
          participantName: 'Priya Venkatesh',
          participantUserId: null,
          productId: secondDish.id,
          quantity: 1,
          unitPrice: secondDish.discountPrice ?? secondDish.price,
          paidStatus: 'unpaid',
        },
      ]);
    }
  }
}
