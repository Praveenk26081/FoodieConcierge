import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CalendarDays,
  Camera,
  CheckCircle2,
  Heart,
  Leaf,
  MapPin,
  Mic,
  Receipt,
  Scale,
  Sparkles,
  Star,
  Store,
  Users,
} from 'lucide-react';
import type {
  ActivePage,
  CartItemState,
  Category,
  Product,
  ReviewItem,
  Seller,
  UserAccount,
} from '../types';
import { UI_COPY } from '../lib/i18n';
import { ProductCard } from './ProductCard';

interface StorefrontHomeProps {
  mode: 'home' | 'marketplace' | 'home-kitchens';
  lang: 'en' | 'ta';
  user?: UserAccount | null;
  products: Product[];
  sellers: Seller[];
  categories: Category[];
  reviews: ReviewItem[];
  selectedCategory: string;
  onSelectCategory: (slug: string) => void;
  searchQuery: string;
  cartItems: CartItemState[];
  cartTotal: number;
  wishlistIds: number[];
  compareList: Product[];
  favoriteSellerIds: number[];
  recentlyViewed: Product[];
  onToggleWishlist: (productId: number) => void;
  onToggleCompare: (product: Product) => void;
  onToggleFavoriteSeller: (sellerId: number) => void;
  onAddToCart: (product: Product) => void;
  onUpdateCartQty: (productId: number, qty: number) => void;
  onViewProduct: (product: Product) => void;
  onViewSeller: (seller: Seller) => void;
  onNavigate: (page: ActivePage) => void;
  onOpenCompareModal: () => void;
  onOpenAiDrawer: () => void;
  onTriggerVoiceSearch: () => void;
}

export const StorefrontHome: React.FC<StorefrontHomeProps> = ({
  mode,
  lang,
  user,
  products,
  sellers,
  categories,
  reviews,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  cartItems,
  cartTotal,
  wishlistIds,
  compareList,
  favoriteSellerIds,
  recentlyViewed,
  onToggleWishlist,
  onToggleCompare,
  onToggleFavoriteSeller,
  onAddToCart,
  onUpdateCartQty,
  onViewProduct,
  onViewSeller,
  onNavigate,
  onOpenCompareModal,
  onOpenAiDrawer,
  onTriggerVoiceSearch,
}) => {
  const copy = UI_COPY[lang];
  const [dietFilter, setDietFilter] = useState<'all' | 'veg' | 'nonveg'>('all');
  const [maxPrice, setMaxPrice] = useState<number>(600);
  const [minRating, setMinRating] = useState<number>(0);
  const [mealSlot, setMealSlot] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'popular' | 'price_asc' | 'price_desc' | 'protein'>(
    'popular',
  );
  const [surplusOnly, setSurplusOnly] = useState(false);

  // Local Home Chef Discovery filters
  const [chefCityFilter, setChefCityFilter] = useState<string>('all');
  const [chefTypeFilter, setChefTypeFilter] = useState<string>('all');
  const [chefMinRating, setChefMinRating] = useState<number>(0);
  const [chefOpenOnly, setChefOpenOnly] = useState<boolean>(false);

  const cartQtyMap = useMemo(() => {
    const map: Record<number, number> = {};
    for (const item of cartItems) map[item.productId] = item.quantity;
    return map;
  }, [cartItems]);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems],
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products
      .filter((p) => {
        if (mode === 'home-kitchens' && p.sellerType !== 'home_chef') return false;
        if (selectedCategory !== 'all' && p.categorySlug !== selectedCategory) return false;
        if (dietFilter === 'veg' && !p.isVeg) return false;
        if (dietFilter === 'nonveg' && p.isVeg) return false;
        const effPrice = p.discountPrice ?? p.price;
        if (effPrice > maxPrice) return false;
        if (p.rating < minRating) return false;
        if (mealSlot !== 'all' && p.mealSlot !== mealSlot) return false;
        if (surplusOnly && !p.isSurplusOffer) return false;
        if (
          q &&
          !p.name.toLowerCase().includes(q) &&
          !p.ingredients.toLowerCase().includes(q) &&
          !p.sellerName.toLowerCase().includes(q) &&
          !p.categoryName.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'price_asc') {
          return (a.discountPrice ?? a.price) - (b.discountPrice ?? b.price);
        }
        if (sortBy === 'price_desc') {
          return (b.discountPrice ?? b.price) - (a.discountPrice ?? a.price);
        }
        if (sortBy === 'protein') {
          return b.proteinGrams - a.proteinGrams;
        }
        return b.orderCount - a.orderCount;
      });
  }, [
    products,
    mode,
    selectedCategory,
    dietFilter,
    maxPrice,
    minRating,
    mealSlot,
    surplusOnly,
    searchQuery,
    sortBy,
  ]);

  const chefCities = useMemo(
    () => Array.from(new Set(sellers.map((s) => s.city).filter(Boolean))),
    [sellers],
  );

  const filteredChefs = useMemo(() => {
    return sellers
      .filter((s) => {
        if (mode === 'home-kitchens' && s.sellerType !== 'home_chef') return false;
        if (chefTypeFilter !== 'all' && s.sellerType !== chefTypeFilter) return false;
        if (chefCityFilter !== 'all' && s.city !== chefCityFilter) return false;
        if (s.rating < chefMinRating) return false;
        if (chefOpenOnly && !s.isOpen) return false;
        return true;
      })
      .sort((a, b) => (a.distanceKm ?? 5) - (b.distanceKm ?? 5));
  }, [sellers, mode, chefTypeFilter, chefCityFilter, chefMinRating, chefOpenOnly]);

  const specialFeatureCards = [
    {
      page: 'subscriptions' as ActivePage,
      title: 'Meal Subscriptions',
      desc: 'Weekly & monthly tiffins, pause anytime',
      icon: CalendarClock,
    },
    {
      page: 'meal-planner' as ActivePage,
      title: 'AI Weekly Planner',
      desc: 'Monday–Sunday menus & shopping list',
      icon: CalendarDays,
    },
    {
      page: 'group-order' as ActivePage,
      title: 'Group Ordering',
      desc: 'Invite friends & split bills via WhatsApp',
      icon: Users,
    },
    {
      page: 'food-scan' as ActivePage,
      title: 'AI Food Scan',
      desc: 'Snap dish photos for macros & matches',
      icon: Camera,
    },
    {
      page: 'save-food' as ActivePage,
      title: 'Save Food, Save Money',
      desc: 'Zero-waste surplus dishes up to 50% off',
      icon: Leaf,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6">
      {/* 1. Luxury Restaurant Dashboard Hero & KPI Strip */}
      {mode === 'home' && (
        <section className="mb-10">
          <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
            <div className="flex flex-col justify-between rounded-2xl border border-[#DED4C1] bg-white p-7 shadow-sm sm:p-10 lg:col-span-6 dark:border-[#2E2E2E] dark:bg-[#202020]">
              <div>
                <p className="text-xs font-semibold tracking-wide text-[#8B6B15] dark:text-[#D4AF37]">
                  {user
                    ? `Welcome back, ${user.name.split(' ')[0]} · ${copy.tagline}`
                    : copy.tagline}
                </p>
                <h1 className="font-display mt-3 text-balance text-3xl font-bold leading-tight text-[#171717] sm:text-5xl dark:text-[#F5F0E6]">
                  {copy.heroHeadline}
                </h1>
                <p className="mt-4 max-w-xl text-base leading-relaxed text-[#57534E] dark:text-[#B8B2A6]">
                  {copy.heroSub}
                </p>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('marketplace')}
                  className="flex items-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-3 text-sm font-semibold text-[#171717] transition-colors hover:bg-[#e1be4c]"
                >
                  <span>{copy.exploreMarketplace}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onTriggerVoiceSearch}
                  className="flex items-center gap-2 rounded-lg border border-[#D4AF37]/45 bg-[#EFE9DC]/60 px-4 py-3 text-sm font-semibold text-[#171717] transition-colors hover:border-[#D4AF37] dark:bg-[#171717] dark:text-[#F5F0E6]"
                >
                  <Mic className="h-4 w-4 text-[#D4AF37]" />
                  <span>Voice Order</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenAiDrawer}
                  className="flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-[#8B6B15] underline-offset-4 hover:underline dark:text-[#D4AF37]"
                >
                  <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                  <span>Ask AI Chef</span>
                </button>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-[#DED4C1] bg-[#202020] shadow-sm lg:col-span-6 dark:border-[#2E2E2E]">
              <img
                src="/src/assets/images/hero_luxury_restaurant_1797582057471.jpg"
                alt="FoodieBot luxury fine-dining table spread with plated artisanal dishes and candlelight"
                referrerPolicy="no-referrer"
                className="h-72 w-full object-cover lg:h-full"
              />
            </div>
          </div>

          {/* Full-Width 4-Column Restaurant Dashboard KPI Strip */}
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-[#DED4C1] bg-white p-4 dark:border-[#2E2E2E] dark:bg-[#202020]">
              <p className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                Curated Dishes
              </p>
              <p className="font-mono-num mt-1 text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
                {products.length}
              </p>
              <p className="mt-0.5 text-[11px] text-[#8B6B15] dark:text-[#D4AF37]">
                Freshly prepared daily
              </p>
            </div>

            <div className="rounded-2xl border border-[#DED4C1] bg-white p-4 dark:border-[#2E2E2E] dark:bg-[#202020]">
              <p className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                Verified Kitchens
              </p>
              <p className="font-mono-num mt-1 text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
                {sellers.length}
              </p>
              <p className="mt-0.5 text-[11px] text-[#8B6B15] dark:text-[#D4AF37]">
                100% FSSAI certified
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('billing')}
              className="rounded-2xl border border-[#D4AF37]/45 bg-white p-4 text-left transition-colors hover:border-[#D4AF37] dark:bg-[#202020]"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                  Active Table Bill
                </p>
                <Receipt className="h-4 w-4 text-[#D4AF37]" />
              </div>
              <p className="font-mono-num mt-1 text-2xl font-bold text-[#171717] dark:text-[#D4AF37]">
                ₹{cartTotal}
              </p>
              <p className="mt-0.5 text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                {cartCount} {cartCount === 1 ? 'item' : 'items'} · Open Billing Desk →
              </p>
            </button>

            <div className="rounded-2xl border border-[#DED4C1] bg-white p-4 dark:border-[#2E2E2E] dark:bg-[#202020]">
              <p className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
                Concierge Dispatch
              </p>
              <p className="font-mono-num mt-1 text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
                30–40 min
              </p>
              <p className="mt-0.5 text-[11px] text-[#8B6B15] dark:text-[#D4AF37]">
                Temperature-sealed delivery
              </p>
            </div>
          </div>

          {/* Quick Access to Curated Dining Experiences */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {specialFeatureCards.map((feat) => {
              const Icon = feat.icon;
              return (
                <button
                  key={feat.page}
                  type="button"
                  onClick={() => onNavigate(feat.page)}
                  className="flex items-start gap-3 rounded-2xl border border-[#DED4C1] bg-white p-4 text-left transition-all hover:-translate-y-0.5 hover:border-[#D4AF37]/60 hover:shadow-md dark:border-[#2E2E2E] dark:bg-[#202020]"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F5F0E6] dark:bg-[#171717]">
                    <Icon className="h-4 w-4 text-[#8B6B15] dark:text-[#D4AF37]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#171717] dark:text-[#F5F0E6]">
                      {feat.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-snug text-[#57534E] dark:text-[#A8A29E]">
                      {feat.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Home Kitchen Banner if in Home Kitchens mode */}
      {mode === 'home-kitchens' && (
        <section className="mb-8 rounded-2xl border border-[#DED4C1] bg-white p-6 sm:p-8 dark:border-[#2E2E2E] dark:bg-[#202020]">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <p className="text-xs font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                Verified Neighbourhood Home Chefs
              </p>
              <h1 className="font-display mt-1 text-3xl font-bold text-[#171717] dark:text-[#F5F0E6]">
                Artisan Home Kitchens
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-[#57534E] dark:text-[#B8B2A6]">
                Small-batch breakfast, lunch, dinner, and Sunday pre-orders cooked fresh by
                FSSAI-registered local chefs near you.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('seller')}
              className="flex items-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-2.5 text-sm font-semibold text-[#171717] whitespace-nowrap shrink-0 hover:bg-[#e1be4c]"
            >
              <Store className="h-4 w-4" />
              <span>Register Your Kitchen</span>
            </button>
          </div>
        </section>
      )}

      {/* 2. Signature Food Menu Catalog (Prominent on Dashboard & Menu pages) */}
      <section className="mb-12">
        <div className="mb-5 space-y-3 border-b border-[#DED4C1] pb-4 dark:border-[#2E2E2E]">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-bold text-[#171717] sm:text-3xl dark:text-[#F5F0E6]">
              {selectedCategory === 'all'
                ? copy.freshCatalog
                : categories.find((c) => c.slug === selectedCategory)?.name ?? copy.freshCatalog}
            </h2>
            <p className="font-mono-num text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
              {filteredProducts.length} available dishes
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center rounded-lg bg-[#EFE9DC] p-1 dark:bg-[#202020]">
                {(
                  [
                    ['all', 'All'],
                    ['veg', 'Pure Veg'],
                    ['nonveg', 'High-Protein Non-Veg'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setDietFilter(val)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      dietFilter === val
                        ? 'bg-[#D4AF37] text-[#171717] shadow-xs'
                        : 'text-[#57534E] hover:text-[#171717] dark:text-[#A8A29E] dark:hover:text-[#F5F0E6]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <select
                aria-label="Meal slot filter"
                value={mealSlot}
                onChange={(e) => setMealSlot(e.target.value)}
                className="rounded-lg border border-[#DED4C1] bg-white px-2.5 py-1.5 text-xs font-medium dark:border-[#2E2E2E] dark:bg-[#202020]"
              >
                <option value="all">All Meal Slots</option>
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
                <option value="snacks">Snacks</option>
              </select>

              <select
                aria-label="Maximum price filter"
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="rounded-lg border border-[#DED4C1] bg-white px-2.5 py-1.5 text-xs font-medium dark:border-[#2E2E2E] dark:bg-[#202020]"
              >
                <option value={600}>Any Price</option>
                <option value={150}>Under ₹150</option>
                <option value={250}>Under ₹250</option>
                <option value={350}>Under ₹350</option>
              </select>

              <select
                aria-label="Minimum rating filter"
                value={minRating}
                onChange={(e) => setMinRating(Number(e.target.value))}
                className="rounded-lg border border-[#DED4C1] bg-white px-2.5 py-1.5 text-xs font-medium dark:border-[#2E2E2E] dark:bg-[#202020]"
              >
                <option value={0}>Any Rating</option>
                <option value={4.5}>4.5+ Rated</option>
                <option value={4.8}>4.8+ Top Rated</option>
              </select>

              <button
                type="button"
                onClick={() => setSurplusOnly((v) => !v)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  surplusOnly
                    ? 'border-[#D4AF37] bg-[#D4AF37] text-[#171717]'
                    : 'border-[#DED4C1] bg-white text-[#171717] dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]'
                }`}
              >
                Surplus Saver
              </button>
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="Sort products"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as 'popular' | 'price_asc' | 'price_desc' | 'protein')
                }
                className="rounded-lg border border-[#DED4C1] bg-white px-3 py-1.5 text-xs font-semibold dark:border-[#2E2E2E] dark:bg-[#202020]"
              >
                <option value="popular">Sort: Popular</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="protein">Highest Protein</option>
              </select>

              {compareList.length > 0 && (
                <button
                  type="button"
                  onClick={onOpenCompareModal}
                  className="flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#171717]"
                >
                  <Scale className="h-3.5 w-3.5" />
                  <span>Compare ({compareList.length})</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-[#DED4C1] bg-white p-12 text-center dark:border-[#2E2E2E] dark:bg-[#202020]">
            <p className="font-display text-xl font-semibold text-[#171717] dark:text-[#F5F0E6]">
              No dishes match your active filters
            </p>
            <p className="mt-1 text-sm text-[#57534E] dark:text-[#A8A29E]">
              Reset price or category filters, or ask FoodieBot AI Chef for recommendations.
            </p>
            <button
              type="button"
              onClick={() => {
                onSelectCategory('all');
                setDietFilter('all');
                setMaxPrice(600);
                setMinRating(0);
                setMealSlot('all');
                setSurplusOnly(false);
              }}
              className="mt-4 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#171717]"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                lang={lang}
                cartQuantity={cartQtyMap[product.id] ?? 0}
                isWishlisted={wishlistIds.includes(product.id)}
                isCompared={compareList.some((c) => c.id === product.id)}
                onToggleWishlist={onToggleWishlist}
                onToggleCompare={onToggleCompare}
                onAddToCart={onAddToCart}
                onUpdateCartQty={onUpdateCartQty}
                onViewDetails={onViewProduct}
              />
            ))}
          </div>
        )}
      </section>

      {/* 3. Verified Home Chefs & Culinary Houses */}
      <section className="mb-12">
        <div className="mb-4 flex flex-col justify-between gap-3 md:flex-row md:items-end">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
              {copy.featuredHomeChefs}
            </h2>
            <p className="text-sm text-[#57534E] dark:text-[#A8A29E]">
              Verified neighborhood kitchens sorted by proximity with specialty cuisines
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {mode !== 'home-kitchens' && (
              <select
                aria-label="Filter kitchen type"
                value={chefTypeFilter}
                onChange={(e) => setChefTypeFilter(e.target.value)}
                className="rounded-lg border border-[#DED4C1] bg-white px-2.5 py-1.5 text-xs font-medium dark:border-[#2E2E2E] dark:bg-[#202020]"
              >
                <option value="all">All Kitchen Types</option>
                <option value="home_chef">Home Chefs</option>
                <option value="fitfuel_kitchen">FitFuel Kitchens</option>
                <option value="restaurant">Restaurants</option>
                <option value="farm">Farms &amp; Orchards</option>
              </select>
            )}
            <select
              aria-label="Filter kitchen city"
              value={chefCityFilter}
              onChange={(e) => setChefCityFilter(e.target.value)}
              className="rounded-lg border border-[#DED4C1] bg-white px-2.5 py-1.5 text-xs font-medium dark:border-[#2E2E2E] dark:bg-[#202020]"
            >
              <option value="all">All Cities</option>
              {chefCities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter chef minimum rating"
              value={chefMinRating}
              onChange={(e) => setChefMinRating(Number(e.target.value))}
              className="rounded-lg border border-[#DED4C1] bg-white px-2.5 py-1.5 text-xs font-medium dark:border-[#2E2E2E] dark:bg-[#202020]"
            >
              <option value={0}>Any Rating</option>
              <option value={4.5}>4.5+ Rated</option>
              <option value={4.8}>4.8+ Top Rated</option>
            </select>
            <button
              type="button"
              onClick={() => setChefOpenOnly((v) => !v)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                chefOpenOnly
                  ? 'border-[#D4AF37] bg-[#D4AF37] text-[#171717]'
                  : 'border-[#DED4C1] bg-white text-[#171717] dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]'
              }`}
            >
              Open Now
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {filteredChefs.map((seller) => {
            const isFav = favoriteSellerIds.includes(seller.id);
            return (
              <div
                key={seller.id}
                className="flex flex-col justify-between rounded-2xl border border-[#DED4C1] bg-white p-5 transition-all hover:border-[#D4AF37]/50 hover:shadow-md dark:border-[#2E2E2E] dark:bg-[#202020]"
              >
                <div className="flex items-start gap-4">
                  <img
                    src={
                      seller.avatarUrl ||
                      '/src/assets/images/chef_home_kitchen_portrait_1797527659806.jpg'
                    }
                    alt={seller.businessName}
                    referrerPolicy="no-referrer"
                    className="h-16 w-16 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onViewSeller(seller)}
                        className="truncate text-left font-semibold text-[#171717] hover:text-[#8B6B15] dark:text-[#F5F0E6] dark:hover:text-[#D4AF37]"
                      >
                        {seller.businessName}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleFavoriteSeller(seller.id)}
                        aria-label={`Favorite ${seller.businessName}`}
                        className="rounded p-1 text-[#D4AF37]"
                      >
                        <Heart className={`h-4 w-4 ${isFav ? 'fill-[#D4AF37]' : ''}`} />
                      </button>
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-[#8B6B15] dark:text-[#D4AF37]">
                      {seller.cuisineSpecialty || seller.sellerType.replace('_', ' ')}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-[#57534E] dark:text-[#A8A29E]">
                      <MapPin className="h-3 w-3 shrink-0 text-[#D4AF37]" />
                      <span className="truncate">
                        {seller.city} · {(seller.distanceKm ?? 2.4).toFixed(1)} km · FSSAI{' '}
                        {seller.fssaiNumber}
                      </span>
                    </p>
                    <p className="font-mono-num mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#171717] dark:text-[#D4AF37]">
                      <Star className="h-3.5 w-3.5 fill-[#D4AF37] text-[#D4AF37]" />
                      <span>{seller.rating.toFixed(1)}</span>
                      <span className="font-normal text-[#57534E] dark:text-[#A8A29E]">
                        ({seller.reviewCount} reviews) · Min ₹{seller.minOrderAmount}
                      </span>
                    </p>
                  </div>
                </div>
                <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[#57534E] dark:text-[#B8B2A6]">
                  {seller.bio}
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-[#EFE9DC] pt-3 text-xs dark:border-[#2E2E2E]">
                  <span className="flex items-center gap-1 text-[#8B6B15] dark:text-[#D4AF37]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{seller.isOpen ? 'Accepting Orders' : 'Closed'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onViewSeller(seller)}
                    className="font-semibold text-[#171717] hover:text-[#8B6B15] dark:text-[#D4AF37] dark:hover:underline"
                  >
                    Visit Kitchen Menu →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recently Viewed */}
      {recentlyViewed.length > 0 && (
        <section className="mb-12">
          <h2 className="font-display mb-4 text-xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            Recently Viewed
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {recentlyViewed.slice(0, 4).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onViewProduct(p)}
                className="flex items-center gap-3 rounded-xl border border-[#DED4C1] bg-white p-3 text-left transition-colors hover:border-[#D4AF37] dark:border-[#2E2E2E] dark:bg-[#202020]"
              >
                <img
                  src={p.imageUrl}
                  alt={p.name}
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 shrink-0 rounded-lg object-cover"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#171717] dark:text-[#F5F0E6]">
                    {p.name}
                  </p>
                  <p className="font-mono-num text-xs font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                    ₹{p.discountPrice ?? p.price} · {p.proteinGrams}g protein
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Customer Reviews */}
      {mode === 'home' && reviews.length > 0 && (
        <section className="mb-4">
          <h2 className="font-display mb-4 text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            Verified Guest Reviews
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {reviews.slice(0, 4).map((rev) => (
              <div
                key={rev.id}
                className="rounded-2xl border border-[#DED4C1] bg-white p-5 dark:border-[#2E2E2E] dark:bg-[#202020]"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#171717] dark:text-[#F5F0E6]">
                    {rev.authorName}
                  </span>
                  <span className="font-mono-num flex items-center gap-1 font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                    <Star className="h-3.5 w-3.5 fill-[#D4AF37] text-[#D4AF37]" />
                    {rev.rating}.0
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[#57534E] dark:text-[#B8B2A6]">
                  &ldquo;{rev.comment}&rdquo;
                </p>
                {rev.sellerReply && (
                  <p className="mt-2 text-xs text-[#8B6B15] dark:text-[#D4AF37]">
                    Kitchen reply: {rev.sellerReply}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
