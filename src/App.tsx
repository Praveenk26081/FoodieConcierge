import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { apiFetch, auth, getSessionToken, logOutAll, signInWithGoogle, setSessionToken } from './lib/firebase';
import type {
  ActivePage,
  Address,
  CartItemState,
  Category,
  NotificationItem,
  Product,
  ReviewItem,
  Seller,
  UserAccount,
  UserProfile,
} from './types';
import { Navbar } from './components/Navbar';
import { AuthModal } from './components/AuthModal';
import { StorefrontHome } from './components/StorefrontHome';
import { FitFuelView } from './components/FitFuelView';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CompareModal, SellerStorefrontModal } from './components/SellerStorefrontModal';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { OrdersTrackingView } from './components/OrdersTrackingView';
import { AiAssistantWidget } from './components/AiAssistantWidget';
import { SellerPortal } from './components/SellerPortal';
import { DeliveryPortal } from './components/DeliveryPortal';
import { AdminPortal } from './components/AdminPortal';
import { CustomerProfileView } from './components/CustomerProfileView';
import { Footer, InfoPagesView } from './components/InfoPagesView';
import { OnboardingWizardModal, WelcomeScreen } from './components/WelcomeOnboardingView';
import { MobileBottomNav } from './components/MobileBottomNav';
import { SidebarNav } from './components/SidebarNav';
import { BillingScreenView } from './components/BillingScreenView';
import { SubscriptionsView } from './components/SubscriptionsView';
import { GroupOrderView } from './components/GroupOrderView';
import { FoodScanView } from './components/FoodScanView';
import { SaveFoodView } from './components/SaveFoodView';
import { WeeklyMealPlannerView } from './components/WeeklyMealPlannerView';
import { calculateSellerGroupedCart } from './utils/marketplace';

interface MarketplacePayload {
  categories: Category[];
  sellers: Seller[];
  products: Product[];
  reviews: ReviewItem[];
  razorpayConfigured?: boolean;
}

interface AuthMePayload {
  user: UserAccount;
  profile: UserProfile | null;
  addresses: Address[];
  notifications?: NotificationItem[];
  wishlistProductIds: number[];
}

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function getInitialUrlFlags(): {
  autostart: boolean;
  groupCode: string | null;
} {
  try {
    const params = new URLSearchParams(window.location.search);
    return {
      autostart: params.get('autostart') === '1',
      groupCode: params.get('group')?.toUpperCase() || null,
    };
  } catch {
    return { autostart: false, groupCode: null };
  }
}

export default function App() {
  const initialFlags = useMemo(() => getInitialUrlFlags(), []);

  const [showWelcome, setShowWelcome] = useState<boolean>(() => {
    if (initialFlags.autostart || initialFlags.groupCode) return false;
    if (getSessionToken()) return false;
    try {
      return window.localStorage.getItem('foodiebot_guest_started') !== '1';
    } catch {
      return true;
    }
  });

  const [activePage, setActivePage] = useState<ActivePage>(() =>
    initialFlags.groupCode ? 'group-order' : 'home',
  );
  const [groupInviteCode, setGroupInviteCode] = useState<string | null>(initialFlags.groupCode);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [locationLabel, setLocationLabel] = useState('Chennai · Mylapore & Nungambakkam');
  const [darkMode, setDarkMode] = useState<boolean>(() =>
    readLocalJson<boolean>('foodiebot_dark', true),
  );
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [lang, setLang] = useState<'en' | 'ta'>(() =>
    readLocalJson<'en' | 'ta'>('foodiebot_lang', 'en'),
  );

  // Google Maps Case A Demo/GHP quota banner state
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  // Marketplace catalog state
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [razorpayConfigured, setRazorpayConfigured] = useState(false);

  // Auth & user account state
  const [user, setUser] = useState<UserAccount | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authDefaultTab, setAuthDefaultTab] = useState<'login' | 'register' | 'otp' | 'admin'>(
    'login',
  );
  const [onboardingOpen, setOnboardingOpen] = useState(false);

  // Interactive storefront state
  const [cartItems, setCartItems] = useState<CartItemState[]>(() =>
    readLocalJson<CartItemState[]>('foodiebot_cart', []),
  );
  const [wishlistIds, setWishlistIds] = useState<number[]>(() =>
    readLocalJson<number[]>('foodiebot_wishlist', []),
  );
  const [favoriteSellerIds, setFavoriteSellerIds] = useState<number[]>(() =>
    readLocalJson<number[]>('foodiebot_fav_sellers', []),
  );
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<number[]>(() =>
    readLocalJson<number[]>('foodiebot_recent', []),
  );
  const [compareList, setCompareList] = useState<Product[]>([]);

  // Modals & drawers
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedSeller, setSelectedSeller] = useState<Seller | null>(null);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [voiceTriggerSignal, setVoiceTriggerSignal] = useState(0);
  const [highlightOrderNumber, setHighlightOrderNumber] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 3800);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      window.localStorage.setItem('foodiebot_dark', JSON.stringify(darkMode));
    } catch {
      // ignore storage failure
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem('foodiebot_lang', JSON.stringify(lang));
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    try {
      window.localStorage.setItem('foodiebot_cart', JSON.stringify(cartItems));
    } catch {
      // ignore
    }
    if (user) {
      void apiFetch('/api/cart/sync', {
        method: 'POST',
        body: JSON.stringify({ items: cartItems }),
      }).catch(() => undefined);
    }
  }, [cartItems, user?.id]);

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const loadMarketplace = useCallback(async () => {
    setLoadingCatalog(true);
    setCatalogError(null);
    try {
      const res = await apiFetch<MarketplacePayload>('/api/marketplace');
      setCategories(res.categories);
      setSellers(res.sellers);
      setProducts(res.products);
      setReviews(res.reviews);
      setRazorpayConfigured(Boolean(res.razorpayConfigured));
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Unable to load FoodieBot catalog.');
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    void loadMarketplace();
  }, [loadMarketplace]);

  const loadAccountDetails = useCallback(async () => {
    try {
      const res = await apiFetch<AuthMePayload>('/api/auth/me');
      setUser(res.user);
      setProfile(res.profile);
      setAddresses(res.addresses);
      setNotifications(res.notifications ?? []);
      setShowWelcome(false);
      if (Array.isArray(res.wishlistProductIds) && res.wishlistProductIds.length > 0) {
        setWishlistIds((prev) => Array.from(new Set([...prev, ...res.wishlistProductIds])));
      }
    } catch {
      // unauthenticated
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser || getSessionToken()) {
        void loadAccountDetails();
      }
    });
    return () => unsub();
  }, [loadAccountDetails]);

  const redirectByRole = (account: UserAccount) => {
    if (account.role === 'seller') {
      setActivePage('seller');
    } else if (account.role === 'delivery') {
      setActivePage('delivery');
    } else if (account.role === 'admin') {
      setActivePage('admin');
    }
  };

  const handleAuthenticated = (authedUser: UserAccount) => {
    setUser(authedUser);
    setShowWelcome(false);
    void loadAccountDetails();
    showToast(`Welcome, ${authedUser.name}!`);
    if (authedUser.onboardingCompleted === false && authedUser.role !== 'admin') {
      setOnboardingOpen(true);
    } else {
      redirectByRole(authedUser);
    }
  };

  const handleOnboardingCompleted = (updatedUser: UserAccount) => {
    setUser(updatedUser);
    setOnboardingOpen(false);
    void loadAccountDetails();
    redirectByRole(updatedUser);
  };

  const handleExploreAsGuest = () => {
    try {
      window.localStorage.setItem('foodiebot_guest_started', '1');
    } catch {
      // ignore
    }
    setShowWelcome(false);
    setActivePage('home');
  };

  const handleWelcomeGoogle = async () => {
    try {
      await signInWithGoogle();
      setSessionToken(null);
      const me = await apiFetch<{ user: UserAccount }>('/api/auth/me');
      handleAuthenticated(me.user);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Google sign-in unavailable; try email or guest mode.');
      setAuthDefaultTab('login');
      setAuthModalOpen(true);
    }
  };

  const handleLogout = async () => {
    await logOutAll();
    setUser(null);
    setProfile(null);
    setAddresses([]);
    setNotifications([]);
    setActivePage('home');
    showToast('Signed out of FoodieBot.');
  };

  const handleMarkNotificationRead = async (id: number) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
    } catch {
      // keep optimistic
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      await apiFetch('/api/notifications/read-all', { method: 'POST' });
    } catch {
      // keep optimistic
    }
  };

  const handleNavigate = (page: ActivePage, categorySlug?: string) => {
    setShowWelcome(false);
    setActivePage(page);
    if (categorySlug !== undefined) {
      setSelectedCategory(categorySlug);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddToCart = (product: Product, qty = 1) => {
    if (!product.isAvailable || product.stockQty <= 0) {
      showToast(`${product.name} is currently out of stock.`);
      return;
    }
    const stepQty = Math.max(qty, product.minOrderQty);
    setCartItems((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        const nextQty = Math.min(product.maxOrderQty, product.stockQty, existing.quantity + qty);
        return prev.map((i) => (i.productId === product.id ? { ...i, quantity: nextQty } : i));
      }
      return [
        ...prev,
        {
          productId: product.id,
          quantity: Math.min(product.maxOrderQty, product.stockQty, stepQty),
        },
      ];
    });
    showToast(`Added ${product.name} to cart.`);
  };

  const handleAddMultipleToCart = (itemsToAdd: Array<{ productId: number; quantity: number }>) => {
    let addedCount = 0;
    itemsToAdd.forEach((entry) => {
      const prod = products.find((p) => p.id === entry.productId);
      if (prod && prod.isAvailable && prod.stockQty > 0) {
        handleAddToCart(prod, entry.quantity);
        addedCount += 1;
      }
    });
    if (addedCount > 0) {
      setCartDrawerOpen(true);
    }
  };

  const handleAddProductById = (productId: number, qty = 1) => {
    const prod = products.find((p) => p.id === productId);
    if (prod) {
      handleAddToCart(prod, qty);
      setCartDrawerOpen(true);
    }
  };

  const handleBuyNow = (product: Product, qty = 1) => {
    handleAddToCart(product, qty);
    setSelectedProduct(null);
    setCartDrawerOpen(true);
  };

  const handleUpdateCartQty = (productId: number, qty: number) => {
    if (qty <= 0) {
      setCartItems((prev) => prev.filter((i) => i.productId !== productId));
      return;
    }
    const prod = products.find((p) => p.id === productId);
    const bounded = prod ? Math.min(prod.maxOrderQty, prod.stockQty, qty) : qty;
    setCartItems((prev) =>
      prev.map((i) => (i.productId === productId ? { ...i, quantity: bounded } : i)),
    );
  };

  const handleRemoveCartItem = (productId: number) => {
    setCartItems((prev) => prev.filter((i) => i.productId !== productId));
  };

  const handleToggleWishlist = async (productId: number) => {
    setWishlistIds((prev) => {
      const next = prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];
      try {
        window.localStorage.setItem('foodiebot_wishlist', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    if (user) {
      try {
        await apiFetch('/api/wishlist/toggle', {
          method: 'POST',
          body: JSON.stringify({ productId }),
        });
      } catch {
        // keep optimistic local state
      }
    }
  };

  const handleToggleFavoriteSeller = (sellerId: number) => {
    setFavoriteSellerIds((prev) => {
      const next = prev.includes(sellerId)
        ? prev.filter((id) => id !== sellerId)
        : [...prev, sellerId];
      try {
        window.localStorage.setItem('foodiebot_fav_sellers', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleToggleCompare = (product: Product) => {
    setCompareList((prev) => {
      if (prev.some((p) => p.id === product.id)) {
        return prev.filter((p) => p.id !== product.id);
      }
      if (prev.length >= 3) {
        showToast('Compare up to 3 dishes at a time.');
        return prev;
      }
      return [...prev, product];
    });
  };

  const handleViewProduct = (product: Product) => {
    setSelectedProduct(product);
    setRecentlyViewedIds((prev) => {
      const next = [product.id, ...prev.filter((id) => id !== product.id)].slice(0, 6);
      try {
        window.localStorage.setItem('foodiebot_recent', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const recentlyViewed = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p)),
    [recentlyViewedIds, products],
  );

  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const cartTotal = useMemo(() => {
    const productMap = new Map(products.map((p) => [p.id, p]));
    const lines = cartItems
      .map((ci) => {
        const prod = productMap.get(ci.productId);
        if (!prod) return null;
        return {
          productId: prod.id,
          productName: prod.name,
          sellerId: prod.sellerId,
          sellerName: prod.sellerName,
          sellerMinOrderAmount: prod.sellerMinOrderAmount,
          sellerDeliveryFee: prod.sellerDeliveryFee,
          commissionRate: prod.commissionRate,
          unitPrice: prod.discountPrice ?? prod.price,
          quantity: ci.quantity,
          minOrderQty: prod.minOrderQty,
          maxOrderQty: prod.maxOrderQty,
          stockQty: prod.stockQty,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
    return calculateSellerGroupedCart(lines, null, 'reusable_pack').grandTotal;
  }, [cartItems, products]);

  if (showWelcome) {
    return (
      <>
        <WelcomeScreen
          onLogin={() => {
            setAuthDefaultTab('login');
            setAuthModalOpen(true);
          }}
          onCreateAccount={() => {
            setAuthDefaultTab('register');
            setAuthModalOpen(true);
          }}
          onGoogle={() => void handleWelcomeGoogle()}
          onEmail={() => {
            setAuthDefaultTab('login');
            setAuthModalOpen(true);
          }}
          onMobile={() => {
            setAuthDefaultTab('otp');
            setAuthModalOpen(true);
          }}
          onExploreGuest={handleExploreAsGuest}
        />

        <AuthModal
          open={authModalOpen}
          defaultTab={authDefaultTab}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={handleAuthenticated}
        />

        {toastMsg && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 left-5 z-50 flex items-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-3 text-xs font-semibold text-[#171717] shadow-xl"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#F5F0E6] text-[#171717] transition-colors dark:bg-[#171717] dark:text-[#F5F0E6]">
      <SidebarNav
        activePage={activePage}
        onNavigate={handleNavigate}
        cartCount={cartCount}
        cartTotal={cartTotal}
        user={user}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        lang={lang}
        onToggleLang={() => setLang((l) => (l === 'en' ? 'ta' : 'en'))}
        onOpenAuth={(tab = 'login') => {
          setAuthDefaultTab(tab);
          setAuthModalOpen(true);
        }}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col pb-16 md:pb-0">
      {/* Google Maps Platform Case A Quota Banner */}
      {gmpQuotaExceeded && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-900">
          Google Maps quota limit reached. Map tiles may not load.{' '}
          <a
            href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
            target="_blank"
            rel="noreferrer"
            className="font-medium underline"
          >
            Learn more
          </a>
        </div>
      )}

      <Navbar
        activePage={activePage}
        onNavigate={handleNavigate}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        categories={categories}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        products={products}
        onSelectProduct={handleViewProduct}
        locationLabel={locationLabel}
        onLocationChange={setLocationLabel}
        cartCount={cartCount}
        cartTotal={cartTotal}
        onOpenCart={() => setCartDrawerOpen(true)}
        onOpenAiDrawer={() => setAiDrawerOpen(true)}
        onTriggerVoiceSearch={() => {
          setAiDrawerOpen(true);
          setVoiceTriggerSignal((n) => n + 1);
        }}
        onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        user={user}
        notifications={notifications}
        onMarkNotificationRead={(id) => void handleMarkNotificationRead(id)}
        onMarkAllNotificationsRead={() => void handleMarkAllNotificationsRead()}
        onOpenAuth={(tab = 'login') => {
          setAuthDefaultTab(tab);
          setAuthModalOpen(true);
        }}
        onLogout={() => void handleLogout()}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        lang={lang}
        onToggleLang={() => setLang((l) => (l === 'en' ? 'ta' : 'en'))}
      />

      {/* Main Content */}
      <main className="pb-20 md:pb-8">
        {loadingCatalog ? (
          <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6">
            <div className="h-72 animate-pulse rounded-3xl bg-[#DED4C1]/60 dark:bg-[#202020]" />
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-80 animate-pulse rounded-2xl bg-[#DED4C1]/60 dark:bg-[#202020]"
                />
              ))}
            </div>
          </div>
        ) : catalogError ? (
          <div className="mx-auto max-w-2xl px-4 py-16 text-center">
            <AlertTriangle className="mx-auto h-10 w-10 text-[#D4AF37]" />
            <h2 className="font-display mt-3 text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
              Unable to load dining room
            </h2>
            <p className="mt-2 text-sm text-[#171717]/70 dark:text-[#F5F0E6]/70">{catalogError}</p>
            <button
              type="button"
              onClick={() => void loadMarketplace()}
              className="mt-4 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-sm font-semibold text-[#171717] hover:bg-[#e1be4c]"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {(activePage === 'home' ||
              activePage === 'marketplace' ||
              activePage === 'home-kitchens') && (
              <StorefrontHome
                mode={activePage}
                lang={lang}
                user={user}
                products={products}
                sellers={sellers}
                categories={categories}
                reviews={reviews}
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
                searchQuery={searchQuery}
                cartItems={cartItems}
                cartTotal={cartTotal}
                wishlistIds={wishlistIds}
                compareList={compareList}
                favoriteSellerIds={favoriteSellerIds}
                recentlyViewed={recentlyViewed}
                onToggleWishlist={(id) => void handleToggleWishlist(id)}
                onToggleCompare={handleToggleCompare}
                onToggleFavoriteSeller={handleToggleFavoriteSeller}
                onAddToCart={(p) => handleAddToCart(p)}
                onUpdateCartQty={handleUpdateCartQty}
                onViewProduct={handleViewProduct}
                onViewSeller={(s) => setSelectedSeller(s)}
                onNavigate={handleNavigate}
                onOpenCompareModal={() => setCompareModalOpen(true)}
                onOpenAiDrawer={() => setAiDrawerOpen(true)}
                onTriggerVoiceSearch={() => {
                  setAiDrawerOpen(true);
                  setVoiceTriggerSignal((n) => n + 1);
                }}
              />
            )}

            {activePage === 'billing' && (
              <BillingScreenView
                cartItems={cartItems}
                products={products}
                addresses={addresses}
                user={user}
                razorpayConfigured={razorpayConfigured}
                onUpdateQty={handleUpdateCartQty}
                onRemoveItem={handleRemoveCartItem}
                onClearCart={() => setCartItems([])}
                onAddressAdded={() => void loadAccountDetails()}
                onOrderConfirmed={(orderNumber) => {
                  setHighlightOrderNumber(orderNumber);
                  setActivePage('orders');
                  void loadMarketplace();
                  void loadAccountDetails();
                }}
                onRequireAuth={() => {
                  setAuthDefaultTab('login');
                  setAuthModalOpen(true);
                }}
                onNavigate={handleNavigate}
              />
            )}

            {activePage === 'subscriptions' && (
              <SubscriptionsView
                user={user}
                sellers={sellers}
                onRequireAuth={() => {
                  setAuthDefaultTab('login');
                  setAuthModalOpen(true);
                }}
                onToast={showToast}
              />
            )}

            {activePage === 'group-order' && (
              <GroupOrderView
                user={user}
                sellers={sellers}
                products={products}
                initialInviteCode={groupInviteCode}
                onRequireAuth={() => {
                  setAuthDefaultTab('login');
                  setAuthModalOpen(true);
                }}
                onOrderConfirmed={(orderNumber) => {
                  setHighlightOrderNumber(orderNumber);
                  setGroupInviteCode(null);
                  setActivePage('orders');
                  void loadAccountDetails();
                }}
                onToast={showToast}
              />
            )}

            {activePage === 'food-scan' && (
              <FoodScanView
                lang={lang}
                wishlistIds={wishlistIds}
                compareList={compareList}
                onToggleWishlist={(id) => void handleToggleWishlist(id)}
                onToggleCompare={handleToggleCompare}
                onAddToCart={(p) => handleAddToCart(p)}
                onViewProduct={handleViewProduct}
                onToast={showToast}
              />
            )}

            {activePage === 'save-food' && (
              <SaveFoodView
                user={user}
                addresses={addresses}
                onRequireAuth={() => {
                  setAuthDefaultTab('login');
                  setAuthModalOpen(true);
                }}
                onOrderClaimed={(orderNumber) => {
                  setHighlightOrderNumber(orderNumber);
                  setActivePage('orders');
                  void loadAccountDetails();
                }}
                onToast={showToast}
              />
            )}

            {activePage === 'meal-planner' && (
              <WeeklyMealPlannerView
                user={user}
                profile={profile}
                products={products}
                onAddMultipleToCart={handleAddMultipleToCart}
                onRequireAuth={() => {
                  setAuthDefaultTab('login');
                  setAuthModalOpen(true);
                }}
                onToast={showToast}
              />
            )}

            {activePage === 'fitfuel' && (
              <FitFuelView
                products={products}
                lang={lang}
                user={user}
                wishlistIds={wishlistIds}
                compareList={compareList}
                onToggleWishlist={(id) => void handleToggleWishlist(id)}
                onToggleCompare={handleToggleCompare}
                onAddToCart={(p) => handleAddToCart(p)}
                onViewProduct={handleViewProduct}
                onRequireAuth={() => {
                  setAuthDefaultTab('login');
                  setAuthModalOpen(true);
                }}
                onToast={showToast}
              />
            )}

            {activePage === 'ai-assistant' && (
              <AiAssistantWidget
                isPageMode
                openDrawer={false}
                onToggleDrawer={setAiDrawerOpen}
                lang={lang}
                products={products}
                onAddProductById={handleAddProductById}
                onNavigate={handleNavigate}
                voiceTriggerSignal={voiceTriggerSignal}
              />
            )}

            {activePage === 'orders' && (
              <OrdersTrackingView
                user={user}
                highlightOrderNumber={highlightOrderNumber}
                onRequireAuth={() => {
                  setAuthDefaultTab('login');
                  setAuthModalOpen(true);
                }}
                onReorderItems={(items) => {
                  items.forEach((it) => {
                    const p = products.find((prod) => prod.id === it.productId);
                    if (p) handleAddToCart(p, it.quantity);
                  });
                  setCartDrawerOpen(true);
                }}
                onToast={showToast}
              />
            )}

            {activePage === 'profile' && (
              <CustomerProfileView
                user={user}
                profile={profile}
                addresses={addresses}
                products={products}
                wishlistIds={wishlistIds}
                compareList={compareList}
                lang={lang}
                onOpenAuth={() => {
                  setAuthDefaultTab('login');
                  setAuthModalOpen(true);
                }}
                onOpenOnboarding={() => setOnboardingOpen(true)}
                onNavigate={handleNavigate}
                onRefreshAccount={() => void loadAccountDetails()}
                onToggleWishlist={(id) => void handleToggleWishlist(id)}
                onToggleCompare={handleToggleCompare}
                onAddToCart={(p) => handleAddToCart(p)}
                onViewProduct={handleViewProduct}
                onToast={showToast}
              />
            )}

            {activePage === 'seller' && (
              <SellerPortal
                user={user}
                categories={categories}
                onOpenAuth={(tab = 'login') => {
                  setAuthDefaultTab(tab);
                  setAuthModalOpen(true);
                }}
                onRefreshMarketplace={() => void loadMarketplace()}
                onUserUpdated={() => void loadAccountDetails()}
                onToast={showToast}
              />
            )}

            {activePage === 'delivery' && (
              <DeliveryPortal
                user={user}
                onOpenAuth={(tab = 'login') => {
                  setAuthDefaultTab(tab);
                  setAuthModalOpen(true);
                }}
                onToast={showToast}
              />
            )}

            {activePage === 'admin' && (
              <AdminPortal
                user={user}
                onOpenAuth={(tab = 'admin') => {
                  setAuthDefaultTab(tab);
                  setAuthModalOpen(true);
                }}
                onRefreshMarketplace={() => void loadMarketplace()}
                onToast={showToast}
              />
            )}

            {(activePage === 'about' ||
              activePage === 'support' ||
              activePage === 'privacy' ||
              activePage === 'terms') && (
              <InfoPagesView
                page={activePage}
                user={user}
                onRequireAuth={() => {
                  setAuthDefaultTab('login');
                  setAuthModalOpen(true);
                }}
                onToast={showToast}
              />
            )}
          </>
        )}
      </main>

      <Footer onNavigate={handleNavigate} />
      </div>

      {/* Mobile Fixed 5-Tab Navigation Bar */}
      <MobileBottomNav
        activePage={activePage}
        cartCount={cartCount}
        onNavigate={handleNavigate}
        onOpenCart={() => setCartDrawerOpen(true)}
        onOpenAi={() => setAiDrawerOpen(true)}
      />

      {/* Modals & Drawers */}
      <AuthModal
        open={authModalOpen}
        defaultTab={authDefaultTab}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      <OnboardingWizardModal
        open={onboardingOpen}
        user={user}
        onClose={() => setOnboardingOpen(false)}
        onCompleted={handleOnboardingCompleted}
        onToast={showToast}
      />

      <ProductDetailModal
        product={selectedProduct}
        reviews={reviews}
        user={user}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
        onReviewAdded={() => void loadMarketplace()}
        onRequireAuth={() => {
          setSelectedProduct(null);
          setAuthDefaultTab('login');
          setAuthModalOpen(true);
        }}
      />

      <SellerStorefrontModal
        seller={selectedSeller}
        products={products}
        lang={lang}
        wishlistIds={wishlistIds}
        compareList={compareList}
        onClose={() => setSelectedSeller(null)}
        onToggleWishlist={(id) => void handleToggleWishlist(id)}
        onToggleCompare={handleToggleCompare}
        onAddToCart={(p) => handleAddToCart(p)}
        onViewProduct={(p) => {
          setSelectedSeller(null);
          handleViewProduct(p);
        }}
      />

      <CompareModal
        open={compareModalOpen}
        items={compareList}
        onClose={() => setCompareModalOpen(false)}
        onRemove={(id) => setCompareList((prev) => prev.filter((p) => p.id !== id))}
        onAddToCart={(p) => handleAddToCart(p)}
      />

      <CartCheckoutDrawer
        open={cartDrawerOpen}
        onClose={() => setCartDrawerOpen(false)}
        cartItems={cartItems}
        products={products}
        addresses={addresses}
        user={user}
        razorpayConfigured={razorpayConfigured}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={() => setCartItems([])}
        onAddressAdded={() => void loadAccountDetails()}
        onOrderConfirmed={(orderNumber) => {
          setHighlightOrderNumber(orderNumber);
          setCartDrawerOpen(false);
          setActivePage('orders');
          void loadMarketplace();
          void loadAccountDetails();
        }}
        onRequireAuth={() => {
          setCartDrawerOpen(false);
          setAuthDefaultTab('login');
          setAuthModalOpen(true);
        }}
        onOpenFullBilling={() => handleNavigate('billing')}
      />

      {/* Persistent Floating AI Drawer when not on dedicated AI page */}
      {activePage !== 'ai-assistant' && (
        <AiAssistantWidget
          openDrawer={aiDrawerOpen}
          onToggleDrawer={setAiDrawerOpen}
          lang={lang}
          products={products}
          onAddProductById={handleAddProductById}
          onNavigate={handleNavigate}
          voiceTriggerSignal={voiceTriggerSignal}
        />
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 left-4 z-50 flex items-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-3 text-xs font-semibold text-[#171717] shadow-xl md:bottom-5 md:left-5"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
