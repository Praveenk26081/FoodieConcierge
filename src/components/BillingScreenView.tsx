import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Leaf,
  Minus,
  Plus,
  Printer,
  Receipt,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
import { apiFetch } from '../lib/firebase';
import type { ActivePage, Address, CartItemState, Coupon, Product, UserAccount } from '../types';
import { calculateSellerGroupedCart } from '../utils/marketplace';
import { resolveDishImage } from './ProductCard';

interface BillingScreenViewProps {
  cartItems: CartItemState[];
  products: Product[];
  addresses: Address[];
  user: UserAccount | null;
  razorpayConfigured: boolean;
  onUpdateQty: (productId: number, qty: number) => void;
  onRemoveItem: (productId: number) => void;
  onClearCart: () => void;
  onAddressAdded: () => void;
  onOrderConfirmed: (orderNumber: string) => void;
  onRequireAuth: () => void;
  onNavigate: (page: ActivePage) => void;
}

export const BillingScreenView: React.FC<BillingScreenViewProps> = ({
  cartItems,
  products,
  addresses,
  user,
  razorpayConfigured,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onAddressAdded,
  onOrderConfirmed,
  onRequireAuth,
  onNavigate,
}) => {
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(
    addresses[0]?.id ?? null,
  );
  const [showNewAddress, setShowNewAddress] = useState(false);
  const [newStreet, setNewStreet] = useState('');
  const [newCity, setNewCity] = useState('Chennai');
  const [newPincode, setNewPincode] = useState('600001');
  const [newLabel, setNewLabel] = useState('Home');

  const [deliverySlot, setDeliverySlot] = useState('ASAP (30-40 mins)');
  const [deliveryMethod, setDeliveryMethod] = useState<
    'standard' | 'scheduled' | 'reusable_pack' | 'group_order'
  >('reusable_pack');
  const [paymentMethod, setPaymentMethod] = useState<
    'upi' | 'card' | 'netbanking' | 'wallet' | 'cod'
  >('upi');
  const [processing, setProcessing] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [confirmedInvoice, setConfirmedInvoice] = useState<{
    orders: Array<{
      orderNumber: string;
      sellerName: string;
      totalAmount: number;
      receiptNumber: string;
    }>;
    subtotal: number;
    deliveryFee: number;
    taxAmount: number;
    discountAmount: number;
    grandTotal: number;
    paymentMethod: string;
    timestamp: string;
    items: Array<{ name: string; quantity: number; unitPrice: number }>;
  } | null>(null);

  const productMap = useMemo(() => {
    const rec: Record<number, Product> = {};
    for (const p of products) rec[p.id] = p;
    return rec;
  }, [products]);

  const cartLines = useMemo(() => {
    return cartItems
      .map((ci) => {
        const prod = productMap[ci.productId];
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
  }, [cartItems, productMap]);

  const summary = useMemo(
    () =>
      calculateSellerGroupedCart(
        cartLines,
        appliedCoupon
          ? {
              code: appliedCoupon.code,
              discountType: appliedCoupon.discountType,
              discountValue: appliedCoupon.discountValue,
              minOrderAmount: appliedCoupon.minOrderAmount,
              maxDiscount: appliedCoupon.maxDiscount,
            }
          : null,
        deliveryMethod,
      ),
    [cartLines, appliedCoupon, deliveryMethod],
  );

  const handleApplyCoupon = async () => {
    setCouponError(null);
    try {
      const res = await apiFetch<{ coupon: Coupon }>('/api/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({ code: couponInput, subtotal: summary.grandSubtotal }),
      });
      setAppliedCoupon(res.coupon);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err instanceof Error ? err.message : 'Invalid coupon');
    }
  };

  const handleSaveNewAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      const res = await apiFetch<{ address: Address }>('/api/addresses', {
        method: 'POST',
        body: JSON.stringify({
          label: newLabel,
          street: newStreet,
          city: newCity,
          pincode: newPincode,
        }),
      });
      setSelectedAddressId(res.address.id);
      setShowNewAddress(false);
      setNewStreet('');
      onAddressAdded();
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Unable to save address.');
    }
  };

  const handleCompleteOrder = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    const chosenAddr =
      addresses.find((a) => a.id === selectedAddressId) ??
      addresses[0] ??
      (newStreet.trim()
        ? {
            id: undefined,
            street: newStreet.trim(),
            city: newCity,
            pincode: newPincode,
            lat: 13.0604,
            lng: 80.2496,
          }
        : null);

    if (!chosenAddr) {
      setCheckoutError('Please select or add a delivery address before completing payment.');
      return;
    }

    setProcessing(true);
    setCheckoutError(null);
    try {
      let gatewayOrderId = `order_COD_${Date.now()}`;
      if (paymentMethod !== 'cod') {
        const payInit = await apiFetch<{ gatewayOrderId: string }>(
          '/api/payments/razorpay/create-order',
          {
            method: 'POST',
            body: JSON.stringify({ amount: summary.grandTotal }),
          },
        );
        gatewayOrderId = payInit.gatewayOrderId;
      }

      const snapshotSummary = {
        subtotal: summary.grandSubtotal,
        deliveryFee: summary.totalDeliveryFee,
        taxAmount: summary.totalTaxAmount,
        discountAmount: summary.totalDiscountAmount,
        grandTotal: summary.grandTotal,
        items: cartLines.map((l) => ({
          name: l.productName,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
        })),
      };

      const res = await apiFetch<{
        orders: Array<{
          order: { orderNumber: string; totalAmount: number };
          payment: { receiptNumber: string };
          sellerName: string;
        }>;
      }>('/api/checkout', {
        method: 'POST',
        body: JSON.stringify({
          items: cartItems,
          addressId: chosenAddr.id,
          deliveryAddress: `${chosenAddr.street}, ${chosenAddr.city} ${chosenAddr.pincode}`,
          deliverySlot,
          deliveryMethod,
          paymentMethod,
          couponCode: appliedCoupon?.code ?? null,
          gatewayOrderId,
          gatewayPaymentId: `pay_${Date.now().toString(36)}`,
          dropoffLat: chosenAddr.lat,
          dropoffLng: chosenAddr.lng,
        }),
      });

      setConfirmedInvoice({
        orders: res.orders.map((o) => ({
          orderNumber: o.order.orderNumber,
          sellerName: o.sellerName,
          totalAmount: o.order.totalAmount,
          receiptNumber: o.payment.receiptNumber,
        })),
        ...snapshotSummary,
        paymentMethod,
        timestamp: new Date().toLocaleString('en-IN'),
      });
      onClearCart();
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setProcessing(false);
    }
  };

  if (confirmedInvoice) {
    const cgst = Math.round((confirmedInvoice.taxAmount / 2) * 100) / 100;
    const sgst = Math.round((confirmedInvoice.taxAmount - cgst) * 100) / 100;

    return (
      <section className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <div className="rounded-2xl border border-[#D4AF37]/45 bg-white p-6 shadow-xl sm:p-8 dark:bg-[#202020]">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DED4C1] pb-5 dark:border-[#2E2E2E]">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#D4AF37] text-[#171717]">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                  Order Confirmed · Official Tax Invoice
                </p>
                <h1 className="font-display text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
                  Thank You, Kitchens Notified
                </h1>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print flex items-center gap-1.5 rounded-lg border border-[#DED4C1] px-3 py-2 text-xs font-semibold hover:border-[#D4AF37] dark:border-[#2E2E2E]"
            >
              <Printer className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Print Receipt</span>
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {confirmedInvoice.orders.map((ord) => (
              <div
                key={ord.orderNumber}
                className="rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 p-3.5 dark:border-[#2E2E2E] dark:bg-[#171717]"
              >
                <p className="font-mono-num text-sm font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                  {ord.orderNumber}
                </p>
                <p className="mt-0.5 text-xs text-[#57534E] dark:text-[#A8A29E]">
                  {ord.sellerName} · Receipt {ord.receiptNumber}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-6 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#DED4C1] text-[#57534E] dark:border-[#2E2E2E] dark:text-[#A8A29E]">
                  <th className="py-2 font-semibold">Dish Item</th>
                  <th className="py-2 text-right font-semibold">Qty</th>
                  <th className="py-2 text-right font-semibold">Rate</th>
                  <th className="py-2 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DC] dark:divide-[#2E2E2E]">
                {confirmedInvoice.items.map((it, idx) => (
                  <tr key={idx}>
                    <td className="py-2.5 font-medium text-[#171717] dark:text-[#F5F0E6]">
                      {it.name}
                    </td>
                    <td className="font-mono-num py-2.5 text-right">{it.quantity}</td>
                    <td className="font-mono-num py-2.5 text-right">₹{it.unitPrice}</td>
                    <td className="font-mono-num py-2.5 text-right font-semibold">
                      ₹{it.unitPrice * it.quantity}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="font-mono-num mt-5 space-y-1.5 border-t border-[#DED4C1] pt-4 text-xs dark:border-[#2E2E2E]">
            <div className="flex justify-between">
              <span className="font-sans text-[#57534E] dark:text-[#A8A29E]">Subtotal</span>
              <span>₹{confirmedInvoice.subtotal}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-sans text-[#57534E] dark:text-[#A8A29E]">
                Delivery &amp; Service Charges
              </span>
              <span>₹{confirmedInvoice.deliveryFee}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-sans text-[#57534E] dark:text-[#A8A29E]">
                CGST (2.5%) + SGST (2.5%)
              </span>
              <span>
                ₹{cgst} + ₹{sgst} (₹{confirmedInvoice.taxAmount})
              </span>
            </div>
            {confirmedInvoice.discountAmount > 0 && (
              <div className="flex justify-between font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                <span className="font-sans">Privileges &amp; Eco Discount</span>
                <span>-₹{confirmedInvoice.discountAmount}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-[#DED4C1] pt-2.5 text-base font-bold text-[#171717] dark:border-[#2E2E2E] dark:text-[#D4AF37]">
              <span className="font-sans">Total Paid ({confirmedInvoice.paymentMethod.toUpperCase()})</span>
              <span>₹{confirmedInvoice.grandTotal}</span>
            </div>
          </div>

          <div className="no-print mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onOrderConfirmed(confirmedInvoice.orders[0]?.orderNumber || '')}
              className="flex-1 rounded-xl bg-[#D4AF37] px-5 py-3 text-sm font-semibold text-[#171717] hover:bg-[#e1be4c]"
            >
              Track Live Order on Map
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmedInvoice(null);
                onNavigate('marketplace');
              }}
              className="rounded-xl border border-[#DED4C1] px-5 py-3 text-sm font-semibold dark:border-[#2E2E2E]"
            >
              Return to Menu
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
            Invoice &amp; Checkout Desk
          </p>
          <h1 className="font-display text-3xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            Restaurant Billing &amp; Settlement
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('marketplace')}
          className="flex items-center gap-1.5 rounded-lg border border-[#DED4C1] bg-white px-3.5 py-2 text-xs font-semibold text-[#171717] hover:border-[#D4AF37] dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Add More Dishes</span>
        </button>
      </div>

      {cartItems.length === 0 ? (
        <div className="rounded-2xl border border-[#DED4C1] bg-white p-12 text-center dark:border-[#2E2E2E] dark:bg-[#202020]">
          <Receipt className="mx-auto h-10 w-10 text-[#D4AF37]" />
          <h2 className="font-display mt-3 text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            Your dining bill is currently empty
          </h2>
          <p className="mt-1.5 text-sm text-[#57534E] dark:text-[#A8A29E]">
            Select signature dishes from the menu or ask the AI Voice Chef to curate your order.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('marketplace')}
            className="mt-5 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-sm font-semibold text-[#171717] hover:bg-[#e1be4c]"
          >
            Browse Signature Menu
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Itemized Dish Order + Delivery & Payment */}
          <div className="space-y-6 lg:col-span-7">
            {summary.sellerGroups.map((group) => (
              <div
                key={group.sellerId}
                className="rounded-2xl border border-[#DED4C1] bg-white p-5 dark:border-[#2E2E2E] dark:bg-[#202020]"
              >
                <div className="flex items-center justify-between border-b border-[#EFE9DC] pb-3 dark:border-[#2E2E2E]">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#171717] dark:text-[#F5F0E6]">
                      {group.sellerName}
                    </h2>
                    <p className="font-mono-num text-xs text-[#57534E] dark:text-[#A8A29E]">
                      Kitchen Min ₹{group.sellerMinOrderAmount} · Delivery ₹{group.deliveryFee}
                    </p>
                  </div>
                  {!group.meetsSellerMinOrder && (
                    <span className="flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-[#D4AF37]">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Add ₹{group.sellerMinOrderAmount - group.subtotal}
                    </span>
                  )}
                </div>

                <div className="mt-4 divide-y divide-[#EFE9DC] dark:divide-[#2E2E2E]">
                  {group.items.map((item) => {
                    const prod = productMap[item.productId];
                    return (
                      <div key={item.productId} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                        {prod && (
                          <img
                            src={resolveDishImage(prod)}
                            alt={item.productName}
                            referrerPolicy="no-referrer"
                            className="h-14 w-14 shrink-0 rounded-xl object-cover"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-[#171717] dark:text-[#F5F0E6]">
                            {item.productName}
                          </p>
                          <p className="font-mono-num text-xs text-[#57534E] dark:text-[#A8A29E]">
                            ₹{item.unitPrice} × {item.quantity} ={' '}
                            <span className="font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                              ₹{item.unitPrice * item.quantity}
                            </span>
                          </p>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Decrease ${item.productName} quantity`}
                            onClick={() => onUpdateQty(item.productId, item.quantity - 1)}
                            className="rounded-lg border border-[#DED4C1] p-1.5 hover:border-[#D4AF37] dark:border-[#2E2E2E]"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="font-mono-num w-7 text-center text-xs font-bold">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase ${item.productName} quantity`}
                            onClick={() => onUpdateQty(item.productId, item.quantity + 1)}
                            className="rounded-lg border border-[#DED4C1] p-1.5 hover:border-[#D4AF37] dark:border-[#2E2E2E]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${item.productName}`}
                            onClick={() => onRemoveItem(item.productId)}
                            className="ml-1 rounded-lg p-1.5 text-red-500 hover:bg-red-500/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Delivery & Address */}
            <div className="rounded-2xl border border-[#DED4C1] bg-white p-5 space-y-4 dark:border-[#2E2E2E] dark:bg-[#202020]">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-[#171717] dark:text-[#F5F0E6]">
                  Delivery Details &amp; Packaging
                </h3>
                <button
                  type="button"
                  onClick={() => setShowNewAddress((v) => !v)}
                  className="text-xs font-semibold text-[#8B6B15] underline dark:text-[#D4AF37]"
                >
                  {showNewAddress ? 'Cancel' : '+ Add Address'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'reusable_pack', label: 'Eco Steel Pack (-₹15)', icon: Leaf },
                    { id: 'standard', label: 'Standard Delivery' },
                    { id: 'scheduled', label: 'Scheduled Slot' },
                    { id: 'group_order', label: 'Family / Group Table', icon: Users },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setDeliveryMethod(m.id)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                      deliveryMethod === m.id
                        ? 'border-[#D4AF37] bg-[#D4AF37] text-[#171717]'
                        : 'border-[#DED4C1] bg-[#F5F0E6]/50 dark:border-[#2E2E2E] dark:bg-[#171717]'
                    }`}
                  >
                    {'icon' in m && m.icon && <m.icon className="h-3.5 w-3.5" />}
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>

              {addresses.length > 0 && (
                <div className="space-y-2">
                  {addresses.map((addr) => (
                    <label
                      key={addr.id}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-xs ${
                        (selectedAddressId ?? addresses[0]?.id) === addr.id
                          ? 'border-[#D4AF37] bg-[#D4AF37]/10'
                          : 'border-[#DED4C1] dark:border-[#2E2E2E]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="billingDeliveryAddress"
                        checked={(selectedAddressId ?? addresses[0]?.id) === addr.id}
                        onChange={() => setSelectedAddressId(addr.id)}
                        className="mt-0.5 accent-[#D4AF37]"
                      />
                      <div>
                        <p className="font-bold">
                          {addr.label} · {addr.recipientName}
                        </p>
                        <p className="text-[#57534E] dark:text-[#A8A29E]">
                          {addr.street}, {addr.city} - {addr.pincode}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              )}

              {showNewAddress && (
                <form
                  onSubmit={handleSaveNewAddress}
                  className="space-y-2 rounded-xl border border-[#DED4C1] p-3 dark:border-[#2E2E2E]"
                >
                  <input
                    type="text"
                    required
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder="Label (Home / Office / Table)"
                    className="w-full rounded-lg border border-[#DED4C1] bg-transparent px-3 py-1.5 text-xs dark:border-[#2E2E2E]"
                  />
                  <input
                    type="text"
                    required
                    value={newStreet}
                    onChange={(e) => setNewStreet(e.target.value)}
                    placeholder="Street & Landmark"
                    className="w-full rounded-lg border border-[#DED4C1] bg-transparent px-3 py-1.5 text-xs dark:border-[#2E2E2E]"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={newCity}
                      onChange={(e) => setNewCity(e.target.value)}
                      placeholder="City"
                      className="rounded-lg border border-[#DED4C1] bg-transparent px-3 py-1.5 text-xs dark:border-[#2E2E2E]"
                    />
                    <input
                      type="text"
                      required
                      value={newPincode}
                      onChange={(e) => setNewPincode(e.target.value)}
                      placeholder="Pincode"
                      className="rounded-lg border border-[#DED4C1] bg-transparent px-3 py-1.5 text-xs dark:border-[#2E2E2E]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#171717]"
                  >
                    Save Address
                  </button>
                </form>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#57534E] dark:text-[#A8A29E]">
                  Preferred Delivery Time
                </label>
                <select
                  aria-label="Delivery slot"
                  value={deliverySlot}
                  onChange={(e) => setDeliverySlot(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DED4C1] bg-white px-3 py-2 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]"
                >
                  <option>ASAP (30-40 mins)</option>
                  <option>Today Lunch (12:30 PM - 1:30 PM)</option>
                  <option>Today Dinner (7:30 PM - 8:30 PM)</option>
                  <option>Tomorrow Breakfast (8:00 AM - 9:00 AM)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Right: Official Billing Summary & Payment Panel */}
          <div className="lg:col-span-5">
            <div className="sticky top-24 rounded-2xl border border-[#D4AF37]/40 bg-white p-6 shadow-md dark:bg-[#202020]">
              <div className="flex items-center justify-between border-b border-[#DED4C1] pb-3 dark:border-[#2E2E2E]">
                <h2 className="font-display text-xl font-bold text-[#171717] dark:text-[#F5F0E6]">
                  Tax Invoice &amp; Bill Summary
                </h2>
                <span className="text-[11px] font-medium text-[#8B6B15] dark:text-[#D4AF37]">
                  {razorpayConfigured ? 'Razorpay Live' : 'Instant Settlement'}
                </span>
              </div>

              {/* Coupon */}
              <div className="mt-4">
                <div className="flex gap-2">
                  <div className="flex flex-1 items-center rounded-lg border border-[#DED4C1] px-3 py-2 dark:border-[#2E2E2E] dark:bg-[#171717]">
                    <Tag className="mr-2 h-4 w-4 text-[#D4AF37]" />
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="FRESH50, FITFUEL20"
                      className="w-full bg-transparent text-xs focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="rounded-lg border border-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#8B6B15] hover:bg-[#D4AF37] hover:text-[#171717] dark:text-[#D4AF37] dark:hover:text-[#171717]"
                  >
                    Apply
                  </button>
                </div>
                {couponError && <p className="mt-1 text-xs text-red-500">{couponError}</p>}
                {appliedCoupon && (
                  <p className="mt-1 text-xs font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                    Applied {appliedCoupon.code}: {appliedCoupon.description}
                  </p>
                )}
              </div>

              {/* Subtotal / Tax / Total Breakdown */}
              <div className="font-mono-num mt-5 space-y-2 rounded-xl border border-[#EFE9DC] bg-[#F5F0E6]/60 p-4 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]">
                <div className="flex justify-between">
                  <span className="font-sans text-[#57534E] dark:text-[#A8A29E]">Subtotal</span>
                  <span>₹{summary.grandSubtotal}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-[#57534E] dark:text-[#A8A29E]">
                    Delivery &amp; Service Charges
                  </span>
                  <span>₹{summary.totalDeliveryFee}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-[#57534E] dark:text-[#A8A29E]">GST Tax (5%)</span>
                  <span>₹{summary.totalTaxAmount}</span>
                </div>
                {summary.totalDiscountAmount > 0 && (
                  <div className="flex justify-between font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                    <span className="font-sans">Discounts &amp; Eco Bonus</span>
                    <span>-₹{summary.totalDiscountAmount}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-[#DED4C1] pt-2.5 text-base font-bold text-[#171717] dark:border-[#2E2E2E] dark:text-[#D4AF37]">
                  <span className="font-sans">Grand Total Payable</span>
                  <span>₹{summary.grandTotal}</span>
                </div>
              </div>

              {/* Payment Method Selector */}
              <div className="mt-5">
                <p className="text-xs font-semibold text-[#57534E] dark:text-[#A8A29E]">
                  Payment Method
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  {(
                    [
                      ['upi', 'UPI (GPay / PhonePe)'],
                      ['card', 'Credit / Debit Card'],
                      ['netbanking', 'Net Banking'],
                      ['wallet', 'Luxury Wallets'],
                      ['cod', 'Cash on Delivery'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setPaymentMethod(val)}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left font-medium transition-colors ${
                        paymentMethod === val
                          ? 'border-[#D4AF37] bg-[#D4AF37] font-semibold text-[#171717]'
                          : 'border-[#DED4C1] dark:border-[#2E2E2E] dark:bg-[#171717]'
                      }`}
                    >
                      <CreditCard className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {summary.blockingReasons.length > 0 && (
                <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-[#D4AF37]">
                  <p className="font-semibold">Action needed before checkout:</p>
                  <ul className="mt-1 list-disc pl-4">
                    {summary.blockingReasons.map((r, idx) => (
                      <li key={idx}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}

              {checkoutError && (
                <div className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">
                  {checkoutError}
                </div>
              )}

              <button
                type="button"
                disabled={processing || !summary.canCheckout}
                onClick={handleCompleteOrder}
                className="mt-5 w-full rounded-xl bg-[#D4AF37] px-5 py-3.5 text-sm font-bold text-[#171717] transition-colors hover:bg-[#e1be4c] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {processing
                  ? 'Confirming Invoice...'
                  : paymentMethod === 'cod'
                  ? `Confirm COD Order · ₹${summary.grandTotal}`
                  : `Pay & Confirm Order · ₹${summary.grandTotal}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
