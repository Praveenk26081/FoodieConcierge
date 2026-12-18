import React, { useState } from 'react';
import { CheckCircle2, Mail, MapPin, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../lib/firebase';
import type { ActivePage, UserAccount } from '../types';

interface InfoPagesViewProps {
  page: 'about' | 'support' | 'privacy' | 'terms';
  user: UserAccount | null;
  onRequireAuth: () => void;
  onToast: (msg: string) => void;
}

export const InfoPagesView: React.FC<InfoPagesViewProps> = ({
  page,
  user,
  onRequireAuth,
  onToast,
}) => {
  const [category, setCategory] = useState('food_safety');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch('/api/complaints', {
        method: 'POST',
        body: JSON.stringify({ category, subject, description }),
      });
      setSubject('');
      setDescription('');
      setSubmitted(true);
      onToast('Support & Food Safety ticket submitted to Admin team.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to submit ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  if (page === 'support') {
    return (
      <section className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <div className="rounded-2xl border border-[#DED4C1] bg-white p-6 text-[#171717] sm:p-8 dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]">
          <h1 className="font-display text-3xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            Contact &amp; Food Safety Support
          </h1>
          <p className="mt-2 text-sm text-[#171717]/70 dark:text-[#F5F0E6]/70">
            Report hygiene issues, missing items, refund inquiries, or seller FSSAI concerns. Tickets
            are reviewed directly by the FoodieBot Compliance team.
          </p>

          {submitted && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 py-3 text-sm font-medium text-[#8B6B15] dark:text-[#D4AF37]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Your ticket has been logged in our compliance queue.</span>
            </div>
          )}

          <form onSubmit={handleSubmitTicket} className="mt-6 space-y-4">
            <div>
              <label className="text-xs font-semibold">Issue Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              >
                <option value="food_safety">Food Safety / Hygiene Alert</option>
                <option value="order_issue">Order Delay / Missing Item</option>
                <option value="refund">Payment / Refund Request</option>
                <option value="seller_feedback">Seller Kitchen Feedback</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold">Subject *</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of your inquiry or order number"
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Details *</label>
              <textarea
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Share details so our team can resolve quickly..."
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[#D4AF37] px-5 py-2.5 text-sm font-semibold text-[#171717] hover:bg-[#e1be4c]"
            >
              {submitting ? 'Submitting...' : user ? 'Submit Support Ticket' : 'Sign In & Submit'}
            </button>
          </form>

          <div className="mt-6 grid grid-cols-1 gap-3 border-t border-[#DED4C1] pt-5 text-xs sm:grid-cols-2 dark:border-[#2E2E2E]">
            <p className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-[#D4AF37]" />
              <span>Compliance Desk: support@foodiebot.in</span>
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#D4AF37]" />
              <span>Mylapore Hub, Chennai 600004</span>
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="space-y-4 rounded-2xl border border-[#DED4C1] bg-white p-6 text-[#171717] sm:p-8 dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]">
        {page === 'about' && (
          <>
            <h1 className="font-display text-3xl font-bold text-[#171717] dark:text-[#F5F0E6]">
              About FoodieBot
            </h1>
            <p className="text-sm leading-relaxed text-[#171717]/80 dark:text-[#F5F0E6]/80">
              FoodieBot connects neighborhoods with verified home chefs, signature restaurants,
              farm-fresh produce growers, and FitFuel macro-counted kitchens in one refined
              culinary marketplace.
            </p>
            <p className="text-sm leading-relaxed text-[#171717]/80 dark:text-[#F5F0E6]/80">
              Every kitchen partner completes FSSAI registration verification before publishing
              dishes, and guests can inspect ingredients, allergen disclosures, preparation
              methods, and eco-packaging choices on every order.
            </p>
          </>
        )}

        {page === 'privacy' && (
          <>
            <h1 className="font-display text-3xl font-bold text-[#171717] dark:text-[#F5F0E6]">
              Privacy Policy &amp; Data Protection
            </h1>
            <p className="text-sm leading-relaxed text-[#171717]/80 dark:text-[#F5F0E6]/80">
              FoodieBot collects only the account, address, and order details necessary to fulfill
              multi-vendor deliveries, verify payments, and improve nutrition recommendations.
              Passkeys and credentials are hashed with scrypt, and session tokens stay strictly in
              secure memory or verified authentication headers.
            </p>
            <p className="text-sm leading-relaxed text-[#171717]/80 dark:text-[#F5F0E6]/80">
              Live order tracking maps are powered by Google Maps Platform. By using FoodieBot map
              tracking features, you are bound by the{' '}
              <a
                href="https://cloud.google.com/maps-platform/terms"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-[#8B6B15] underline dark:text-[#D4AF37]"
              >
                Google Maps Platform Terms of Service
              </a>{' '}
              and the{' '}
              <a
                href="https://policies.google.com/privacy"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-[#8B6B15] underline dark:text-[#D4AF37]"
              >
                Google Privacy Policy
              </a>
              .
            </p>
          </>
        )}

        {page === 'terms' && (
          <>
            <h1 className="font-display text-3xl font-bold text-[#171717] dark:text-[#F5F0E6]">
              Terms, FSSAI Seller Rules &amp; Nutrition Disclaimer
            </h1>
            <p className="text-sm leading-relaxed text-[#171717]/80 dark:text-[#F5F0E6]/80">
              1. Seller Verification: Independent home chefs and food businesses must maintain an
              active FSSAI registration or licence and honor minimum order quantities, preparation
              hygiene, and allergen disclosures.
            </p>
            <p className="text-sm leading-relaxed text-[#171717]/80 dark:text-[#F5F0E6]/80">
              2. Nutrition &amp; FitFuel Estimates: Calorie, BMI, and daily protein calculators provide
              general informational estimates only and do not constitute medical or clinical
              dietetic advice.
            </p>
            <p className="text-sm leading-relaxed text-[#171717]/80 dark:text-[#F5F0E6]/80">
              3. AI Ordering Safety: FoodieBot AI Assistant suggests dishes and stages cart
              additions only upon explicit user confirmation, and never completes payments
              automatically.
            </p>
          </>
        )}
      </div>
    </section>
  );
};

interface FooterProps {
  onNavigate: (page: ActivePage) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  return (
    <footer className="mt-16 border-t border-[#DED4C1] bg-[#EFE9DC]/65 px-4 py-10 sm:px-6 dark:border-[#2E2E2E] dark:bg-[#202020]">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 md:grid-cols-4">
        <div>
          <p className="font-display text-xl font-bold text-[#171717] dark:text-[#D4AF37]">
            FoodieBot
          </p>
          <p className="mt-1 text-xs font-medium text-[#8B6B15] dark:text-[#D4AF37]/85">
            Fine Dining · Artisan Kitchens · AI Ordering
          </p>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-[#57534E] dark:text-[#A8A29E]">
            <ShieldCheck className="h-4 w-4 text-[#D4AF37]" />
            <span>FSSAI-verified kitchen onboarding &amp; eco-packaging.</span>
          </p>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#171717] dark:text-[#F5F0E6]">
            Dining &amp; Menu
          </h3>
          <ul className="mt-2.5 space-y-1.5 text-xs text-[#57534E] dark:text-[#A8A29E]">
            <li>
              <button type="button" onClick={() => onNavigate('marketplace')} className="hover:text-[#D4AF37] hover:underline">
                Signature Menu
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('home-kitchens')} className="hover:text-[#D4AF37] hover:underline">
                Verified Kitchens
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('billing')} className="hover:text-[#D4AF37] hover:underline">
                Billing &amp; Invoice Desk
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('ai-assistant')} className="hover:text-[#D4AF37] hover:underline">
                AI &amp; Voice Food Chef
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#171717] dark:text-[#F5F0E6]">
            Partner Portals
          </h3>
          <ul className="mt-2.5 space-y-1.5 text-xs text-[#57534E] dark:text-[#A8A29E]">
            <li>
              <button type="button" onClick={() => onNavigate('seller')} className="hover:text-[#D4AF37] hover:underline">
                Kitchen Studio Portal
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('delivery')} className="hover:text-[#D4AF37] hover:underline">
                Delivery Partner Hub
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('admin')} className="hover:text-[#D4AF37] hover:underline">
                Admin Control Panel
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#171717] dark:text-[#F5F0E6]">
            Trust &amp; Legal
          </h3>
          <ul className="mt-2.5 space-y-1.5 text-xs text-[#57534E] dark:text-[#A8A29E]">
            <li>
              <button type="button" onClick={() => onNavigate('about')} className="hover:text-[#D4AF37] hover:underline">
                About FoodieBot
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('support')} className="hover:text-[#D4AF37] hover:underline">
                Contact &amp; Food Safety Support
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('privacy')} className="hover:text-[#D4AF37] hover:underline">
                Privacy Policy
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('terms')} className="hover:text-[#D4AF37] hover:underline">
                Terms &amp; FSSAI Compliance
              </button>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
};
