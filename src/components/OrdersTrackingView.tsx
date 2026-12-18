import React, { useEffect, useState } from 'react';
import { APIProvider, AdvancedMarker, Map as GoogleMap, Pin } from '@vis.gl/react-google-maps';
import { CheckCircle2, Clock, MapPin, Package, Receipt, RotateCcw, XCircle } from 'lucide-react';
import { apiFetch } from '../lib/firebase';
import type { OrderRecord, UserAccount } from '../types';

interface OrdersTrackingViewProps {
  user: UserAccount | null;
  highlightOrderNumber?: string | null;
  onRequireAuth: () => void;
  onReorderItems: (items: Array<{ productId: number; quantity: number }>) => void;
  onToast: (msg: string) => void;
}

const ORDER_STAGES = [
  { key: 'placed', label: 'Order Placed' },
  { key: 'payment_verified', label: 'Payment Verified' },
  { key: 'accepted', label: 'Kitchen Accepted' },
  { key: 'preparing', label: 'Preparing Fresh' },
  { key: 'ready_for_pickup', label: 'Ready for Pickup' },
  { key: 'delivery_assigned', label: 'Rider Assigned' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
];

export const OrdersTrackingView: React.FC<OrdersTrackingViewProps> = ({
  user,
  highlightOrderNumber,
  onRequireAuth,
  onReorderItems,
  onToast,
}) => {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<OrderRecord | null>(null);

  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  const loadOrders = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await apiFetch<{ orders: OrderRecord[] }>('/api/orders');
      setOrders(res.orders);
      if (highlightOrderNumber) {
        const match = res.orders.find((o) => o.orderNumber === highlightOrderNumber);
        if (match) setSelectedOrderId(match.id);
      } else if (res.orders[0] && !selectedOrderId) {
        setSelectedOrderId(res.orders[0].id);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load orders.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOrders();
  }, [user, highlightOrderNumber]);

  const handleCancelOrder = async (orderId: number) => {
    try {
      await apiFetch(`/api/orders/${orderId}/cancel`, { method: 'POST' });
      onToast('Order cancelled and refund initiated.');
      await loadOrders();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to cancel order.');
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <Package className="mx-auto h-10 w-10 text-[#D4AF37]" />
        <h1 className="font-display mt-3 text-3xl font-bold text-[#171717] dark:text-[#F5F0E6]">
          Sign in to View Orders &amp; Live Tracking
        </h1>
        <p className="mt-2 text-sm text-[#171717]/70 dark:text-[#F5F0E6]/70">
          Track active kitchen preparation, live rider coordinates, payment receipts, and reorder past meals.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="mt-6 rounded-xl bg-[#D4AF37] px-6 py-3 text-sm font-semibold text-[#171717] hover:bg-[#e1be4c]"
        >
          Sign In to Continue
        </button>
      </div>
    );
  }

  const activeOrder = orders.find((o) => o.id === selectedOrderId) ?? orders[0] ?? null;
  const activeStageIdx = activeOrder
    ? Math.max(
        0,
        ORDER_STAGES.findIndex((s) => s.key === activeOrder.status),
      )
    : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            My Orders &amp; Live Delivery Tracking
          </h1>
          <p className="text-sm text-[#171717]/70 dark:text-[#F5F0E6]/70">
            Real-time multi-vendor order lifecycle and Google Maps route view
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadOrders()}
          className="rounded-xl border border-[#DED4C1] bg-white px-3.5 py-2 text-xs font-semibold hover:border-[#D4AF37] dark:border-[#2E2E2E] dark:bg-[#202020]"
        >
          Refresh Status
        </button>
      </div>

      {loading && orders.length === 0 ? (
        <div className="rounded-2xl border border-[#DED4C1] bg-white p-10 text-center text-sm dark:border-[#2E2E2E] dark:bg-[#202020]">
          Loading your orders...
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-[#DED4C1] bg-white p-12 text-center dark:border-[#2E2E2E] dark:bg-[#202020]">
          <p className="font-display text-xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            No orders placed yet
          </p>
          <p className="mt-1 text-sm opacity-75">
            Explore home kitchens and FitFuel bowls to place your first order.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Order List */}
          <div className="space-y-3 lg:col-span-5">
            {orders.map((order) => (
              <button
                key={order.id}
                type="button"
                onClick={() => setSelectedOrderId(order.id)}
                className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                  activeOrder?.id === order.id
                    ? 'border-[#D4AF37] bg-white shadow-sm dark:bg-[#202020]'
                    : 'border-[#DED4C1] bg-white/80 hover:bg-white dark:border-[#2E2E2E] dark:bg-[#202020]/70'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-num text-sm font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                    {order.orderNumber}
                  </span>
                  <span className="font-mono-num text-sm font-bold">₹{order.totalAmount}</span>
                </div>
                <p className="mt-1 text-xs font-semibold">{order.sellerName}</p>
                <p className="mt-1 text-xs opacity-70">
                  {order.items.map((i) => `${i.quantity}× ${i.productName}`).join(', ')}
                </p>
                <div className="mt-2.5 flex items-center justify-between text-xs">
                  <span className="font-semibold capitalize text-[#8B6B15] dark:text-[#D4AF37]">
                    {order.status.replace(/_/g, ' ')}
                  </span>
                  <span className="font-mono-num opacity-65">
                    {order.etaMinutes > 0 ? `ETA ${order.etaMinutes}m` : order.deliverySlot}
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* Live Tracking Detail + Google Map */}
          {activeOrder && (
            <div className="space-y-5 rounded-2xl border border-[#DED4C1] bg-white p-6 lg:col-span-7 dark:border-[#2E2E2E] dark:bg-[#202020]">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DED4C1] pb-4 dark:border-[#2E2E2E]">
                <div>
                  <p className="font-mono-num text-xs font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                    {activeOrder.orderNumber} · {activeOrder.paymentMethod.toUpperCase()} ({activeOrder.paymentStatus})
                  </p>
                  <h2 className="font-display mt-0.5 text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
                    {activeOrder.sellerName}
                  </h2>
                  <p className="mt-1 flex items-center gap-1.5 text-xs opacity-75">
                    <MapPin className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span>Delivering to: {activeOrder.deliveryAddressSnapshot}</span>
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setReceiptOrder(activeOrder)}
                    className="flex items-center gap-1.5 rounded-xl border border-[#DED4C1] px-3 py-1.5 text-xs font-semibold hover:border-[#D4AF37] dark:border-[#2E2E2E]"
                  >
                    <Receipt className="h-3.5 w-3.5" />
                    <span>Receipt</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onReorderItems(
                        activeOrder.items.map((i) => ({
                          productId: i.productId,
                          quantity: i.quantity,
                        })),
                      )
                    }
                    className="flex items-center gap-1.5 rounded-xl bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reorder</span>
                  </button>
                  {!['out_for_delivery', 'delivered', 'cancelled'].includes(activeOrder.status) && (
                    <button
                      type="button"
                      onClick={() => void handleCancelOrder(activeOrder.id)}
                      className="flex items-center gap-1.5 rounded-xl border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/30"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Cancel</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Order Lifecycle Stepper */}
              {activeOrder.status === 'cancelled' ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                  Order cancelled · Payment status: {activeOrder.paymentStatus}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {ORDER_STAGES.map((stage, idx) => {
                    const done = idx <= activeStageIdx;
                    return (
                      <div
                        key={stage.key}
                        className={`rounded-lg border px-2.5 py-2 text-xs ${
                          done
                            ? 'border-[#D4AF37] bg-[#F5F0E6] font-semibold text-[#8B6B15] dark:bg-[#171717] dark:text-[#D4AF37]'
                            : 'border-[#DED4C1]/60 opacity-50 dark:border-[#2E2E2E]'
                        }`}
                      >
                        <div className="flex items-center gap-1">
                          {done ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <Clock className="h-3.5 w-3.5 shrink-0" />
                          )}
                          <span className="truncate">{stage.label}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Google Maps Live Route Map */}
              <div className="overflow-hidden rounded-xl border border-[#DED4C1] dark:border-[#2E2E2E]">
                <div className="h-[280px] w-full bg-[#F5F0E6] dark:bg-[#171717]">
                  {mapsApiKey ? (
                    <APIProvider apiKey={mapsApiKey} language="en" region="IN">
                      <GoogleMap
                        mapId="DEMO_MAP_ID"
                        defaultCenter={{
                          lat: activeOrder.sellerLat || 13.0604,
                          lng: activeOrder.sellerLng || 80.2496,
                        }}
                        defaultZoom={13}
                        gestureHandling="greedy"
                        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                        style={{ width: '100%', height: '280px' }}
                      >
                        <AdvancedMarker
                          position={{
                            lat: activeOrder.delivery?.pickupLat ?? activeOrder.sellerLat ?? 13.0604,
                            lng: activeOrder.delivery?.pickupLng ?? activeOrder.sellerLng ?? 80.2496,
                          }}
                          title="Kitchen Pickup"
                        >
                          <Pin background="#171717" glyphColor="#D4AF37" borderColor="#D4AF37" />
                        </AdvancedMarker>
                        <AdvancedMarker
                          position={{
                            lat: activeOrder.delivery?.dropoffLat ?? 13.0827,
                            lng: activeOrder.delivery?.dropoffLng ?? 80.2707,
                          }}
                          title="Customer Delivery Location"
                        >
                          <Pin background="#D4AF37" glyphColor="#171717" borderColor="#171717" />
                        </AdvancedMarker>
                      </GoogleMap>
                    </APIProvider>
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center p-6 text-center text-xs">
                      <MapPin className="h-8 w-8 text-[#D4AF37]" />
                      <p className="mt-2 font-semibold">
                        Pickup: {activeOrder.sellerAddress} → Dropoff: {activeOrder.deliveryAddressSnapshot}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Payment Receipt Modal */}
      {receiptOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Order Payment Receipt"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#DED4C1] bg-white p-6 text-[#171717] dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]">
            <h3 className="font-display text-xl font-bold text-[#171717] dark:text-[#F5F0E6]">
              Tax Invoice &amp; Payment Receipt
            </h3>
            <p className="font-mono-num mt-1 text-xs opacity-70">
              Receipt: {receiptOrder.payment?.receiptNumber || `RCPT-${receiptOrder.orderNumber}`}
            </p>
            <div className="mt-4 space-y-1.5 border-y border-[#DED4C1] py-3 text-xs dark:border-[#2E2E2E]">
              {receiptOrder.items.map((item) => (
                <div key={item.id} className="flex justify-between">
                  <span>
                    {item.quantity}× {item.productName}
                  </span>
                  <span className="font-mono-num">₹{item.totalPrice}</span>
                </div>
              ))}
              <div className="flex justify-between pt-2 opacity-75">
                <span>Delivery &amp; GST (5%)</span>
                <span className="font-mono-num">
                  ₹{receiptOrder.deliveryFee + receiptOrder.taxAmount}
                </span>
              </div>
              {receiptOrder.discountAmount > 0 && (
                <div className="flex justify-between text-[#8B6B15] dark:text-[#D4AF37]">
                  <span>Discount</span>
                  <span className="font-mono-num">-₹{receiptOrder.discountAmount}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 text-sm font-bold">
                <span>Total Paid ({receiptOrder.paymentMethod.toUpperCase()})</span>
                <span className="font-mono-num text-[#8B6B15] dark:text-[#D4AF37]">
                  ₹{receiptOrder.totalAmount}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setReceiptOrder(null)}
              className="mt-4 w-full rounded-xl bg-[#D4AF37] py-2 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c]"
            >
              Close Receipt
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
