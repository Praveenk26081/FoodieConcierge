import React from 'react';
import { Compass, Home, Receipt, Sparkles, User } from 'lucide-react';
import type { ActivePage } from '../types';

interface MobileBottomNavProps {
  activePage: ActivePage;
  cartCount: number;
  onNavigate: (page: ActivePage) => void;
  onOpenCart: () => void;
  onOpenAi: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activePage,
  cartCount,
  onNavigate,
  onOpenCart,
  onOpenAi,
}) => {
  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed bottom-0 left-0 right-0 z-40 grid h-14 grid-cols-5 border-t border-[#DED4C1] bg-[#F5F0E6]/95 backdrop-blur-md md:hidden dark:border-[#2E2E2E] dark:bg-[#202020]/95"
    >
      <button
        type="button"
        onClick={() => onNavigate('home')}
        className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
          activePage === 'home'
            ? 'text-[#8B6B15] dark:text-[#D4AF37]'
            : 'text-[#57534E] dark:text-[#A8A29E]'
        }`}
      >
        <Home className="h-4 w-4" />
        <span>Home</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigate('marketplace')}
        className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
          activePage === 'marketplace' || activePage === 'home-kitchens'
            ? 'text-[#8B6B15] dark:text-[#D4AF37]'
            : 'text-[#57534E] dark:text-[#A8A29E]'
        }`}
      >
        <Compass className="h-4 w-4" />
        <span>Menu</span>
      </button>

      <button
        type="button"
        onClick={onOpenAi}
        className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
          activePage === 'ai-assistant' || activePage === 'food-scan' || activePage === 'meal-planner'
            ? 'text-[#8B6B15] dark:text-[#D4AF37]'
            : 'text-[#57534E] dark:text-[#A8A29E]'
        }`}
      >
        <Sparkles className="h-4 w-4 text-[#D4AF37]" />
        <span>AI Chef</span>
      </button>

      <button
        type="button"
        onClick={onOpenCart}
        className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
          activePage === 'billing'
            ? 'text-[#8B6B15] dark:text-[#D4AF37]'
            : 'text-[#57534E] dark:text-[#A8A29E]'
        }`}
      >
        <div className="relative">
          <Receipt className="h-4 w-4" />
          {cartCount > 0 && (
            <span className="font-mono-num absolute -right-2 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#D4AF37] px-1 text-[9px] font-bold text-[#171717]">
              {cartCount}
            </span>
          )}
        </div>
        <span>Billing</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigate('profile')}
        className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
          activePage === 'profile'
            ? 'text-[#8B6B15] dark:text-[#D4AF37]'
            : 'text-[#57534E] dark:text-[#A8A29E]'
        }`}
      >
        <User className="h-4 w-4" />
        <span>Profile</span>
      </button>
    </nav>
  );
};
