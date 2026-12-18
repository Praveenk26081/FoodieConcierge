import React, { useEffect, useState } from 'react';
import { Clock, Leaf, Loader2, ShieldCheck, ShoppingBag, Sparkles } from 'lucide-react';
import { apiFetch } from '../lib/firebase';
import type { Address, SurplusListing, UserAccount } from '../types';
import { isSurplusListingActive } from '../utils/marketplace';

interface SaveFoodViewProps {
  user: UserAccount | null;
  addresses: Address[];
  onRequireAuth: () => void;
  onOrderClaimed: (orderNumber: string) => void;
  onToast: (msg: string) => void;
}

function formatCountdown(targetIso: string, nowMs: number): string {
  const diff = new Date(targetIso).getTime() - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) return 'Expired';
  const totalMins = Math.floor(diff / 60000);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  const secs = Math.floor((diff % 60000) / 1000);
  if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, '0')}m left`;
  return `${mins}m ${String(secs).padStart(2, '0')}s left`;
}

export const SaveFoodView: React.FC<SaveFoodViewProps> = ({
  user,
  addresses,
  onRequireAuth,
  onOrderClaimed,
  onToast,
}) => {
  const [listings, setListings] = useState<SurplusListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [claimingId, setClaimingId] = useState<number | null>(null);
  const [qtyMap, setQtyMap] = useState<Record<number, number>>({});
  const [deliveryAddress, setDeliveryAddress] = useState('');

  const loadSurplus = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ surplusListings: SurplusListing[] }>('/api/surplus');
      setListings(res.surplusListings);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load surplus food batches.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSurplus();
  }, []);

  useEffect(() => {
    const def = addresses.find((a) => a.isDefault) ?? addresses[0];
    if (def && !deliveryAddress) {
      setDeliveryAddress(`${def.street}, ${def.city} - ${def.pincode}`);
    }
  }, [addresses]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const activeListings = listings.filter((item) => isSurplusListingActive(item, nowMs));

  const handleClaim = async (item: SurplusListing) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setClaimingId(item.id);
    try {
      const quantity = qtyMap[item.id] ?? 1;
      const res = await apiFetch<{
        order: { orderNumber: string };
        savedAmount: number;
      }>(`/api/surplus/${item.id}/claim`, {
        method: 'POST',
        body: JSON.stringify({
          quantity,
          deliveryAddress:
            deliveryAddress.trim() || 'Pickup / Neighborhood Delivery, Chennai',
        }),
      });
      onToast(`Surplus batch reserved! You saved ₹${res.savedAmount}.`);
      await loadSurplus();
      onOrderClaimed(res.order.orderNumber);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to claim surplus food batch.');
      await loadSurplus();
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <section className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      <div className="rounded-2xl border border-[#DED4C1] bg-white p-6 text-[#171717] sm:p-8 dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#8B6B15] dark:text-[#D4AF37]">
              <Leaf className="h-3.5 w-3.5" />
              <span>Zero-Waste Neighborhood Rescue</span>
            </p>
            <h1 className="font-display mt-1 text-3xl font-bold text-[#171717] dark:text-[#F5F0E6]">
              Save Food, Save Money
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#171717]/75 dark:text-[#F5F0E6]/75">
              Same-day extra portions from verified home chefs and healthy kitchens offered at up to
              50% off before closing hours—always stamped with preparation time and safe-until
              windows.
            </p>
          </div>
          <div className="rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-4 py-3 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]">
            <p className="font-semibold text-[#171717] dark:text-[#F5F0E6]">
              Delivery or Pickup Address
            </p>
            <input
              type="text"
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              placeholder="Enter neighborhood dropoff address"
              className="mt-1.5 w-64 rounded-xl border border-[#DED4C1] bg-white px-2.5 py-1.5 text-xs focus:border-[#D4AF37] focus:outline-none dark:border-[#2E2E2E] dark:bg-[#202020]"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-80 animate-pulse rounded-2xl bg-[#DED4C1]/50 dark:bg-[#202020]"
            />
          ))}
        </div>
      ) : activeListings.length === 0 ? (
        <div className="rounded-2xl border border-[#DED4C1] bg-white p-12 text-center dark:border-[#2E2E2E] dark:bg-[#202020]">
          <Sparkles className="mx-auto h-10 w-10 text-[#D4AF37]" />
          <h2 className="font-display mt-3 text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            All surplus batches rescued for now
          </h2>
          <p className="mt-1 text-sm text-[#171717]/70 dark:text-[#F5F0E6]/70">
            Check back closer to lunch (2:00 PM) or dinner (8:30 PM) for new zero-waste batches.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {activeListings.map((item) => {
            const discountPct = Math.round(
              ((item.originalPrice - item.surplusPrice) / item.originalPrice) * 100,
            );
            const countdown = formatCountdown(item.pickupDeadline, nowMs);
            const qty = qtyMap[item.id] ?? 1;

            return (
              <div
                key={item.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#DED4C1] bg-white text-[#171717] shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]"
              >
                <div>
                  <div className="relative h-44 w-full overflow-hidden bg-[#F5F0E6] dark:bg-[#171717]">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute left-3 top-3 rounded-lg bg-[#D4AF37] px-2.5 py-1 text-xs font-bold text-[#171717]">
                      Save {discountPct}%
                    </div>
                    <div className="absolute right-3 top-3 flex items-center gap-1 rounded-lg bg-[#171717]/90 px-2.5 py-1 text-xs font-semibold text-[#F5F0E6] shadow-xs">
                      <Clock className="h-3.5 w-3.5 text-[#D4AF37]" />
                      <span className="font-mono-num">{countdown}</span>
                    </div>
                  </div>

                  <div className="p-5">
                    <div className="flex items-center justify-between text-xs text-[#171717]/65 dark:text-[#F5F0E6]/65">
                      <span className="font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                        {item.sellerName}
                      </span>
                      <span>{item.isVeg ? 'Pure Veg' : 'High-Protein'}</span>
                    </div>
                    <h2 className="font-display mt-1 text-lg font-bold text-[#171717] dark:text-[#F5F0E6]">
                      {item.title}
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#171717]/75 dark:text-[#F5F0E6]/75">
                      {item.freshnessNote}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-[#171717]/70 dark:text-[#F5F0E6]/70">
                      <span className="flex items-center gap-1 rounded bg-[#F5F0E6] px-2 py-1 dark:bg-[#171717]">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#D4AF37]" />
                        Safe until{' '}
                        {new Date(item.safeUntil).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      <span className="font-mono-num rounded bg-[#F5F0E6] px-2 py-1 dark:bg-[#171717]">
                        {item.calories} kcal · {item.proteinGrams}g protein
                      </span>
                    </div>
                  </div>
                </div>

                <div className="border-t border-[#DED4C1] bg-[#F5F0E6]/60 p-4 dark:border-[#2E2E2E] dark:bg-[#171717]/60">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono-num text-xl font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                          ₹{item.surplusPrice}
                        </span>
                        <span className="font-mono-num text-xs text-[#171717]/50 line-through dark:text-[#F5F0E6]/50">
                          ₹{item.originalPrice}
                        </span>
                      </div>
                      <p className="font-mono-num text-[11px] font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                        {item.quantityRemaining} of {item.quantityTotal} portions left
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`Quantity for ${item.title}`}
                        value={qty}
                        onChange={(e) =>
                          setQtyMap((prev) => ({ ...prev, [item.id]: Number(e.target.value) }))
                        }
                        className="rounded-xl border border-[#DED4C1] bg-white px-2 py-1.5 text-xs font-mono-num dark:border-[#2E2E2E] dark:bg-[#202020]"
                      >
                        {Array.from(
                          { length: Math.min(5, item.quantityRemaining) },
                          (_, idx) => idx + 1,
                        ).map((n) => (
                          <option key={n} value={n}>
                            ×{n}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        disabled={claimingId === item.id}
                        onClick={() => void handleClaim(item)}
                        className="flex items-center gap-1.5 rounded-xl bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c] disabled:opacity-50"
                      >
                        {claimingId === item.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ShoppingBag className="h-3.5 w-3.5" />
                        )}
                        <span>Reserve Batch</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
