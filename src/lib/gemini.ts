import { GoogleGenAI } from '@google/genai';
import { and, eq, lte, or, ilike } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { categories, products, sellerProfiles } from '../db/schema.ts';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export interface AssistantProductSnapshot {
  id: number;
  name: string;
  sellerName: string;
  sellerType: string;
  category: string;
  effectivePrice: number;
  originalPrice: number;
  isVeg: boolean;
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  ingredients: string;
  allergens: string;
  mealSlot: string;
  isAvailable: boolean;
  stockQty: number;
  imageUrl: string;
}

async function queryMarketplaceCatalog(filters: {
  maxPrice?: number;
  isVeg?: boolean;
  minProtein?: number;
  maxCalories?: number;
  searchQuery?: string;
  sellerType?: string;
}): Promise<AssistantProductSnapshot[]> {
  const rows = await db
    .select({
      id: products.id,
      name: products.name,
      sellerName: sellerProfiles.businessName,
      sellerType: sellerProfiles.sellerType,
      category: categories.name,
      price: products.price,
      discountPrice: products.discountPrice,
      isVeg: products.isVeg,
      calories: products.calories,
      proteinGrams: products.proteinGrams,
      carbsGrams: products.carbsGrams,
      fatGrams: products.fatGrams,
      ingredients: products.ingredients,
      allergens: products.allergens,
      mealSlot: products.mealSlot,
      isAvailable: products.isAvailable,
      stockQty: products.stockQty,
      imageUrl: products.imageUrl,
    })
    .from(products)
    .innerJoin(sellerProfiles, eq(products.sellerId, sellerProfiles.id))
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .where(
      and(
        eq(products.isAvailable, true),
        eq(sellerProfiles.verificationStatus, 'approved'),
        filters.isVeg !== undefined ? eq(products.isVeg, filters.isVeg) : undefined,
        filters.minProtein ? lte(products.proteinGrams, 9999) : undefined,
        filters.searchQuery
          ? or(
              ilike(products.name, `%${filters.searchQuery}%`),
              ilike(products.ingredients, `%${filters.searchQuery}%`),
              ilike(categories.name, `%${filters.searchQuery}%`),
              ilike(sellerProfiles.businessName, `%${filters.searchQuery}%`),
            )
          : undefined,
      ),
    );

  return rows
    .map((r) => ({
      ...r,
      effectivePrice: r.discountPrice ?? r.price,
      originalPrice: r.price,
    }))
    .filter((r) => {
      if (filters.maxPrice && r.effectivePrice > filters.maxPrice) return false;
      if (filters.minProtein && r.proteinGrams < filters.minProtein) return false;
      if (filters.maxCalories && r.calories > filters.maxCalories) return false;
      if (filters.sellerType && r.sellerType !== filters.sellerType) return false;
      return r.stockQty > 0;
    });
}

export interface AssistantResponsePayload {
  reply: string;
  recommendedProducts: AssistantProductSnapshot[];
  pendingCartProduct?: AssistantProductSnapshot | null;
  demoMode?: boolean;
}

export async function runFoodieBotAssistant(params: {
  message: string;
  lang: 'en' | 'ta';
  history: Array<{ role: 'user' | 'assistant'; message: string }>;
}): Promise<AssistantResponsePayload> {
  const allCatalog = await queryMarketplaceCatalog({});
  const ai = getGeminiClient();

  if (!ai) {
    // Clearly labelled deterministic DB-backed fallback if GEMINI_API_KEY is not configured
    const lower = params.message.toLowerCase();
    const maxPriceMatch = lower.match(/(?:under|below|less than|₹|rs\.?)\s*(\d{2,4})/);
    const maxPrice = maxPriceMatch ? Number(maxPriceMatch[1]) : undefined;
    const isVeg = lower.includes('veg') && !lower.includes('non-veg') ? true : undefined;
    const wantsProtein = lower.includes('protein') || lower.includes('gym') || lower.includes('muscle');
    const wantsLowCal = lower.includes('low cal') || lower.includes('diet') || lower.includes('weight');

    const matches = allCatalog
      .filter((p) => {
        if (maxPrice && p.effectivePrice > maxPrice) return false;
        if (isVeg && !p.isVeg) return false;
        if (wantsProtein && p.proteinGrams < 20) return false;
        if (wantsLowCal && p.calories > 380) return false;
        return true;
      })
      .slice(0, 3);

    const list = matches.length ? matches : allCatalog.slice(0, 3);
    const lines = list
      .map(
        (p) =>
          `- ${p.name} by ${p.sellerName} — ₹${p.effectivePrice} (${p.calories} kcal, ${p.proteinGrams}g protein)`,
      )
      .join('\n');

    return {
      reply:
        params.lang === 'ta'
          ? `தற்போதுள்ள உணவுகளில் சிறந்த பரிந்துரைகள்:\n${lines}\n\nகார்ட்டில் சேர்க்க வேண்டுமா? கீழே உள்ள பட்டனை கிளிக் செய்து உறுதிப்படுத்தவும்.`
          : `I checked our live kitchen catalog and found these verified options:\n${lines}\n\nNutritional values are estimates. Tap "Confirm & Add to Cart" on any dish below to add it to your cart.`,
      recommendedProducts: list,
      pendingCartProduct: list.length === 1 ? list[0] : null,
      demoMode: true,
    };
  }

  const tools = [
    {
      type: 'function' as const,
      name: 'searchMarketplaceProducts',
      description:
        'Search real available dishes, home-chef meals, salads, fruits, and high-protein bowls from the live FoodieBot PostgreSQL catalog. Always call this before recommending products.',
      parameters: {
        type: 'object',
        properties: {
          maxPrice: { type: 'number', description: 'Maximum price in INR (₹)' },
          isVeg: { type: 'boolean', description: 'Filter strictly vegetarian dishes' },
          minProtein: { type: 'number', description: 'Minimum protein in grams' },
          maxCalories: { type: 'number', description: 'Maximum calories (kcal)' },
          searchQuery: { type: 'string', description: 'Dish name, ingredient, or category keyword' },
          sellerType: {
            type: 'string',
            description: 'Optional seller type: home_chef, fitfuel_kitchen, farm, restaurant',
          },
        },
      },
    },
    {
      type: 'function' as const,
      name: 'stageProductForCartConfirmation',
      description:
        'When the customer asks to add or order a specific product, stage it so the UI shows an explicit "Confirm & Add to Cart" button. Never complete payment automatically.',
      parameters: {
        type: 'object',
        properties: {
          productId: { type: 'integer', description: 'Exact numeric product ID from searchMarketplaceProducts' },
        },
        required: ['productId'],
      },
    },
  ];

  const cleanText = (raw: string) =>
    raw
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/\*(.*?)\*/g, '$1')
      .replace(/`([^`]*)`/g, '$1')
      .trim();

  // Pre-filter live PostgreSQL candidates matching query intent so recommendations are always 100% DB-grounded and fast
  const lowerMsg = params.message.toLowerCase();
  const maxPriceMatch = lowerMsg.match(/(?:under|below|less than|₹|rs\.?)\s*(\d{2,4})/);
  const maxPrice = maxPriceMatch ? Number(maxPriceMatch[1]) : undefined;
  const vegIntent =
    lowerMsg.includes('veg') && !lowerMsg.includes('non-veg') && !lowerMsg.includes('nonveg')
      ? true
      : lowerMsg.includes('non-veg') || lowerMsg.includes('chicken') || lowerMsg.includes('egg')
      ? false
      : undefined;
  const proteinIntent =
    lowerMsg.includes('protein') || lowerMsg.includes('gym') || lowerMsg.includes('muscle')
      ? 20
      : undefined;
  const dinnerIntent = lowerMsg.includes('dinner') ? 'dinner' : undefined;
  const breakfastIntent = lowerMsg.includes('breakfast') ? 'breakfast' : undefined;
  const lunchIntent = lowerMsg.includes('lunch') ? 'lunch' : undefined;

  let matchedCandidates = await queryMarketplaceCatalog({
    maxPrice,
    isVeg: vegIntent,
    minProtein: proteinIntent,
  });

  if (dinnerIntent || breakfastIntent || lunchIntent) {
    const slot = dinnerIntent || breakfastIntent || lunchIntent;
    const slotFiltered = matchedCandidates.filter(
      (p) => p.mealSlot === slot || p.mealSlot === 'all_day',
    );
    if (slotFiltered.length > 0) {
      matchedCandidates = slotFiltered;
    }
  }

  const candidateList = (matchedCandidates.length > 0 ? matchedCandidates : allCatalog).slice(0, 6);

  const systemInstruction = `You are FoodieBot AI, the culinary & nutrition assistant for FoodieBot ("Your Food. Your Health. Your Marketplace.").
Rules:
1. Recommend ONLY from the verified live PostgreSQL dishes listed below. Never invent dishes or prices.
2. Keep replies concise (under 90 words) and write clean plain text only — DO NOT use markdown asterisks (** or *).
3. Include exact INR prices (₹) and macro estimates, and note that nutritional figures are estimates (not medical advice).
4. ONLY if the customer explicitly asks to add or order a specific item (e.g., "Add the paneer salad to cart"), call stageProductForCartConfirmation with its numeric productId. Never complete payment automatically.
5. Respond in ${params.lang === 'ta' ? 'Tamil (தமிழ்) with clear dish titles' : 'English'}.

Live verified dishes matching database inventory:
${candidateList
  .map(
    (c) =>
      `[ID #${c.id}] ${c.name} by ${c.sellerName} — ₹${c.effectivePrice} | ${c.isVeg ? 'Veg' : 'Non-Veg'} | ${c.calories} kcal, ${c.proteinGrams}g protein | Slot: ${c.mealSlot} | Allergens: ${c.allergens}`,
  )
  .join('\n')}`;

  const recentContext = params.history
    .slice(-4)
    .map((h) => `${h.role === 'user' ? 'Customer' : 'Assistant'}: ${h.message}`)
    .join('\n');

  const promptText = recentContext
    ? `Recent conversation:\n${recentContext}\n\nCustomer now says: ${params.message}`
    : params.message;

  let recommendedProducts: AssistantProductSnapshot[] = candidateList.slice(0, 4);
  let pendingCartProduct: AssistantProductSnapshot | null = null;

  try {
    const interaction1 = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: promptText,
      system_instruction: systemInstruction,
      tools: [tools[1]],
      store: false,
    });

    const functionCalls = (interaction1.steps ?? []).filter(
      (step): step is Extract<typeof step, { type: 'function_call' }> =>
        step.type === 'function_call',
    );

    if (functionCalls.length > 0) {
      const resultSteps = await Promise.all(
        functionCalls.map(async (call) => {
          const args = (call.arguments ?? {}) as Record<string, unknown>;
          if (call.name === 'stageProductForCartConfirmation') {
            const pid = Number(args.productId);
            const match = allCatalog.find((p) => p.id === pid) ?? candidateList[0] ?? null;
            if (match) {
              pendingCartProduct = match;
              recommendedProducts = [match, ...recommendedProducts.filter((p) => p.id !== match.id)].slice(0, 4);
            }
            return {
              type: 'function_result' as const,
              call_id: call.id,
              name: call.name,
              result: JSON.stringify(
                match
                  ? { staged: true, product: match }
                  : { staged: false, error: 'Product not found' },
              ),
            };
          }

          return {
            type: 'function_result' as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify({ ok: true }),
          };
        }),
      );

      const interaction2 = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: [
          { type: 'user_input', content: [{ type: 'text', text: promptText }] },
          ...(interaction1.steps ?? []),
          ...resultSteps,
        ],
        system_instruction: systemInstruction,
        tools: [tools[1]],
        store: false,
      });

      return {
        reply: cleanText(
          interaction2.output_text ||
            'I have staged your selected dish below. Tap "Confirm & Add to Cart" whenever you are ready.',
        ),
        recommendedProducts,
        pendingCartProduct,
      };
    }

    // Fallback if model replied without invoking a tool
    const replyRaw = interaction1.output_text ?? '';
    const maxPriceMatch = params.message.toLowerCase().match(/(?:under|below|less than|₹|rs\.?)\s*(\d{2,4})/);
    const maxPrice = maxPriceMatch ? Number(maxPriceMatch[1]) : undefined;
    const mentioned = allCatalog
      .filter(
        (p) =>
          replyRaw.toLowerCase().includes(p.name.toLowerCase().slice(0, 12)) ||
          (maxPrice !== undefined && p.effectivePrice <= maxPrice),
      )
      .slice(0, 3);

    return {
      reply: cleanText(
        replyRaw ||
          'Tell me your budget, dietary preference, or fitness goal and I will search our live kitchens for you.',
      ),
      recommendedProducts: mentioned.length > 0 ? mentioned : allCatalog.slice(0, 3),
      pendingCartProduct: null,
    };
  } catch (error) {
    console.error('Gemini assistant call failed:', error);
    const errMsg = error instanceof Error ? error.message : 'AI service temporarily unavailable';
    throw new Error(`FoodieBot AI could not complete that request (${errMsg}).`);
  }
}

export interface FoodScanResponse {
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
  matchedProductIds: number[];
}

export async function analyzeFoodImageWithGemini(params: {
  imageBase64: string;
  mimeType: string;
  notes?: string;
}): Promise<FoodScanResponse> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error(
      'Gemini Vision API key is not configured on the server. Add GEMINI_API_KEY in Secrets to enable AI Food Scan.',
    );
  }

  const catalog = await queryMarketplaceCatalog({});
  const catalogContext = catalog
    .slice(0, 14)
    .map(
      (p) =>
        `[ID #${p.id}] ${p.name} (${p.category}, ${p.isVeg ? 'Veg' : 'Non-Veg'}, ₹${p.effectivePrice}, ${p.calories} kcal, ${p.proteinGrams}g protein)`,
    )
    .join('\n');

  const prompt = `Analyze the food shown in this photograph and return strictly JSON matching the requested schema.
Guidelines:
1. Identify likely dishes (e.g., "Grilled Paneer Salad", "Millet Thali") — state uncertainty if plating is ambiguous.
2. List visible ingredients only; never claim hidden oils or exact weights as verified facts.
3. Estimate approximate per-serving calories, proteinGrams, carbsGrams, and fatGrams as reasonable visual estimates.
4. List possibleAllergens with cautious qualifiers (e.g., "Possible dairy (paneer/ghee)", "Possible tree nuts").
5. Provide 2-3 practical healthierAlternatives or portion tips.
6. Match up to 4 most relevant available FoodieBot product IDs from the live catalog below. Never invent IDs.
${params.notes ? `User note about the photo: ${params.notes}` : ''}

Live FoodieBot catalog:
${catalogContext}`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: [
        {
          type: 'image',
          mime_type: params.mimeType,
          data: params.imageBase64,
        },
        {
          type: 'text',
          text: prompt,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            likelyDishes: { type: 'array', items: { type: 'string' } },
            visibleIngredients: { type: 'array', items: { type: 'string' } },
            estimatedNutrition: {
              type: 'object',
              properties: {
                calories: { type: 'number' },
                proteinGrams: { type: 'number' },
                carbsGrams: { type: 'number' },
                fatGrams: { type: 'number' },
              },
              required: ['calories', 'proteinGrams', 'carbsGrams', 'fatGrams'],
            },
            possibleAllergens: { type: 'array', items: { type: 'string' } },
            confidenceNote: { type: 'string' },
            healthierAlternatives: { type: 'array', items: { type: 'string' } },
            matchedProductIds: { type: 'array', items: { type: 'integer' } },
          },
          required: [
            'likelyDishes',
            'visibleIngredients',
            'estimatedNutrition',
            'possibleAllergens',
            'confidenceNote',
            'healthierAlternatives',
            'matchedProductIds',
          ],
        },
      },
      store: false,
    });

    const parsed = JSON.parse(interaction.output_text || '{}') as Partial<FoodScanResponse>;
    const validIds = new Set(catalog.map((c) => c.id));
    const filteredIds = (Array.isArray(parsed.matchedProductIds) ? parsed.matchedProductIds : [])
      .map((id) => Number(id))
      .filter((id) => validIds.has(id))
      .slice(0, 4);

    const fallbackIds =
      filteredIds.length > 0 ? filteredIds : catalog.slice(0, 3).map((p) => p.id);

    return {
      likelyDishes: Array.isArray(parsed.likelyDishes) && parsed.likelyDishes.length > 0
        ? parsed.likelyDishes
        : ['Prepared Meal Dish'],
      visibleIngredients: Array.isArray(parsed.visibleIngredients)
        ? parsed.visibleIngredients
        : [],
      estimatedNutrition: {
        calories: Math.max(50, Math.round(Number(parsed.estimatedNutrition?.calories) || 350)),
        proteinGrams: Math.max(0, Math.round(Number(parsed.estimatedNutrition?.proteinGrams) || 14)),
        carbsGrams: Math.max(0, Math.round(Number(parsed.estimatedNutrition?.carbsGrams) || 40)),
        fatGrams: Math.max(0, Math.round(Number(parsed.estimatedNutrition?.fatGrams) || 12)),
      },
      possibleAllergens: Array.isArray(parsed.possibleAllergens) && parsed.possibleAllergens.length > 0
        ? parsed.possibleAllergens
        : ['Verify hidden allergens (nuts, dairy, gluten, oils) directly with the kitchen.'],
      confidenceNote: `${
        parsed.confidenceNote ||
        'Visual estimates vary based on portion depth, cooking oil, and preparation.'
      } Always treat photo-based calories and allergens as approximate guidance only.`,
      healthierAlternatives: Array.isArray(parsed.healthierAlternatives)
        ? parsed.healthierAlternatives
        : ['Pair with high-fiber greens or sprouted salads to slow glycemic response.'],
      matchedProductIds: fallbackIds,
    };
  } catch (error) {
    console.error('Gemini image scan failed:', error);
    const errMsg = error instanceof Error ? error.message : 'Vision model failed';
    throw new Error(`Could not analyze food photograph (${errMsg}).`);
  }
}

export interface GeneratedWeeklyPlanDay {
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
}

export async function generateWeeklyMealPlanWithGemini(params: {
  goal: string;
  dietPreference: string;
  dailyBudget: number;
  allergies: string;
  restrictions: string;
  mealsPerDay: number;
}): Promise<{
  title: string;
  days: GeneratedWeeklyPlanDay[];
  demoMode?: boolean;
}> {
  const onlyVeg =
    params.dietPreference === 'veg' || params.dietPreference === 'vegan';
  let catalog = await queryMarketplaceCatalog({
    isVeg: onlyVeg ? true : undefined,
  });

  if (params.allergies && params.allergies.toLowerCase() !== 'none') {
    const allergyTerms = params.allergies
      .toLowerCase()
      .split(/[,\s]+/)
      .filter((t) => t.length > 2);
    const safeFiltered = catalog.filter(
      (item) =>
        !allergyTerms.some(
          (term) =>
            item.allergens.toLowerCase().includes(term) ||
            item.ingredients.toLowerCase().includes(term),
        ),
    );
    if (safeFiltered.length >= 2) {
      catalog = safeFiltered;
    }
  }

  if (catalog.length === 0) {
    catalog = await queryMarketplaceCatalog({});
  }

  const catalogMap = new Map(catalog.map((c) => [c.id, c]));
  const slotNames: Array<'Breakfast' | 'Lunch' | 'Snacks' | 'Dinner'> =
    params.mealsPerDay === 2
      ? ['Lunch', 'Dinner']
      : params.mealsPerDay === 4
      ? ['Breakfast', 'Lunch', 'Snacks', 'Dinner']
      : ['Breakfast', 'Lunch', 'Dinner'];
  const weekDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  const buildDeterministicDays = (): GeneratedWeeklyPlanDay[] => {
    const sorted = [...catalog].sort((a, b) => {
      if (params.goal === 'muscle_gain') return b.proteinGrams - a.proteinGrams;
      if (params.goal === 'weight_management') return a.calories - b.calories;
      return a.effectivePrice - b.effectivePrice;
    });
    return weekDays.map((day, dIdx) => ({
      day,
      meals: slotNames.map((slot, sIdx) => {
        const slotKey = slot.toLowerCase();
        const slotMatches = sorted.filter(
          (p) => p.mealSlot === slotKey || p.mealSlot === 'all_day',
        );
        const pool = slotMatches.length > 0 ? slotMatches : sorted;
        const picked = pool[(dIdx + sIdx) % pool.length];
        return {
          slot,
          productId: picked.id,
          productName: picked.name,
          sellerName: picked.sellerName,
          price: picked.effectivePrice,
          calories: picked.calories,
          proteinGrams: picked.proteinGrams,
          carbsGrams: picked.carbsGrams,
          fatGrams: picked.fatGrams,
          imageUrl: picked.imageUrl,
        };
      }),
    }));
  };

  const ai = getGeminiClient();
  if (!ai) {
    return {
      title: `${params.goal.replace('_', ' ').toUpperCase()} Weekly Plan (Catalog Optimized)`,
      days: buildDeterministicDays(),
      demoMode: true,
    };
  }

  const prompt = `Build a Monday-to-Sunday weekly meal plan strictly using product IDs from the live FoodieBot catalog below.
Customer preferences:
- Goal: ${params.goal}
- Dietary preference: ${params.dietPreference}
- Target daily budget: ₹${params.dailyBudget} (pick budget-friendly combinations close to or under ₹${params.dailyBudget}/day when possible)
- Allergies to avoid: ${params.allergies || 'None'}
- Dietary restrictions: ${params.restrictions || 'None'}
- Meal slots per day (${slotNames.length}): ${slotNames.join(', ')}

Live verified dishes:
${catalog
  .map(
    (c) =>
      `[ID #${c.id}] ${c.name} | ₹${c.effectivePrice} | ${c.isVeg ? 'Veg' : 'Non-Veg'} | Slot: ${c.mealSlot} | ${c.calories} kcal, ${c.proteinGrams}g protein | Allergens: ${c.allergens}`,
  )
  .join('\n')}

Return JSON with a short plan title and exactly 7 days (Monday through Sunday), each containing meals for slots: ${slotNames.join(', ')}. Every meal must specify a valid integer productId from the list above.`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: prompt,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            days: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  day: { type: 'string' },
                  meals: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        slot: { type: 'string' },
                        productId: { type: 'integer' },
                      },
                      required: ['slot', 'productId'],
                    },
                  },
                },
                required: ['day', 'meals'],
              },
            },
          },
          required: ['title', 'days'],
        },
      },
      store: false,
    });

    const parsed = JSON.parse(interaction.output_text || '{}') as {
      title?: string;
      days?: Array<{ day: string; meals: Array<{ slot: string; productId: number }> }>;
    };

    if (!Array.isArray(parsed.days) || parsed.days.length < 7) {
      return {
        title: `${params.goal.replace('_', ' ')} Weekly Meal Plan`,
        days: buildDeterministicDays(),
      };
    }

    const hydratedDays: GeneratedWeeklyPlanDay[] = weekDays.map((dayName, idx) => {
      const sourceDay = parsed.days?.find(
        (d) => d.day.toLowerCase() === dayName.toLowerCase(),
      ) ?? parsed.days?.[idx];

      const hydratedMeals = slotNames.map((slot, sIdx) => {
        const aiPick = sourceDay?.meals?.find(
          (m) => m.slot.toLowerCase() === slot.toLowerCase(),
        ) ?? sourceDay?.meals?.[sIdx];
        const dbProd =
          (aiPick ? catalogMap.get(Number(aiPick.productId)) : undefined) ??
          catalog[(idx + sIdx) % catalog.length];
        return {
          slot,
          productId: dbProd.id,
          productName: dbProd.name,
          sellerName: dbProd.sellerName,
          price: dbProd.effectivePrice,
          calories: dbProd.calories,
          proteinGrams: dbProd.proteinGrams,
          carbsGrams: dbProd.carbsGrams,
          fatGrams: dbProd.fatGrams,
          imageUrl: dbProd.imageUrl,
        };
      });

      return { day: dayName, meals: hydratedMeals };
    });

    return {
      title: parsed.title?.trim() || `${params.goal.replace('_', ' ')} Weekly Meal Plan`,
      days: hydratedDays,
    };
  } catch (error) {
    console.error('Gemini weekly meal planner error:', error);
    const errMsg = error instanceof Error ? error.message : 'AI meal planner failed';
    throw new Error(`Could not generate weekly meal plan (${errMsg}).`);
  }
}
