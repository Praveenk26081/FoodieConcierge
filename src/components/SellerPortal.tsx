import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  DollarSign,
  FileCheck2,
  Leaf,
  PackagePlus,
  Star,
  Store,
  Wallet,
} from 'lucide-react';
import { apiFetch } from '../lib/firebase';
import type { Category, Product, Seller, SurplusListing, UserAccount } from '../types';

interface SellerOrderItem {
  id: number;
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

interface SellerOrderRow {
  id: number;
  orderNumber: string;
  status: string;
  totalAmount: number;
  sellerEarnings: number;
  deliveryAddressSnapshot: string;
  deliverySlot: string;
  deliveryMethod: string;
  createdAt: string;
  items: SellerOrderItem[];
}

interface SellerReviewRow {
  id: number;
  rating: number;
  comment: string;
  sellerReply: string | null;
  createdAt: string;
  authorName: string;
}

interface SellerPayoutRow {
  id: number;
  amount: number;
  status: string;
  referenceId: string | null;
  requestedAt: string;
}

interface SellerDocRow {
  id: number;
  docType: string;
  docNumber: string;
  fileName: string;
  status: string;
}

interface SellerDashboardPayload {
  seller: (Seller & {
    verificationStatus: string;
    bankAccountMasked?: string | null;
    upiId?: string | null;
    totalEarnings?: number;
  }) | null;
  products: Product[];
  orders: SellerOrderRow[];
  payouts: SellerPayoutRow[];
  documents: SellerDocRow[];
  reviews: SellerReviewRow[];
  surplusListings?: SurplusListing[];
}

interface SellerPortalProps {
  user: UserAccount | null;
  categories: Category[];
  onOpenAuth: (defaultTab?: 'login' | 'register' | 'admin') => void;
  onRefreshMarketplace: () => void;
  onUserUpdated: () => void;
  onToast: (msg: string) => void;
}

const PRESET_DISH_IMAGES = [
  {
    label: 'Home Kitchen Millet Thali',
    url: '/src/assets/images/product_home_kitchen_thali_1797527657312.jpg',
  },
  {
    label: 'FitFuel High-Protein Bowl',
    url: '/src/assets/images/product_fitfuel_protein_bowl_1797527657963.jpg',
  },
  {
    label: 'Fresh Salad & Fruit Bowl',
    url: '/src/assets/images/product_fresh_salad_fruit_1797527662676.jpg',
  },
  {
    label: 'Farm-Fresh Produce Basket',
    url: '/src/assets/images/product_fresh_produce_basket_1797527659014.jpg',
  },
];

export const SellerPortal: React.FC<SellerPortalProps> = ({
  user,
  categories,
  onOpenAuth,
  onRefreshMarketplace,
  onUserUpdated,
  onToast,
}) => {
  const [data, setData] = useState<SellerDashboardPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'products' | 'orders' | 'surplus' | 'reviews' | 'payouts'>('products');

  // Onboarding form state
  const [businessName, setBusinessName] = useState('');
  const [sellerType, setSellerType] = useState('home_chef');
  const [city, setCity] = useState('Chennai');
  const [address, setAddress] = useState('');
  const [fssaiNumber, setFssaiNumber] = useState('');
  const [bankAccountMasked, setBankAccountMasked] = useState('');
  const [upiId, setUpiId] = useState('');
  const [preparationNotes, setPreparationNotes] = useState(
    'Small-batch home kitchen using cold-pressed oils and fresh daily produce.',
  );
  const [bio, setBio] = useState('');
  const [onboardBusy, setOnboardBusy] = useState(false);

  // Add product form state
  const [dishName, setDishName] = useState('');
  const [dishCategory, setDishCategory] = useState<number>(categories[0]?.id ?? 1);
  const [dishDesc, setDishDesc] = useState('');
  const [dishPrice, setDishPrice] = useState('160');
  const [dishDiscount, setDishDiscount] = useState('');
  const [dishVeg, setDishVeg] = useState(true);
  const [dishSlot, setDishSlot] = useState('lunch');
  const [dishPreorder, setDishPreorder] = useState(false);
  const [dishSurplus, setDishSurplus] = useState(false);
  const [dishIngredients, setDishIngredients] = useState('Whole grains, farm vegetables, cold-pressed oil');
  const [dishAllergens, setDishAllergens] = useState('None declared');
  const [dishCalories, setDishCalories] = useState('380');
  const [dishProtein, setDishProtein] = useState('18');
  const [dishCarbs, setDishCarbs] = useState('44');
  const [dishFat, setDishFat] = useState('11');
  const [dishPrepMins, setDishPrepMins] = useState('20');
  const [dishStock, setDishStock] = useState('20');
  const [dishMinQty, setDishMinQty] = useState('1');
  const [dishMaxQty, setDishMaxQty] = useState('8');
  const [dishImageUrl, setDishImageUrl] = useState(PRESET_DISH_IMAGES[0].url);
  const [addingDish, setAddingDish] = useState(false);

  // Payout & Review reply state
  const [payoutAmount, setPayoutAmount] = useState('500');
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});

  // Surplus Batch state
  const [surplusProductId, setSurplusProductId] = useState<number>(0);
  const [surplusTitle, setSurplusTitle] = useState('');
  const [surplusPrice, setSurplusPrice] = useState('89');
  const [surplusQty, setSurplusQty] = useState('5');
  const [surplusHours, setSurplusHours] = useState('4');
  const [surplusNote, setSurplusNote] = useState(
    'Freshly prepared same-day kitchen batch packed hygienically.',
  );
  const [publishingSurplus, setPublishingSurplus] = useState(false);
  const [togglingRecurring, setTogglingRecurring] = useState(false);

  const loadDashboard = async () => {
    if (!user || (user.role !== 'seller' && user.role !== 'admin')) {
      setData(null);
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<SellerDashboardPayload>('/api/seller/dashboard');
      setData(res);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load seller studio.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, [user?.id, user?.role]);

  useEffect(() => {
    if (categories.length > 0 && !categories.some((c) => c.id === dishCategory)) {
      setDishCategory(categories[0].id);
    }
  }, [categories]);

  const handleOnboard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth('register');
      return;
    }
    setOnboardBusy(true);
    try {
      await apiFetch('/api/seller/onboard', {
        method: 'POST',
        body: JSON.stringify({
          businessName,
          sellerType,
          bio,
          city,
          address,
          fssaiNumber,
          bankAccountMasked,
          upiId,
          preparationNotes,
          docFileName: `FSSAI_${fssaiNumber || 'CERT'}.pdf`,
        }),
      });
      onToast('Seller application submitted! Pending FoodieBot FSSAI verification.');
      onUserUpdated();
      await loadDashboard();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Onboarding submission failed.');
    } finally {
      setOnboardBusy(false);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingDish(true);
    try {
      await apiFetch('/api/seller/products', {
        method: 'POST',
        body: JSON.stringify({
          name: dishName,
          categoryId: dishCategory,
          description: dishDesc,
          price: Number(dishPrice),
          discountPrice: dishDiscount ? Number(dishDiscount) : null,
          isVeg: dishVeg,
          mealSlot: dishSlot,
          isPreorder: dishPreorder,
          isSurplusOffer: dishSurplus,
          ingredients: dishIngredients,
          allergens: dishAllergens,
          calories: Number(dishCalories),
          proteinGrams: Number(dishProtein),
          carbsGrams: Number(dishCarbs),
          fatGrams: Number(dishFat),
          prepTimeMins: Number(dishPrepMins),
          stockQty: Number(dishStock),
          minOrderQty: Number(dishMinQty),
          maxOrderQty: Number(dishMaxQty),
          imageUrl: dishImageUrl,
        }),
      });
      setDishName('');
      setDishDesc('');
      setDishDiscount('');
      onToast('Dish published to your kitchen catalog.');
      onRefreshMarketplace();
      await loadDashboard();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to add dish.');
    } finally {
      setAddingDish(false);
    }
  };

  const handleToggleProductAvailability = async (product: Product) => {
    try {
      await apiFetch(`/api/seller/products/${product.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isAvailable: !product.isAvailable }),
      });
      onToast(`${product.name} marked ${!product.isAvailable ? 'Available' : 'Paused'}.`);
      onRefreshMarketplace();
      await loadDashboard();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update availability.');
    }
  };

  const handleStockAdjust = async (product: Product, delta: number) => {
    const nextStock = Math.max(0, product.stockQty + delta);
    try {
      await apiFetch(`/api/seller/products/${product.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ stockQty: nextStock }),
      });
      await loadDashboard();
      onRefreshMarketplace();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to adjust stock.');
    }
  };

  const handleOrderStatus = async (orderId: number, status: string) => {
    try {
      await apiFetch(`/api/seller/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      onToast(`Order status updated to ${status.replaceAll('_', ' ')}.`);
      await loadDashboard();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update order.');
    }
  };

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/seller/payouts', {
        method: 'POST',
        body: JSON.stringify({ amount: Number(payoutAmount) }),
      });
      onToast('Payout request sent to FoodieBot Finance.');
      await loadDashboard();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to request payout.');
    }
  };

  const handleReplyReview = async (reviewId: number) => {
    const reply = (replyDrafts[reviewId] ?? '').trim();
    if (!reply) return;
    try {
      await apiFetch(`/api/seller/reviews/${reviewId}/reply`, {
        method: 'POST',
        body: JSON.stringify({ reply }),
      });
      onToast('Reply posted to customer review.');
      await loadDashboard();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to post reply.');
    }
  };

  const handleToggleRecurringMeals = async () => {
    if (!data?.seller) return;
    setTogglingRecurring(true);
    try {
      const next = !(data.seller.supportsRecurringMeals !== false);
      await apiFetch('/api/seller/recurring-settings', {
        method: 'PATCH',
        body: JSON.stringify({ supportsRecurringMeals: next }),
      });
      onToast(
        next
          ? 'Kitchen enabled for recurring meal subscriptions.'
          : 'Kitchen paused for new recurring meal subscriptions.',
      );
      onRefreshMarketplace();
      await loadDashboard();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update subscription availability.');
    } finally {
      setTogglingRecurring(false);
    }
  };

  const handlePublishSurplus = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetPid = surplusProductId || data?.products[0]?.id;
    if (!targetPid) {
      onToast('Add a menu dish first before publishing a surplus batch.');
      return;
    }
    setPublishingSurplus(true);
    try {
      await apiFetch('/api/surplus', {
        method: 'POST',
        body: JSON.stringify({
          productId: targetPid,
          title: surplusTitle.trim() || undefined,
          freshnessNote: surplusNote,
          surplusPrice: Number(surplusPrice),
          quantityTotal: Number(surplusQty),
          hoursValid: Number(surplusHours),
        }),
      });
      setSurplusTitle('');
      onToast('Zero-waste surplus batch published to Save Food, Save Money!');
      await loadDashboard();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to publish surplus batch.');
    } finally {
      setPublishingSurplus(false);
    }
  };

  // Show onboarding form when not signed in or user has no seller profile yet
  if (!user || (user.role !== 'seller' && user.role !== 'admin') || (!loading && data && !data.seller)) {
    return (
      <section className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="rounded-2xl border border-[#DED4C1] bg-white p-6 shadow-sm sm:p-8 dark:border-[#2E2E2E] dark:bg-[#202020]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8B6B15] dark:text-[#D4AF37]">
                FoodieBot Seller Marketplace
              </p>
              <h1 className="font-display mt-1 text-3xl font-bold text-[#171717] dark:text-[#F5F0E6]">
                Become a Verified Home Chef or Kitchen Partner
              </h1>
              <p className="mt-1.5 text-sm text-[#171717]/70 dark:text-[#F5F0E6]/70">
                List daily homemade meals, FitFuel protein dishes, or fresh harvests with FSSAI
                verification and automated payout tracking.
              </p>
            </div>
            {!user && (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="shrink-0 rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#171717] hover:bg-[#e1be4c]"
              >
                Sign In / Try Demo Home Chef
              </button>
            )}
          </div>

          <form onSubmit={handleOnboard} className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold">Kitchen / Business Name *</label>
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g., Meenakshi Home Kitchen"
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Kitchen Type *</label>
              <select
                value={sellerType}
                onChange={(e) => setSellerType(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              >
                <option value="home_chef">Home Chef / Tiffin Kitchen</option>
                <option value="restaurant">Neighborhood Restaurant</option>
                <option value="fitfuel_kitchen">FitFuel Nutrition Kitchen</option>
                <option value="farm">Fresh Produce & Farm Seller</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold">City *</label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold">FSSAI Registration / Licence No. *</label>
              <input
                type="text"
                required
                value={fssaiNumber}
                onChange={(e) => setFssaiNumber(e.target.value)}
                placeholder="14-digit FSSAI number"
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-sm font-mono-num dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold">Kitchen Street Address *</label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Door No., Street, Landmark, Pincode"
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Bank Account (Masked / Last 4)</label>
              <input
                type="text"
                value={bankAccountMasked}
                onChange={(e) => setBankAccountMasked(e.target.value)}
                placeholder="XXXX-4821"
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Payout UPI ID</label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="kitchen@upi"
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold">Food Preparation & Hygiene Practices</label>
              <textarea
                rows={2}
                value={preparationNotes}
                onChange={(e) => setPreparationNotes(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold">Short Kitchen Story</label>
              <input
                type="text"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="What makes your cooking special?"
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-2">
              <p className="text-xs text-[#171717]/65 dark:text-[#F5F0E6]/65">
                All seller applications are reviewed by FoodieBot Admin against FSSAI compliance.
              </p>
              <button
                type="submit"
                disabled={onboardBusy}
                className="rounded-xl bg-[#D4AF37] px-5 py-2.5 text-sm font-semibold text-[#171717] hover:bg-[#e1be4c] disabled:opacity-50"
              >
                {onboardBusy ? 'Submitting...' : 'Submit Kitchen Application'}
              </button>
            </div>
          </form>
        </div>
      </section>
    );
  }

  if (loading || !data?.seller) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="h-48 animate-pulse rounded-2xl bg-[#DED4C1]/50 dark:bg-[#202020]" />
      </section>
    );
  }

  const seller = data.seller;
  const totalEarnings = data.orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.sellerEarnings, 0);
  const pendingOrdersCount = data.orders.filter(
    (o) => !['delivered', 'cancelled'].includes(o.status),
  ).length;

  return (
    <section className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#DED4C1] bg-white p-6 shadow-sm sm:flex-row sm:items-center dark:border-[#2E2E2E] dark:bg-[#202020]">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#D4AF37] text-[#171717]">
            <Store className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
                {seller.businessName}
              </h1>
              <span
                className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                  seller.verificationStatus === 'approved'
                    ? 'bg-[#D4AF37]/15 text-[#8B6B15] dark:text-[#D4AF37]'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                }`}
              >
                FSSAI {seller.verificationStatus.toUpperCase()} · {seller.fssaiNumber}
              </span>
            </div>
            <p className="mt-1 text-sm text-[#171717]/70 dark:text-[#F5F0E6]/70">
              {seller.address} · {seller.city}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={togglingRecurring}
            onClick={() => void handleToggleRecurringMeals()}
            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
              seller.supportsRecurringMeals !== false
                ? 'border-[#D4AF37] bg-[#D4AF37] text-[#171717]'
                : 'border-[#DED4C1] bg-white text-[#171717] dark:border-[#2E2E2E] dark:bg-[#171717] dark:text-[#F5F0E6]'
            }`}
          >
            {seller.supportsRecurringMeals !== false
              ? 'Recurring Tiffins: Active'
              : 'Recurring Tiffins: Paused'}
          </button>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="rounded-xl border border-[#DED4C1] px-3.5 py-2 text-xs font-semibold hover:border-[#D4AF37] dark:border-[#2E2E2E] dark:hover:bg-[#171717]"
          >
            Refresh Studio
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-[#DED4C1] bg-white p-4 shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]">
          <p className="text-xs font-medium text-[#171717]/65 dark:text-[#F5F0E6]/65">Active Dishes</p>
          <p className="font-mono-num mt-1 text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            {data.products.length}
          </p>
        </div>
        <div className="rounded-xl border border-[#DED4C1] bg-white p-4 shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]">
          <p className="text-xs font-medium text-[#171717]/65 dark:text-[#F5F0E6]/65">Total Orders</p>
          <p className="font-mono-num mt-1 text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            {data.orders.length}
          </p>
        </div>
        <div className="rounded-xl border border-[#DED4C1] bg-white p-4 shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]">
          <p className="text-xs font-medium text-[#171717]/65 dark:text-[#F5F0E6]/65">
            Pending Kitchen Queue
          </p>
          <p className="font-mono-num mt-1 text-2xl font-bold text-[#8B6B15] dark:text-[#D4AF37]">
            {pendingOrdersCount}
          </p>
        </div>
        <div className="rounded-xl border border-[#DED4C1] bg-white p-4 shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]">
          <p className="text-xs font-medium text-[#171717]/65 dark:text-[#F5F0E6]/65">
            Net Kitchen Earnings
          </p>
          <p className="font-mono-num mt-1 text-2xl font-bold text-[#8B6B15] dark:text-[#D4AF37]">
            ₹{totalEarnings}
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#DED4C1] pb-2 dark:border-[#2E2E2E]">
        {(
          [
            { id: 'products', label: 'Menu & Stock', icon: PackagePlus },
            { id: 'orders', label: `Incoming Orders (${data.orders.length})`, icon: ClipboardList },
            {
              id: 'surplus',
              label: `Save Food Surplus (${data.surplusListings?.length ?? 0})`,
              icon: Leaf,
            },
            { id: 'reviews', label: `Reviews (${data.reviews.length})`, icon: Star },
            { id: 'payouts', label: 'Payouts & FSSAI Docs', icon: Wallet },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                activeTab === t.id
                  ? 'bg-[#D4AF37] text-[#171717]'
                  : 'border border-[#DED4C1]/60 bg-white text-[#171717]/75 hover:border-[#D4AF37] dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]/75'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'products' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Add Dish Form */}
          <form
            onSubmit={handleAddProduct}
            className="space-y-3 rounded-2xl border border-[#DED4C1] bg-white p-5 shadow-sm lg:col-span-5 dark:border-[#2E2E2E] dark:bg-[#202020]"
          >
            <h2 className="font-display text-lg font-bold text-[#171717] dark:text-[#F5F0E6]">
              Add New Dish to Menu
            </h2>
            <div>
              <label className="text-xs font-semibold">Dish Name *</label>
              <input
                type="text"
                required
                value={dishName}
                onChange={(e) => setDishName(e.target.value)}
                placeholder="e.g., Ragi Mudde & Country Veg Sambar"
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold">Category</label>
                <select
                  value={dishCategory}
                  onChange={(e) => setDishCategory(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold">Meal Slot</label>
                <select
                  value={dishSlot}
                  onChange={(e) => setDishSlot(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
                >
                  <option value="breakfast">Breakfast</option>
                  <option value="lunch">Lunch</option>
                  <option value="dinner">Dinner</option>
                  <option value="snacks">Snacks</option>
                  <option value="all_day">All Day</option>
                </select>
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold">Description *</label>
              <textarea
                rows={2}
                required
                value={dishDesc}
                onChange={(e) => setDishDesc(e.target.value)}
                placeholder="Describe taste, portion size, and preparation..."
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-xs font-semibold">Price (₹) *</label>
                <input
                  type="number"
                  required
                  value={dishPrice}
                  onChange={(e) => setDishPrice(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-2.5 py-1.5 text-sm font-mono-num dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Offer Price</label>
                <input
                  type="number"
                  value={dishDiscount}
                  onChange={(e) => setDishDiscount(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-2.5 py-1.5 text-sm font-mono-num dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Stock Qty</label>
                <input
                  type="number"
                  value={dishStock}
                  onChange={(e) => setDishStock(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-2.5 py-1.5 text-sm font-mono-num dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="text-[11px] font-semibold">kcal</label>
                <input
                  type="number"
                  value={dishCalories}
                  onChange={(e) => setDishCalories(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DED4C1] bg-[#F5F0E6]/60 px-2 py-1 text-xs font-mono-num dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold">Protein(g)</label>
                <input
                  type="number"
                  value={dishProtein}
                  onChange={(e) => setDishProtein(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DED4C1] bg-[#F5F0E6]/60 px-2 py-1 text-xs font-mono-num dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold">Carbs(g)</label>
                <input
                  type="number"
                  value={dishCarbs}
                  onChange={(e) => setDishCarbs(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DED4C1] bg-[#F5F0E6]/60 px-2 py-1 text-xs font-mono-num dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold">Fat(g)</label>
                <input
                  type="number"
                  value={dishFat}
                  onChange={(e) => setDishFat(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DED4C1] bg-[#F5F0E6]/60 px-2 py-1 text-xs font-mono-num dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[11px] font-semibold">Min Qty</label>
                <input
                  type="number"
                  value={dishMinQty}
                  onChange={(e) => setDishMinQty(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DED4C1] bg-[#F5F0E6]/60 px-2 py-1 text-xs font-mono-num dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold">Max Qty</label>
                <input
                  type="number"
                  value={dishMaxQty}
                  onChange={(e) => setDishMaxQty(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DED4C1] bg-[#F5F0E6]/60 px-2 py-1 text-xs font-mono-num dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold">Prep (mins)</label>
                <input
                  type="number"
                  value={dishPrepMins}
                  onChange={(e) => setDishPrepMins(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DED4C1] bg-[#F5F0E6]/60 px-2 py-1 text-xs font-mono-num dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold">Ingredients & Allergens</label>
              <input
                type="text"
                value={dishIngredients}
                onChange={(e) => setDishIngredients(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-2.5 py-1.5 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
              <input
                type="text"
                value={dishAllergens}
                onChange={(e) => setDishAllergens(e.target.value)}
                placeholder="Allergens (e.g., Dairy, Nuts)"
                className="mt-1.5 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-2.5 py-1.5 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Kitchen Dish Photo Preset</label>
              <select
                value={dishImageUrl}
                onChange={(e) => setDishImageUrl(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]"
              >
                {PRESET_DISH_IMAGES.map((img) => (
                  <option key={img.url} value={img.url}>
                    {img.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-4 text-xs">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={dishVeg}
                  onChange={(e) => setDishVeg(e.target.checked)}
                />
                <span>Pure Veg</span>
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={dishPreorder}
                  onChange={(e) => setDishPreorder(e.target.checked)}
                />
                <span>Pre-order Dish</span>
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={dishSurplus}
                  onChange={(e) => setDishSurplus(e.target.checked)}
                />
                <span>Surplus Offer</span>
              </label>
            </div>
            <button
              type="submit"
              disabled={addingDish}
              className="w-full rounded-xl bg-[#D4AF37] py-2.5 text-sm font-semibold text-[#171717] hover:bg-[#e1be4c] disabled:opacity-50"
            >
              {addingDish ? 'Publishing Dish...' : 'Publish Dish to Marketplace'}
            </button>
          </form>

          {/* Menu Table */}
          <div className="space-y-3 lg:col-span-7">
            <h2 className="font-display text-lg font-bold text-[#171717] dark:text-[#F5F0E6]">
              Your Kitchen Dishes ({data.products.length})
            </h2>
            <div className="space-y-3">
              {data.products.map((prod) => (
                <div
                  key={prod.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-[#DED4C1] bg-white p-4 shadow-sm sm:flex-row sm:items-center dark:border-[#2E2E2E] dark:bg-[#202020]"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={prod.imageUrl}
                      alt={prod.name}
                      className="h-14 w-14 rounded-lg object-cover"
                    />
                    <div>
                      <p className="font-semibold text-[#171717] dark:text-[#F5F0E6]">
                        {prod.name}
                      </p>
                      <p className="font-mono-num text-xs text-[#171717]/70 dark:text-[#F5F0E6]/70">
                        ₹{prod.discountPrice ?? prod.price} · {prod.mealSlot} · Prep {prod.prepTimeMins}m
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1 rounded-lg border border-[#DED4C1] px-2 py-1 text-xs dark:border-[#2E2E2E]">
                      <span>Stock:</span>
                      <button
                        type="button"
                        onClick={() => void handleStockAdjust(prod, -1)}
                        className="px-1 font-bold hover:text-[#D4AF37]"
                      >
                        -
                      </button>
                      <span className="font-mono-num font-semibold">{prod.stockQty}</span>
                      <button
                        type="button"
                        onClick={() => void handleStockAdjust(prod, 1)}
                        className="px-1 font-bold hover:text-[#D4AF37]"
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggleProductAvailability(prod)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                        prod.isAvailable
                          ? 'bg-[#D4AF37]/15 text-[#8B6B15] dark:text-[#D4AF37]'
                          : 'bg-red-500/15 text-red-700 dark:text-red-300'
                      }`}
                    >
                      {prod.isAvailable ? 'Available' : 'Paused'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'orders' && (
        <div className="space-y-3">
          {data.orders.length === 0 ? (
            <div className="rounded-xl border border-[#DED4C1] bg-white p-8 text-center text-sm shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]">
              No customer orders yet for this kitchen.
            </div>
          ) : (
            data.orders.map((ord) => (
              <div
                key={ord.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-[#DED4C1] bg-white p-5 shadow-sm sm:flex-row sm:items-center dark:border-[#2E2E2E] dark:bg-[#202020]"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-num font-bold text-[#171717] dark:text-[#F5F0E6]">
                      {ord.orderNumber}
                    </span>
                    <span className="rounded-md bg-[#D4AF37]/15 px-2 py-0.5 text-xs font-semibold uppercase text-[#8B6B15] dark:text-[#D4AF37]">
                      {ord.status.replaceAll('_', ' ')}
                    </span>
                    <span className="font-mono-num text-xs text-[#171717]/65 dark:text-[#F5F0E6]/65">
                      Earnings ₹{ord.sellerEarnings}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#171717]/70 dark:text-[#F5F0E6]/70">
                    {ord.items.map((i) => `${i.productName} ×${i.quantity}`).join(', ')}
                  </p>
                  <p className="mt-0.5 text-xs text-[#171717]/60 dark:text-[#F5F0E6]/60">
                    Dropoff: {ord.deliveryAddressSnapshot} ({ord.deliverySlot})
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {['placed', 'payment_verified'].includes(ord.status) && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleOrderStatus(ord.id, 'accepted')}
                        className="rounded-xl bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c]"
                      >
                        Accept Order
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleOrderStatus(ord.id, 'cancelled')}
                        className="rounded-xl border border-red-400/60 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-300"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {ord.status === 'accepted' && (
                    <button
                      type="button"
                      onClick={() => void handleOrderStatus(ord.id, 'preparing')}
                      className="rounded-xl bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c]"
                    >
                      Mark Preparing
                    </button>
                  )}
                  {ord.status === 'preparing' && (
                    <button
                      type="button"
                      onClick={() => void handleOrderStatus(ord.id, 'ready_for_pickup')}
                      className="rounded-xl bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c]"
                    >
                      Ready for Pickup
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'surplus' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handlePublishSurplus}
            className="space-y-3 rounded-2xl border border-[#DED4C1] bg-white p-5 shadow-sm lg:col-span-5 dark:border-[#2E2E2E] dark:bg-[#202020]"
          >
            <h2 className="font-display text-lg font-bold text-[#171717] dark:text-[#F5F0E6]">
              Publish Surplus Food Batch (Save Food)
            </h2>
            <p className="text-xs text-[#171717]/70 dark:text-[#F5F0E6]/70">
              Offer extra fresh portions at a discount with clear pickup deadlines.
            </p>
            <div>
              <label className="text-xs font-semibold">Select Dish *</label>
              <select
                value={surplusProductId || data.products[0]?.id || 0}
                onChange={(e) => setSurplusProductId(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]"
              >
                {data.products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (Regular ₹{p.price})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold">Batch Title (Optional)</label>
              <input
                type="text"
                value={surplusTitle}
                onChange={(e) => setSurplusTitle(e.target.value)}
                placeholder="e.g., Evening Zero-Waste Millet Pack"
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-xs font-semibold">Surplus ₹ *</label>
                <input
                  type="number"
                  required
                  min={20}
                  value={surplusPrice}
                  onChange={(e) => setSurplusPrice(e.target.value)}
                  className="font-mono-num mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-2.5 py-1.5 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Portions *</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={50}
                  value={surplusQty}
                  onChange={(e) => setSurplusQty(e.target.value)}
                  className="font-mono-num mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-2.5 py-1.5 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Valid Hrs *</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={12}
                  value={surplusHours}
                  onChange={(e) => setSurplusHours(e.target.value)}
                  className="font-mono-num mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-2.5 py-1.5 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold">Freshness &amp; Safe-Until Note</label>
              <textarea
                rows={2}
                value={surplusNote}
                onChange={(e) => setSurplusNote(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <button
              type="submit"
              disabled={publishingSurplus || data.products.length === 0}
              className="w-full rounded-xl bg-[#D4AF37] py-2.5 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c] disabled:opacity-50"
            >
              {publishingSurplus ? 'Publishing Batch...' : 'Publish Surplus Rescue Batch'}
            </button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            <h2 className="font-display text-lg font-bold text-[#171717] dark:text-[#F5F0E6]">
              Active &amp; Recent Surplus Batches ({data.surplusListings?.length ?? 0})
            </h2>
            {(data.surplusListings ?? []).length === 0 ? (
              <div className="rounded-xl border border-[#DED4C1] bg-white p-8 text-center text-sm shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]">
                No surplus food batches listed yet.
              </div>
            ) : (
              (data.surplusListings ?? []).map((batch) => (
                <div
                  key={batch.id}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-[#DED4C1] bg-white p-4 shadow-sm sm:flex-row sm:items-center dark:border-[#2E2E2E] dark:bg-[#202020]"
                >
                  <div>
                    <p className="font-semibold text-[#171717] dark:text-[#F5F0E6]">
                      {batch.title}
                    </p>
                    <p className="font-mono-num text-xs text-[#171717]/70 dark:text-[#F5F0E6]/70">
                      ₹{batch.surplusPrice} (was ₹{batch.originalPrice}) ·{' '}
                      {batch.quantityRemaining}/{batch.quantityTotal} portions remaining
                    </p>
                  </div>
                  <span
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold uppercase ${
                      batch.isActive
                        ? 'bg-[#D4AF37]/15 text-[#8B6B15] dark:text-[#D4AF37]'
                        : 'bg-[#DED4C1]/60 text-[#171717]/60 dark:bg-[#171717] dark:text-[#F5F0E6]/60'
                    }`}
                  >
                    {batch.isActive ? 'Active' : 'Completed / Expired'}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'reviews' && (
        <div className="space-y-3">
          {data.reviews.length === 0 ? (
            <div className="rounded-xl border border-[#DED4C1] bg-white p-8 text-center text-sm shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]">
              No customer reviews yet.
            </div>
          ) : (
            data.reviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-xl border border-[#DED4C1] bg-white p-4 shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{rev.authorName}</span>
                  <span className="font-mono-num text-xs font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                    {rev.rating} ★
                  </span>
                </div>
                <p className="mt-1 text-sm text-[#171717]/80 dark:text-[#F5F0E6]/80">
                  {rev.comment}
                </p>
                {rev.sellerReply ? (
                  <p className="mt-2 rounded-lg bg-[#F5F0E6]/60 px-3 py-2 text-xs text-[#8B6B15] dark:bg-[#171717] dark:text-[#D4AF37]">
                    Kitchen Reply: {rev.sellerReply}
                  </p>
                ) : (
                  <div className="mt-3 flex gap-2">
                    <input
                      type="text"
                      value={replyDrafts[rev.id] ?? ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))
                      }
                      placeholder="Write a warm thank-you or response..."
                      className="flex-1 rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-1.5 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleReplyReview(rev.id)}
                      className="rounded-xl bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c]"
                    >
                      Reply
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'payouts' && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-[#DED4C1] bg-white p-5 shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]">
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#171717] dark:text-[#F5F0E6]">
              <DollarSign className="h-5 w-5 text-[#8B6B15] dark:text-[#D4AF37]" />
              <span>Request Seller Payout</span>
            </h3>
            <p className="mt-1 text-xs text-[#171717]/70 dark:text-[#F5F0E6]/70">
              Bank: {seller.bankAccountMasked || 'XXXX-4821'} · UPI: {seller.upiId || 'Not set'}
            </p>
            <form onSubmit={handleRequestPayout} className="mt-4 flex gap-2">
              <input
                type="number"
                min={100}
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
                className="flex-1 rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-sm font-mono-num dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c]"
              >
                Request Payout
              </button>
            </form>

            <div className="mt-4 space-y-2">
              {data.payouts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border border-[#DED4C1] px-3 py-2 text-xs dark:border-[#2E2E2E]"
                >
                  <span className="font-mono-num font-semibold">
                    {p.referenceId} · ₹{p.amount}
                  </span>
                  <span className="uppercase font-semibold text-[#8B6B15] dark:text-[#D4AF37]">{p.status}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#DED4C1] bg-white p-5 shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]">
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#171717] dark:text-[#F5F0E6]">
              <FileCheck2 className="h-5 w-5 text-[#8B6B15] dark:text-[#D4AF37]" />
              <span>FSSAI & Compliance Documents</span>
            </h3>
            <div className="mt-4 space-y-2">
              {data.documents.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between rounded-lg border border-[#DED4C1] px-3 py-2.5 text-xs dark:border-[#2E2E2E]"
                >
                  <div>
                    <p className="font-semibold uppercase">{d.docType} Licence</p>
                    <p className="font-mono-num text-[#171717]/70 dark:text-[#F5F0E6]/70">
                      {d.docNumber} · {d.fileName}
                    </p>
                  </div>
                  <span className="flex items-center gap-1 font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {d.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
