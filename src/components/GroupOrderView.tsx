import React, { useEffect, useState } from 'react';
import { CheckCircle2, Copy, MessageCircle, Plus, Share2, Users } from 'lucide-react';
import { apiFetch } from '../lib/firebase';
import type { GroupOrder, Product, Seller, UserAccount } from '../types';
import { calculateGroupOrderSummary } from '../utils/marketplace';

interface GroupOrderViewProps {
  user: UserAccount | null;
  sellers: Seller[];
  products: Product[];
  initialInviteCode?: string | null;
  onRequireAuth: () => void;
  onOrderConfirmed: (orderNumber: string) => void;
  onToast: (msg: string) => void;
}

export const GroupOrderView: React.FC<GroupOrderViewProps> = ({
  user,
  sellers,
  products,
  initialInviteCode,
  onRequireAuth,
  onOrderConfirmed,
  onToast,
}) => {
  const [groupList, setGroupList] = useState<GroupOrder[]>([]);
  const [activeGroup, setActiveGroup] = useState<GroupOrder | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState(initialInviteCode || '');
  const [loading, setLoading] = useState(false);

  // Create group form
  const [title, setTitle] = useState('Friday Team Healthy Lunch');
  const [sellerId, setSellerId] = useState<number>(sellers[0]?.id ?? 1);
  const [paymentMode, setPaymentMode] = useState<'individual' | 'organizer_paid'>('individual');
  const [deliveryAddress, setDeliveryAddress] = useState(
    '42 Cathedral Road, Gopalapuram, Chennai 600086',
  );
  const [creating, setCreating] = useState(false);

  // Add participant item form
  const [participantName, setParticipantName] = useState(user?.name || '');
  const [selectedProductId, setSelectedProductId] = useState<number>(0);
  const [itemQty, setItemQty] = useState(1);
  const [addingItem, setAddingItem] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (user && !participantName) setParticipantName(user.name);
  }, [user?.id]);

  const loadGroups = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ groupOrders: GroupOrder[] }>('/api/group-orders');
      setGroupList(res.groupOrders);
      if (initialInviteCode) {
        const specific = await apiFetch<{ groupOrder: GroupOrder }>(
          `/api/group-orders/${encodeURIComponent(initialInviteCode)}`,
        );
        setActiveGroup(specific.groupOrder);
      } else if (!activeGroup && res.groupOrders.length > 0) {
        setActiveGroup(res.groupOrders[0]);
      }
    } catch {
      // ignore if initial invite invalid
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadGroups();
  }, [user?.id, initialInviteCode]);

  const kitchenProducts = activeGroup
    ? products.filter((p) => p.sellerId === activeGroup.sellerId && p.isAvailable)
    : [];

  useEffect(() => {
    if (kitchenProducts.length > 0 && !kitchenProducts.some((p) => p.id === selectedProductId)) {
      setSelectedProductId(kitchenProducts[0].id);
    }
  }, [activeGroup?.id, products.length]);

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCodeInput.trim()) return;
    try {
      const res = await apiFetch<{ groupOrder: GroupOrder }>(
        `/api/group-orders/${encodeURIComponent(joinCodeInput.trim())}`,
      );
      setActiveGroup(res.groupOrder);
      onToast(`Joined group order ${res.groupOrder.inviteCode}!`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Group order code not found.');
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setCreating(true);
    try {
      const res = await apiFetch<{ groupOrder: GroupOrder }>('/api/group-orders', {
        method: 'POST',
        body: JSON.stringify({ title, sellerId, paymentMode, deliveryAddress }),
      });
      setActiveGroup(res.groupOrder);
      setGroupList((prev) => [res.groupOrder, ...prev]);
      onToast(`Group created! Invite code: ${res.groupOrder.inviteCode}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to create group order.');
    } finally {
      setCreating(false);
    }
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroup || !selectedProductId) return;
    setAddingItem(true);
    try {
      const res = await apiFetch<{ groupOrder: GroupOrder }>(
        `/api/group-orders/${activeGroup.inviteCode}/items`,
        {
          method: 'POST',
          body: JSON.stringify({
            participantName: participantName || user?.name || 'Guest Friend',
            productId: selectedProductId,
            quantity: itemQty,
          }),
        },
      );
      setActiveGroup(res.groupOrder);
      onToast('Dish added to the group table!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to add item.');
    } finally {
      setAddingItem(false);
    }
  };

  const handleMarkSplitPaid = async (itemId: number) => {
    if (!activeGroup) return;
    try {
      const res = await apiFetch<{ groupOrder: GroupOrder }>(
        `/api/group-orders/${activeGroup.inviteCode}/items/${itemId}/pay`,
        { method: 'PATCH' },
      );
      setActiveGroup(res.groupOrder);
      onToast('Participant payment marked paid.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update split payment.');
    }
  };

  const handleConfirmGroupOrder = async () => {
    if (!activeGroup) return;
    if (!user) {
      onRequireAuth();
      return;
    }
    setConfirming(true);
    try {
      const res = await apiFetch<{ order: { orderNumber: string }; groupOrder: GroupOrder }>(
        `/api/group-orders/${activeGroup.inviteCode}/confirm`,
        { method: 'POST' },
      );
      setActiveGroup(res.groupOrder);
      onToast(`Combined group order ${res.order.orderNumber} sent to kitchen!`);
      onOrderConfirmed(res.order.orderNumber);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to confirm group order.');
    } finally {
      setConfirming(false);
    }
  };

  const inviteUrl = activeGroup
    ? `${window.location.origin}/?group=${activeGroup.inviteCode}`
    : '';

  const whatsappUrl = activeGroup
    ? `https://wa.me/?text=${encodeURIComponent(
        `Join our FoodieBot group order "${activeGroup.title}" from ${activeGroup.sellerName}! Add your dish using invite code ${activeGroup.inviteCode}: ${inviteUrl}`,
      )}`
    : '#';

  const summary = activeGroup
    ? calculateGroupOrderSummary(activeGroup.items, activeGroup.sellerMinOrderAmount)
    : null;

  return (
    <section className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#DED4C1] bg-white p-6 text-[#171717] sm:flex-row sm:items-center dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#8B6B15] dark:text-[#D4AF37]">
            Collaborative Meal Cart
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            Group Food Ordering
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#171717]/75 dark:text-[#F5F0E6]/75">
            Start a group table, share via WhatsApp or invite link, let friends add individual meals,
            and split or organizer-pay in one combined kitchen dispatch.
          </p>
        </div>

        <form onSubmit={handleJoinByCode} className="flex gap-2">
          <input
            type="text"
            value={joinCodeInput}
            onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
            placeholder="Invite code (e.g. FEAST2026)"
            className="font-mono-num rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-xs uppercase dark:border-[#2E2E2E] dark:bg-[#171717]"
          />
          <button
            type="submit"
            className="rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c]"
          >
            Join Table
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Create Group & Saved Tables */}
        <div className="space-y-5 lg:col-span-4">
          <form
            onSubmit={handleCreateGroup}
            className="space-y-3 rounded-2xl border border-[#DED4C1] bg-white p-5 text-[#171717] dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]"
          >
            <h2 className="font-display text-lg font-bold text-[#171717] dark:text-[#F5F0E6]">
              Create a New Group Order
            </h2>
            <div>
              <label className="text-xs font-semibold">Group Table Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Select Kitchen</label>
              <select
                value={sellerId}
                onChange={(e) => setSellerId(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              >
                {sellers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.businessName} (Min ₹{s.minOrderAmount})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold">Payment Split Mode</label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as 'individual' | 'organizer_paid')}
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              >
                <option value="individual">Individual Split Payment</option>
                <option value="organizer_paid">Organizer Pays Combined Bill</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold">Dropoff Address</label>
              <input
                type="text"
                required
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <button
              type="submit"
              disabled={creating}
              className="w-full rounded-xl bg-[#D4AF37] py-2.5 text-sm font-semibold text-[#171717] hover:bg-[#e1be4c]"
            >
              {creating ? 'Creating...' : 'Create Group & Generate Invite'}
            </button>
          </form>

          {groupList.length > 0 && (
            <div className="rounded-2xl border border-[#DED4C1] bg-white p-5 dark:border-[#2E2E2E] dark:bg-[#202020]">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#171717]/60 dark:text-[#F5F0E6]/60">
                Active &amp; Recent Group Tables
              </h3>
              <div className="mt-3 space-y-2">
                {groupList.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setActiveGroup(g)}
                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs ${
                      activeGroup?.id === g.id
                        ? 'border-[#D4AF37] bg-[#F5F0E6] dark:bg-[#171717]'
                        : 'border-[#DED4C1] dark:border-[#2E2E2E]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[#171717] dark:text-[#F5F0E6]">
                        {g.title}
                      </p>
                      <p className="font-mono-num text-[11px] text-[#171717]/65 dark:text-[#F5F0E6]/65">
                        {g.inviteCode} · {g.items.length} items
                      </p>
                    </div>
                    <span className="font-semibold uppercase text-[#8B6B15] dark:text-[#D4AF37]">
                      {g.status}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Active Group Table Room */}
        <div className="lg:col-span-8">
          {loading && !activeGroup ? (
            <div className="h-64 animate-pulse rounded-2xl bg-[#DED4C1]/50 dark:bg-[#202020]" />
          ) : !activeGroup || !summary ? (
            <div className="rounded-2xl border border-[#DED4C1] bg-white p-10 text-center dark:border-[#2E2E2E] dark:bg-[#202020]">
              <Users className="mx-auto h-10 w-10 text-[#D4AF37]" />
              <p className="mt-3 text-sm">
                Create a group order or enter invite code <strong className="font-mono-num">FEAST2026</strong> above.
              </p>
            </div>
          ) : (
            <div className="space-y-5 rounded-2xl border border-[#DED4C1] bg-white p-6 text-[#171717] dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#DED4C1] pb-4 dark:border-[#2E2E2E]">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
                      {activeGroup.title}
                    </h2>
                    <span className="font-mono-num rounded bg-[#F5F0E6] px-2.5 py-0.5 text-xs font-bold text-[#8B6B15] dark:bg-[#171717] dark:text-[#D4AF37]">
                      Code: {activeGroup.inviteCode}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#171717]/70 dark:text-[#F5F0E6]/70">
                    Kitchen: {activeGroup.sellerName} · Mode:{' '}
                    {activeGroup.paymentMode === 'individual'
                      ? 'Individual Split'
                      : 'Organizer Paid'}{' '}
                    · Organizer: {activeGroup.organizerName}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(inviteUrl);
                      onToast('Invite link copied to clipboard!');
                    }}
                    className="flex items-center gap-1.5 rounded-xl border border-[#DED4C1] px-3 py-1.5 text-xs font-semibold hover:border-[#D4AF37] dark:border-[#2E2E2E]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Invite Link</span>
                  </button>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-1.5 text-xs font-semibold text-[#8B6B15] hover:bg-[#D4AF37]/20 dark:text-[#D4AF37]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>Share via WhatsApp</span>
                    <Share2 className="h-3 w-3" />
                  </a>
                </div>
              </div>

              {/* Group Progress toward Kitchen Minimum Order */}
              <div className="rounded-xl border border-[#DED4C1] bg-[#F5F0E6] p-4 dark:border-[#2E2E2E] dark:bg-[#171717]">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>
                    Group Subtotal:{' '}
                    <span className="font-mono-num text-[#8B6B15] dark:text-[#D4AF37]">
                      ₹{summary.subtotal}
                    </span>{' '}
                    ({summary.totalItems} items)
                  </span>
                  <span className="font-mono-num">
                    {summary.meetsMinimumOrder
                      ? `Minimum ₹${activeGroup.sellerMinOrderAmount} reached ✓`
                      : `₹${summary.amountRemainingForMinOrder} needed for min order`}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#DED4C1] dark:bg-[#2E2E2E]">
                  <div
                    className="h-full bg-[#D4AF37] transition-all"
                    style={{ width: `${summary.progressPercent}%` }}
                  />
                </div>
              </div>

              {/* Add Item to Group */}
              {activeGroup.status === 'open' && (
                <form
                  onSubmit={handleAddItem}
                  className="grid grid-cols-1 gap-2 rounded-xl border border-[#DED4C1] p-4 sm:grid-cols-12 dark:border-[#2E2E2E]"
                >
                  <input
                    type="text"
                    required
                    value={participantName}
                    onChange={(e) => setParticipantName(e.target.value)}
                    placeholder="Your Name"
                    className="rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-xs sm:col-span-3 dark:border-[#2E2E2E] dark:bg-[#171717]"
                  />
                  <select
                    value={selectedProductId}
                    onChange={(e) => setSelectedProductId(Number(e.target.value))}
                    className="rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-xs sm:col-span-5 dark:border-[#2E2E2E] dark:bg-[#171717]"
                  >
                    {kitchenProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — ₹{p.discountPrice ?? p.price}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={itemQty}
                    onChange={(e) => setItemQty(Number(e.target.value))}
                    className="font-mono-num rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-2.5 py-2 text-xs sm:col-span-1 dark:border-[#2E2E2E] dark:bg-[#171717]"
                  />
                  <button
                    type="submit"
                    disabled={addingItem || kitchenProducts.length === 0}
                    className="flex items-center justify-center gap-1 rounded-xl bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c] sm:col-span-3"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{addingItem ? 'Adding...' : 'Add Dish'}</span>
                  </button>
                </form>
              )}

              {/* Participant Split Totals */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {summary.participantTotals.map((p) => (
                  <div
                    key={p.participantName}
                    className="flex items-center justify-between rounded-xl border border-[#DED4C1] px-4 py-3 text-xs dark:border-[#2E2E2E]"
                  >
                    <div>
                      <p className="font-bold text-[#171717] dark:text-[#F5F0E6]">
                        {p.participantName}
                      </p>
                      <p className="text-[#171717]/65 dark:text-[#F5F0E6]/65">
                        {p.itemCount} item(s) · {p.allPaid ? 'Settled' : 'Pending Split'}
                      </p>
                    </div>
                    <span className="font-mono-num text-sm font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                      ₹{p.totalAmount}
                    </span>
                  </div>
                ))}
              </div>

              {/* Line Items */}
              <div className="space-y-2">
                {activeGroup.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-xl border border-[#DED4C1]/70 px-4 py-2.5 text-xs dark:border-[#2E2E2E]"
                  >
                    <div>
                      <p className="font-semibold text-[#171717] dark:text-[#F5F0E6]">
                        {item.productName} × {item.quantity}
                      </p>
                      <p className="text-[#171717]/65 dark:text-[#F5F0E6]/65">
                        Added by {item.participantName}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono-num font-bold">
                        ₹{item.unitPrice * item.quantity}
                      </span>
                      {item.paidStatus === 'paid' ? (
                        <span className="flex items-center gap-1 font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Paid
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleMarkSplitPaid(item.id)}
                          className="rounded-lg border border-[#D4AF37]/40 px-2.5 py-1 font-semibold text-[#8B6B15] hover:bg-[#D4AF37]/10 dark:text-[#D4AF37]"
                        >
                          Mark Paid
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DED4C1] pt-4 dark:border-[#2E2E2E]">
                <p className="text-xs text-[#171717]/70 dark:text-[#F5F0E6]/70">
                  Delivering to: {activeGroup.deliveryAddress}
                </p>
                {activeGroup.status === 'open' ? (
                  <button
                    type="button"
                    disabled={!summary.meetsMinimumOrder || confirming}
                    onClick={() => void handleConfirmGroupOrder()}
                    className="rounded-xl bg-[#D4AF37] px-5 py-2.5 text-sm font-semibold text-[#171717] hover:bg-[#e1be4c] disabled:opacity-50"
                  >
                    {confirming
                      ? 'Confirming Group Order...'
                      : `Confirm Combined Order · ₹${summary.subtotal}`}
                  </button>
                ) : (
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                    <CheckCircle2 className="h-4 w-4" />
                    Group Order Confirmed &amp; Sent to Kitchen
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
