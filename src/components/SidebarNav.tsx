import React from 'react';
import {
  CalendarClock,
  CalendarDays,
  Camera,
  ChefHat,
  Dumbbell,
  LayoutDashboard,
  Leaf,
  Moon,
  Package,
  Receipt,
  Shield,
  Sparkles,
  Store,
  Sun,
  Truck,
  User,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { ActivePage, UserAccount } from '../types';

interface SidebarNavProps {
  activePage: ActivePage;
  onNavigate: (page: ActivePage, categorySlug?: string) => void;
  cartCount: number;
  cartTotal: number;
  user: UserAccount | null;
  darkMode: boolean;
  onToggleDark: () => void;
  lang: 'en' | 'ta';
  onToggleLang: () => void;
  onOpenAuth: (tab?: 'login' | 'register' | 'otp' | 'admin') => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const SidebarNav: React.FC<SidebarNavProps> = ({
  activePage,
  onNavigate,
  cartCount,
  cartTotal,
  user,
  darkMode,
  onToggleDark,
  lang,
  onToggleLang,
  onOpenAuth,
  mobileOpen,
  onCloseMobile,
}) => {
  const handleSelect = (page: ActivePage, cat?: string) => {
    onNavigate(page, cat);
    onCloseMobile();
  };

  const navSections = [
    {
      heading: 'Dining & Ordering',
      items: [
        { id: 'home' as ActivePage, label: 'Restaurant Dashboard', icon: LayoutDashboard },
        { id: 'marketplace' as ActivePage, label: 'Signature Menu', icon: UtensilsCrossed, cat: 'all' },
        { id: 'home-kitchens' as ActivePage, label: 'Verified Kitchens', icon: ChefHat },
        {
          id: 'billing' as ActivePage,
          label: 'Billing & Cart',
          icon: Receipt,
          badge: cartCount > 0 ? `${cartCount} · ₹${cartTotal}` : undefined,
        },
        { id: 'orders' as ActivePage, label: 'Orders & Tracking', icon: Package },
      ],
    },
    {
      heading: 'AI & Nutrition',
      items: [
        { id: 'ai-assistant' as ActivePage, label: 'AI Chef & Voice', icon: Sparkles },
        { id: 'meal-planner' as ActivePage, label: 'Weekly Meal Planner', icon: CalendarDays },
        { id: 'food-scan' as ActivePage, label: 'AI Food Scan', icon: Camera },
        { id: 'fitfuel' as ActivePage, label: 'FitFuel Studio', icon: Dumbbell },
      ],
    },
    {
      heading: 'Curated Experiences',
      items: [
        { id: 'subscriptions' as ActivePage, label: 'Meal Subscriptions', icon: CalendarClock },
        { id: 'group-order' as ActivePage, label: 'Group Table', icon: Users },
        { id: 'save-food' as ActivePage, label: 'Save Food Deals', icon: Leaf },
      ],
    },
    {
      heading: 'Partner Portals',
      items: [
        { id: 'seller' as ActivePage, label: 'Kitchen Studio', icon: Store },
        { id: 'delivery' as ActivePage, label: 'Delivery Dispatch', icon: Truck },
        { id: 'admin' as ActivePage, label: 'Admin Console', icon: Shield },
      ],
    },
  ];

  const sidebarInner = (
    <div className="flex h-full flex-col bg-[#EFE9DC] text-[#171717] dark:bg-[#202020] dark:text-[#F5F0E6]">
      {/* Brand Plaque */}
      <div className="flex items-center justify-between border-b border-[#DED4C1] px-5 py-5 dark:border-[#2E2E2E]">
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="text-left focus-visible:outline-2 focus-visible:outline-[#D4AF37]"
        >
          <span className="font-display block text-2xl font-bold tracking-tight text-[#171717] dark:text-[#D4AF37]">
            FoodieBot
          </span>
          <span className="mt-0.5 block text-[11px] font-medium text-[#57534E] dark:text-[#A8A29E]">
            Reserve Dining &amp; Kitchens
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-[#57534E] hover:bg-black/5 lg:hidden dark:text-[#A8A29E] dark:hover:bg-white/10"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav aria-label="Restaurant navigation" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {navSections.map((section) => (
          <div key={section.heading}>
            <p className="px-3 text-[11px] font-semibold text-[#6E675C] dark:text-[#8E8A82]">
              {section.heading}
            </p>
            <div className="mt-1.5 space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id, 'cat' in item ? item.cat : undefined)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-[#D4AF37] font-semibold text-[#171717] shadow-xs'
                        : 'text-[#2C2A26] hover:bg-black/5 dark:text-[#E7E1D6] dark:hover:bg-[#2A2A2A]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? 'text-[#171717]' : 'text-[#8B6B15] dark:text-[#D4AF37]'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {'badge' in item && item.badge && (
                      <span
                        className={`font-mono-num shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                          isActive
                            ? 'bg-[#171717]/15 text-[#171717]'
                            : 'bg-[#D4AF37]/20 text-[#8B6B15] dark:text-[#D4AF37]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Sidebar Bottom Controls */}
      <div className="space-y-2 border-t border-[#DED4C1] p-3.5 dark:border-[#2E2E2E]">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onToggleDark}
            aria-label={darkMode ? 'Switch to Ivory Light Mode' : 'Switch to Obsidian Dark Mode'}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-[#D8CEBC] bg-white px-2.5 py-2 text-xs font-semibold text-[#171717] transition-colors hover:border-[#D4AF37] dark:border-[#333333] dark:bg-[#171717] dark:text-[#F5F0E6]"
          >
            {darkMode ? (
              <>
                <Sun className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>Ivory</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-[#8B6B15]" />
                <span>Obsidian</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleLang}
            className="rounded-lg border border-[#D8CEBC] bg-white px-2.5 py-2 text-xs font-semibold text-[#171717] transition-colors hover:border-[#D4AF37] dark:border-[#333333] dark:bg-[#171717] dark:text-[#F5F0E6]"
          >
            {lang === 'en' ? 'தமிழ்' : 'English'}
          </button>
        </div>

        {user ? (
          <button
            type="button"
            onClick={() => handleSelect('profile')}
            className="flex w-full items-center gap-2.5 rounded-xl border border-[#D8CEBC] bg-white px-3 py-2 text-left text-xs transition-colors hover:border-[#D4AF37] dark:border-[#333333] dark:bg-[#171717]"
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#D4AF37] text-[#171717]">
              <User className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0">
              <p className="truncate font-semibold text-[#171717] dark:text-[#F5F0E6]">
                {user.name}
              </p>
              <p className="truncate text-[10px] capitalize text-[#6E675C] dark:text-[#A8A29E]">
                {user.role} · {user.loyaltyPoints} pts
              </p>
            </div>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onOpenAuth('login');
            }}
            className="w-full rounded-xl bg-[#D4AF37] px-3 py-2.5 text-xs font-semibold text-[#171717] transition-colors hover:bg-[#e1be4c]"
          >
            Sign In / Guest Profile
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Permanent Sidebar (#202020 Dark / #EFE9DC Light) */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-[#DED4C1] dark:lg:border-[#2E2E2E]">
        {sidebarInner}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Restaurant sidebar menu"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div className="fixed inset-0 bg-black/65 backdrop-blur-xs" onClick={onCloseMobile} />
          <div className="relative z-10 h-full w-72 max-w-[85vw] border-r border-[#DED4C1] shadow-2xl dark:border-[#2E2E2E]">
            {sidebarInner}
          </div>
        </div>
      )}
    </>
  );
};
