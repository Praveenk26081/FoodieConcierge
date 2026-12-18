import React, { useState } from 'react';
import {
  Bell,
  Camera,
  LogOut,
  MapPin,
  Menu,
  Mic,
  Moon,
  Receipt,
  Search,
  ShoppingBag,
  Sparkles,
  Sun,
  User,
} from 'lucide-react';
import type { ActivePage, Category, NotificationItem, Product, UserAccount } from '../types';
import { UI_COPY } from '../lib/i18n';

interface NavbarProps {
  activePage: ActivePage;
  onNavigate: (page: ActivePage, categorySlug?: string) => void;
  selectedCategory: string;
  onSelectCategory: (slug: string) => void;
  categories: Category[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  products: Product[];
  onSelectProduct: (p: Product) => void;
  locationLabel: string;
  onLocationChange: (loc: string) => void;
  cartCount: number;
  cartTotal: number;
  onOpenCart: () => void;
  onOpenAiDrawer: () => void;
  onTriggerVoiceSearch: () => void;
  onOpenMobileSidebar: () => void;
  user: UserAccount | null;
  notifications: NotificationItem[];
  onMarkNotificationRead: (id: number) => void;
  onMarkAllNotificationsRead: () => void;
  onOpenAuth: (defaultTab?: 'login' | 'register' | 'otp' | 'admin') => void;
  onLogout: () => void;
  darkMode: boolean;
  onToggleDark: () => void;
  lang: 'en' | 'ta';
  onToggleLang: () => void;
}

const LOCATIONS = [
  'Chennai · Mylapore & Nungambakkam',
  'Chennai · Adyar & Besant Nagar',
  'Bengaluru · Indiranagar',
  'Coimbatore · RS Puram',
];

export const Navbar: React.FC<NavbarProps> = ({
  activePage,
  onNavigate,
  selectedCategory,
  onSelectCategory,
  categories,
  searchQuery,
  onSearchChange,
  products,
  onSelectProduct,
  locationLabel,
  onLocationChange,
  cartCount,
  cartTotal,
  onOpenCart,
  onOpenAiDrawer,
  onTriggerVoiceSearch,
  onOpenMobileSidebar,
  user,
  notifications,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onOpenAuth,
  onLogout,
  darkMode,
  onToggleDark,
  lang,
}) => {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [detectingLoc, setDetectingLoc] = useState(false);
  const copy = UI_COPY[lang];

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const suggestions =
    searchQuery.trim().length > 1
      ? products
          .filter(
            (p) =>
              p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
              p.ingredients.toLowerCase().includes(searchQuery.toLowerCase()) ||
              p.sellerName.toLowerCase().includes(searchQuery.toLowerCase()),
          )
          .slice(0, 5)
      : [];

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      onLocationChange('Chennai · Central Hub');
      return;
    }
    setDetectingLoc(true);
    navigator.geolocation.getCurrentPosition(
      () => {
        onLocationChange('Chennai · Current GPS Location');
        setDetectingLoc(false);
      },
      () => {
        onLocationChange('Chennai · Mylapore & Nungambakkam');
        setDetectingLoc(false);
      },
      { timeout: 4000 },
    );
  };

  return (
    <>
      {/* Clean Sticky Top Header */}
      <div className="sticky top-0 z-40 border-b border-[#DED4C1] bg-[#F5F0E6]/95 backdrop-blur-md dark:border-[#2E2E2E] dark:bg-[#171717]/95">
        <header className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-3 sm:h-16 sm:gap-6 sm:px-6">
          {/* Zone 1: Menu Trigger (mobile) + Brand / Page Context */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenMobileSidebar}
              aria-label="Open menu"
              className="rounded-lg border border-[#DED4C1] bg-white p-1.5 text-[#171717] lg:hidden dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="font-display text-xl font-bold tracking-tight text-[#171717] whitespace-nowrap shrink-0 lg:hidden dark:text-[#D4AF37]"
            >
              FoodieBot
            </button>

            <div className="hidden lg:flex items-center gap-2 rounded-lg border border-[#DED4C1] bg-white px-2.5 py-1.5 text-xs dark:border-[#2E2E2E] dark:bg-[#202020]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
              <select
                aria-label="Delivery location"
                value={locationLabel}
                onChange={(e) => onLocationChange(e.target.value)}
                className="max-w-[190px] truncate bg-transparent font-medium text-[#171717] focus:outline-none dark:text-[#F5F0E6]"
              >
                {LOCATIONS.map((loc) => (
                  <option
                    key={loc}
                    value={loc}
                    className="bg-white text-[#171717] dark:bg-[#202020] dark:text-[#F5F0E6]"
                  >
                    {loc}
                  </option>
                ))}
                {!LOCATIONS.includes(locationLabel) && (
                  <option
                    value={locationLabel}
                    className="bg-white text-[#171717] dark:bg-[#202020] dark:text-[#F5F0E6]"
                  >
                    {locationLabel}
                  </option>
                )}
              </select>
              <button
                type="button"
                onClick={handleDetectLocation}
                className="shrink-0 text-[11px] font-semibold text-[#8B6B15] hover:underline dark:text-[#D4AF37]"
              >
                {detectingLoc ? 'Locating...' : 'GPS'}
              </button>
            </div>
          </div>

          {/* Zone 2: Universal Search & Voice Ordering */}
          <div className="relative hidden sm:block flex-1 max-w-md">
            <div className="flex items-center rounded-xl border border-[#DED4C1] bg-white px-3 py-1.5 focus-within:border-[#D4AF37] dark:border-[#2E2E2E] dark:bg-[#202020]">
              <Search className="mr-2 h-4 w-4 shrink-0 text-[#57534E] dark:text-[#A8A29E]" />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setShowSearchDropdown(true)}
                onBlur={() => setTimeout(() => setShowSearchDropdown(false), 180)}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  if (activePage !== 'marketplace' && activePage !== 'fitfuel') {
                    onNavigate('marketplace');
                  }
                }}
                placeholder={copy.searchPlaceholder}
                aria-label="Search dishes, ingredients, or sellers"
                className="w-full bg-transparent text-sm text-[#171717] placeholder:text-[#57534E]/60 focus:outline-none dark:text-[#F5F0E6] dark:placeholder:text-[#A8A29E]/60"
              />
              <button
                type="button"
                onClick={onTriggerVoiceSearch}
                aria-label="Voice food ordering microphone"
                title="Voice Ordering Microphone"
                className="ml-1.5 rounded-lg p-1 text-[#8B6B15] transition-colors hover:bg-[#D4AF37]/15 dark:text-[#D4AF37]"
              >
                <Mic className="h-4 w-4" />
              </button>
            </div>
            {showSearchDropdown && suggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full z-50 mt-1.5 rounded-xl border border-[#DED4C1] bg-white p-1.5 shadow-2xl dark:border-[#2E2E2E] dark:bg-[#202020]">
                {suggestions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onMouseDown={() => onSelectProduct(item)}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-[#F5F0E6] dark:hover:bg-[#2A2A2A]"
                  >
                    <span className="truncate font-medium text-[#171717] dark:text-[#F5F0E6]">
                      {item.name}
                    </span>
                    <span className="font-mono-num ml-3 shrink-0 text-xs font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                      ₹{item.discountPrice ?? item.price}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Zone 3: Quick Actions + Notifications + Theme + Cart + Auth */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenAiDrawer}
              className="hidden md:flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/12 px-2.5 py-1.5 text-xs font-semibold text-[#8B6B15] transition-colors hover:bg-[#D4AF37] hover:text-[#171717] whitespace-nowrap shrink-0 dark:text-[#D4AF37] dark:hover:text-[#171717]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI Chef</span>
            </button>

            <button
              type="button"
              onClick={onToggleDark}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="rounded-lg border border-[#DED4C1] bg-white p-1.5 sm:p-2 text-[#171717] transition-colors hover:border-[#D4AF37] dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]"
            >
              {darkMode ? <Sun className="h-4 w-4 text-[#D4AF37]" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifications((v) => !v)}
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative rounded-lg border border-[#DED4C1] bg-white p-1.5 sm:p-2 text-[#171717] transition-colors hover:border-[#D4AF37] dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="font-mono-num absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#D4AF37] px-1 text-[9px] font-bold text-[#171717]">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 top-full z-50 mt-2 w-80 max-w-[90vw] rounded-2xl border border-[#DED4C1] bg-white p-3 shadow-2xl dark:border-[#2E2E2E] dark:bg-[#202020]">
                  <div className="flex items-center justify-between border-b border-[#DED4C1] pb-2 dark:border-[#2E2E2E]">
                    <span className="text-xs font-bold text-[#171717] dark:text-[#F5F0E6]">
                      Notifications ({notifications.length})
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={onMarkAllNotificationsRead}
                        className="text-[11px] font-semibold text-[#8B6B15] hover:underline dark:text-[#D4AF37]"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="mt-2 max-h-64 space-y-1.5 overflow-y-auto">
                    {!user ? (
                      <p className="py-4 text-center text-xs text-[#57534E] dark:text-[#A8A29E]">
                        Sign in to view order updates, billing receipts, and chef alerts.
                      </p>
                    ) : notifications.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[#57534E] dark:text-[#A8A29E]">
                        You&apos;re all caught up!
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => onMarkNotificationRead(n.id)}
                          className={`w-full rounded-xl p-2.5 text-left text-xs transition-colors ${
                            n.isRead
                              ? 'bg-[#F5F0E6]/60 text-[#57534E] dark:bg-[#171717]/60 dark:text-[#A8A29E]'
                              : 'border border-[#D4AF37]/35 bg-[#F5F0E6] text-[#171717] dark:bg-[#171717] dark:text-[#F5F0E6]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                              {n.title}
                            </span>
                            {!n.isRead && (
                              <span className="text-[10px] font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                                New
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Open shopping cart with ${cartCount} items`}
              className="flex items-center gap-1.5 sm:gap-2 rounded-lg border border-[#D4AF37]/50 bg-white px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-semibold text-[#171717] transition-colors hover:border-[#D4AF37] whitespace-nowrap shrink-0 dark:bg-[#202020] dark:text-[#F5F0E6]"
            >
              <ShoppingBag className="h-4 w-4 text-[#8B6B15] dark:text-[#D4AF37]" />
              <span>Cart</span>
              <span className="font-mono-num rounded bg-[#D4AF37] px-1.5 py-0.5 text-xs font-bold text-[#171717]">
                {cartCount}
              </span>
              {cartTotal > 0 && (
                <span className="font-mono-num hidden sm:inline text-xs text-[#8B6B15] dark:text-[#D4AF37]">
                  · ₹{cartTotal}
                </span>
              )}
            </button>

            {user ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onNavigate('profile')}
                  className="flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-semibold text-[#171717] transition-colors hover:bg-[#e1be4c] whitespace-nowrap shrink-0"
                >
                  <User className="h-4 w-4 shrink-0" />
                  <span className="max-w-[68px] sm:max-w-[100px] truncate">
                    {user.name.split(' ')[0]}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  aria-label="Sign out"
                  className="rounded-lg border border-[#DED4C1] p-1.5 sm:p-2 text-[#57534E] hover:text-[#171717] dark:border-[#2E2E2E] dark:text-[#A8A29E] dark:hover:text-[#F5F0E6]"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="rounded-lg bg-[#D4AF37] px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-semibold text-[#171717] transition-colors hover:bg-[#e1be4c] whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}
          </div>
        </header>
      </div>

      {/* Category & Quick-Filter Toolbar below sticky header */}
      <div className="border-b border-[#DED4C1] bg-[#EFE9DC]/65 px-4 py-2 sm:px-6 dark:border-[#2E2E2E] dark:bg-[#1B1B1B]">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          {/* Mobile Search Bar */}
          <div className="flex items-center rounded-lg border border-[#DED4C1] bg-white px-3 py-1.5 sm:hidden dark:border-[#2E2E2E] dark:bg-[#202020]">
            <Search className="mr-2 h-4 w-4 shrink-0 text-[#57534E] dark:text-[#A8A29E]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                onSearchChange(e.target.value);
                if (activePage !== 'marketplace' && activePage !== 'fitfuel') {
                  onNavigate('marketplace');
                }
              }}
              placeholder="Search dishes, kitchens..."
              aria-label="Search dishes on mobile"
              className="w-full bg-transparent text-xs focus:outline-none"
            />
            <button
              type="button"
              onClick={onTriggerVoiceSearch}
              aria-label="Voice order"
              className="ml-1 text-[#8B6B15] dark:text-[#D4AF37]"
            >
              <Mic className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-1 items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => {
                onSelectCategory('all');
                onNavigate('marketplace', 'all');
              }}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === 'all' && activePage === 'marketplace'
                  ? 'bg-[#D4AF37] font-semibold text-[#171717]'
                  : 'text-[#57534E] hover:text-[#171717] dark:text-[#A8A29E] dark:hover:text-[#F5F0E6]'
              }`}
            >
              All Menu
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  onSelectCategory(cat.slug);
                  onNavigate('marketplace', cat.slug);
                }}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === cat.slug && activePage === 'marketplace'
                    ? 'bg-[#D4AF37] font-semibold text-[#171717]'
                    : 'text-[#57534E] hover:text-[#171717] dark:text-[#A8A29E] dark:hover:text-[#F5F0E6]'
                }`}
              >
                {lang === 'ta' ? cat.nameTa : cat.name}
              </button>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('food-scan')}
              className="flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-[#57534E] hover:text-[#171717] whitespace-nowrap dark:text-[#A8A29E] dark:hover:text-[#D4AF37]"
            >
              <Camera className="h-3.5 w-3.5" />
              <span>Scan Food</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('billing')}
              className="flex items-center gap-1 rounded-md border border-[#D4AF37]/40 px-2.5 py-1 text-xs font-semibold text-[#8B6B15] hover:bg-[#D4AF37] hover:text-[#171717] whitespace-nowrap dark:text-[#D4AF37] dark:hover:text-[#171717]"
            >
              <Receipt className="h-3.5 w-3.5" />
              <span>Billing Desk</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
};
