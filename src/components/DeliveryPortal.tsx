import React, { useEffect, useState } from 'react';
import { CheckCircle2, MapPin, Navigation, PackageCheck, Truck } from 'lucide-react';
import { apiFetch } from '../lib/firebase';
import type { UserAccount } from '../types';

interface DeliveryJob {
  id: number;
  orderId: number;
  partnerId: number | null;
  pickupAddress: string;
  dropoffAddress: string;
  pickupLat: number;
  pickupLng: number;
  dropoffLat: number;
  dropoffLng: number;
  status: string;
  payoutAmount: number;
  orderNumber: string;
  totalAmount: number;
  orderStatus: string;
  sellerName: string;
}

interface DeliveryPartnerProfile {
  id: number;
  vehicleType: string;
  vehicleNumber: string;
  licenseNumber: string;
  city: string;
  rating: number;
  totalDeliveries: number;
  totalEarnings: number;
}

interface DeliveryPortalProps {
  user: UserAccount | null;
  onOpenAuth: (defaultTab?: 'login' | 'register' | 'admin') => void;
  onToast: (msg: string) => void;
}

export const DeliveryPortal: React.FC<DeliveryPortalProps> = ({ user, onOpenAuth, onToast }) => {
  const [partner, setPartner] = useState<DeliveryPartnerProfile | null>(null);
  const [deliveries, setDeliveries] = useState<DeliveryJob[]>([]);
  const [loading, setLoading] = useState(false);

  const loadDeliveryHub = async () => {
    if (!user || (user.role !== 'delivery' && user.role !== 'admin')) return;
    setLoading(true);
    try {
      const res = await apiFetch<{
        partner: DeliveryPartnerProfile | null;
        deliveries: DeliveryJob[];
      }>('/api/delivery/dashboard');
      setPartner(res.partner);
      setDeliveries(res.deliveries);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load delivery portal.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDeliveryHub();
  }, [user?.id, user?.role]);

  const handleAccept = async (deliveryId: number) => {
    try {
      await apiFetch(`/api/delivery/deliveries/${deliveryId}/accept`, { method: 'POST' });
      onToast('Delivery job accepted! Proceed to kitchen pickup.');
      await loadDeliveryHub();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to accept delivery.');
    }
  };

  const handleUpdateStatus = async (
    deliveryId: number,
    status: 'picked_up' | 'in_transit' | 'delivered',
  ) => {
    try {
      await apiFetch(`/api/delivery/deliveries/${deliveryId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      onToast(`Delivery marked ${status.replaceAll('_', ' ')}.`);
      await loadDeliveryHub();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to update delivery.');
    }
  };

  if (!user || (user.role !== 'delivery' && user.role !== 'admin')) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-[#DED4C1] bg-white p-8 text-center shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]">
          <Truck className="mx-auto h-10 w-10 text-[#8B6B15] dark:text-[#D4AF37]" />
          <h1 className="font-display mt-3 text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            FoodieBot Delivery Partner Hub
          </h1>
          <p className="mt-2 text-sm text-[#171717]/70 dark:text-[#F5F0E6]/70">
            Sign in with a Delivery Partner account (or try the 1-click Demo Rider sign-in) to accept
            live neighborhood dispatches, view pickup/dropoff routes, and track earnings.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="rounded-xl bg-[#D4AF37] px-5 py-2.5 text-sm font-semibold text-[#171717] hover:bg-[#e1be4c]"
            >
              Sign In / Try Demo Rider
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="rounded-xl border border-[#DED4C1] px-5 py-2.5 text-sm font-semibold hover:border-[#D4AF37] dark:border-[#2E2E2E]"
            >
              Register as Rider
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#DED4C1] bg-white p-6 shadow-sm sm:flex-row sm:items-center dark:border-[#2E2E2E] dark:bg-[#202020]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8B6B15] dark:text-[#D4AF37]">
            Delivery Partner Dispatch
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            {user.name} · {partner ? `${partner.vehicleType} (${partner.vehicleNumber})` : 'Dispatch'}
          </h1>
          {partner && (
            <p className="mt-1 text-xs text-[#171717]/65 dark:text-[#F5F0E6]/65">
              Licence {partner.licenseNumber} · {partner.city} · {partner.rating.toFixed(1)}★
            </p>
          )}
        </div>
        {partner && (
          <div className="flex gap-4">
            <div className="rounded-xl border border-[#DED4C1]/60 bg-[#F5F0E6]/60 px-4 py-2.5 text-right dark:border-[#2E2E2E] dark:bg-[#171717]">
              <p className="text-[11px] text-[#171717]/65 dark:text-[#F5F0E6]/65">Completed Drops</p>
              <p className="font-mono-num text-xl font-bold text-[#171717] dark:text-[#F5F0E6]">
                {partner.totalDeliveries}
              </p>
            </div>
            <div className="rounded-xl border border-[#DED4C1]/60 bg-[#F5F0E6]/60 px-4 py-2.5 text-right dark:border-[#2E2E2E] dark:bg-[#171717]">
              <p className="text-[11px] text-[#171717]/65 dark:text-[#F5F0E6]/65">Rider Earnings</p>
              <p className="font-mono-num text-xl font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                ₹{partner.totalEarnings}
              </p>
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-[#DED4C1]/50 dark:bg-[#202020]" />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {deliveries.map((d) => {
            const routeUrl = `https://www.google.com/maps/dir/?api=1&origin=${d.pickupLat},${d.pickupLng}&destination=${d.dropoffLat},${d.dropoffLng}`;
            return (
              <div
                key={d.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[#DED4C1] bg-white p-5 shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num font-bold text-[#171717] dark:text-[#F5F0E6]">
                      {d.orderNumber} · {d.sellerName}
                    </span>
                    <span className="font-mono-num rounded-md bg-[#D4AF37]/15 px-2 py-0.5 text-xs font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                      Payout ₹{d.payoutAmount}
                    </span>
                  </div>
                  <div className="mt-3 space-y-1.5 text-xs text-[#171717]/80 dark:text-[#F5F0E6]/80">
                    <p className="flex items-start gap-1.5">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8B6B15] dark:text-[#D4AF37]" />
                      <span>
                        <strong>Pickup:</strong> {d.pickupAddress}
                      </span>
                    </p>
                    <p className="flex items-start gap-1.5">
                      <PackageCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8B6B15] dark:text-[#D4AF37]" />
                      <span>
                        <strong>Dropoff:</strong> {d.dropoffAddress}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DED4C1] pt-3 dark:border-[#2E2E2E]">
                  <a
                    href={routeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-xs font-semibold text-[#8B6B15] hover:underline dark:text-[#D4AF37]"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    <span>Open Route in Google Maps</span>
                  </a>

                  <div className="flex flex-wrap gap-2">
                    {d.status === 'awaiting_partner' && (
                      <button
                        type="button"
                        onClick={() => void handleAccept(d.id)}
                        className="rounded-xl bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c]"
                      >
                        Accept Delivery
                      </button>
                    )}
                    {d.status === 'assigned' && (
                      <button
                        type="button"
                        onClick={() => void handleUpdateStatus(d.id, 'picked_up')}
                        className="rounded-xl bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c]"
                      >
                        Picked Up Order
                      </button>
                    )}
                    {d.status === 'picked_up' && (
                      <button
                        type="button"
                        onClick={() => void handleUpdateStatus(d.id, 'in_transit')}
                        className="rounded-xl bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c]"
                      >
                        Start Delivery Trip
                      </button>
                    )}
                    {d.status === 'in_transit' && (
                      <button
                        type="button"
                        onClick={() => void handleUpdateStatus(d.id, 'delivered')}
                        className="rounded-xl bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c]"
                      >
                        Mark Delivered
                      </button>
                    )}
                    {d.status === 'delivered' && (
                      <span className="flex items-center gap-1 text-xs font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Delivered
                      </span>
                    )}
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
