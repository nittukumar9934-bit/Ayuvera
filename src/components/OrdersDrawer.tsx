import { type User } from 'firebase/auth';
import { ChevronDown, ChevronUp, LayoutDashboard, LogOut, Package, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatInr } from '../data/products';
import { signInWithGoogle, signOutAccount } from '../lib/firebase';
import {
  cancelConfirmedOrder,
  checkIsAdmin,
  fetchOrderItems,
  fetchUserOrders,
} from '../lib/storeService';
import { OrderItemRecord, OrderRecord } from '../types/store';

interface OrdersDrawerProps {
  open: boolean;
  user: User | null;
  ordersRefreshKey: number;
  onClose: () => void;
  onOpenAdmin?: () => void;
}

const STATUS_LABEL: Record<OrderRecord['orderStatus'], string> = {
  confirmed: 'Confirmed · COD Pending',
  preparing: 'Preparing Dispatch',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export function OrdersDrawer({
  open,
  user,
  ordersRefreshKey,
  onClose,
  onOpenAdmin,
}: OrdersDrawerProps) {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [itemsByOrder, setItemsByOrder] = useState<Record<string, OrderItemRecord[]>>({});
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [canAccessAdmin, setCanAccessAdmin] = useState(false);

  const uid = user?.uid;

  useEffect(() => {
    if (!open || !user) {
      setCanAccessAdmin(false);
      return;
    }
    let active = true;
    checkIsAdmin(user)
      .then((ok) => {
        if (active) setCanAccessAdmin(ok);
      })
      .catch(() => {
        if (active) setCanAccessAdmin(false);
      });
    return () => {
      active = false;
    };
  }, [open, user]);

  useEffect(() => {
    if (!open || !uid) {
      if (!uid) setOrders([]);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    fetchUserOrders(uid)
      .then((rows) => {
        if (active) setOrders(rows);
      })
      .catch(() => {
        if (active) setError('Could not load your orders right now. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, uid, ordersRefreshKey]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleToggleOrder = async (orderId: string) => {
    if (expandedId === orderId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(orderId);
    if (!itemsByOrder[orderId] && uid) {
      try {
        const items = await fetchOrderItems(orderId, uid);
        setItemsByOrder((prev) => ({ ...prev, [orderId]: items }));
      } catch {
        // Leave empty if fetch fails
      }
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    setCancellingId(orderId);
    try {
      await cancelConfirmedOrder(orderId);
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? { ...o, orderStatus: 'cancelled', paymentStatus: 'cancelled' }
            : o
        )
      );
      setConfirmCancelId(null);
    } catch {
      setError('Could not cancel this order. Orders already shipped cannot be cancelled.');
    } finally {
      setCancellingId(null);
    }
  };

  const handleSignIn = async () => {
    setSigningIn(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch {
      setError('Google Sign-In was cancelled or blocked. Please try again.');
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-label="My orders"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-md bg-[#FAF9F6] h-full flex flex-col border-l border-[#E2DFD6] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-[#E2DFD6] flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-medium text-[#1A211D]">
              Your Orders
            </h2>
            {user && (
              <p className="text-xs text-[#56605A] truncate max-w-[260px]">{user.email}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close orders panel"
            className="w-10 h-10 flex items-center justify-center text-[#1A211D] hover:bg-[#F2F0EA] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {error && (
            <div className="mb-4 bg-[#FDF3F3] border border-[#E8C5C5] px-4 py-3 text-xs text-[#7F1D1D]">
              {error}
            </div>
          )}

          {!user ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <Package className="w-9 h-9 text-[#56605A]/50 mb-4" strokeWidth={1.4} />
              <h3 className="font-display text-2xl text-[#1A211D] mb-2">
                Track your COD orders
              </h3>
              <p className="text-sm text-[#56605A] max-w-xs mb-6 leading-relaxed">
                Sign in with the Google account you used at checkout to view or manage your orders.
              </p>
              <button
                type="button"
                disabled={signingIn}
                onClick={handleSignIn}
                className="px-6 py-2.5 text-sm font-medium bg-[#1B3B2F] text-[#FAF9F6] hover:bg-[#142D24] transition-colors disabled:opacity-60 cursor-pointer"
              >
                {signingIn ? 'Signing in…' : 'Sign in with Google'}
              </button>
            </div>
          ) : loading ? (
            <div className="py-12 text-center text-sm text-[#56605A]">
              Loading your order history…
            </div>
          ) : orders.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <Package className="w-9 h-9 text-[#56605A]/50 mb-4" strokeWidth={1.4} />
              <h3 className="font-display text-2xl text-[#1A211D] mb-2">
                No orders yet
              </h3>
              <p className="text-sm text-[#56605A] max-w-xs mb-6">
                Any Cash on Delivery order placed with {user.email} will appear here immediately.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 text-sm font-medium bg-[#1B3B2F] text-[#FAF9F6] hover:bg-[#142D24] transition-colors cursor-pointer"
              >
                Explore Products
              </button>
            </div>
          ) : (
            <ul className="space-y-4">
              {orders.map((order) => {
                const expanded = expandedId === order.id;
                const items = itemsByOrder[order.id] || [];
                const orderDate = new Date(order.createdAtIso).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                });

                return (
                  <li key={order.id} className="bg-white border border-[#E2DFD6]">
                    <button
                      type="button"
                      onClick={() => handleToggleOrder(order.id)}
                      className="w-full p-4 text-left flex items-start justify-between gap-3 cursor-pointer hover:bg-[#FAF9F6]/60 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs text-[#56605A] mb-1">
                          <span className="font-mono text-[#1A211D]">{order.orderNumber}</span>
                          <span aria-hidden="true">·</span>
                          <span>{orderDate}</span>
                        </div>
                        <p className="text-sm font-medium text-[#1A211D] truncate">
                          {order.summaryTitle}
                        </p>
                        <div className="flex items-center gap-2 text-xs mt-1.5">
                          <span
                            className={`font-medium ${
                              order.orderStatus === 'cancelled'
                                ? 'text-[#7F1D1D]'
                                : 'text-[#1B3B2F]'
                            }`}
                          >
                            {STATUS_LABEL[order.orderStatus]}
                          </span>
                          <span aria-hidden="true" className="text-[#56605A]">·</span>
                          <span className="tabular-nums font-medium text-[#1A211D]">
                            {formatInr(order.totalInr)}
                          </span>
                        </div>
                      </div>
                      {expanded ? (
                        <ChevronUp className="w-4 h-4 text-[#56605A] shrink-0 mt-1" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#56605A] shrink-0 mt-1" />
                      )}
                    </button>

                    {expanded && (
                      <div className="px-4 pb-4 pt-3 border-t border-[#E2DFD6] space-y-3 text-xs">
                        {items.length > 0 && (
                          <ul className="space-y-2 pb-3 border-b border-[#E2DFD6]">
                            {items.map((item) => (
                              <li key={item.id} className="flex justify-between gap-3">
                                <span className="text-[#1A211D]">
                                  {item.productName} ({item.variantLabel}) × {item.quantity}
                                </span>
                                <span className="tabular-nums text-[#56605A] shrink-0">
                                  {formatInr(item.lineTotalInr)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}

                        <div className="text-[#56605A] leading-relaxed">
                          <span className="block font-medium text-[#1A211D] mb-0.5">
                            Delivering to {order.customerName}
                          </span>
                          {order.addressLine1}
                          {order.addressLine2 ? `, ${order.addressLine2}` : ''}, {order.city},{' '}
                          {order.state} - {order.postalCode}
                          <div className="mt-1 tabular-nums">Phone: {order.phone}</div>
                        </div>

                        {order.orderStatus === 'confirmed' && (
                          <div className="pt-2 border-t border-[#E2DFD6]">
                            {confirmCancelId === order.id ? (
                              <div className="flex items-center justify-between gap-3">
                                <span className="text-[#7F1D1D]">Cancel this COD order?</span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={cancellingId === order.id}
                                    onClick={() => handleCancelOrder(order.id)}
                                    className="px-3 py-1.5 bg-[#7F1D1D] text-white font-medium hover:bg-[#661717] disabled:opacity-60 cursor-pointer"
                                  >
                                    {cancellingId === order.id ? 'Cancelling…' : 'Confirm'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmCancelId(null)}
                                    className="px-3 py-1.5 border border-[#E2DFD6] text-[#1A211D] hover:bg-[#F2F0EA] cursor-pointer"
                                  >
                                    Keep
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(order.id)}
                                className="text-[#7F1D1D] hover:underline font-medium cursor-pointer"
                              >
                                Cancel Order
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {user && (
          <div className="px-6 py-4 border-t border-[#E2DFD6] bg-white space-y-2">
            {onOpenAdmin && canAccessAdmin && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdmin();
                }}
                className="w-full inline-flex items-center justify-center gap-2 h-10 bg-[#1B3B2F] text-[#FAF9F6] text-xs font-medium hover:bg-[#142D24] transition-colors cursor-pointer"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Open Admin Dashboard</span>
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                await signOutAccount();
                setOrders([]);
              }}
              className="w-full inline-flex items-center justify-center gap-2 h-10 border border-[#E2DFD6] text-xs font-medium text-[#1A211D] hover:bg-[#F2F0EA] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
