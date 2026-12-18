import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BadgePercent,
  CheckCircle2,
  ClipboardCheck,
  Shield,
  Store,
  Users,
  Wallet,
} from 'lucide-react';
import { apiFetch } from '../lib/firebase';
import type { Coupon, UserAccount } from '../types';

interface AdminOverview {
  stats: {
    totalCustomers: number;
    totalSellers: number;
    totalProducts: number;
    totalOrders: number;
    dailyRevenue: number;
    monthlyRevenue: number;
    commissionEarned: number;
    pendingOrders: number;
    pendingSellerApprovals: number;
    refundRequests: number;
  };
  users: Array<{
    id: number;
    name: string;
    email: string;
    role: string;
    status: string;
    loyaltyPoints: number;
  }>;
  sellers: Array<{
    id: number;
    businessName: string;
    sellerType: string;
    city: string;
    fssaiNumber: string;
    verificationStatus: string;
    documents: Array<{ id: number; docType: string; docNumber: string; status: string }>;
  }>;
  orders: Array<{
    id: number;
    orderNumber: string;
    status: string;
    totalAmount: number;
    commissionAmount: number;
    paymentStatus: string;
    paymentMethod: string;
  }>;
  complaints: Array<{
    id: number;
    category: string;
    subject: string;
    description: string;
    status: string;
    adminNotes: string | null;
  }>;
  payouts: Array<{
    id: number;
    sellerId: number;
    amount: number;
    status: string;
    referenceId: string | null;
  }>;
  coupons: Coupon[];
  auditLogs: Array<{
    id: number;
    action: string;
    entityType: string;
    details: string | null;
    createdAt: string;
  }>;
}

interface AdminPortalProps {
  user: UserAccount | null;
  onOpenAuth: (defaultTab?: 'login' | 'register' | 'admin') => void;
  onRefreshMarketplace: () => void;
  onToast: (msg: string) => void;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({
  user,
  onOpenAuth,
  onRefreshMarketplace,
  onToast,
}) => {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<
    'sellers' | 'orders' | 'users' | 'coupons' | 'complaints' | 'payouts'
  >('sellers');

  const [couponCode, setCouponCode] = useState('');
  const [couponDesc, setCouponDesc] = useState('');
  const [couponType, setCouponType] = useState<'flat' | 'percent'>('flat');
  const [couponVal, setCouponVal] = useState('75');
  const [couponMin, setCouponMin] = useState('299');
  const [couponMax, setCouponMax] = useState('150');

  const loadAdmin = async () => {
    if (!user || user.role !== 'admin') return;
    setLoading(true);
    try {
      const res = await apiFetch<AdminOverview>('/api/admin/overview');
      setData(res);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load admin control panel.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAdmin();
  }, [user?.id, user?.role]);

  const handleSellerVerify = async (sellerId: number, status: 'approved' | 'rejected' | 'suspended') => {
    try {
      await apiFetch(`/api/admin/sellers/${sellerId}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      onToast(`Seller status updated to ${status}.`);
      onRefreshMarketplace();
      await loadAdmin();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Seller update failed.');
    }
  };

  const handleUserStatus = async (userId: number, status: 'active' | 'suspended') => {
    try {
      await apiFetch(`/api/admin/users/${userId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      onToast(`User account set to ${status}.`);
      await loadAdmin();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'User status update failed.');
    }
  };

  const handleResolveComplaint = async (id: number) => {
    try {
      await apiFetch(`/api/admin/complaints/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'resolved',
          adminNotes: 'Investigated with kitchen partner and resolved with customer credit.',
        }),
      });
      onToast('Complaint marked resolved.');
      await loadAdmin();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to resolve complaint.');
    }
  };

  const handlePayPayout = async (id: number) => {
    try {
      await apiFetch(`/api/admin/payouts/${id}`, { method: 'PATCH' });
      onToast('Payout marked paid.');
      await loadAdmin();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to process payout.');
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: couponCode,
          description: couponDesc,
          discountType: couponType,
          discountValue: Number(couponVal),
          minOrderAmount: Number(couponMin),
          maxDiscount: Number(couponMax),
        }),
      });
      setCouponCode('');
      setCouponDesc('');
      onToast('Promotional coupon activated.');
      await loadAdmin();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to create coupon.');
    }
  };

  if (!user || user.role !== 'admin') {
    return (
      <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-[#DED4C1] bg-white p-8 text-center shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]">
          <Shield className="mx-auto h-10 w-10 text-[#8B6B15] dark:text-[#D4AF37]" />
          <h1 className="font-display mt-3 text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            Administrator Control Panel
          </h1>
          <p className="mt-2 text-sm text-[#171717]/70 dark:text-[#F5F0E6]/70">
            Restricted access. Sign in with Administrator Google Auth or claim/unlock the Admin
            Passcode in the authentication modal.
          </p>
          <button
            type="button"
            onClick={() => onOpenAuth('admin')}
            className="mt-5 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-sm font-semibold text-[#171717] hover:bg-[#e1be4c]"
          >
            Open Admin Sign-In
          </button>
        </div>
      </section>
    );
  }

  if (loading || !data) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="h-56 animate-pulse rounded-2xl bg-[#DED4C1]/50 dark:bg-[#202020]" />
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#DED4C1] bg-white p-6 shadow-sm sm:flex-row sm:items-center dark:border-[#2E2E2E] dark:bg-[#202020]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8B6B15] dark:text-[#D4AF37]">
            FoodieBot Operations & Governance
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            Marketplace Admin Control Panel
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void loadAdmin()}
          className="rounded-xl border border-[#DED4C1] px-3.5 py-2 text-xs font-semibold hover:border-[#D4AF37] dark:border-[#2E2E2E] dark:hover:bg-[#171717]"
        >
          Refresh Metrics
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        {[
          { label: 'Total Revenue', val: `₹${data.stats.monthlyRevenue}` },
          { label: 'Commission Earned', val: `₹${data.stats.commissionEarned}` },
          { label: 'Total Orders', val: String(data.stats.totalOrders) },
          { label: 'Pending Sellers', val: String(data.stats.pendingSellerApprovals) },
          { label: 'Customers / Products', val: `${data.stats.totalCustomers} / ${data.stats.totalProducts}` },
        ].map((k) => (
          <div
            key={k.label}
            className="rounded-xl border border-[#DED4C1] bg-white p-4 shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]"
          >
            <p className="text-xs text-[#171717]/65 dark:text-[#F5F0E6]/65">{k.label}</p>
            <p className="font-mono-num mt-1 text-xl font-bold text-[#171717] dark:text-[#F5F0E6]">
              {k.val}
            </p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#DED4C1] pb-2 dark:border-[#2E2E2E]">
        {(
          [
            { id: 'sellers', label: `Seller Approvals (${data.sellers.length})`, icon: Store },
            { id: 'orders', label: `Orders (${data.orders.length})`, icon: ClipboardCheck },
            { id: 'users', label: `Users (${data.users.length})`, icon: Users },
            { id: 'coupons', label: `Coupons (${data.coupons.length})`, icon: BadgePercent },
            { id: 'complaints', label: `Food Safety (${data.complaints.length})`, icon: AlertTriangle },
            { id: 'payouts', label: `Payouts & Audit`, icon: Wallet },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                tab === t.id
                  ? 'bg-[#D4AF37] text-[#171717]'
                  : 'border border-[#DED4C1]/60 bg-white text-[#171717]/75 hover:border-[#D4AF37] dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]/75'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'sellers' && (
        <div className="space-y-3">
          {data.sellers.map((s) => (
            <div
              key={s.id}
              className="flex flex-col justify-between gap-4 rounded-xl border border-[#DED4C1] bg-white p-5 shadow-sm sm:flex-row sm:items-center dark:border-[#2E2E2E] dark:bg-[#202020]"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-lg font-bold text-[#171717] dark:text-[#F5F0E6]">
                    {s.businessName}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-xs font-semibold uppercase ${
                      s.verificationStatus === 'approved'
                        ? 'bg-[#D4AF37]/15 text-[#8B6B15] dark:text-[#D4AF37]'
                        : s.verificationStatus === 'pending'
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'bg-red-500/15 text-red-600 dark:text-red-300'
                    }`}
                  >
                    {s.verificationStatus}
                  </span>
                </div>
                <p className="mt-1 font-mono-num text-xs text-[#171717]/70 dark:text-[#F5F0E6]/70">
                  {s.sellerType} · {s.city} · FSSAI {s.fssaiNumber}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {s.verificationStatus !== 'approved' && (
                  <button
                    type="button"
                    onClick={() => void handleSellerVerify(s.id, 'approved')}
                    className="rounded-xl bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c]"
                  >
                    Approve Seller
                  </button>
                )}
                {s.verificationStatus === 'pending' && (
                  <button
                    type="button"
                    onClick={() => void handleSellerVerify(s.id, 'rejected')}
                    className="rounded-xl border border-red-400/60 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-300"
                  >
                    Reject
                  </button>
                )}
                {s.verificationStatus === 'approved' && (
                  <button
                    type="button"
                    onClick={() => void handleSellerVerify(s.id, 'suspended')}
                    className="rounded-xl border border-[#DED4C1] px-3 py-1.5 text-xs font-semibold hover:bg-red-50 hover:text-red-700 dark:border-[#2E2E2E] dark:hover:bg-red-950/30"
                  >
                    Suspend
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'orders' && (
        <div className="overflow-x-auto rounded-xl border border-[#DED4C1] bg-white shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#DED4C1] bg-[#F5F0E6]/60 dark:border-[#2E2E2E] dark:bg-[#171717]">
              <tr>
                <th className="px-4 py-3 font-semibold">Order #</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Payment</th>
                <th className="px-4 py-3 font-semibold">Total</th>
                <th className="px-4 py-3 font-semibold">Commission</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DED4C1]/60 font-mono-num dark:divide-[#2E2E2E]">
              {data.orders.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-3 font-semibold">{o.orderNumber}</td>
                  <td className="px-4 py-3 uppercase">{o.status.replaceAll('_', ' ')}</td>
                  <td className="px-4 py-3 uppercase">
                    {o.paymentMethod} ({o.paymentStatus})
                  </td>
                  <td className="px-4 py-3 font-semibold">₹{o.totalAmount}</td>
                  <td className="px-4 py-3 text-[#8B6B15] dark:text-[#D4AF37]">₹{o.commissionAmount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'users' && (
        <div className="overflow-x-auto rounded-xl border border-[#DED4C1] bg-white shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#DED4C1] bg-[#F5F0E6]/60 dark:border-[#2E2E2E] dark:bg-[#171717]">
              <tr>
                <th className="px-4 py-3 font-semibold">User</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Points</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Moderation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DED4C1]/60 dark:divide-[#2E2E2E]">
              {data.users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{u.name}</p>
                    <p className="text-[#171717]/65 dark:text-[#F5F0E6]/65">{u.email}</p>
                  </td>
                  <td className="px-4 py-3 uppercase">{u.role}</td>
                  <td className="px-4 py-3 font-mono-num">{u.loyaltyPoints}</td>
                  <td className="px-4 py-3 uppercase">{u.status}</td>
                  <td className="px-4 py-3">
                    {u.role !== 'admin' && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleUserStatus(u.id, u.status === 'active' ? 'suspended' : 'active')
                        }
                        className="rounded-lg border border-[#DED4C1] px-2.5 py-1 font-semibold hover:border-[#D4AF37] dark:border-[#2E2E2E]"
                      >
                        {u.status === 'active' ? 'Suspend' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'coupons' && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <form
            onSubmit={handleCreateCoupon}
            className="space-y-3 rounded-xl border border-[#DED4C1] bg-white p-5 shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]"
          >
            <h2 className="font-display text-lg font-bold">Create Promotional Coupon</h2>
            <input
              type="text"
              required
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value)}
              placeholder="Coupon Code (e.g., MONSOON75)"
              className="w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-sm uppercase dark:border-[#2E2E2E] dark:bg-[#171717]"
            />
            <input
              type="text"
              required
              value={couponDesc}
              onChange={(e) => setCouponDesc(e.target.value)}
              placeholder="Description"
              className="w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-3 py-2 text-sm dark:border-[#2E2E2E] dark:bg-[#171717]"
            />
            <div className="grid grid-cols-4 gap-2">
              <select
                value={couponType}
                onChange={(e) => setCouponType(e.target.value as 'flat' | 'percent')}
                className="rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-2 py-2 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]"
              >
                <option value="flat">Flat ₹</option>
                <option value="percent">Percent %</option>
              </select>
              <input
                type="number"
                value={couponVal}
                onChange={(e) => setCouponVal(e.target.value)}
                placeholder="Value"
                className="rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-2 py-2 text-xs font-mono-num dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
              <input
                type="number"
                value={couponMin}
                onChange={(e) => setCouponMin(e.target.value)}
                placeholder="Min ₹"
                className="rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-2 py-2 text-xs font-mono-num dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
              <input
                type="number"
                value={couponMax}
                onChange={(e) => setCouponMax(e.target.value)}
                placeholder="Max ₹"
                className="rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-2 py-2 text-xs font-mono-num dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-[#D4AF37] py-2 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c]"
            >
              Launch Coupon
            </button>
          </form>

          <div className="space-y-2">
            {data.coupons.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-xl border border-[#DED4C1] bg-white p-4 text-xs shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]"
              >
                <div>
                  <p className="font-mono-num text-sm font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                    {c.code}
                  </p>
                  <p className="text-[#171717]/70 dark:text-[#F5F0E6]/70">{c.description}</p>
                </div>
                <span className="font-mono-num font-semibold">
                  Min ₹{c.minOrderAmount}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'complaints' && (
        <div className="space-y-3">
          {data.complaints.length === 0 ? (
            <div className="rounded-xl border border-[#DED4C1] bg-white p-8 text-center text-sm shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]">
              No open complaints or food safety alerts.
            </div>
          ) : (
            data.complaints.map((c) => (
              <div
                key={c.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[#DED4C1] bg-white p-4 shadow-sm sm:flex-row sm:items-center dark:border-[#2E2E2E] dark:bg-[#202020]"
              >
                <div>
                  <p className="font-semibold">
                    [{c.category}] {c.subject}
                  </p>
                  <p className="mt-1 text-xs text-[#171717]/70 dark:text-[#F5F0E6]/70">
                    {c.description}
                  </p>
                </div>
                {c.status === 'resolved' ? (
                  <span className="flex items-center gap-1 text-xs font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                    <CheckCircle2 className="h-4 w-4" />
                    Resolved
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleResolveComplaint(c.id)}
                    className="rounded-xl bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c]"
                  >
                    Mark Resolved
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'payouts' && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="space-y-2 rounded-xl border border-[#DED4C1] bg-white p-5 shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]">
            <h2 className="font-display text-lg font-bold">Seller Payout Requests</h2>
            {data.payouts.length === 0 ? (
              <p className="text-xs text-[#171717]/65 dark:text-[#F5F0E6]/65">
                No pending payout requests.
              </p>
            ) : (
              data.payouts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border border-[#DED4C1] px-3 py-2 text-xs dark:border-[#2E2E2E]"
                >
                  <span className="font-mono-num">
                    {p.referenceId} · Seller #{p.sellerId} · ₹{p.amount}
                  </span>
                  {p.status === 'paid' ? (
                    <span className="font-semibold text-[#8B6B15] dark:text-[#D4AF37]">PAID</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handlePayPayout(p.id)}
                      className="rounded-lg bg-[#D4AF37] px-2.5 py-1 font-semibold text-[#171717] hover:bg-[#e1be4c]"
                    >
                      Approve & Pay
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="space-y-2 rounded-xl border border-[#DED4C1] bg-white p-5 shadow-sm dark:border-[#2E2E2E] dark:bg-[#202020]">
            <h2 className="font-display text-lg font-bold">Recent Audit Logs</h2>
            <div className="max-h-72 space-y-2 overflow-y-auto">
              {data.auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg bg-[#F5F0E6]/60 px-3 py-2 text-xs dark:bg-[#171717]"
                >
                  <span className="font-mono-num font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                    {log.action}
                  </span>{' '}
                  — {log.details}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
