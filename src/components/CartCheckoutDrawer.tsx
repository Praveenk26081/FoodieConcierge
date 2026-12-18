import React, { useMemo, useState } from 'react';
import {
  X,
  Plus,
  Minus,
  Trash2,
  Tag,
  CreditCard,
  CheckCircle2,
  AlertTriangle,
  Leaf,
  Users,
  Receipt,
} from 'lucide-react';
import { apiFetch } from '../lib/firebase';
import type { Address, CartItemState, Coupon, Product, UserAccount } from '../types';
import { calculateSellerGroupedCart } from '../utils/marketplace';
import { resolveDishImage } from './ProductCard';

interface CartCheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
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
  onOpenFullBilling?: () => void;
}

export const CartCheckoutDrawer: React.FC<CartCheckoutDrawerProps> = ({
  open,
  onClose,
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
  onOpenFullBilling,
}) => {
  const [step, setStep] = useState<'cart' | 'checkout' | 'confirmed'>('cart');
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
  const [confirmedOrders, setConfirmedOrders] = useState<
    Array<{ orderNumber: string; sellerName: string; totalAmount: number; receiptNumber: string }>
  >([]);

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

  if (!open) return null;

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
      setCheckoutError('Please select or add a delivery address before confirming.');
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

      setConfirmedOrders(
        res.orders.map((o) => ({
          orderNumber: o.order.orderNumber,
          sellerName: o.sellerName,
          totalAmount: o.order.totalAmount,
          receiptNumber: o.payment.receiptNumber,
        })),
      );
      onClearCart();
      setStep('confirmed');
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart and Billing"
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs"
    >
      <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl dark:bg-[#202020]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#DED4C1] px-6 py-4 dark:border-[#2E2E2E]">
          <div>
            <h2 className="font-display text-xl font-bold text-[#171717] dark:text-[#F5F0E6]">
              {step === 'cart'
                ? `Your Table Cart (${cartItems.reduce((a, b) => a + b.quantity, 0)})`
                : step === 'checkout'
                ? 'Billing & Payment Settlement'
                : 'Order Confirmed'}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {onOpenFullBilling && step !== 'confirmed' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFullBilling();
                }}
                className="flex items-center gap-1 rounded-lg border border-[#D4AF37]/50 px-2.5 py-1.5 text-xs font-semibold text-[#8B6B15] hover:bg-[#D4AF37] hover:text-[#171717] dark:text-[#D4AF37] dark:hover:text-[#171717]"
              >
                <Receipt className="h-3.5 w-3.5" />
                <span>Full Billing</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setStep('cart');
                onClose();
              }}
              aria-label="Close cart drawer"
              className="rounded-lg p-1.5 hover:bg-[#F5F0E6] dark:hover:bg-[#2A2A2A]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {step === 'confirmed' ? (
            <div className="space-y-4 py-6 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-[#D4AF37]" />
              <h3 className="font-display text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
                Thank You! Kitchens Notified
              </h3>
              <p className="text-sm text-[#57534E] dark:text-[#A8A29E]">
                Each kitchen has received its individual ticket and verified billing receipt.
              </p>

              <div className="space-y-2.5 text-left">
                {confirmedOrders.map((co) => (
                  <div
                    key={co.orderNumber}
                    className="rounded-xl border border-[#D4AF37]/35 bg-[#F5F0E6] p-4 dark:bg-[#171717]"
                  >
                    <div className="flex justify-between text-sm font-bold text-[#171717] dark:text-[#D4AF37]">
                      <span className="font-mono-num">{co.orderNumber}</span>
                      <span className="font-mono-num">₹{co.totalAmount}</span>
                    </div>
                    <p className="mt-1 text-xs text-[#57534E] dark:text-[#A8A29E]">
                      Kitchen: {co.sellerName} · Receipt: {co.receiptNumber}
                    </p>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  const firstNum = confirmedOrders[0]?.orderNumber || '';
                  setStep('cart');
                  onOrderConfirmed(firstNum);
                }}
                className="w-full rounded-lg bg-[#D4AF37] px-5 py-3 text-sm font-semibold text-[#171717] hover:bg-[#e1be4c]"
              >
                Track Live Order on Map
              </button>
            </div>
          ) : cartItems.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-display text-xl font-semibold text-[#171717] dark:text-[#F5F0E6]">
                Your cart is empty
              </p>
              <p className="mt-2 text-sm text-[#57534E] dark:text-[#A8A29E]">
                Add signature restaurant dishes, home kitchen specials, or FitFuel bowls to begin.
              </p>
            </div>
          ) : step === 'cart' ? (
            <div className="space-y-6">
              {summary.sellerGroups.map((group) => (
                <div
                  key={group.sellerId}
                  className="rounded-2xl border border-[#DED4C1] p-4 dark:border-[#2E2E2E] dark:bg-[#171717]"
                >
                  <div className="flex items-center justify-between border-b border-[#EFE9DC] pb-2.5 dark:border-[#2E2E2E]">
                    <div>
                      <p className="text-sm font-bold text-[#171717] dark:text-[#F5F0E6]">
                        {group.sellerName}
                      </p>
                      <p className="font-mono-num text-xs text-[#57534E] dark:text-[#A8A29E]">
                        Min Order ₹{group.sellerMinOrderAmount} · Delivery ₹{group.deliveryFee}
                      </p>
                    </div>
                    {!group.meetsSellerMinOrder && (
                      <span className="flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-[#D4AF37]">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Add ₹{group.sellerMinOrderAmount - group.subtotal}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 space-y-3">
                    {group.items.map((item) => {
                      const prod = productMap[item.productId];
                      return (
                        <div key={item.productId} className="flex items-center gap-3">
                          {prod && (
                            <img
                              src={resolveDishImage(prod)}
                              alt={item.productName}
                              referrerPolicy="no-referrer"
                              className="h-12 w-12 shrink-0 rounded-lg object-cover"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{item.productName}</p>
                            <p className="font-mono-num text-xs text-[#57534E] dark:text-[#A8A29E]">
                              ₹{item.unitPrice} × {item.quantity} = ₹{item.unitPrice * item.quantity}
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Decrease ${item.productName} quantity`}
                              onClick={() => onUpdateQty(item.productId, item.quantity - 1)}
                              className="rounded border border-[#DED4C1] p-1 dark:border-[#2E2E2E]"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="font-mono-num w-6 text-center text-xs font-semibold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase ${item.productName} quantity`}
                              onClick={() => onUpdateQty(item.productId, item.quantity + 1)}
                              className="rounded border border-[#DED4C1] p-1 dark:border-[#2E2E2E]"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Remove ${item.productName}`}
                              onClick={() => onRemoveItem(item.productId)}
                              className="ml-1 rounded p-1 text-red-500 hover:bg-red-500/10"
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

              {/* Delivery Mode & Eco Incentive */}
              <div className="rounded-xl border border-[#DED4C1] bg-[#F5F0E6] p-4 dark:border-[#2E2E2E] dark:bg-[#171717]">
                <p className="text-xs font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                  Fulfillment &amp; Packaging Preference
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('reusable_pack')}
                    className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
                      deliveryMethod === 'reusable_pack'
                        ? 'border-[#D4AF37] bg-[#D4AF37] text-[#171717]'
                        : 'border-[#DED4C1] bg-white dark:border-[#2E2E2E] dark:bg-[#202020]'
                    }`}
                  >
                    <Leaf className="h-3.5 w-3.5" />
                    <span>Reusable Pack (-₹15)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('standard')}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                      deliveryMethod === 'standard'
                        ? 'border-[#D4AF37] bg-[#D4AF37] text-[#171717]'
                        : 'border-[#DED4C1] bg-white dark:border-[#2E2E2E] dark:bg-[#202020]'
                    }`}
                  >
                    Standard Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('scheduled')}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                      deliveryMethod === 'scheduled'
                        ? 'border-[#D4AF37] bg-[#D4AF37] text-[#171717]'
                        : 'border-[#DED4C1] bg-white dark:border-[#2E2E2E] dark:bg-[#202020]'
                    }`}
                  >
                    Scheduled Slot
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('group_order')}
                    className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
                      deliveryMethod === 'group_order'
                        ? 'border-[#D4AF37] bg-[#D4AF37] text-[#171717]'
                        : 'border-[#DED4C1] bg-white dark:border-[#2E2E2E] dark:bg-[#202020]'
                    }`}
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>Family / Group Order</span>
                  </button>
                </div>
              </div>

              {/* Coupon Box */}
              <div>
                <div className="flex gap-2">
                  <div className="flex flex-1 items-center rounded-lg border border-[#DED4C1] px-3 py-2 dark:border-[#2E2E2E] dark:bg-[#171717]">
                    <Tag className="mr-2 h-4 w-4 text-[#D4AF37]" />
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Try FRESH50, FITFUEL20, HOMECHEF15"
                      className="w-full bg-transparent text-xs focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="rounded-lg border border-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#8B6B15] hover:bg-[#D4AF37] hover:text-[#171717] dark:text-[#D4AF37] dark:hover:text-[#171717]"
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

              {summary.blockingReasons.length > 0 && (
                <div className="rounded-xl border border-amber-400/50 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-[#D4AF37]">
                  <p className="font-semibold">Action needed before checkout:</p>
                  <ul className="mt-1 list-disc pl-4">
                    {summary.blockingReasons.map((r, idx) => (
                      <li key={idx}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {checkoutError && (
                <div className="rounded-lg border border-red-400/50 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">
                  {checkoutError}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#171717] dark:text-[#F5F0E6]">
                    1. Select Delivery Address
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowNewAddress((v) => !v)}
                    className="text-xs font-semibold text-[#8B6B15] underline dark:text-[#D4AF37]"
                  >
                    {showNewAddress ? 'Cancel' : '+ Add New Address'}
                  </button>
                </div>

                <div className="mt-2 space-y-2">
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
                        name="deliveryAddress"
                        checked={(selectedAddressId ?? addresses[0]?.id) === addr.id}
                        onChange={() => setSelectedAddressId(addr.id)}
                        className="mt-0.5 accent-[#D4AF37]"
                      />
                      <div>
                        <p className="font-bold">
                          {addr.label} · {addr.recipientName}
                        </p>
                        <p className="opacity-75">
                          {addr.street}, {addr.city} - {addr.pincode}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>

                {showNewAddress && (
                  <form
                    onSubmit={handleSaveNewAddress}
                    className="mt-3 space-y-2 rounded-xl border border-[#DED4C1] p-3 dark:border-[#2E2E2E]"
                  >
                    <input
                      type="text"
                      required
                      value={newLabel}
                      onChange={(e) => setNewLabel(e.target.value)}
                      placeholder="Label (Home / Gym / Office)"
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
              </div>

              <div>
                <h3 className="text-sm font-bold text-[#171717] dark:text-[#F5F0E6]">
                  2. Delivery Time Slot
                </h3>
                <select
                  aria-label="Delivery slot"
                  value={deliverySlot}
                  onChange={(e) => setDeliverySlot(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-[#DED4C1] bg-white px-3 py-2 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]"
                >
                  <option>ASAP (30-40 mins)</option>
                  <option>Today Lunch (12:30 PM - 1:30 PM)</option>
                  <option>Today Dinner (7:30 PM - 8:30 PM)</option>
                  <option>Tomorrow Breakfast (8:00 AM - 9:00 AM)</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#171717] dark:text-[#F5F0E6]">
                    3. Payment Settlement
                  </h3>
                  <span className="text-[11px] font-medium text-[#8B6B15] dark:text-[#D4AF37]">
                    {razorpayConfigured ? 'Razorpay Live Gateway' : 'Instant Settlement Mode'}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  {(
                    [
                      ['upi', 'UPI (GPay / PhonePe)'],
                      ['card', 'Credit / Debit Card'],
                      ['netbanking', 'Net Banking'],
                      ['wallet', 'Supported Wallets'],
                      ['cod', 'Cash on Delivery'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setPaymentMethod(val)}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left font-medium ${
                        paymentMethod === val
                          ? 'border-[#D4AF37] bg-[#D4AF37] font-semibold text-[#171717]'
                          : 'border-[#DED4C1] dark:border-[#2E2E2E] dark:bg-[#171717]'
                      }`}
                    >
                      <CreditCard className="h-3.5 w-3.5 shrink-0" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Billing Summary */}
        {step !== 'confirmed' && cartItems.length > 0 && (
          <div className="border-t border-[#DED4C1] bg-[#F5F0E6] p-5 dark:border-[#2E2E2E] dark:bg-[#171717]">
            <div className="font-mono-num space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="font-sans opacity-75">Subtotal</span>
                <span>₹{summary.grandSubtotal}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-sans opacity-75">Delivery &amp; Service Charges</span>
                <span>₹{summary.totalDeliveryFee}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-sans opacity-75">GST Tax (5%)</span>
                <span>₹{summary.totalTaxAmount}</span>
              </div>
              {summary.totalDiscountAmount > 0 && (
                <div className="flex justify-between font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                  <span className="font-sans">Discounts &amp; Eco Bonus</span>
                  <span>-₹{summary.totalDiscountAmount}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#DED4C1] pt-2 text-base font-bold text-[#171717] dark:border-[#2E2E2E] dark:text-[#D4AF37]">
                <span className="font-sans">Total Payable</span>
                <span>₹{summary.grandTotal}</span>
              </div>
            </div>

            {step === 'cart' ? (
              <button
                type="button"
                disabled={!summary.canCheckout}
                onClick={() => setStep('checkout')}
                className="mt-4 w-full rounded-lg bg-[#D4AF37] px-5 py-3 text-sm font-semibold text-[#171717] hover:bg-[#e1be4c] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Proceed to Billing &amp; Checkout
              </button>
            ) : (
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="rounded-lg border border-[#DED4C1] px-4 py-3 text-xs font-semibold dark:border-[#2E2E2E]"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={processing}
                  onClick={handleCompleteOrder}
                  className="flex-1 rounded-lg bg-[#D4AF37] px-5 py-3 text-sm font-semibold text-[#171717] hover:bg-[#e1be4c] disabled:opacity-60"
                >
                  {processing
                    ? 'Verifying Payment...'
                    : paymentMethod === 'cod'
                    ? `Confirm COD Order · ₹${summary.grandTotal}`
                    : `Pay & Confirm · ₹${summary.grandTotal}`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
