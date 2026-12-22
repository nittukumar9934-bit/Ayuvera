import { type User } from 'firebase/auth';
import { Banknote, CheckCircle2, Gift, Lock, LogOut, ShieldCheck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { calculateShipping, formatInr } from '../data/products';
import { signInWithGoogle, signOutAccount } from '../lib/firebase';
import { lookupGiftCard, placeCodOrder } from '../lib/storeService';
import {
  INDIAN_STATES,
  normalizeGiftCardCode,
  SCHEMA_LIMITS,
  validateShippingAddress,
} from '../lib/validation';
import {
  CartItem,
  GiftCardRecord,
  OrderRecord,
  ShippingAddress,
  UserProfile,
} from '../types/store';

interface CheckoutModalProps {
  open: boolean;
  items: CartItem[];
  user: User | null;
  profile: UserProfile | null;
  onClose: () => void;
  onOrderPlaced: (order: OrderRecord) => void;
  onOpenOrders: () => void;
}

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

const EMPTY_ADDRESS: ShippingAddress = {
  customerName: '',
  phone: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: 'Madhya Pradesh',
  postalCode: '',
  deliveryNotes: '',
};

export function CheckoutModal({
  open,
  items,
  user,
  profile,
  onClose,
  onOrderPlaced,
  onOpenOrders,
}: CheckoutModalProps) {
  const [guestEmail, setGuestEmail] = useState('');
  const [address, setAddress] = useState<ShippingAddress>(EMPTY_ADDRESS);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof ShippingAddress, string>>>({});
  const [saveAddress, setSaveAddress] = useState(true);
  const [giftCodeInput, setGiftCodeInput] = useState('');
  const [giftBusy, setGiftBusy] = useState(false);
  const [giftError, setGiftError] = useState<string | null>(null);
  const [appliedGiftCard, setAppliedGiftCard] = useState<GiftCardRecord | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (!open) {
      setConfirmedOrder(null);
      setSubmitError(null);
      setFieldErrors({});
      setGiftError(null);
      return;
    }
    if (profile) {
      setAddress({
        customerName: profile.displayName || user?.displayName || '',
        phone: profile.phone || '',
        addressLine1: profile.addressLine1 || '',
        addressLine2: profile.addressLine2 || '',
        city: profile.city || '',
        state: profile.state || 'Madhya Pradesh',
        postalCode: profile.postalCode || '',
        deliveryNotes: '',
      });
    } else if (user) {
      setAddress((prev) => ({
        ...prev,
        customerName: prev.customerName || user.displayName || '',
      }));
    }
  }, [open, profile, user]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPriceInr * item.quantity, 0);
  const shipping = calculateShipping(subtotal);
  const grossTotal = subtotal + shipping;
  const discountInr =
    appliedGiftCard && appliedGiftCard.active && appliedGiftCard.balanceInr > 0
      ? Math.min(grossTotal, appliedGiftCard.balanceInr)
      : 0;
  const total = Math.max(0, grossTotal - discountInr);
  const isVerifiedGoogleUser = Boolean(user && user.emailVerified);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setSubmitError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const message =
        err instanceof Error && err.message.includes('popup-closed-by-user')
          ? 'Google sign-in window was closed before completing verification.'
          : 'Could not complete Google Sign-In. Please allow pop-ups and try again.';
      setSubmitError(message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleApplyGiftCard = async () => {
    setGiftError(null);
    if (!isVerifiedGoogleUser) {
      setGiftError('Sign in with Google first to apply a gift card.');
      return;
    }
    const normalized = normalizeGiftCardCode(giftCodeInput);
    if (normalized.length < SCHEMA_LIMITS.giftCardCodeMin) {
      setGiftError('Enter a valid gift card code.');
      return;
    }
    setGiftBusy(true);
    try {
      const card = await lookupGiftCard(normalized);
      if (!card || !card.active || card.balanceInr <= 0) {
        setGiftError('Gift card not found, inactive, or has zero balance.');
        setAppliedGiftCard(null);
      } else {
        setAppliedGiftCard(card);
        setGiftCodeInput(card.code);
      }
    } catch {
      setGiftError('Unable to verify that gift card right now.');
    } finally {
      setGiftBusy(false);
    }
  };

  const updateField = <K extends keyof ShippingAddress>(key: K, value: string) => {
    setAddress((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();

    const validation = validateShippingAddress(address);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      setSubmitError('Please check the highlighted delivery address fields.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const placed = await placeCodOrder({
        user,
        guestEmail: isVerifiedGoogleUser ? undefined : guestEmail,
        items,
        address,
        saveAddress: isVerifiedGoogleUser && saveAddress,
        existingProfile: profile,
        appliedGiftCard: isVerifiedGoogleUser ? appliedGiftCard : null,
      });
      setConfirmedOrder(placed);
      setAppliedGiftCard(null);
      setGiftCodeInput('');
      setGuestEmail('');
      onOrderPlaced(placed);
    } catch (err) {
      let friendly = 'Unable to place your order right now. Please try again.';
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message) as { error?: string };
          if (parsed?.error) friendly = parsed.error;
        } catch {
          friendly = err.message;
        }
      }
      setSubmitError(friendly);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="relative bg-[#FAF9F6] w-full max-w-4xl border border-[#E2DFD6] shadow-2xl my-auto max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-[#FAF9F6] px-6 py-4 border-b border-[#E2DFD6] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-[#1B3B2F]" />
            <h2 id="checkout-title" className="font-display text-2xl font-medium text-[#1A211D]">
              {confirmedOrder ? 'Order Confirmed' : 'Secure COD Checkout'}
            </h2>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close checkout"
            className="w-9 h-9 flex items-center justify-center text-[#1A211D] hover:bg-[#F2F0EA] transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {confirmedOrder ? (
          <div className="p-8 md:p-10 max-w-xl mx-auto text-center">
            <CheckCircle2 className="w-12 h-12 text-[#1B3B2F] mx-auto mb-4" strokeWidth={1.5} />
            <h3 className="font-display text-3xl text-[#1A211D] mb-2">
              Thank you, {confirmedOrder.customerName}
            </h3>
            <p className="text-sm text-[#56605A] leading-relaxed mb-6">
              {confirmedOrder.userId === 'guest'
                ? 'Your Cash on Delivery order has been confirmed. Please note your order number below and keep the exact amount ready when the courier arrives.'
                : 'Your Cash on Delivery order has been confirmed and saved to your Google account. Keep the exact amount ready when the courier arrives.'}
            </p>

            <div className="bg-white border border-[#E2DFD6] text-left p-5 space-y-3 mb-7 text-sm">
              <div className="flex justify-between gap-4 pb-3 border-b border-[#E2DFD6]">
                <span className="text-[#56605A]">Order Number</span>
                <span className="font-mono font-medium text-[#1A211D]">
                  {confirmedOrder.orderNumber}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#56605A]">Payment Mode</span>
                <span className="font-medium text-[#1B3B2F]">Cash on Delivery (Pending)</span>
              </div>
              {confirmedOrder.discountInr ? (
                <div className="flex justify-between gap-4">
                  <span className="text-[#56605A]">
                    Gift Card ({confirmedOrder.giftCardCode})
                  </span>
                  <span className="font-medium text-[#1B3B2F] tabular-nums">
                    -{formatInr(confirmedOrder.discountInr)}
                  </span>
                </div>
              ) : null}
              <div className="flex justify-between gap-4">
                <span className="text-[#56605A]">Total Payable on Delivery</span>
                <span className="font-semibold tabular-nums text-[#1A211D]">
                  {formatInr(confirmedOrder.totalInr)}
                </span>
              </div>
              {confirmedOrder.customerEmail && (
                <div className="flex justify-between gap-4">
                  <span className="text-[#56605A]">Email</span>
                  <span className="text-[#1A211D] truncate">{confirmedOrder.customerEmail}</span>
                </div>
              )}
              <div className="pt-3 border-t border-[#E2DFD6]">
                <span className="block text-xs text-[#56605A] mb-1">Shipping Address</span>
                <p className="text-[#1A211D] leading-relaxed">
                  {confirmedOrder.addressLine1}
                  {confirmedOrder.addressLine2 ? `, ${confirmedOrder.addressLine2}` : ''},{' '}
                  {confirmedOrder.city}, {confirmedOrder.state} - {confirmedOrder.postalCode}
                </p>
                <p className="text-xs text-[#56605A] mt-1 tabular-nums">
                  Phone: {confirmedOrder.phone}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              {confirmedOrder.userId !== 'guest' && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenOrders();
                  }}
                  className="px-6 py-3 text-sm font-medium bg-[#1B3B2F] text-[#FAF9F6] hover:bg-[#142D24] transition-colors cursor-pointer"
                >
                  View My Orders
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className={`px-6 py-3 text-sm font-medium transition-colors cursor-pointer ${
                  confirmedOrder.userId === 'guest'
                    ? 'bg-[#1B3B2F] text-[#FAF9F6] hover:bg-[#142D24]'
                    : 'border border-[#E2DFD6] bg-white text-[#1A211D] hover:bg-[#F2F0EA]'
                }`}
              >
                Continue Shopping
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-7 p-6 md:p-8 flex flex-col gap-7">
              {submitError && (
                <div
                  role="alert"
                  className="bg-[#FDF3F3] border border-[#E8C5C5] px-4 py-3 text-xs text-[#7F1D1D]"
                >
                  {submitError}
                </div>
              )}

              <section aria-labelledby="step-auth" className="order-last">
                <div className="flex items-center justify-between mb-2.5">
                  <h3 id="step-auth" className="text-xs font-medium text-[#56605A]">
                    Optional: Save address &amp; track orders with Google
                  </h3>
                  {isVerifiedGoogleUser && (
                    <span className="text-xs font-medium text-[#1B3B2F]">Signed in</span>
                  )}
                </div>

                {!isVerifiedGoogleUser ? (
                  <div className="bg-white border border-[#E2DFD6] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-[#56605A] leading-relaxed">
                      You can order straight away below as a guest, or sign in to auto-fill addresses and redeem gift cards.
                    </p>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={handleGoogleSignIn}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-white border border-[#1A211D]/25 text-xs font-medium text-[#1A211D] hover:bg-[#F2F0EA] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <GoogleIcon />
                      <span>{authBusy ? 'Signing in…' : 'Sign in (Optional)'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="bg-white border border-[#E2DFD6] px-4 py-3 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 bg-[#1B3B2F] text-[#FAF9F6] text-xs font-semibold flex items-center justify-center shrink-0">
                        {(user?.displayName || user?.email || 'A').charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[#1A211D] truncate">
                          {user?.displayName || 'Verified Customer'}
                        </div>
                        <div className="text-[11px] text-[#56605A] truncate">{user?.email}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => signOutAccount()}
                      className="inline-flex items-center gap-1.5 text-xs text-[#56605A] hover:text-[#1A211D] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Switch</span>
                    </button>
                  </div>
                )}
              </section>

              <form id="cod-checkout-form" onSubmit={handlePlaceOrder} className="space-y-7">
                <section aria-labelledby="step-address">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h3 id="step-address" className="text-sm font-semibold text-[#1A211D]">
                      1. Delivery Address
                    </h3>
                    <span className="text-xs text-[#56605A]">
                      No sign-in required
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="cod-name" className="block text-xs font-medium text-[#56605A] mb-1">
                        Full Name *
                      </label>
                      <input
                        id="cod-name"
                        type="text"
                        maxLength={SCHEMA_LIMITS.nameMax}
                        value={address.customerName}
                        onChange={(e) => updateField('customerName', e.target.value)}
                        placeholder="Recipient full name"
                        className="w-full h-10 px-3 text-sm bg-white border border-[#E2DFD6] text-[#1A211D]"
                      />
                      {fieldErrors.customerName && (
                        <p className="text-xs text-[#7F1D1D] mt-1">{fieldErrors.customerName}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="cod-phone" className="block text-xs font-medium text-[#56605A] mb-1">
                        Mobile Number *
                      </label>
                      <input
                        id="cod-phone"
                        type="tel"
                        maxLength={SCHEMA_LIMITS.phoneMax}
                        value={address.phone}
                        onChange={(e) => updateField('phone', e.target.value)}
                        placeholder="10-digit mobile number"
                        className="w-full h-10 px-3 text-sm bg-white border border-[#E2DFD6] text-[#1A211D] tabular-nums"
                      />
                      {fieldErrors.phone && (
                        <p className="text-xs text-[#7F1D1D] mt-1">{fieldErrors.phone}</p>
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="cod-line1" className="block text-xs font-medium text-[#56605A] mb-1">
                        House / Flat No., Building & Street *
                      </label>
                      <input
                        id="cod-line1"
                        type="text"
                        maxLength={SCHEMA_LIMITS.addressLine1Max}
                        value={address.addressLine1}
                        onChange={(e) => updateField('addressLine1', e.target.value)}
                        placeholder="e.g. 24, MG Road, Near Central Park"
                        className="w-full h-10 px-3 text-sm bg-white border border-[#E2DFD6] text-[#1A211D]"
                      />
                      {fieldErrors.addressLine1 && (
                        <p className="text-xs text-[#7F1D1D] mt-1">{fieldErrors.addressLine1}</p>
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="cod-line2" className="block text-xs font-medium text-[#56605A] mb-1">
                        Landmark / Locality (Optional)
                      </label>
                      <input
                        id="cod-line2"
                        type="text"
                        maxLength={SCHEMA_LIMITS.addressLine2Max}
                        value={address.addressLine2}
                        onChange={(e) => updateField('addressLine2', e.target.value)}
                        placeholder="Opposite Post Office"
                        className="w-full h-10 px-3 text-sm bg-white border border-[#E2DFD6] text-[#1A211D]"
                      />
                    </div>

                    <div>
                      <label htmlFor="cod-city" className="block text-xs font-medium text-[#56605A] mb-1">
                        City *
                      </label>
                      <input
                        id="cod-city"
                        type="text"
                        maxLength={SCHEMA_LIMITS.cityMax}
                        value={address.city}
                        onChange={(e) => updateField('city', e.target.value)}
                        placeholder="e.g. Indore"
                        className="w-full h-10 px-3 text-sm bg-white border border-[#E2DFD6] text-[#1A211D]"
                      />
                      {fieldErrors.city && (
                        <p className="text-xs text-[#7F1D1D] mt-1">{fieldErrors.city}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="cod-state" className="block text-xs font-medium text-[#56605A] mb-1">
                        State *
                      </label>
                      <select
                        id="cod-state"
                        value={address.state}
                        onChange={(e) => updateField('state', e.target.value)}
                        className="w-full h-10 px-3 text-sm bg-white border border-[#E2DFD6] text-[#1A211D]"
                      >
                        {INDIAN_STATES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="cod-pin" className="block text-xs font-medium text-[#56605A] mb-1">
                        PIN Code *
                      </label>
                      <input
                        id="cod-pin"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={address.postalCode}
                        onChange={(e) =>
                          updateField('postalCode', e.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        placeholder="6-digit PIN"
                        className="w-full h-10 px-3 text-sm bg-white border border-[#E2DFD6] text-[#1A211D] tabular-nums"
                      />
                      {fieldErrors.postalCode && (
                        <p className="text-xs text-[#7F1D1D] mt-1">{fieldErrors.postalCode}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="cod-notes" className="block text-xs font-medium text-[#56605A] mb-1">
                        Delivery Note (Optional)
                      </label>
                      <input
                        id="cod-notes"
                        type="text"
                        maxLength={SCHEMA_LIMITS.deliveryNotesMax}
                        value={address.deliveryNotes}
                        onChange={(e) => updateField('deliveryNotes', e.target.value)}
                        placeholder="Preferred time slot"
                        className="w-full h-10 px-3 text-sm bg-white border border-[#E2DFD6] text-[#1A211D]"
                      />
                    </div>
                  </div>

                  {!isVerifiedGoogleUser ? (
                    <div className="mt-3.5">
                      <label htmlFor="cod-email" className="block text-xs font-medium text-[#56605A] mb-1">
                        Email Address (Optional)
                      </label>
                      <input
                        id="cod-email"
                        type="email"
                        maxLength={SCHEMA_LIMITS.emailMax}
                        value={guestEmail}
                        onChange={(e) => setGuestEmail(e.target.value)}
                        placeholder="you@example.com (for dispatch updates)"
                        className="w-full h-10 px-3 text-sm bg-white border border-[#E2DFD6] text-[#1A211D]"
                      />
                    </div>
                  ) : (
                    <label className="mt-3.5 flex items-center gap-2.5 text-xs text-[#56605A] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={saveAddress}
                        onChange={(e) => setSaveAddress(e.target.checked)}
                        className="w-4 h-4 accent-[#1B3B2F]"
                      />
                      <span>Save this address to my account for future COD orders</span>
                    </label>
                  )}
                </section>

                <section aria-labelledby="step-payment">
                  <h3 id="step-payment" className="text-sm font-semibold text-[#1A211D] mb-3">
                    2. Payment Method
                  </h3>

                  <div className="bg-[#EBF0ED] border border-[#1B3B2F] p-4 flex items-start gap-3">
                    <div className="mt-0.5 w-4 h-4 rounded-full border-4 border-[#1B3B2F] bg-white shrink-0" />
                    <div>
                      <div className="flex items-center gap-2 text-sm font-semibold text-[#1A211D]">
                        <Banknote className="w-4 h-4 text-[#1B3B2F]" />
                        <span>Cash on Delivery (COD Only)</span>
                      </div>
                      <p className="text-xs text-[#56605A] leading-relaxed mt-1">
                        Pay in cash when your parcel arrives. Online card, UPI, and wallet gateways are intentionally disabled so you pay only upon delivery.
                      </p>
                    </div>
                  </div>
                </section>
              </form>
            </div>

            <aside className="lg:col-span-5 bg-white border-t lg:border-t-0 lg:border-l border-[#E2DFD6] p-6 md:p-8 flex flex-col">
              <h3 className="text-sm font-semibold text-[#1A211D] mb-4">Order Summary</h3>

              <ul className="divide-y divide-[#E2DFD6] mb-5">
                {items.map((item) => (
                  <li key={item.id} className="py-3 flex justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <div className="font-medium text-[#1A211D] truncate">
                        {item.productName}
                      </div>
                      <div className="text-xs text-[#56605A] tabular-nums">
                        {item.variantLabel} · Qty {item.quantity}
                      </div>
                    </div>
                    <div className="font-medium text-[#1A211D] tabular-nums shrink-0">
                      {formatInr(item.unitPriceInr * item.quantity)}
                    </div>
                  </li>
                ))}
              </ul>

              {/* Gift Card Redemption */}
              <div className="mb-5 pt-4 border-t border-[#E2DFD6]">
                <label className="flex items-center gap-1.5 text-xs font-medium text-[#1A211D] mb-2">
                  <Gift className="w-3.5 h-3.5 text-[#1B3B2F]" />
                  <span>Apply Gift Card Code</span>
                </label>
                {appliedGiftCard ? (
                  <div className="flex items-center justify-between gap-2 bg-[#EBF0ED] border border-[#1B3B2F]/30 px-3 py-2 text-xs">
                    <div>
                      <span className="font-mono font-medium text-[#1A211D]">
                        {appliedGiftCard.code}
                      </span>
                      <span className="text-[#1B3B2F] ml-2 tabular-nums">
                        (-{formatInr(discountInr)})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedGiftCard(null);
                        setGiftCodeInput('');
                      }}
                      className="text-[#56605A] hover:text-[#7F1D1D] cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={giftCodeInput}
                      onChange={(e) => setGiftCodeInput(e.target.value.toUpperCase())}
                      placeholder="AYV-GIFT-500"
                      maxLength={SCHEMA_LIMITS.giftCardCodeMax}
                      className="flex-1 h-9 px-2.5 font-mono text-xs bg-[#FAF9F6] border border-[#E2DFD6] uppercase"
                    />
                    <button
                      type="button"
                      disabled={giftBusy}
                      onClick={handleApplyGiftCard}
                      className="px-3.5 h-9 text-xs font-medium border border-[#1B3B2F] text-[#1B3B2F] hover:bg-[#EBF0ED] disabled:opacity-60 cursor-pointer shrink-0"
                    >
                      {giftBusy ? '…' : 'Apply'}
                    </button>
                  </div>
                )}
                {giftError && <p className="text-[11px] text-[#7F1D1D] mt-1.5">{giftError}</p>}
              </div>

              <div className="space-y-2 text-sm pt-4 border-t border-[#E2DFD6]">
                <div className="flex justify-between text-[#56605A]">
                  <span>Subtotal</span>
                  <span className="tabular-nums text-[#1A211D]">{formatInr(subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#56605A]">
                  <span>Shipping</span>
                  <span className="tabular-nums text-[#1A211D]">
                    {shipping === 0 ? 'Free' : formatInr(shipping)}
                  </span>
                </div>
                {discountInr > 0 && (
                  <div className="flex justify-between text-[#1B3B2F]">
                    <span>Gift Card Discount</span>
                    <span className="tabular-nums">-{formatInr(discountInr)}</span>
                  </div>
                )}
                <div className="flex justify-between font-semibold text-base text-[#1A211D] pt-3 border-t border-[#E2DFD6]">
                  <span>Payable on Delivery</span>
                  <span className="tabular-nums">{formatInr(total)}</span>
                </div>
              </div>

              <div className="mt-6">
                <button
                  type="submit"
                  form="cod-checkout-form"
                  disabled={submitting || items.length === 0}
                  className="w-full h-12 bg-[#1B3B2F] text-[#FAF9F6] text-sm font-medium hover:bg-[#142D24] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer tabular-nums"
                >
                  {submitting
                    ? 'Confirming COD Order…'
                    : `Place COD Order — ${formatInr(total)}`}
                </button>
              </div>

              <div className="mt-4 flex items-start gap-2 text-xs text-[#56605A]">
                <ShieldCheck className="w-4 h-4 text-[#1B3B2F] shrink-0 mt-0.5" />
                <span>
                  No sign-in or advance payment required. Pay the exact amount in cash when your parcel arrives.
                </span>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
