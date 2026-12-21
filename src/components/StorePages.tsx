import { type User } from 'firebase/auth';
import { ArrowLeft, CheckCircle2, Gift, Mail, MapPin, Phone } from 'lucide-react';
import { useState } from 'react';
import {
  formatInr,
  GIFT_CARD_OPTIONS,
  HERO_IMAGE_URL,
  SIGNATURE_HERBS,
} from '../data/products';
import { signInWithGoogle } from '../lib/firebase';
import { lookupGiftCard, submitContactInquiry } from '../lib/storeService';
import { normalizeGiftCardCode, SCHEMA_LIMITS } from '../lib/validation';
import {
  GiftCardRecord,
  PagesContentConfig,
  Product,
  ProductVariant,
  RouteKey,
  SeoConfig,
} from '../types/store';
import { ProductImage } from './ProductImage';

function BackToStore({ onNavigate }: { onNavigate: (route: RouteKey) => void }) {
  return (
    <button
      type="button"
      onClick={() => onNavigate('home')}
      className="inline-flex items-center gap-2 text-xs font-medium text-[#56605A] hover:text-[#1A211D] mb-8 cursor-pointer"
    >
      <ArrowLeft className="w-3.5 h-3.5" />
      <span>Back to Storefront</span>
    </button>
  );
}

export function AboutPage({
  pages,
  seo,
  onNavigate,
}: {
  pages: PagesContentConfig;
  seo: SeoConfig;
  onNavigate: (route: RouteKey) => void;
}) {
  return (
    <div className="max-w-6xl mx-auto px-6 md:px-10 py-14 lg:py-20">
      <BackToStore onNavigate={onNavigate} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch mb-16">
        <div className="lg:col-span-6 flex flex-col justify-center">
          <p className="text-xs text-[#56605A] mb-3">About Ayuvera Natural</p>
          <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#1A211D] leading-tight mb-5">
            {pages.aboutHeadline}
          </h1>
          <p className="text-base text-[#56605A] leading-relaxed mb-4">{pages.aboutStory}</p>
          <p className="text-sm sm:text-base text-[#56605A] leading-relaxed">
            {pages.aboutMission}
          </p>
        </div>

        <div className="lg:col-span-6 aspect-[4/3] lg:aspect-auto bg-[#F2F0EA] overflow-hidden border border-[#E2DFD6]">
          <ProductImage
            src={HERO_IMAGE_URL}
            alt="Ayuvera Natural stone mortar and fresh Ayurvedic botanicals"
            objectPosition="76% center"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 py-10 border-y border-[#E2DFD6] mb-16">
        <div>
          <div className="font-display text-3xl text-[#1A211D] mb-2">In-House Extracts</div>
          <p className="text-sm text-[#56605A] leading-relaxed">
            Every herbal oil and capsule starts from raw botanicals processed directly at our facility so purity is never compromised by third-party fillers.
          </p>
        </div>
        <div>
          <div className="font-display text-3xl text-[#1A211D] mb-2">Transparent Pricing</div>
          <p className="text-sm text-[#56605A] leading-relaxed">
            Direct dispatch from Sarangpur lets us offer genuine Ayurvedic formulations at accessible everyday pricing with free COD delivery above ₹499.
          </p>
        </div>
        <div>
          <div className="font-display text-3xl text-[#1A211D] mb-2">COD Trust Model</div>
          <p className="text-sm text-[#56605A] leading-relaxed">
            Every shopper verifies their Google account before ordering and pays cash strictly when the sealed parcel arrives at their doorstep.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
        <div>
          <h2 className="font-display text-3xl text-[#1A211D] mb-4">Core Botanicals</h2>
          <ul className="divide-y divide-[#E2DFD6] border-t border-b border-[#E2DFD6]">
            {SIGNATURE_HERBS.map((h) => (
              <li key={h.name} className="py-3 flex justify-between gap-4 text-sm">
                <span className="font-medium text-[#1A211D]">{h.name}</span>
                <span className="text-[#56605A] italic text-xs">{h.botanicalName}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="bg-white border border-[#E2DFD6] p-7">
          <h2 className="font-display text-3xl text-[#1A211D] mb-3">Visit or Write to Us</h2>
          <p className="text-sm text-[#56605A] leading-relaxed mb-4">{seo.storeAddress}</p>
          <p className="text-sm text-[#1A211D] mb-1">Email: {seo.contactEmail}</p>
          <p className="text-sm text-[#1A211D] mb-6 tabular-nums">Phone: {seo.contactPhone}</p>
          <button
            type="button"
            onClick={() => onNavigate('contact')}
            className="px-5 py-2.5 text-sm font-medium bg-[#1B3B2F] text-[#FAF9F6] hover:bg-[#142D24] transition-colors cursor-pointer"
          >
            Contact Customer Care
          </button>
        </div>
      </div>
    </div>
  );
}

export function ContactPage({
  seo,
  onNavigate,
}: {
  seo: SeoConfig;
  onNavigate: (route: RouteKey) => void;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !subject.trim() || message.trim().length < 4) {
      setError('Please complete your name, email, subject, and message.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await submitContactInquiry({ name, email, phone, subject, message });
      setSent(true);
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } catch {
      setError('Unable to send your message right now. Please try again or email us directly.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 md:px-10 py-14 lg:py-20">
      <BackToStore onNavigate={onNavigate} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-5">
          <p className="text-xs text-[#56605A] mb-2">Customer Care</p>
          <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#1A211D] leading-tight mb-4">
            Contact Us
          </h1>
          <p className="text-sm sm:text-base text-[#56605A] leading-relaxed mb-8">
            Have a question about Kesh Veda Hair Oil, daily supplement dosage, Cash on Delivery dispatch, or a gift card balance? Send our Sarangpur team a message below.
          </p>

          <div className="space-y-5 border-t border-[#E2DFD6] pt-6 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#1B3B2F] shrink-0 mt-0.5" />
              <div>
                <div className="font-medium text-[#1A211D]">Facility Address</div>
                <p className="text-[#56605A] mt-0.5">{seo.storeAddress}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-[#1B3B2F] shrink-0 mt-0.5" />
              <div>
                <div className="font-medium text-[#1A211D]">Support Email</div>
                <a
                  href={`mailto:${seo.contactEmail}`}
                  className="text-[#56605A] hover:text-[#1A211D] mt-0.5 block"
                >
                  {seo.contactEmail}
                </a>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-4 h-4 text-[#1B3B2F] shrink-0 mt-0.5" />
              <div>
                <div className="font-medium text-[#1A211D]">Phone Support</div>
                <p className="text-[#56605A] mt-0.5 tabular-nums">{seo.contactPhone}</p>
                <p className="text-xs text-[#56605A] mt-0.5">Mon – Sat, 10:00 AM to 6:30 PM IST</p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E2DFD6] p-7 md:p-9">
          {sent ? (
            <div className="py-12 text-center">
              <CheckCircle2 className="w-10 h-10 text-[#1B3B2F] mx-auto mb-3" strokeWidth={1.5} />
              <h2 className="font-display text-3xl text-[#1A211D] mb-2">Message Received</h2>
              <p className="text-sm text-[#56605A] max-w-sm mx-auto mb-6">
                Thank you for reaching out. Our care team has saved your inquiry and will respond within 24 business hours.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="px-5 py-2.5 text-sm font-medium border border-[#E2DFD6] text-[#1A211D] hover:bg-[#F2F0EA] cursor-pointer"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="font-display text-2xl text-[#1A211D] mb-2">Send an Inquiry</h2>
              {error && (
                <div className="bg-[#FDF3F3] border border-[#E8C5C5] px-4 py-2.5 text-xs text-[#7F1D1D]">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="inq-name" className="block text-xs font-medium text-[#56605A] mb-1">
                    Full Name *
                  </label>
                  <input
                    id="inq-name"
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.nameMax}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
                  />
                </div>
                <div>
                  <label htmlFor="inq-email" className="block text-xs font-medium text-[#56605A] mb-1">
                    Email Address *
                  </label>
                  <input
                    id="inq-email"
                    type="email"
                    required
                    maxLength={SCHEMA_LIMITS.emailMax}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="inq-phone" className="block text-xs font-medium text-[#56605A] mb-1">
                    Mobile Number (Optional)
                  </label>
                  <input
                    id="inq-phone"
                    type="tel"
                    maxLength={SCHEMA_LIMITS.phoneMax}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6] tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="inq-subject" className="block text-xs font-medium text-[#56605A] mb-1">
                    Subject *
                  </label>
                  <input
                    id="inq-subject"
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.inquirySubjectMax}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Order inquiry, dosage question..."
                    className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="inq-message" className="block text-xs font-medium text-[#56605A] mb-1">
                  Message *
                </label>
                <textarea
                  id="inq-message"
                  rows={5}
                  required
                  maxLength={SCHEMA_LIMITS.inquiryMessageMax}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="How can we help you?"
                  className="w-full p-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6] resize-y"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 text-sm font-medium bg-[#1B3B2F] text-[#FAF9F6] hover:bg-[#142D24] transition-colors disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Sending…' : 'Send Message'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function PrivacyPolicyPage({
  pages,
  seo,
  onNavigate,
}: {
  pages: PagesContentConfig;
  seo: SeoConfig;
  onNavigate: (route: RouteKey) => void;
}) {
  return (
    <article className="max-w-3xl mx-auto px-6 md:px-10 py-14 lg:py-20">
      <BackToStore onNavigate={onNavigate} />
      <p className="text-xs text-[#56605A] mb-2">Legal Documentation</p>
      <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#1A211D] mb-3">
        Privacy Policy
      </h1>
      <p className="text-xs text-[#56605A] mb-8">Last updated: December 2026</p>

      <div className="space-y-8 text-sm sm:text-[15px] text-[#56605A] leading-relaxed">
        <p className="text-[#1A211D]">{pages.privacyIntro}</p>

        <section>
          <h2 className="font-display text-2xl text-[#1A211D] mb-2">1. Information We Collect</h2>
          <p>
            When you place a Cash on Delivery order, we authenticate your identity via Google Sign-In and receive your verified email address and display name. We also collect the delivery phone number, street address, city, state, and PIN code you supply at checkout solely to deliver your parcel.
          </p>
        </section>

        <section>
          <h2 className="font-display text-2xl text-[#1A211D] mb-2">2. No Card or Bank Storage</h2>
          <p>
            Because Ayuvera Natural operates strictly on Cash on Delivery (COD), we never ask for, process, or store debit card numbers, credit card numbers, CVV codes, UPI PINs, or banking passwords.
          </p>
        </section>

        <section>
          <h2 className="font-display text-2xl text-[#1A211D] mb-2">3. How We Use Your Data</h2>
          <p>
            Your account and order details are used strictly to verify legitimate COD orders, coordinate courier dispatch, display your private order history inside your account, and respond to inquiries submitted via our Contact Us form.
          </p>
        </section>

        <section>
          <h2 className="font-display text-2xl text-[#1A211D] mb-2">4. Security & Account Isolation</h2>
          <p>
            Order records and saved addresses are stored in Firebase Firestore protected by per-user security rules. Other customers cannot read, list, or modify your personal information or orders.
          </p>
        </section>

        <section>
          <h2 className="font-display text-2xl text-[#1A211D] mb-2">5. Contact & Deletion Requests</h2>
          <p>
            To request correction or deletion of your saved profile details or inquiry messages, email us at{' '}
            <a href={`mailto:${seo.contactEmail}`} className="text-[#1B3B2F] underline underline-offset-2">
              {seo.contactEmail}
            </a>{' '}
            from your verified Google email address.
          </p>
        </section>
      </div>
    </article>
  );
}

export function CookiesPolicyPage({
  pages,
  onResetCookies,
  onNavigate,
}: {
  pages: PagesContentConfig;
  onResetCookies: () => void;
  onNavigate: (route: RouteKey) => void;
}) {
  return (
    <article className="max-w-3xl mx-auto px-6 md:px-10 py-14 lg:py-20">
      <BackToStore onNavigate={onNavigate} />
      <p className="text-xs text-[#56605A] mb-2">Browser Storage & Preferences</p>
      <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#1A211D] mb-3">
        Cookies Policy
      </h1>
      <p className="text-xs text-[#56605A] mb-8">Last updated: December 2026</p>

      <div className="space-y-8 text-sm sm:text-[15px] text-[#56605A] leading-relaxed">
        <p className="text-[#1A211D]">{pages.cookiesIntro}</p>

        <div className="border-y border-[#E2DFD6] divide-y divide-[#E2DFD6]">
          <div className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-2">
            <div className="sm:col-span-4 font-medium text-[#1A211D]">Shopping Bag Storage</div>
            <div className="sm:col-span-8">
              Preserves items added to your guest bag in <code className="font-mono text-xs">localStorage</code> before you sign in with Google at checkout.
            </div>
          </div>
          <div className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-2">
            <div className="sm:col-span-4 font-medium text-[#1A211D]">Authentication Session</div>
            <div className="sm:col-span-8">
              Maintains your secure Google Sign-In state so you can review orders and manage saved delivery addresses without signing in repeatedly.
            </div>
          </div>
          <div className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-2">
            <div className="sm:col-span-4 font-medium text-[#1A211D]">Preference & Consent</div>
            <div className="sm:col-span-8">
              Records your cookie preference choice and keeps dismissed announcements closed for your current browser session.
            </div>
          </div>
        </div>

        <div className="pt-2">
          <h2 className="font-display text-2xl text-[#1A211D] mb-2">Manage Your Preference</h2>
          <p className="mb-4">
            You can reopen the consent banner at any time to switch between Essential Only and Accept All.
          </p>
          <button
            type="button"
            onClick={onResetCookies}
            className="px-5 py-2.5 text-sm font-medium border border-[#1B3B2F] text-[#1B3B2F] hover:bg-[#EBF0ED] transition-colors cursor-pointer"
          >
            Update Cookie Preferences
          </button>
        </div>
      </div>
    </article>
  );
}

export function GiftCardsPage({
  user,
  onAddToCart,
  onNavigate,
}: {
  user: User | null;
  onAddToCart: (product: Product, variant: ProductVariant) => void;
  onNavigate: (route: RouteKey) => void;
}) {
  const [selectedIdx, setSelectedIdx] = useState(1);
  const [codeInput, setCodeInput] = useState('');
  const [checking, setChecking] = useState(false);
  const [lookupResult, setLookupResult] = useState<GiftCardRecord | null | undefined>(undefined);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const selected = GIFT_CARD_OPTIONS[selectedIdx];

  const handleAddVoucher = () => {
    const voucherProduct: Product = {
      id: 'ayuvera-gift-card',
      slug: 'ayuvera-wellness-gift-card',
      name: 'Ayuvera Wellness Gift Card',
      subtitle: 'Redeemable on all herbal oils, cleansers & supplements',
      category: 'gifts',
      categoryLabel: 'Gift Cards',
      imageUrl: HERO_IMAGE_URL,
      imagePosition: '76% center',
      shortNote: 'Valid across store · COD order',
      description: 'Digital voucher delivered after order confirmation for Ayurvedic self-care.',
      keyHerbs: ['Wellness Voucher'],
      howToUse: 'Enter the issued code inside Checkout to reduce your Cash on Delivery payable total.',
      originNote: 'Issued by Ayuvera Natural',
      rating: 5,
      reviewCount: 42,
      variants: [
        {
          id: selected.id,
          label: selected.label,
          priceInr: selected.amountInr,
          mrpInr: selected.amountInr,
          inStock: true,
        },
      ],
    };
    onAddToCart(voucherProduct, voucherProduct.variants[0]);
  };

  const handleCheckBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setLookupResult(undefined);

    if (!user || !user.emailVerified) {
      setLookupError('Please sign in with Google first to securely verify a gift card code.');
      return;
    }

    const code = normalizeGiftCardCode(codeInput);
    if (code.length < SCHEMA_LIMITS.giftCardCodeMin) {
      setLookupError('Enter a valid gift card code (for example, AYV-GIFT-500).');
      return;
    }

    setChecking(true);
    try {
      const card = await lookupGiftCard(code);
      setLookupResult(card);
    } catch {
      setLookupError('Unable to verify that code right now.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 md:px-10 py-14 lg:py-20">
      <BackToStore onNavigate={onNavigate} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-7">
          <p className="text-xs text-[#56605A] mb-2">Wellness Vouchers</p>
          <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#1A211D] leading-tight mb-4">
            Ayuvera Gift Cards
          </h1>
          <p className="text-sm sm:text-base text-[#56605A] leading-relaxed mb-8 max-w-xl">
            Gift classical Ayurvedic care to family and friends. Select a voucher denomination below or apply an existing gift card code directly at Cash on Delivery checkout.
          </p>

          {/* Voucher Preview Card */}
          <div className="bg-[#182B23] text-[#FAF9F6] p-8 mb-6 border border-[#182B23] flex flex-col justify-between min-h-[210px]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="font-display text-3xl font-medium">Ayuvera Natural</div>
                <div className="text-xs text-[#C7D3CC] mt-1">Wellness Gift Voucher</div>
              </div>
              <Gift className="w-6 h-6 text-[#DCE5DF]" strokeWidth={1.4} />
            </div>
            <div className="flex items-end justify-between gap-4 pt-8 border-t border-white/15">
              <div className="text-xs text-[#C7D3CC]">Valid on herbal oils, cleansers & supplements</div>
              <div className="font-display text-4xl font-medium tabular-nums">
                {formatInr(selected.amountInr)}
              </div>
            </div>
          </div>

          {/* Denomination selector */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-6">
            {GIFT_CARD_OPTIONS.map((opt, idx) => {
              const active = idx === selectedIdx;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={`py-3 px-3 text-sm font-medium tabular-nums border transition-colors cursor-pointer ${
                    active
                      ? 'border-[#1B3B2F] bg-[#1B3B2F] text-[#FAF9F6]'
                      : 'border-[#E2DFD6] bg-white text-[#1A211D] hover:border-[#1B3B2F]/50'
                  }`}
                >
                  {formatInr(opt.amountInr)}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleAddVoucher}
            className="px-7 py-3.5 bg-[#1B3B2F] text-[#FAF9F6] text-sm font-medium hover:bg-[#142D24] transition-colors cursor-pointer tabular-nums"
          >
            Add {formatInr(selected.amountInr)} Gift Card to Bag
          </button>
        </div>

        {/* Balance Checker */}
        <aside className="lg:col-span-5 bg-white border border-[#E2DFD6] p-7">
          <h2 className="font-display text-2xl text-[#1A211D] mb-2">Check Gift Card Balance</h2>
          <p className="text-xs text-[#56605A] leading-relaxed mb-5">
            Sign in with your verified Google account and enter a gift card code to view its available balance.
          </p>

          {!user && (
            <button
              type="button"
              onClick={() => signInWithGoogle().catch(() => {})}
              className="w-full mb-4 h-10 border border-[#1B3B2F] text-xs font-medium text-[#1B3B2F] hover:bg-[#EBF0ED] transition-colors cursor-pointer"
            >
              Sign in with Google to Check Code
            </button>
          )}

          <form onSubmit={handleCheckBalance} className="space-y-3">
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="Enter code (e.g. AYV-GIFT-500)"
              maxLength={SCHEMA_LIMITS.giftCardCodeMax}
              className="w-full h-10 px-3 font-mono text-sm bg-[#FAF9F6] border border-[#E2DFD6] uppercase"
            />
            <button
              type="submit"
              disabled={checking}
              className="w-full h-10 bg-[#1B3B2F] text-[#FAF9F6] text-xs font-medium hover:bg-[#142D24] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {checking ? 'Checking…' : 'Check Balance'}
            </button>
          </form>

          {lookupError && (
            <p className="mt-3 text-xs text-[#7F1D1D]">{lookupError}</p>
          )}

          {lookupResult === null && (
            <p className="mt-4 text-xs text-[#7F1D1D] border-t border-[#E2DFD6] pt-3">
              No active gift card found with that code.
            </p>
          )}

          {lookupResult && (
            <div className="mt-4 border-t border-[#E2DFD6] pt-4 text-sm space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#56605A]">Code</span>
                <span className="font-mono font-medium text-[#1A211D]">{lookupResult.code}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#56605A]">Status</span>
                <span className="font-medium text-[#1B3B2F]">
                  {lookupResult.active && lookupResult.balanceInr > 0 ? 'Active' : 'Inactive / Used'}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#E2DFD6]">
                <span className="text-[#56605A]">Available Balance</span>
                <span className="font-semibold tabular-nums text-[#1A211D]">
                  {formatInr(lookupResult.balanceInr)}
                </span>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
