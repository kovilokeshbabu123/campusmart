import { FormEvent, useState, useMemo } from 'react';
import {
  BadgeCheck,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  KeyRound,
  MapPin,
  MessageSquare,
  PackageCheck,
  Pencil,
  Phone,
  PlusCircle,
  RotateCcw,
  Search,
  ShoppingBag,
  Tag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  CampusOrder,
  MarketplaceItem,
  RETURN_TIME_SLOTS,
  StudentRegistration,
  buildOrderSmsMessage,
  buildSmsUri,
  buildTelUri,
  buildWhatsAppUri,
  calculateOrderHistoryStats,
  filterOrdersForHistory,
  formatListingPriceLabel,
  formatReturnDateLabel,
  getEarliestReturnDate,
  getIsoDateDaysFromNow,
  getListingModeBadgeLabel,
  getListingSaleStatus,
  getNextUpcomingReturnOrder,
  getReturnDateCountdown,
} from '../video/timeline';
import { SmsAlertAction } from './SmsAlertAction';

interface OrderHistoryPanelProps {
  orders: CampusOrder[];
  customListings: MarketplaceItem[];
  studentProfile: StudentRegistration | null;
  latestOrderId?: string | null;
  onToggleOrderPickedUp: (orderId: string) => void;
  onToggleOrderReturned: (orderId: string) => void;
  onUpdateOrderReturn?: (
    orderId: string,
    next: { returnByDate: string; returnTime?: string; returnNote?: string },
  ) => { ok: true } | { ok: false; error: string };
  onDownloadReceipt: (order: CampusOrder) => void;
  onRemoveListing: (listingId: string) => void;
  onOpenSellPanel: () => void;
  onClose: () => void;
}

export function OrderHistoryPanel({
  orders,
  customListings,
  studentProfile: _studentProfile,
  latestOrderId,
  onToggleOrderPickedUp,
  onToggleOrderReturned,
  onUpdateOrderReturn,
  onDownloadReceipt,
  onRemoveListing,
  onOpenSellPanel,
  onClose,
}: OrderHistoryPanelProps) {
  const [activeTab, setActiveTab] = useState<'purchases' | 'sales'>('purchases');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [copiedPin, setCopiedPin] = useState<string | null>(null);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [editReturnDate, setEditReturnDate] = useState('');
  const [editReturnTime, setEditReturnTime] = useState('');
  const [editReturnNote, setEditReturnNote] = useState('');
  const [editReturnError, setEditReturnError] = useState<string | null>(null);

  const todayIso = getIsoDateDaysFromNow(0);

  const stats = useMemo(
    () => calculateOrderHistoryStats(orders, customListings),
    [orders, customListings],
  );

  const returnedCount = useMemo(
    () => orders.filter((order) => order.status === 'Returned').length,
    [orders],
  );
  const openReturnCount = orders.length - returnedCount;

  const nextReturnOrder = useMemo(() => getNextUpcomingReturnOrder(orders), [orders]);
  const nextReturnCountdown = nextReturnOrder
    ? getReturnDateCountdown(nextReturnOrder.returnByDate, todayIso)
    : null;

  const filteredPurchases = useMemo(
    () => filterOrdersForHistory(orders, searchQuery, statusFilter),
    [orders, searchQuery, statusFilter],
  );

  const filteredSales = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customListings.filter((item) => {
      const saleStatus = getListingSaleStatus(item, orders);
      const matchedStatus = saleStatus.matchedOrder?.status;
      if (statusFilter !== 'All') {
        if (statusFilter === 'Returned' && matchedStatus !== 'Returned') return false;
        if (statusFilter === 'Picked Up' && matchedStatus !== 'Picked Up') return false;
        if (statusFilter === 'Confirmed' && saleStatus.status !== 'Order Placed') return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.pickupSpot.toLowerCase().includes(q) ||
        Boolean(item.returnByDate && item.returnByDate.toLowerCase().includes(q)) ||
        Boolean(item.returnTime && item.returnTime.toLowerCase().includes(q)) ||
        Boolean(item.returnNote && item.returnNote.toLowerCase().includes(q)) ||
        (saleStatus.matchedOrder &&
          (saleStatus.matchedOrder.orderId.toLowerCase().includes(q) ||
            saleStatus.matchedOrder.studentName.toLowerCase().includes(q) ||
            saleStatus.matchedOrder.rollNumber.toLowerCase().includes(q)))
      );
    });
  }, [customListings, orders, searchQuery, statusFilter]);

  const handleCopyPin = async (pin: string) => {
    try {
      await navigator.clipboard.writeText(pin);
      setCopiedPin(pin);
      setTimeout(() => setCopiedPin(null), 2000);
    } catch {
      // ignore clipboard error
    }
  };

  const startEditReturn = (order: CampusOrder) => {
    setEditingOrderId(order.orderId);
    setEditReturnDate(order.returnByDate ?? todayIso);
    setEditReturnTime(order.returnTime ?? '');
    setEditReturnNote(order.returnNote ?? '');
    setEditReturnError(null);
  };

  const cancelEditReturn = () => {
    setEditingOrderId(null);
    setEditReturnError(null);
  };

  const saveEditReturn = (e: FormEvent, orderId: string) => {
    e.preventDefault();
    if (!onUpdateOrderReturn) return;
    const res = onUpdateOrderReturn(orderId, {
      returnByDate: editReturnDate,
      returnTime: editReturnTime || undefined,
      returnNote: editReturnNote || undefined,
    });
    if (!res.ok) {
      setEditReturnError(res.error);
      return;
    }
    setEditingOrderId(null);
    setEditReturnError(null);
  };

  const renderReturnEditor = (order: CampusOrder) => {
    if (editingOrderId !== order.orderId) return null;
    const sellerDeadline = getEarliestReturnDate(order.items);
    const maxDate = sellerDeadline && sellerDeadline >= todayIso ? sellerDeadline : undefined;
    return (
      <form
        noValidate
        onSubmit={(e) => saveEditReturn(e, order.orderId)}
        data-testid="history-edit-return-form"
        className="mt-3 p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold text-amber-950">
            Update Return Date for #{order.orderId}
          </p>
          {maxDate && (
            <span className="text-[11px] text-amber-800">
              Max: {formatReturnDateLabel(maxDate)}
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label
              htmlFor={`edit-return-date-${order.orderId}`}
              className="block text-[11px] font-semibold text-amber-950 mb-1"
            >
              Return By Date *
            </label>
            <input
              id={`edit-return-date-${order.orderId}`}
              data-testid="history-edit-return-date"
              type="date"
              min={todayIso}
              max={maxDate}
              value={editReturnDate}
              onChange={(e) => {
                setEditReturnDate(e.target.value);
                setEditReturnError(null);
              }}
              className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
            />
          </div>
          <div>
            <label
              htmlFor={`edit-return-time-${order.orderId}`}
              className="block text-[11px] font-semibold text-amber-950 mb-1"
            >
              Return Time
            </label>
            <select
              id={`edit-return-time-${order.orderId}`}
              data-testid="history-edit-return-time"
              value={editReturnTime}
              onChange={(e) => setEditReturnTime(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
            >
              <option value="">Any time</option>
              {RETURN_TIME_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor={`edit-return-note-${order.orderId}`}
              className="block text-[11px] font-semibold text-amber-950 mb-1"
            >
              Return Note
            </label>
            <input
              id={`edit-return-note-${order.orderId}`}
              data-testid="history-edit-return-note"
              type="text"
              maxLength={120}
              value={editReturnNote}
              onChange={(e) => setEditReturnNote(e.target.value)}
              placeholder="e.g. At Block 4"
              className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
            />
          </div>
        </div>
        {editReturnError && (
          <p
            role="alert"
            className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5"
          >
            {editReturnError}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            data-testid="history-save-return-btn"
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Save Date
          </button>
          <button
            type="button"
            onClick={cancelEditReturn}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </form>
    );
  };

  return (
    <div
      data-testid="order-history-panel"
      className="mb-8 bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-sm"
    >
      {/* Header Band */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800">
              <Clock className="w-4 h-4" />
            </span>
            <h3 className="font-display font-bold text-lg text-slate-900">
              Order History &amp; My Listings
            </h3>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Track confirmed sale and rental orders, your active listings, return dates, and pickup
            PINs across VEMU Institute of Technology.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close Order History panel"
          className="self-end sm:self-auto w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* KPI Dashboard Cards Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 py-5 border-b border-slate-100">
        <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-xl p-3.5 space-y-1">
          <p className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wider flex items-center gap-1.5">
            <ShoppingBag className="w-3.5 h-3.5" />
            My Orders
          </p>
          <p className="font-display font-bold text-xl text-emerald-950 tabular-nums">
            {stats.totalPurchases} {stats.totalPurchases === 1 ? 'Order' : 'Orders'}
          </p>
          <p className="text-xs font-mono text-emerald-700 tabular-nums">
            ₹{stats.totalSpentInr.toLocaleString('en-IN')} total
          </p>
        </div>

        <div className="bg-sky-50/70 border border-sky-200/80 rounded-xl p-3.5 space-y-1">
          <p className="text-[11px] font-semibold text-sky-800 uppercase tracking-wider flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5" />
            Items Listed
          </p>
          <p className="font-display font-bold text-xl text-sky-950 tabular-nums">
            {stats.totalListings} Listed
          </p>
          <p className="text-xs font-mono text-sky-700 tabular-nums">
            ₹{stats.totalSalesValueInr.toLocaleString('en-IN')} listed value
          </p>
        </div>

        <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3.5 space-y-1">
          <p className="text-[11px] font-semibold text-amber-800 uppercase tracking-wider flex items-center gap-1.5">
            <PackageCheck className="w-3.5 h-3.5" />
            Active / Out
          </p>
          <p className="font-display font-bold text-xl text-amber-950 tabular-nums">
            {openReturnCount} Active
          </p>
          <p
            className={`text-xs ${
              nextReturnCountdown?.status === 'overdue' ? 'text-rose-700 font-semibold' : 'text-amber-700'
            }`}
          >
            {nextReturnOrder && nextReturnCountdown
              ? `Next: ${formatReturnDateLabel(nextReturnOrder.returnByDate)} (${nextReturnCountdown.shortLabel})`
              : 'Awaiting pickup or return'}
          </p>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1">
          <p className="text-[11px] font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <RotateCcw className="w-3.5 h-3.5 text-emerald-600" />
            Returned Items
          </p>
          <p className="font-display font-bold text-xl text-slate-900 tabular-nums">
            {returnedCount} Returned
          </p>
          <p className="text-xs text-slate-500">Confirmed back to seller</p>
        </div>
      </div>

      {/* Tabs & Filter Controls Bar */}
      <div className="pt-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Main Tabs */}
          <div
            className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl max-w-full overflow-x-auto"
            role="tablist"
            aria-label="Order history view selection"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'purchases'}
              onClick={() => setActiveTab('purchases')}
              data-testid="history-tab-purchases"
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'purchases'
                  ? 'bg-white text-emerald-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5 text-emerald-600" />
              <span>My Orders ({orders.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'sales'}
              onClick={() => setActiveTab('sales')}
              data-testid="history-tab-sales"
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'sales'
                  ? 'bg-white text-emerald-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Tag className="w-3.5 h-3.5 text-sky-600" />
              <span>My Listings ({customListings.length})</span>
            </button>
          </div>

          {/* Quick Sell / Rent Action */}
          <button
            type="button"
            onClick={onOpenSellPanel}
            data-testid="history-sell-item-btn"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-semibold transition-colors cursor-pointer w-fit"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Sell / Rent Item</span>
          </button>
        </div>

        {/* Search & Status Filter Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200/80 rounded-xl p-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'purchases'
                  ? 'Search by Order ID, item, return date, or block...'
                  : 'Search by item title, category, return date, or buyer...'
              }
              aria-label="Search order history"
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono"
            />
          </div>

          <div
            className="flex items-center gap-1 overflow-x-auto max-w-full text-xs"
            role="group"
            aria-label="Filter orders by status"
          >
            {(
              [
                { value: 'All', label: 'All' },
                { value: 'Confirmed', label: 'Confirmed' },
                { value: 'Picked Up', label: 'Picked Up' },
                { value: 'Returned', label: 'Returned' },
              ] as const
            ).map((st) => (
              <button
                key={st.value}
                type="button"
                onClick={() => setStatusFilter(st.value)}
                data-testid={`history-filter-${st.value.toLowerCase().replace(/\s+/g, '-')}`}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === st.value
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-400'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content View: My Orders */}
      {activeTab === 'purchases' && (
        <div className="mt-5 space-y-4" data-testid="history-purchases-container">
          {filteredPurchases.length === 0 ? (
            <div className="py-12 text-center bg-slate-50/50 border border-dashed border-slate-200 rounded-xl p-6">
              <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="font-display font-bold text-slate-800 text-sm">No Orders Yet</p>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                {orders.length === 0
                  ? 'You have not placed any orders yet. Select Add to Cart on any item listed for sale below.'
                  : 'No orders match your current search and status filter.'}
              </p>
            </div>
          ) : (
            filteredPurchases.map((order) => {
              const isReturned = order.status === 'Returned';
              const isPickedUp = order.status === 'Picked Up' || isReturned;
              const isRecent = order.orderId === latestOrderId;
              const returnLabel = formatReturnDateLabel(
                order.returnByDate,
                order.returnNote,
                order.returnTime,
              );
              const returnCountdown = !isReturned
                ? getReturnDateCountdown(order.returnByDate, todayIso)
                : null;

              return (
                <div
                  key={order.orderId}
                  data-testid="history-purchase-card"
                  className={`p-4 sm:p-5 rounded-xl border space-y-4 transition-all ${
                    isRecent
                      ? 'bg-emerald-50/60 border-emerald-400 shadow-sm'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {/* Top Line: Order ID, Date, Status, Price */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <ShoppingBag className="w-4 h-4 text-emerald-700" />
                      <span className="font-mono font-bold text-sm text-slate-900">
                        Order #{order.orderId}
                      </span>
                      {isRecent && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-600 text-white">
                          Latest Order
                        </span>
                      )}
                      <span className="text-xs text-slate-500">
                        ·{' '}
                        {new Date(order.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                          isReturned
                            ? 'bg-emerald-100 text-emerald-800'
                            : isPickedUp
                              ? 'bg-sky-100 text-sky-900'
                              : order.status === 'Ready for Pickup'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-blue-100 text-blue-900'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{order.status}</span>
                      </span>
                      <span className="font-mono text-sm font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        ₹{order.totalInr.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  {/* 4-Step Progress Tracking Pipeline */}
                  <div className="bg-slate-50/80 rounded-xl p-3 border border-slate-100">
                    <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2">
                      Order &amp; Return Pipeline
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-[11px]">
                      <div className="space-y-1">
                        <div className="h-1.5 w-full bg-emerald-600 rounded-full" />
                        <span className="font-bold text-emerald-800">1. Confirmed</span>
                      </div>
                      <div className="space-y-1">
                        <div className="h-1.5 w-full bg-emerald-600 rounded-full" />
                        <span className="font-bold text-emerald-800">2. Seller Notified</span>
                      </div>
                      <div className="space-y-1">
                        <div
                          className={`h-1.5 w-full rounded-full ${
                            isPickedUp ? 'bg-emerald-600' : 'bg-slate-200'
                          }`}
                        />
                        <span
                          className={`font-semibold ${
                            isPickedUp ? 'text-emerald-800' : 'text-slate-400'
                          }`}
                        >
                          3. Picked Up
                        </span>
                      </div>
                      <div className="space-y-1">
                        <div
                          className={`h-1.5 w-full rounded-full ${
                            isReturned ? 'bg-emerald-600' : 'bg-slate-200'
                          }`}
                        />
                        <span
                          className={`font-semibold ${
                            isReturned ? 'text-emerald-800' : 'text-slate-400'
                          }`}
                        >
                          4. Returned
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Order Details & Items Breakdown */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    {/* Items */}
                    <div className="space-y-2">
                      <p className="font-semibold text-slate-700">
                        Ordered Items ({order.items.length}):
                      </p>
                      <div className="space-y-2">
                        {order.items.map((item, idx) => (
                          <div
                            key={`${order.orderId}-item-${idx}`}
                            className="p-2.5 rounded-lg border border-slate-100 bg-slate-50 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-slate-900 truncate">{item.title}</p>
                              <p className="text-[11px] text-slate-500">
                                {item.category} · {getListingModeBadgeLabel(item.mode)} ·{' '}
                                {item.mode === 'Rent' ? 'Owner' : 'Seller'}: {item.seller}
                              </p>
                              {item.mode === 'Rent' && item.depositInr && item.depositInr > 0 && (
                                <p className="text-[11px] text-sky-700 font-medium">
                                  + ₹{item.depositInr} refundable deposit
                                </p>
                              )}
                            </div>
                            <span
                              className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                                item.mode === 'Rent' ? 'text-sky-700' : 'text-slate-900'
                              }`}
                            >
                              {formatListingPriceLabel(item)}
                            </span>
                          </div>
                        ))}
                      </div>
                      {order.depositTotalInr && order.depositTotalInr > 0 && (
                        <p className="text-[11px] text-sky-800 bg-sky-50 border border-sky-200 rounded-lg px-2.5 py-1.5 font-medium">
                          Order total includes ₹{order.depositTotalInr} refundable security deposit.
                        </p>
                      )}
                      {returnLabel && (
                        <div
                          data-testid="history-order-return-badge"
                          className={`p-2.5 rounded-lg border flex items-start justify-between gap-2 ${
                            isReturned
                              ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                              : returnCountdown?.status === 'overdue'
                                ? 'border-rose-300 bg-rose-50 text-rose-950'
                                : 'border-amber-200 bg-amber-50/80 text-amber-950'
                          }`}
                        >
                          <div className="flex items-start gap-2 min-w-0">
                            <CalendarClock
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                isReturned
                                  ? 'text-emerald-700'
                                  : returnCountdown?.status === 'overdue'
                                    ? 'text-rose-700'
                                    : 'text-amber-700'
                              }`}
                            />
                            <div className="break-words">
                              <span className="font-semibold">
                                {isReturned ? 'Returned · Due was: ' : 'Return by: '}
                              </span>
                              <span>{returnLabel}</span>
                            </div>
                          </div>
                          {returnCountdown && (
                            <span
                              className={`shrink-0 px-1.5 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap ${
                                returnCountdown.status === 'overdue'
                                  ? 'bg-rose-200/80 text-rose-950'
                                  : returnCountdown.status === 'today' ||
                                      returnCountdown.status === 'tomorrow'
                                    ? 'bg-amber-200/80 text-amber-950'
                                    : 'bg-white text-emerald-800 border border-emerald-200'
                              }`}
                            >
                              {returnCountdown.label}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Pickup Info & Handover PIN */}
                    <div className="space-y-3">
                      <div className="p-3 rounded-lg border border-slate-200 bg-white space-y-1.5">
                        <div className="flex items-center gap-1.5 text-slate-700">
                          <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="font-semibold">{order.pickupSpot}</span>
                        </div>
                        <p className="text-[11px] text-slate-500 pl-5">{order.timeSlot}</p>
                        <p className="text-[11px] text-slate-500 pl-5">
                          Payment:{' '}
                          <span className="font-semibold text-slate-700">
                            {order.paymentMethod}
                          </span>
                        </p>
                      </div>

                      {order.pickupPin && (
                        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-300 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <KeyRound className="w-4 h-4 text-emerald-700 shrink-0" />
                            <div>
                              <p className="text-[10px] uppercase font-bold text-emerald-900 tracking-wider">
                                Handover Verification PIN
                              </p>
                              <p className="font-mono font-extrabold text-base text-emerald-950 tracking-widest">
                                {order.pickupPin}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyPin(order.pickupPin!)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-emerald-300 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer"
                          >
                            {copiedPin === order.pickupPin ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copy PIN</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Seller Communications Bar */}
                  {order.items.some((i) => i.sellerPhone) && (
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-slate-600">Contact Seller:</span>
                      {order.items
                        .filter((i) => i.sellerPhone)
                        .map((item, iIdx) => (
                          <div key={iIdx} className="flex flex-wrap items-center gap-2">
                            <a
                              href={buildTelUri(item.sellerPhone!)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-sky-50 text-sky-800 border border-sky-200 text-xs font-semibold hover:bg-sky-100 transition-colors"
                            >
                              <Phone className="w-3 h-3" />
                              <span>Call +91 {item.sellerPhone}</span>
                            </a>
                            <a
                              href={buildWhatsAppUri(
                                item.sellerPhone!,
                                `Hello ${item.seller}, regarding order #${order.orderId} (₹${item.priceInr}) for "${item.title}" at ${order.pickupSpot}.${returnLabel ? ` Return by: ${returnLabel}.` : ''}`,
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold hover:bg-emerald-100 transition-colors"
                            >
                              <MessageSquare className="w-3 h-3 text-emerald-600" />
                              <span>WhatsApp</span>
                            </a>
                            <a
                              href={buildSmsUri(
                                item.sellerPhone!,
                                `CampusMart VEMU Order #${order.orderId}: Pickup for "${item.title}" at ${order.pickupSpot} (${order.timeSlot}).${returnLabel ? ` Return by: ${returnLabel}.` : ''}`,
                              )}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 text-slate-800 border border-slate-200 text-xs font-semibold hover:bg-slate-200 transition-colors"
                            >
                              <MessageSquare className="w-3 h-3" />
                              <span>SMS</span>
                            </a>
                          </div>
                        ))}
                    </div>
                  )}

                  {/* Actions & Utilities Bar */}
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleOrderPickedUp(order.orderId)}
                        data-testid="history-toggle-pickedup-btn"
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                          isPickedUp && !isReturned
                            ? 'bg-sky-600 text-white border-sky-600'
                            : 'bg-white text-slate-700 border-slate-300 hover:border-emerald-600'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isPickedUp ? 'Picked Up ✓' : 'Mark as Picked Up'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleOrderReturned(order.orderId)}
                        data-testid="history-toggle-returned-btn"
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                          isReturned
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-amber-900 border-amber-300 hover:bg-amber-50'
                        }`}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{isReturned ? 'Returned ✓' : 'Mark as Returned'}</span>
                      </button>

                      {!isReturned && onUpdateOrderReturn && (
                        <button
                          type="button"
                          onClick={() => startEditReturn(order)}
                          data-testid="history-edit-return-btn"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50/60 text-amber-900 hover:bg-amber-100 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Change Date</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onDownloadReceipt(order)}
                        data-testid="history-receipt-btn"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:border-emerald-600 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-slate-500" />
                        <span>Receipt PNG</span>
                      </button>
                    </div>

                    {order.phoneNumber && (
                      <div className="shrink-0">
                        <SmsAlertAction
                          phoneNumber={order.phoneNumber}
                          message={buildOrderSmsMessage(order)}
                          buttonLabel="SMS Summary"
                        />
                      </div>
                    )}
                  </div>
                  {!isReturned && renderReturnEditor(order)}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Content View: My Sales Listings */}
      {activeTab === 'sales' && (
        <div className="mt-5 space-y-4" data-testid="history-sales-container">
          {filteredSales.length === 0 ? (
            <div className="py-12 text-center bg-slate-50/50 border border-dashed border-slate-200 rounded-xl p-6">
              <Tag className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="font-display font-bold text-slate-800 text-sm">
                No Listings Found
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                {customListings.length === 0
                  ? 'You have not listed any campus items for sale or rent yet. Tap "Sell / Rent Item" above to post engineering books, drawing tools, calculators, or aprons.'
                  : 'No listings match your search criteria.'}
              </p>
              <button
                type="button"
                onClick={onOpenSellPanel}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Post Your First Item</span>
              </button>
            </div>
          ) : (
            filteredSales.map((listing) => {
              const saleStatus = getListingSaleStatus(listing, orders);
              const buyerOrder = saleStatus.matchedOrder;
              const isReturned = buyerOrder?.status === 'Returned';
              const isHandedOver = saleStatus.status === 'Handover Complete';
              const isOrderPlaced = saleStatus.status === 'Order Placed';
              const listingReturnLabel = formatReturnDateLabel(
                listing.returnByDate,
                listing.returnNote,
                listing.returnTime,
              );
              const buyerReturnLabel = buyerOrder
                ? formatReturnDateLabel(
                    buyerOrder.returnByDate,
                    buyerOrder.returnNote,
                    buyerOrder.returnTime,
                  )
                : '';
              const buyerReturnCountdown =
                buyerOrder && !isReturned
                  ? getReturnDateCountdown(buyerOrder.returnByDate, todayIso)
                  : null;

              return (
                <div
                  key={listing.id}
                  data-testid="history-sale-card"
                  className="p-4 sm:p-5 rounded-xl border border-slate-200 bg-white hover:border-slate-300 space-y-4 transition-all"
                >
                  {/* Top Line: Title, Status, Price */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Tag className="w-4 h-4 text-emerald-600 shrink-0" />
                        <h4 className="font-display font-bold text-base text-slate-900 truncate">
                          {listing.title}
                        </h4>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {listing.category} · {listing.condition} ·{' '}
                        {getListingModeBadgeLabel(listing.mode)}
                        {listing.mode === 'Rent' && listing.depositInr
                          ? ` · ₹${listing.depositInr} deposit`
                          : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                          isReturned
                            ? 'bg-emerald-100 text-emerald-800'
                            : isHandedOver
                              ? 'bg-sky-100 text-sky-900'
                              : isOrderPlaced
                                ? 'bg-amber-100 text-amber-900'
                                : listing.mode === 'Rent'
                                  ? 'bg-sky-50 text-sky-800 border border-sky-200'
                                  : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        <BadgeCheck className="w-3.5 h-3.5" />
                        <span>
                          {isReturned
                            ? 'Returned'
                            : isHandedOver
                              ? 'Picked Up'
                              : isOrderPlaced
                                ? 'Order Placed'
                                : getListingModeBadgeLabel(listing.mode)}
                        </span>
                      </span>
                      <span
                        className={`font-mono text-sm font-bold tabular-nums whitespace-nowrap ${
                          listing.mode === 'Rent' ? 'text-sky-700' : 'text-slate-900'
                        }`}
                      >
                        {formatListingPriceLabel(listing)}
                      </span>
                    </div>
                  </div>

                  {/* Middle Section: Location, Return Date, and Buyer Details */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="space-y-1.5 p-3 rounded-lg bg-slate-50 border border-slate-100">
                      <div className="flex items-center gap-1 text-slate-700">
                        <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="font-semibold">Pickup Location:</span>
                        <span>{listing.pickupSpot}</span>
                      </div>
                      {listingReturnLabel && (
                        <p className="text-amber-900 pl-4 font-medium">
                          Return by: <span className="font-semibold">{listingReturnLabel}</span>
                        </p>
                      )}
                      {listing.sellerPhone && (
                        <p className="text-slate-500 pl-4">
                          Phone: <span className="font-mono font-semibold">+91 {listing.sellerPhone}</span>
                        </p>
                      )}
                      {listing.sellerUpiNumber && (
                        <p className="text-slate-500 pl-4">
                          UPI: <span className="font-mono font-semibold">{listing.sellerUpiNumber}</span>
                        </p>
                      )}
                    </div>

                    {buyerOrder ? (
                      <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                        <p className="font-bold text-emerald-950 flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-emerald-700" />
                          <span>
                            Buyer: {buyerOrder.studentName} ({buyerOrder.rollNumber})
                          </span>
                        </p>
                        {buyerReturnLabel && (
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                            <span
                              className={
                                buyerReturnCountdown?.status === 'overdue'
                                  ? 'text-rose-900'
                                  : 'text-amber-950'
                              }
                            >
                              {isReturned ? 'Returned · Due was: ' : 'Returning by: '}
                              <span className="font-semibold">{buyerReturnLabel}</span>
                            </span>
                            {buyerReturnCountdown && (
                              <span
                                className={`px-1.5 py-0.5 rounded font-semibold ${
                                  buyerReturnCountdown.status === 'overdue'
                                    ? 'bg-rose-200/80 text-rose-950'
                                    : buyerReturnCountdown.status === 'today' ||
                                        buyerReturnCountdown.status === 'tomorrow'
                                      ? 'bg-amber-200/80 text-amber-950'
                                      : 'bg-white text-emerald-800 border border-emerald-200'
                                }`}
                              >
                                {buyerReturnCountdown.label}
                              </span>
                            )}
                          </div>
                        )}
                        <p className="text-slate-600 text-[11px]">
                          Time Window:{' '}
                          <span className="font-semibold text-slate-800">{buyerOrder.timeSlot}</span>
                        </p>
                        {buyerOrder.pickupPin && (
                          <p className="text-slate-600 text-[11px] font-mono">
                            Buyer Pickup PIN:{' '}
                            <span className="font-bold text-emerald-900 bg-white px-1.5 py-0.5 rounded border border-emerald-200">
                              {buyerOrder.pickupPin}
                            </span>
                          </p>
                        )}
                        <div className="pt-2 flex flex-wrap items-center gap-2">
                          {buyerOrder.phoneNumber && (
                            <>
                              <a
                                href={buildTelUri(buyerOrder.phoneNumber)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-100 text-sky-800 hover:bg-sky-200 text-[11px] font-semibold transition-colors"
                              >
                                <Phone className="w-3 h-3" />
                                <span>Call Buyer</span>
                              </a>
                              <a
                                href={buildWhatsAppUri(
                                  buyerOrder.phoneNumber,
                                  `Hello ${buyerOrder.studentName}, I have order #${buyerOrder.orderId} for "${listing.title}" ready at ${buyerOrder.pickupSpot}.${buyerReturnLabel ? ` Return by: ${buyerReturnLabel}.` : ''}`,
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-100 text-emerald-900 hover:bg-emerald-200 text-[11px] font-semibold transition-colors"
                              >
                                <MessageSquare className="w-3 h-3 text-emerald-700" />
                                <span>WhatsApp Buyer</span>
                              </a>
                            </>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between gap-3">
                        <div className="text-slate-600">
                          <p className="font-semibold text-slate-800">Available to VEMU Students</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Listed live {listing.mode === 'Rent' ? 'for rent' : 'for sale'}. Waiting
                            for a student order.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveListing(listing.id)}
                          data-testid="history-remove-listing-btn"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-rose-700 hover:bg-rose-50 border border-rose-200 text-[11px] font-semibold transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Remove</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Seller Action Bar */}
                  {buyerOrder && (
                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs text-slate-500">
                        Payment:{' '}
                        <span className="font-semibold text-slate-700">
                          {buyerOrder.paymentMethod}
                        </span>
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleOrderPickedUp(buyerOrder.orderId)}
                          data-testid="history-seller-handover-btn"
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                            isHandedOver && !isReturned
                              ? 'bg-sky-600 text-white border-sky-600'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isHandedOver ? 'Picked Up ✓' : 'Confirm Pickup'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleOrderReturned(buyerOrder.orderId)}
                          data-testid="history-seller-returned-btn"
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                            isReturned
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                          }`}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{isReturned ? 'Returned ✓' : 'Confirm Returned'}</span>
                        </button>
                        {!isReturned && onUpdateOrderReturn && (
                          <button
                            type="button"
                            onClick={() => startEditReturn(buyerOrder)}
                            data-testid="history-edit-return-btn"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-amber-900 hover:bg-amber-50 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Change Date</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                  {buyerOrder && !isReturned && renderReturnEditor(buyerOrder)}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
