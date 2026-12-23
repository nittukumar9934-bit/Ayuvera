import { type User } from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Gift,
  Image as ImageIcon,
  ImagePlus,
  LayoutDashboard,
  Loader2,
  LogOut,
  Mail,
  Megaphone,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ImageUploadField } from './ImageUploadField';
import { ProductImage } from './ProductImage';
import { RichTextEditor } from './RichText';
import {
  BUNDLED_IMAGE_PRESETS,
  DEFAULT_PAGES_CONTENT,
  DEFAULT_POPUP_CONFIG,
  formatInr,
  getCategoryLabel,
} from '../data/products';
import { signInWithGoogle, signOutAccount } from '../lib/firebase';
import { DEFAULT_SEO } from '../lib/seo';
import { formatBytes, toMediaUrl } from '../lib/imageUpload';
import {
  adminAddAdminEmail,
  adminDeleteAdminEmail,
  adminDeleteGiftCard,
  adminDeleteInquiry,
  adminDeleteMediaAsset,
  adminDeleteOrder,
  adminDeleteProduct,
  adminFetchAdminEmails,
  adminFetchAllOrders,
  adminFetchGiftCards,
  adminFetchInquiries,
  adminFetchMediaAssets,
  adminSaveGiftCard,
  adminSavePagesContent,
  adminSavePopupConfig,
  adminSaveProduct,
  adminSaveSeoConfig,
  adminSeedDefaultProducts,
  adminUpdateInquiryStatus,
  adminUpdateOrderStatus,
  adminUploadMediaAsset,
  checkIsAdmin,
  fetchOrderItems,
  fetchStoreProducts,
  isBootstrappedAdmin,
} from '../lib/storeService';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  normalizeGiftCardCode,
  slugifyProductId,
} from '../lib/validation';
import {
  AdminEmailRecord,
  ContactInquiry,
  GiftCardRecord,
  InquiryStatus,
  MediaAssetRecord,
  OrderItemRecord,
  OrderRecord,
  OrderStatus,
  PagesContentConfig,
  PopupConfig,
  Product,
  ProductVariant,
  RouteKey,
  SeoConfig,
} from '../types/store';

type AdminTab = 'overview' | 'products' | 'media' | 'orders' | 'gift-cards' | 'popup-seo' | 'pages' | 'inquiries' | 'admins';

interface AdminDashboardProps {
  user: User | null;
  seoConfig: SeoConfig;
  popupConfig: PopupConfig;
  pagesConfig: PagesContentConfig;
  onNavigate: (route: RouteKey) => void;
  onOpenProductPage?: (slug: string) => void;
  onStoreDataChanged: () => void;
  onPreviewPopup: (config: PopupConfig) => void;
}

const EMPTY_PRODUCT: Product = {
  id: '',
  slug: '',
  name: '',
  subtitle: '',
  category: 'oils',
  categoryLabel: 'Herbal Oils',
  imageUrl: BUNDLED_IMAGE_PRESETS[0].url,
  imagePosition: 'center center',
  shortNote: '',
  description: '',
  keyHerbs: ['Bhringraj', 'Amla'],
  howToUse: '',
  originNote: 'Small-batch crafted in Sarangpur, Madhya Pradesh',
  rating: 4.8,
  reviewCount: 0,
  tag: '',
  galleryImages: [],
  variants: [{ id: 'standard', label: '100 ml Bottle', priceInr: 299, mrpInr: 499, inStock: true }],
};

export function AdminDashboard({
  user,
  seoConfig,
  popupConfig,
  pagesConfig,
  onNavigate,
  onOpenProductPage,
  onStoreDataChanged,
  onPreviewPopup,
}: AdminDashboardProps) {
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [checkingAdmin, setCheckingAdmin] = useState<boolean>(true);
  const [tab, setTab] = useState<AdminTab>('overview');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [giftCards, setGiftCards] = useState<GiftCardRecord[]>([]);
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [adminEmails, setAdminEmails] = useState<AdminEmailRecord[]>([]);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminLabel, setNewAdminLabel] = useState('');
  const [confirmRemoveAdminEmail, setConfirmRemoveAdminEmail] = useState<string | null>(null);

  // Media library state (loaded lazily when Media tab is opened)
  const [mediaAssets, setMediaAssets] = useState<MediaAssetRecord[]>([]);
  const [mediaLoaded, setMediaLoaded] = useState(false);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [copiedMediaId, setCopiedMediaId] = useState<string | null>(null);
  const [confirmDeleteMediaId, setConfirmDeleteMediaId] = useState<string | null>(null);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);

  const isPrimaryOwner = isBootstrappedAdmin(user);

  // Product editor state
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [herbsText, setHerbsText] = useState('');
  const [confirmDeleteProductId, setConfirmDeleteProductId] = useState<string | null>(null);
  const [copiedSlugId, setCopiedSlugId] = useState<string | null>(null);
  const [galleryUploading, setGalleryUploading] = useState(false);
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  // Orders filter & details
  const [orderStatusFilter, setOrderStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [orderItemsMap, setOrderItemsMap] = useState<Record<string, OrderItemRecord[]>>({});
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);

  // Gift card editor
  const [newCard, setNewCard] = useState<GiftCardRecord>({
    code: 'AYV-GIFT-500',
    amountInr: 500,
    balanceInr: 500,
    recipientName: '',
    recipientEmail: '',
    message: 'Enjoy authentic Ayurvedic wellness from Ayuvera Natural.',
    active: true,
  });
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [confirmDeleteCardCode, setConfirmDeleteCardCode] = useState<string | null>(null);

  // Pop-Up & SEO state
  const [popupDraft, setPopupDraft] = useState<PopupConfig>(popupConfig);
  const [seoDraft, setSeoDraft] = useState<SeoConfig>(seoConfig);
  const [pagesDraft, setPagesDraft] = useState<PagesContentConfig>(pagesConfig);

  const flash = useCallback((kind: 'ok' | 'err', text: string) => {
    setNotice({ kind, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  }, []);

  useEffect(() => {
    setPopupDraft(popupConfig);
  }, [popupConfig]);

  useEffect(() => {
    setSeoDraft(seoConfig);
  }, [seoConfig]);

  useEffect(() => {
    setPagesDraft(pagesConfig);
  }, [pagesConfig]);

  useEffect(() => {
    let active = true;
    setCheckingAdmin(true);
    checkIsAdmin(user)
      .then((ok) => {
        if (active) setIsAdmin(ok);
      })
      .finally(() => {
        if (active) setCheckingAdmin(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const loadAllAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setBusy(true);
    try {
      const [prods, ords, cards, inqs, adminsList] = await Promise.all([
        fetchStoreProducts(),
        adminFetchAllOrders(),
        adminFetchGiftCards(),
        adminFetchInquiries(),
        isPrimaryOwner ? adminFetchAdminEmails() : Promise.resolve([]),
      ]);
      setProducts(prods);
      setOrders(ords);
      setGiftCards(cards);
      setInquiries(inqs);
      setAdminEmails(adminsList);
    } catch {
      flash('err', 'Failed to refresh some records from Firestore.');
    } finally {
      setBusy(false);
    }
  }, [isAdmin, isPrimaryOwner, flash]);

  useEffect(() => {
    if (isAdmin) {
      loadAllAdminData();
    }
  }, [isAdmin, loadAllAdminData]);

  const loadMediaLibrary = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const assets = await adminFetchMediaAssets();
      setMediaAssets(assets);
      setMediaLoaded(true);
    } catch {
      flash('err', 'Failed to load Media Library.');
    }
  }, [isAdmin, flash]);

  useEffect(() => {
    if (isAdmin && tab === 'media' && !mediaLoaded) {
      loadMediaLibrary();
    }
  }, [isAdmin, tab, mediaLoaded, loadMediaLibrary]);

  const stats = useMemo(() => {
    const activeOrders = orders.filter((o) => o.orderStatus !== 'cancelled');
    const pendingCod = activeOrders
      .filter((o) => o.orderStatus !== 'delivered')
      .reduce((sum, o) => sum + o.totalInr, 0);
    const totalRevenue = activeOrders.reduce((sum, o) => sum + o.totalInr, 0);
    const activeCards = giftCards.filter((g) => g.active && g.balanceInr > 0).length;
    const newInquiries = inquiries.filter((i) => i.status === 'new').length;
    return { totalProducts: products.length, activeOrders: activeOrders.length, pendingCod, totalRevenue, activeCards, newInquiries };
  }, [products, orders, giftCards, inquiries]);

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'all') return orders;
    return orders.filter((o) => o.orderStatus === orderStatusFilter);
  }, [orders, orderStatusFilter]);

  // Auth / RBAC gates
  if (checkingAdmin) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center text-sm text-[#56605A]">
        Verifying administrator access…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-6 py-20 text-center">
        <h1 className="font-display text-4xl text-[#1A211D] mb-3">Admin Dashboard</h1>
        <p className="text-sm text-[#56605A] leading-relaxed mb-6">
          Sign in with your authorized Google account ({BOOTSTRAPPED_ADMIN_EMAIL}) to manage products, orders, gift cards, pop-up announcements, SEO metadata, and inquiries.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            type="button"
            onClick={() => signInWithGoogle().catch(() => flash('err', 'Google Sign-In was cancelled.'))}
            className="px-6 py-3 bg-[#1B3B2F] text-[#FAF9F6] text-sm font-medium hover:bg-[#142D24] cursor-pointer"
          >
            Sign in with Google
          </button>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="px-5 py-3 border border-[#E2DFD6] bg-white text-sm text-[#1A211D] hover:bg-[#F2F0EA] cursor-pointer"
          >
            Back to Store
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto px-6 py-20 text-center">
        <h1 className="font-display text-4xl text-[#1A211D] mb-3">Access Restricted</h1>
        <p className="text-sm text-[#56605A] leading-relaxed mb-6">
          You are signed in as <span className="font-medium text-[#1A211D]">{user.email}</span>. Only authorized store administrators can access this dashboard.
        </p>
        <div className="flex gap-3 justify-center">
          <button
            type="button"
            onClick={() => signOutAccount()}
            className="px-5 py-2.5 bg-[#1B3B2F] text-[#FAF9F6] text-sm font-medium hover:bg-[#142D24] cursor-pointer"
          >
            Switch Account
          </button>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="px-5 py-2.5 border border-[#E2DFD6] bg-white text-sm text-[#1A211D] hover:bg-[#F2F0EA] cursor-pointer"
          >
            Back to Store
          </button>
        </div>
      </div>
    );
  }

  // Handlers
  const handleSeedProducts = async () => {
    setBusy(true);
    try {
      await adminSeedDefaultProducts();
      await loadAllAdminData();
      onStoreDataChanged();
      flash('ok', 'Default catalog imported into Firestore.');
    } catch {
      flash('err', 'Could not import default catalog.');
    } finally {
      setBusy(false);
    }
  };

  const openNewProduct = () => {
    setIsNewProduct(true);
    setEditingProduct({ ...EMPTY_PRODUCT, id: '', galleryImages: [] });
    setHerbsText('Bhringraj, Amla');
    setNewGalleryUrl('');
  };

  const openEditProduct = (product: Product) => {
    setIsNewProduct(false);
    setEditingProduct({
      ...product,
      galleryImages: [...(product.galleryImages || [])],
      variants: product.variants.map((v) => ({ ...v })),
    });
    setHerbsText(product.keyHerbs.join(', '));
    setNewGalleryUrl('');
  };

  const handleUploadGalleryFiles = async (fileList: FileList | null) => {
    if (!fileList || !editingProduct) return;
    const current = editingProduct.galleryImages || [];
    const remaining = 7 - current.length;
    if (remaining <= 0) {
      flash('err', 'Maximum 7 additional gallery images allowed per product.');
      return;
    }
    const files = Array.from(fileList).slice(0, remaining);
    setGalleryUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const asset = await adminUploadMediaAsset({
          file,
          uploadedByEmail: user.email || BOOTSTRAPPED_ADMIN_EMAIL,
          maxDimension: 1000,
        });
        setMediaAssets((prev) => [asset, ...prev.filter((m) => m.id !== asset.id)]);
        uploadedUrls.push(toMediaUrl(asset.id));
      }
      setEditingProduct((prev) =>
        prev
          ? {
              ...prev,
              galleryImages: [...(prev.galleryImages || []), ...uploadedUrls].slice(0, 7),
            }
          : prev
      );
      flash('ok', `Added ${uploadedUrls.length} gallery image${uploadedUrls.length > 1 ? 's' : ''}.`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to upload gallery image.');
    } finally {
      setGalleryUploading(false);
      if (galleryInputRef.current) galleryInputRef.current.value = '';
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !editingProduct.name.trim()) {
      flash('err', 'Product name is required.');
      return;
    }
    const id = isNewProduct
      ? slugifyProductId(editingProduct.id || editingProduct.name)
      : editingProduct.id;
    const toSave: Product = {
      ...editingProduct,
      id,
      slug: editingProduct.slug || id,
      categoryLabel: getCategoryLabel(editingProduct.category),
      keyHerbs: herbsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    setBusy(true);
    try {
      await adminSaveProduct(toSave);
      setEditingProduct(null);
      await loadAllAdminData();
      onStoreDataChanged();
      flash('ok', `Saved product "${toSave.name}".`);
    } catch {
      flash('err', 'Could not save product. Check variant values and lengths.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    setBusy(true);
    try {
      await adminDeleteProduct(productId);
      setConfirmDeleteProductId(null);
      await loadAllAdminData();
      onStoreDataChanged();
      flash('ok', 'Product deleted from Firestore.');
    } catch {
      flash('err', 'Failed to delete product.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleProductStock = async (product: Product) => {
    const anyInStock = product.variants.some((v) => v.inStock);
    const nextInStock = !anyInStock;
    const updated: Product = {
      ...product,
      variants: product.variants.map((v) => ({ ...v, inStock: nextInStock })),
    };
    setBusy(true);
    try {
      await adminSaveProduct(updated);
      await loadAllAdminData();
      onStoreDataChanged();
      flash(
        'ok',
        `${product.name} marked ${nextInStock ? 'In Stock' : 'Out of Stock'}.`
      );
    } catch {
      flash('err', 'Failed to update product stock status.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleOrder = async (orderId: string) => {
    if (expandedOrderId === orderId) {
      setExpandedOrderId(null);
      return;
    }
    setExpandedOrderId(orderId);
    if (!orderItemsMap[orderId]) {
      try {
        const items = await fetchOrderItems(orderId);
        setOrderItemsMap((prev) => ({ ...prev, [orderId]: items }));
      } catch {
        // Ignore
      }
    }
  };

  const handleOrderStatusChange = async (orderId: string, status: OrderStatus) => {
    setBusy(true);
    try {
      await adminUpdateOrderStatus(orderId, status);
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                orderStatus: status,
                paymentStatus: status === 'cancelled' ? 'cancelled' : 'pending_cod',
              }
            : o
        )
      );
      flash('ok', `Order updated to ${status}.`);
    } catch {
      flash('err', 'Failed to update order status.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    setBusy(true);
    try {
      await adminDeleteOrder(orderId);
      setConfirmDeleteOrderId(null);
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      flash('ok', 'Order deleted.');
    } catch {
      flash('err', 'Failed to delete order.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateGiftCard = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = normalizeGiftCardCode(newCard.code);
    if (code.length < 4) {
      flash('err', 'Gift card code must be at least 4 characters.');
      return;
    }
    setBusy(true);
    try {
      await adminSaveGiftCard({ ...newCard, code, balanceInr: newCard.amountInr }, true);
      await loadAllAdminData();
      setNewCard({
        code: `AYV-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        amountInr: 500,
        balanceInr: 500,
        recipientName: '',
        recipientEmail: '',
        message: 'Enjoy authentic Ayurvedic wellness from Ayuvera Natural.',
        active: true,
      });
      flash('ok', `Gift card ${code} created.`);
    } catch {
      flash('err', 'Failed to create gift card.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleGiftCard = async (card: GiftCardRecord) => {
    setBusy(true);
    try {
      await adminSaveGiftCard({ ...card, active: !card.active }, false);
      setGiftCards((prev) =>
        prev.map((c) => (c.code === card.code ? { ...c, active: !c.active } : c))
      );
      flash('ok', `${card.code} marked ${!card.active ? 'active' : 'inactive'}.`);
    } catch {
      flash('err', 'Failed to update gift card.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteGiftCard = async (code: string) => {
    setBusy(true);
    try {
      await adminDeleteGiftCard(code);
      setConfirmDeleteCardCode(null);
      setGiftCards((prev) => prev.filter((c) => c.code !== code));
      flash('ok', `Deleted gift card ${code}.`);
    } catch {
      flash('err', 'Failed to delete gift card.');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePopup = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await adminSavePopupConfig(popupDraft);
      onStoreDataChanged();
      flash('ok', 'Pop-up message settings saved.');
    } catch {
      flash('err', 'Failed to save pop-up settings.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSeo = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await adminSaveSeoConfig(seoDraft);
      onStoreDataChanged();
      flash('ok', 'SEO metadata and store info updated.');
    } catch {
      flash('err', 'Failed to save SEO settings.');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePages = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await adminSavePagesContent(pagesDraft);
      onStoreDataChanged();
      flash('ok', 'About, Privacy, and Cookies copy updated.');
    } catch {
      flash('err', 'Failed to save page copy.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddAdminEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = newAdminEmail.trim().toLowerCase();
    const emailPattern = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
    if (!emailPattern.test(normalized)) {
      flash('err', 'Enter a valid Google email address.');
      return;
    }
    if (normalized === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
      flash('err', 'That email is already the primary store owner.');
      return;
    }
    if (!user?.email) return;
    setBusy(true);
    try {
      const saved = await adminAddAdminEmail({
        email: normalized,
        label: newAdminLabel,
        addedByEmail: user.email,
      });
      setAdminEmails((prev) =>
        [...prev.filter((r) => r.email !== saved.email), saved].sort((a, b) =>
          a.email.localeCompare(b.email)
        )
      );
      setNewAdminEmail('');
      setNewAdminLabel('');
      flash('ok', `Granted admin access to ${saved.email}.`);
    } catch {
      flash('err', 'Could not add admin email. Ensure rules are deployed and try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveAdminEmail = async (email: string) => {
    setBusy(true);
    try {
      await adminDeleteAdminEmail(email);
      setAdminEmails((prev) => prev.filter((r) => r.email !== email));
      setConfirmRemoveAdminEmail(null);
      flash('ok', `Removed admin access for ${email}.`);
    } catch {
      flash('err', 'Could not remove admin email.');
    } finally {
      setBusy(false);
    }
  };

  const handleMediaFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0 || !user?.email) return;
    setMediaUploading(true);
    try {
      const uploaded: MediaAssetRecord[] = [];
      for (const file of Array.from(files).slice(0, 6)) {
        const asset = await adminUploadMediaAsset({
          file,
          uploadedByEmail: user.email,
          maxDimension: 1200,
        });
        uploaded.push(asset);
      }
      setMediaAssets((prev) => [...uploaded, ...prev]);
      setMediaLoaded(true);
      flash('ok', `Uploaded ${uploaded.length} image${uploaded.length === 1 ? '' : 's'} to Media Library.`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not upload image.');
    } finally {
      setMediaUploading(false);
      if (mediaInputRef.current) mediaInputRef.current.value = '';
    }
  };

  const handleDeleteMedia = async (mediaId: string) => {
    setBusy(true);
    try {
      await adminDeleteMediaAsset(mediaId);
      setMediaAssets((prev) => prev.filter((m) => m.id !== mediaId));
      setConfirmDeleteMediaId(null);
      flash('ok', 'Image removed from Media Library.');
    } catch {
      flash('err', 'Could not delete image.');
    } finally {
      setBusy(false);
    }
  };

  const navItems: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'media', label: 'Media', icon: ImageIcon },
    { id: 'orders', label: 'Orders', icon: ShoppingCart },
    { id: 'gift-cards', label: 'Gift Cards', icon: Gift },
    { id: 'popup-seo', label: 'Pop-Up & SEO', icon: Megaphone },
    { id: 'pages', label: 'Store Pages', icon: FileText },
    { id: 'inquiries', label: 'Inquiries', icon: Mail },
    ...(isPrimaryOwner ? [{ id: 'admins' as AdminTab, label: 'Admin Access', icon: ShieldCheck }] : []),
  ];

  const updateVariant = (idx: number, patch: Partial<ProductVariant>) => {
    if (!editingProduct) return;
    const next = editingProduct.variants.map((v, i) => (i === idx ? { ...v, ...patch } : v));
    setEditingProduct({ ...editingProduct, variants: next });
  };

  return (
    <div className="max-w-7xl mx-auto px-6 md:px-10 py-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E2DFD6] mb-8">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="inline-flex items-center gap-1.5 text-xs text-[#56605A] hover:text-[#1A211D] mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>View Live Storefront</span>
          </button>
          <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#1A211D]">
            Admin Dashboard
          </h1>
          <p className="text-xs text-[#56605A] mt-0.5">Signed in as {user.email}</p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={loadAllAdminData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#E2DFD6] bg-white text-xs font-medium text-[#1A211D] hover:bg-[#F2F0EA] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => signOutAccount()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#E2DFD6] bg-white text-xs font-medium text-[#1A211D] hover:bg-[#F2F0EA] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className={`mb-6 px-4 py-3 text-xs border ${
            notice.kind === 'ok'
              ? 'bg-[#EBF0ED] border-[#1B3B2F]/30 text-[#1B3B2F]'
              : 'bg-[#FDF3F3] border-[#E8C5C5] text-[#7F1D1D]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-[#F2F0EA] mb-8" role="tablist">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-white text-[#1A211D] shadow-sm'
                  : 'text-[#56605A] hover:text-[#1A211D]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
              {item.id === 'inquiries' && stats.newInquiries > 0 && (
                <span className="font-mono text-[11px] text-[#1B3B2F]">({stats.newInquiries})</span>
              )}
            </button>
          );
        })}
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Live Products', value: String(stats.totalProducts) },
              { label: 'Active COD Orders', value: String(stats.activeOrders) },
              { label: 'Total COD Volume', value: formatInr(stats.totalRevenue) },
              { label: 'Pending Collection', value: formatInr(stats.pendingCod) },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-white border border-[#E2DFD6] p-5">
                <div className="text-xs text-[#56605A] mb-2">{kpi.label}</div>
                <div className="font-display text-3xl text-[#1A211D] tabular-nums">{kpi.value}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E2DFD6] p-6">
              <h2 className="font-display text-2xl text-[#1A211D] mb-2">Storefront Status</h2>
              <ul className="divide-y divide-[#E2DFD6] text-sm">
                <li className="py-2.5 flex justify-between">
                  <span className="text-[#56605A]">Active Gift Cards</span>
                  <span className="tabular-nums font-medium">{stats.activeCards}</span>
                </li>
                <li className="py-2.5 flex justify-between">
                  <span className="text-[#56605A]">Pop-Up Announcement</span>
                  <span className="font-medium text-[#1B3B2F]">
                    {popupConfig.enabled ? 'Enabled' : 'Disabled'}
                  </span>
                </li>
                <li className="py-2.5 flex justify-between">
                  <span className="text-[#56605A]">Unread Inquiries</span>
                  <span className="tabular-nums font-medium">{stats.newInquiries}</span>
                </li>
              </ul>
            </div>

            <div className="bg-white border border-[#E2DFD6] p-6 flex flex-col justify-between">
              <div>
                <h2 className="font-display text-2xl text-[#1A211D] mb-2">Quick Actions</h2>
                <p className="text-sm text-[#56605A] mb-5">
                  Import default products to Firestore so every formulation can be edited or removed directly from this panel.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleSeedProducts}
                  disabled={busy}
                  className="px-4 py-2 bg-[#1B3B2F] text-[#FAF9F6] text-xs font-medium hover:bg-[#142D24] disabled:opacity-50 cursor-pointer"
                >
                  Import Default Catalog
                </button>
                <button
                  type="button"
                  onClick={() => setTab('gift-cards')}
                  className="px-4 py-2 border border-[#E2DFD6] bg-white text-xs font-medium text-[#1A211D] hover:bg-[#F2F0EA] cursor-pointer"
                >
                  Create Gift Card
                </button>
                <button
                  type="button"
                  onClick={() => setTab('popup-seo')}
                  className="px-4 py-2 border border-[#E2DFD6] bg-white text-xs font-medium text-[#1A211D] hover:bg-[#F2F0EA] cursor-pointer"
                >
                  Configure Pop-Up
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PRODUCTS */}
      {tab === 'products' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl text-[#1A211D]">Products Catalogue</h2>
              <p className="text-xs text-[#56605A]">
                {products.length === 0
                  ? 'No Firestore products saved yet. Storefront displays built-in defaults until imported or created.'
                  : `${products.length} products synced live from Firestore.`}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleSeedProducts}
                className="px-4 py-2 border border-[#E2DFD6] bg-white text-xs font-medium text-[#1A211D] hover:bg-[#F2F0EA] cursor-pointer"
              >
                Import Defaults
              </button>
              <button
                type="button"
                onClick={openNewProduct}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1B3B2F] text-[#FAF9F6] text-xs font-medium hover:bg-[#142D24] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Product</span>
              </button>
            </div>
          </div>

          {editingProduct && (
            <form onSubmit={handleSaveProduct} className="bg-white border border-[#1B3B2F] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-2xl text-[#1A211D]">
                  {isNewProduct ? 'Add New Product' : `Edit: ${editingProduct.name}`}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="text-xs text-[#56605A] hover:text-[#1A211D] cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-[#56605A] mb-1">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={editingProduct.name}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setEditingProduct({
                        ...editingProduct,
                        name: nextName,
                        slug: isNewProduct ? slugifyProductId(nextName) : editingProduct.slug,
                      });
                    }}
                    className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#56605A] mb-1">Category</label>
                  <select
                    value={editingProduct.category}
                    onChange={(e) => {
                      const cat = e.target.value as Product['category'];
                      setEditingProduct({
                        ...editingProduct,
                        category: cat,
                        categoryLabel: getCategoryLabel(cat),
                      });
                    }}
                    className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
                  >
                    <option value="oils">Herbal Oils</option>
                    <option value="supplements">Herbal Supplements</option>
                    <option value="cleansers">Herbal Cleansers</option>
                    <option value="combos">Value Combos</option>
                    <option value="gifts">Gift Cards</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#56605A] mb-1">Optional Label Tag</label>
                  <input
                    type="text"
                    value={editingProduct.tag || ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, tag: e.target.value })}
                    placeholder="Bestseller, New Batch..."
                    className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#56605A] mb-1">Subtitle *</label>
                  <input
                    type="text"
                    required
                    value={editingProduct.subtitle}
                    onChange={(e) => setEditingProduct({ ...editingProduct, subtitle: e.target.value })}
                    className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#56605A] mb-1">Short Note (Card)</label>
                  <input
                    type="text"
                    value={editingProduct.shortNote}
                    onChange={(e) => setEditingProduct({ ...editingProduct, shortNote: e.target.value })}
                    placeholder="Root strength · Daily care"
                    className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
                  />
                </div>
              </div>

              <ImageUploadField
                label="Product Image"
                value={editingProduct.imageUrl}
                onChange={(nextUrl) => setEditingProduct({ ...editingProduct, imageUrl: nextUrl })}
                uploadedByEmail={user.email || BOOTSTRAPPED_ADMIN_EMAIL}
                required
                presets={BUNDLED_IMAGE_PRESETS}
                maxDimension={1000}
                onUploaded={(asset) => {
                  setMediaAssets((prev) => [asset, ...prev.filter((m) => m.id !== asset.id)]);
                  flash('ok', `Uploaded "${asset.name}" to Media Library.`);
                }}
                onError={(msg) => flash('err', msg)}
              />

              {/* Additional Gallery Images for 5s Slider */}
              <div className="bg-[#FAF9F6] border border-[#E2DFD6] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="block text-xs font-medium text-[#1A211D]">
                      Additional Gallery Images (5s Auto-Slider)
                    </span>
                    <span className="text-[11px] text-[#56605A]">
                      Add up to 7 extra photos — customers see all images with thumbnails and a 5-second slider.
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      ref={galleryInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => handleUploadGalleryFiles(e.target.files)}
                    />
                    <button
                      type="button"
                      disabled={galleryUploading || (editingProduct.galleryImages?.length || 0) >= 7}
                      onClick={() => galleryInputRef.current?.click()}
                      className="h-8 px-3 border border-[#1B3B2F] bg-white text-xs font-medium text-[#1B3B2F] hover:bg-[#EBF0ED] disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {galleryUploading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ImagePlus className="w-3.5 h-3.5" />
                      )}
                      <span>{galleryUploading ? 'Uploading…' : 'Upload Photos'}</span>
                    </button>
                  </div>
                </div>

                {(editingProduct.galleryImages || []).length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 gap-2">
                    {(editingProduct.galleryImages || []).map((imgUrl, idx) => (
                      <div
                        key={`${imgUrl}-${idx}`}
                        className="relative group border border-[#E2DFD6] bg-white overflow-hidden"
                      >
                        <div className="aspect-square bg-white p-1 flex items-center justify-center">
                          <ProductImage
                            src={imgUrl}
                            alt={`Gallery image ${idx + 1}`}
                            className="max-w-full max-h-full w-auto h-auto object-contain"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingProduct({
                              ...editingProduct,
                              galleryImages: (editingProduct.galleryImages || []).filter(
                                (_, i) => i !== idx
                              ),
                            })
                          }
                          aria-label={`Remove gallery image ${idx + 1}`}
                          className="absolute top-1 right-1 w-6 h-6 bg-[#182B23]/85 text-white flex items-center justify-center hover:bg-[#7F1D1D] cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {(editingProduct.galleryImages?.length || 0) < 7 && (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={newGalleryUrl}
                      onChange={(e) => setNewGalleryUrl(e.target.value)}
                      placeholder="Paste image URL or media:// ID"
                      className="flex-1 h-9 px-2.5 text-xs bg-white border border-[#E2DFD6]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const trimmed = newGalleryUrl.trim();
                        if (!trimmed) return;
                        setEditingProduct({
                          ...editingProduct,
                          galleryImages: [...(editingProduct.galleryImages || []), trimmed].slice(
                            0,
                            7
                          ),
                        });
                        setNewGalleryUrl('');
                      }}
                      className="h-9 px-3 border border-[#E2DFD6] bg-white text-xs font-medium text-[#1A211D] hover:bg-[#F2F0EA] inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add URL</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="bg-[#FAF9F6] border border-[#E2DFD6] p-3.5 space-y-1.5">
                <label className="block text-xs font-medium text-[#1A211D]">
                  Individual Product Ad Page Link (URL Slug)
                </label>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <div className="flex-1 flex items-center bg-white border border-[#E2DFD6] h-9 overflow-hidden">
                    <span className="px-2.5 text-xs text-[#56605A] bg-[#F2F0EA] h-full inline-flex items-center border-r border-[#E2DFD6] shrink-0">
                      /product/
                    </span>
                    <input
                      type="text"
                      value={editingProduct.slug}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          slug: e.target.value
                            .toLowerCase()
                            .replace(/[^a-z0-9-]+/g, '-')
                            .replace(/^-+/, ''),
                        })
                      }
                      placeholder="kesh-veda-oil"
                      className="flex-1 min-w-0 h-full px-2.5 font-mono text-xs bg-white focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const slug = editingProduct.slug || slugifyProductId(editingProduct.name || 'product');
                      const url = `${window.location.origin}/product/${slug}`;
                      await navigator.clipboard.writeText(url).catch(() => {});
                      flash('ok', `Copied ad link: /product/${slug}`);
                    }}
                    className="h-9 px-3 border border-[#E2DFD6] bg-white text-xs font-medium text-[#1B3B2F] hover:bg-[#EBF0ED] inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Link</span>
                  </button>
                </div>
                <p className="text-[11px] text-[#56605A]">
                  Use this dedicated link in Facebook, Instagram, or Google ads—it opens straight to this product’s description and Cash on Delivery button.
                </p>
              </div>

              <RichTextEditor
                label="Product & Advertisement Description"
                value={editingProduct.description}
                onChange={(nextDesc) =>
                  setEditingProduct({ ...editingProduct, description: nextDesc })
                }
                maxLength={8000}
              />

              <div>
                <label className="block text-xs text-[#56605A] mb-1">Key Herbs (comma-separated)</label>
                <input
                  type="text"
                  value={herbsText}
                  onChange={(e) => setHerbsText(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
                />
              </div>

              <RichTextEditor
                label="How to Use"
                value={editingProduct.howToUse}
                onChange={(nextHowTo) =>
                  setEditingProduct({ ...editingProduct, howToUse: nextHowTo })
                }
                maxLength={4000}
                placeholder="Write step-by-step usage directions. Select text and click Bold, Italic, Heading, Bullets, or pick a Font."
              />

              {/* Variants */}
              <div className="pt-3 border-t border-[#E2DFD6]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-[#1A211D]">Pack Variants & Pricing</span>
                  {editingProduct.variants.length < 8 && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditingProduct({
                          ...editingProduct,
                          variants: [
                            ...editingProduct.variants,
                            {
                              id: `pack-${editingProduct.variants.length + 1}`,
                              label: 'Combo Pack',
                              priceInr: 499,
                              mrpInr: 799,
                              inStock: true,
                            },
                          ],
                        })
                      }
                      className="text-xs text-[#1B3B2F] hover:underline cursor-pointer"
                    >
                      + Add Variant
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {editingProduct.variants.map((v, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        value={v.label}
                        onChange={(e) => updateVariant(idx, { label: e.target.value })}
                        placeholder="Pack label"
                        className="col-span-4 h-9 px-2.5 text-xs bg-[#FAF9F6] border border-[#E2DFD6]"
                      />
                      <input
                        type="number"
                        value={v.priceInr}
                        onChange={(e) => updateVariant(idx, { priceInr: Number(e.target.value) })}
                        placeholder="Price"
                        className="col-span-2 h-9 px-2.5 text-xs bg-[#FAF9F6] border border-[#E2DFD6] tabular-nums"
                      />
                      <input
                        type="number"
                        value={v.mrpInr}
                        onChange={(e) => updateVariant(idx, { mrpInr: Number(e.target.value) })}
                        placeholder="MRP"
                        className="col-span-2 h-9 px-2.5 text-xs bg-[#FAF9F6] border border-[#E2DFD6] tabular-nums"
                      />
                      <label className="col-span-3 h-9 px-2 flex items-center gap-1.5 text-xs text-[#1A211D] bg-[#FAF9F6] border border-[#E2DFD6] cursor-pointer whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={v.inStock}
                          onChange={(e) => updateVariant(idx, { inStock: e.target.checked })}
                          className="w-3.5 h-3.5 accent-[#1B3B2F]"
                        />
                        <span>{v.inStock ? 'In Stock' : 'Out of Stock'}</span>
                      </label>
                      {editingProduct.variants.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditingProduct({
                              ...editingProduct,
                              variants: editingProduct.variants.filter((_, i) => i !== idx),
                            })
                          }
                          aria-label="Remove variant"
                          className="col-span-1 h-9 flex items-center justify-center text-[#56605A] hover:text-[#7F1D1D] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="px-6 py-2.5 bg-[#1B3B2F] text-[#FAF9F6] text-xs font-medium hover:bg-[#142D24] disabled:opacity-50 cursor-pointer"
                >
                  Save Product
                </button>
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-5 py-2.5 border border-[#E2DFD6] bg-white text-xs text-[#1A211D] hover:bg-[#F2F0EA] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-[#E2DFD6] overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2DFD6] bg-[#FAF9F6] text-xs text-[#56605A]">
                <tr>
                  <th className="py-3 px-4 font-medium">Product</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Starting Price</th>
                  <th className="py-3 px-4 font-medium">Stock</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2DFD6]">
                {products.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-4 text-center text-xs text-[#56605A]">
                      Click “Import Defaults” above to load all 6 built-in products into Firestore for editing, stock toggles, or deletion.
                    </td>
                  </tr>
                ) : (
                  products.map((p) => {
                    const inStockCount = p.variants.filter((v) => v.inStock).length;
                    const stockLabel =
                      inStockCount === 0
                        ? 'Out of Stock'
                        : inStockCount < p.variants.length
                          ? `Partial (${inStockCount}/${p.variants.length})`
                          : 'In Stock';
                    const allOut = inStockCount === 0;
                    return (
                      <tr key={p.id}>
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#1A211D]">{p.name}</div>
                          <div className="font-mono text-[11px] text-[#56605A]">
                            /product/{p.slug || p.id}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#56605A]">{p.categoryLabel}</td>
                        <td className="py-3 px-4 tabular-nums">
                          {formatInr(p.variants[0]?.priceInr || 0)}
                        </td>
                        <td className="py-3 px-4 text-xs whitespace-nowrap">
                          <span
                            className={`font-medium ${
                              allOut ? 'text-[#7F1D1D]' : 'text-[#1B3B2F]'
                            }`}
                          >
                            {stockLabel}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {confirmDeleteProductId === p.id ? (
                            <div className="inline-flex items-center gap-2 text-xs">
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(p.id)}
                                className="px-2.5 py-1 bg-[#7F1D1D] text-white cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProductId(null)}
                                className="px-2.5 py-1 border border-[#E2DFD6] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={async () => {
                                  const url = `${window.location.origin}/product/${p.slug || p.id}`;
                                  await navigator.clipboard.writeText(url).catch(() => {});
                                  setCopiedSlugId(p.id);
                                  flash('ok', `Copied ad link for ${p.name}`);
                                  window.setTimeout(() => setCopiedSlugId(null), 1500);
                                }}
                                aria-label={`Copy ad link for ${p.name}`}
                                title="Copy individual product ad link"
                                className="px-2 py-1.5 text-xs border border-[#E2DFD6] bg-white text-[#1B3B2F] hover:bg-[#EBF0ED] inline-flex items-center gap-1 cursor-pointer"
                              >
                                {copiedSlugId === p.id ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    <span>Ad Link</span>
                                  </>
                                )}
                              </button>
                              {onOpenProductPage && (
                                <button
                                  type="button"
                                  onClick={() => onOpenProductPage(p.slug || p.id)}
                                  aria-label={`Open page for ${p.name}`}
                                  title="Open individual product page"
                                  className="p-1.5 text-[#56605A] hover:text-[#1B3B2F] cursor-pointer"
                                >
                                  <ExternalLink className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleToggleProductStock(p)}
                                className="px-2.5 py-1.5 text-xs font-medium border border-[#E2DFD6] bg-[#FAF9F6] text-[#1A211D] hover:border-[#1B3B2F] disabled:opacity-50 cursor-pointer"
                              >
                                {allOut ? 'Mark In Stock' : 'Out of Stock'}
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditProduct(p)}
                                aria-label={`Edit ${p.name}`}
                                className="p-1.5 text-[#56605A] hover:text-[#1B3B2F] cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProductId(p.id)}
                                aria-label={`Delete ${p.name}`}
                                className="p-1.5 text-[#56605A] hover:text-[#7F1D1D] cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl text-[#1A211D]">All Customer Orders</h2>
            <select
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value as OrderStatus | 'all')}
              className="h-9 px-3 text-xs bg-white border border-[#E2DFD6]"
            >
              <option value="all">All Statuses</option>
              <option value="confirmed">Confirmed</option>
              <option value="preparing">Preparing</option>
              <option value="shipped">Shipped</option>
              <option value="delivered">Delivered</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="bg-white border border-[#E2DFD6] p-10 text-center text-sm text-[#56605A]">
              No matching orders found.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((order) => (
                <div key={order.id} className="bg-white border border-[#E2DFD6] p-5">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#56605A] mb-1">
                        <span className="font-mono font-medium text-[#1A211D]">
                          {order.orderNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{order.customerName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{order.customerEmail}</span>
                      </div>
                      <p className="text-sm font-medium text-[#1A211D]">{order.summaryTitle}</p>
                      <p className="text-xs text-[#56605A] mt-0.5 tabular-nums">
                        Total COD: {formatInr(order.totalInr)}
                        {order.discountInr ? ` (Gift Card -${formatInr(order.discountInr)})` : ''} · {order.city}, {order.state} - {order.postalCode}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        value={order.orderStatus}
                        onChange={(e) => handleOrderStatusChange(order.id, e.target.value as OrderStatus)}
                        className="h-9 px-2.5 text-xs bg-[#FAF9F6] border border-[#E2DFD6]"
                      >
                        <option value="confirmed">Confirmed</option>
                        <option value="preparing">Preparing</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => handleToggleOrder(order.id)}
                        className="px-3 h-9 text-xs border border-[#E2DFD6] hover:bg-[#F2F0EA] cursor-pointer"
                      >
                        {expandedOrderId === order.id ? 'Hide' : 'Details'}
                      </button>

                      {confirmDeleteOrderId === order.id ? (
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteOrder(order.id)}
                            className="px-2.5 h-9 text-xs bg-[#7F1D1D] text-white cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteOrderId(null)}
                            className="px-2.5 h-9 text-xs border border-[#E2DFD6] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteOrderId(order.id)}
                          aria-label={`Delete order ${order.orderNumber}`}
                          className="h-9 px-2.5 border border-[#E2DFD6] text-[#56605A] hover:text-[#7F1D1D] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {expandedOrderId === order.id && (
                    <div className="mt-4 pt-4 border-t border-[#E2DFD6] text-xs space-y-2 text-[#56605A]">
                      <div>
                        <span className="font-medium text-[#1A211D]">Address:</span>{' '}
                        {order.addressLine1}
                        {order.addressLine2 ? `, ${order.addressLine2}` : ''}, {order.city}, {order.state} - {order.postalCode} · Phone: {order.phone}
                      </div>
                      {(orderItemsMap[order.id] || []).length > 0 && (
                        <ul className="space-y-1 pt-2">
                          {(orderItemsMap[order.id] || []).map((item) => (
                            <li key={item.id} className="flex justify-between">
                              <span>
                                {item.productName} ({item.variantLabel}) × {item.quantity}
                              </span>
                              <span className="tabular-nums">{formatInr(item.lineTotalInr)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* GIFT CARDS */}
      {tab === 'gift-cards' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form onSubmit={handleCreateGiftCard} className="lg:col-span-5 bg-white border border-[#E2DFD6] p-6 space-y-4 h-fit">
            <h2 className="font-display text-2xl text-[#1A211D]">Issue New Gift Card</h2>

            <div>
              <label className="block text-xs text-[#56605A] mb-1">Voucher Code *</label>
              <input
                type="text"
                required
                value={newCard.code}
                onChange={(e) => setNewCard({ ...newCard, code: e.target.value.toUpperCase() })}
                className="w-full h-10 px-3 font-mono text-sm bg-[#FAF9F6] border border-[#E2DFD6] uppercase"
              />
            </div>

            <div>
              <label className="block text-xs text-[#56605A] mb-1">Value (₹) *</label>
              <input
                type="number"
                min={50}
                max={50000}
                required
                value={newCard.amountInr}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setNewCard({ ...newCard, amountInr: val, balanceInr: val });
                }}
                className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6] tabular-nums"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#56605A] mb-1">Recipient Name</label>
                <input
                  type="text"
                  value={newCard.recipientName}
                  onChange={(e) => setNewCard({ ...newCard, recipientName: e.target.value })}
                  className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#56605A] mb-1">Recipient Email</label>
                <input
                  type="email"
                  value={newCard.recipientEmail}
                  onChange={(e) => setNewCard({ ...newCard, recipientEmail: e.target.value })}
                  className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#56605A] mb-1">Personal Message</label>
              <input
                type="text"
                value={newCard.message}
                onChange={(e) => setNewCard({ ...newCard, message: e.target.value })}
                className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full h-10 bg-[#1B3B2F] text-[#FAF9F6] text-xs font-medium hover:bg-[#142D24] disabled:opacity-50 cursor-pointer"
            >
              Create Gift Card
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#E2DFD6] overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2DFD6] bg-[#FAF9F6] text-xs text-[#56605A]">
                <tr>
                  <th className="py-3 px-4 font-medium">Code</th>
                  <th className="py-3 px-4 font-medium">Balance</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2DFD6]">
                {giftCards.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 px-4 text-center text-xs text-[#56605A]">
                      No gift cards created yet. Issue your first code on the left.
                    </td>
                  </tr>
                ) : (
                  giftCards.map((card) => (
                    <tr key={card.code}>
                      <td className="py-3 px-4">
                        <div className="font-mono text-xs font-medium text-[#1A211D]">{card.code}</div>
                        {card.recipientName && (
                          <div className="text-[11px] text-[#56605A]">{card.recipientName}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 tabular-nums text-xs">
                        {formatInr(card.balanceInr)} / {formatInr(card.amountInr)}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleToggleGiftCard(card)}
                          className={`text-xs font-medium cursor-pointer ${
                            card.active ? 'text-[#1B3B2F]' : 'text-[#56605A]'
                          }`}
                        >
                          {card.active ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {confirmDeleteCardCode === card.code ? (
                          <div className="inline-flex gap-1.5 text-xs">
                            <button
                              type="button"
                              onClick={() => handleDeleteGiftCard(card.code)}
                              className="px-2 py-1 bg-[#7F1D1D] text-white cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteCardCode(null)}
                              className="px-2 py-1 border border-[#E2DFD6] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                await navigator.clipboard.writeText(card.code).catch(() => {});
                                setCopiedCode(card.code);
                                window.setTimeout(() => setCopiedCode(null), 1500);
                              }}
                              aria-label={`Copy ${card.code}`}
                              className="p-1.5 text-[#56605A] hover:text-[#1B3B2F] cursor-pointer"
                            >
                              {copiedCode === card.code ? (
                                <Check className="w-3.5 h-3.5 text-[#1B3B2F]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteCardCode(card.code)}
                              aria-label={`Delete ${card.code}`}
                              className="p-1.5 text-[#56605A] hover:text-[#7F1D1D] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* POP-UP & SEO */}
      {tab === 'popup-seo' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <form onSubmit={handleSavePopup} className="bg-white border border-[#E2DFD6] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl text-[#1A211D]">Pop-Up Announcement</h2>
              <button
                type="button"
                onClick={() => onPreviewPopup(popupDraft)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B3B2F] hover:underline cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview Pop-Up</span>
              </button>
            </div>

            <label className="flex items-center gap-2.5 text-sm text-[#1A211D] cursor-pointer">
              <input
                type="checkbox"
                checked={popupDraft.enabled}
                onChange={(e) => setPopupDraft({ ...popupDraft, enabled: e.target.checked })}
                className="w-4 h-4 accent-[#1B3B2F]"
              />
              <span>Show pop-up message to storefront visitors</span>
            </label>

            <div>
              <label className="block text-xs text-[#56605A] mb-1">Headline</label>
              <input
                type="text"
                value={popupDraft.title}
                onChange={(e) => setPopupDraft({ ...popupDraft, title: e.target.value })}
                className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#56605A] mb-1">Message</label>
              <textarea
                rows={3}
                value={popupDraft.message}
                onChange={(e) => setPopupDraft({ ...popupDraft, message: e.target.value })}
                className="w-full p-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#56605A] mb-1">Optional Gift / Promo Code</label>
                <input
                  type="text"
                  value={popupDraft.promoCode}
                  onChange={(e) =>
                    setPopupDraft({ ...popupDraft, promoCode: e.target.value.toUpperCase() })
                  }
                  placeholder="AYV-GIFT-500"
                  className="w-full h-10 px-3 font-mono text-xs bg-[#FAF9F6] border border-[#E2DFD6] uppercase"
                />
              </div>
              <div>
                <label className="block text-xs text-[#56605A] mb-1">Button Label</label>
                <input
                  type="text"
                  value={popupDraft.ctaLabel}
                  onChange={(e) => setPopupDraft({ ...popupDraft, ctaLabel: e.target.value })}
                  className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#56605A] mb-1">Button Destination</label>
              <select
                value={popupDraft.ctaRoute}
                onChange={(e) =>
                  setPopupDraft({ ...popupDraft, ctaRoute: e.target.value as PopupConfig['ctaRoute'] })
                }
                className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
              >
                <option value="home">Storefront Home</option>
                <option value="gift-cards">Gift Cards Page</option>
                <option value="about">About Us Page</option>
                <option value="contact">Contact Us Page</option>
              </select>
            </div>

            <ImageUploadField
              label="Optional Pop-Up Banner Image"
              value={popupDraft.imageUrl || ''}
              onChange={(nextUrl) => setPopupDraft({ ...popupDraft, imageUrl: nextUrl })}
              uploadedByEmail={user.email || BOOTSTRAPPED_ADMIN_EMAIL}
              allowClear
              previewAspect="wide"
              maxDimension={900}
              onUploaded={(asset) => {
                setMediaAssets((prev) => [asset, ...prev.filter((m) => m.id !== asset.id)]);
                flash('ok', `Uploaded "${asset.name}" for Pop-Up banner.`);
              }}
              onError={(msg) => flash('err', msg)}
            />

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="px-6 py-2.5 bg-[#1B3B2F] text-[#FAF9F6] text-xs font-medium hover:bg-[#142D24] disabled:opacity-50 cursor-pointer"
              >
                Save Pop-Up
              </button>
              <button
                type="button"
                onClick={() => setPopupDraft(DEFAULT_POPUP_CONFIG)}
                className="px-4 py-2.5 border border-[#E2DFD6] text-xs cursor-pointer"
              >
                Reset
              </button>
            </div>
          </form>

          <form onSubmit={handleSaveSeo} className="bg-white border border-[#E2DFD6] p-6 space-y-4">
            <h2 className="font-display text-2xl text-[#1A211D]">SEO Meta & Store Details</h2>

            <div>
              <label className="block text-xs text-[#56605A] mb-1">
                Meta Title ({seoDraft.metaTitle.length}/60 recommended)
              </label>
              <input
                type="text"
                value={seoDraft.metaTitle}
                onChange={(e) => setSeoDraft({ ...seoDraft, metaTitle: e.target.value })}
                className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#56605A] mb-1">
                Meta Description ({seoDraft.metaDescription.length}/160 recommended)
              </label>
              <textarea
                rows={3}
                value={seoDraft.metaDescription}
                onChange={(e) => setSeoDraft({ ...seoDraft, metaDescription: e.target.value })}
                className="w-full p-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#56605A] mb-1">Top Announcement Bar Text</label>
              <input
                type="text"
                value={seoDraft.announcementText}
                onChange={(e) => setSeoDraft({ ...seoDraft, announcementText: e.target.value })}
                className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#56605A] mb-1">Contact Email</label>
                <input
                  type="email"
                  value={seoDraft.contactEmail}
                  onChange={(e) => setSeoDraft({ ...seoDraft, contactEmail: e.target.value })}
                  className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#56605A] mb-1">Contact Phone</label>
                <input
                  type="text"
                  value={seoDraft.contactPhone}
                  onChange={(e) => setSeoDraft({ ...seoDraft, contactPhone: e.target.value })}
                  className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#56605A] mb-1">Store Address</label>
              <input
                type="text"
                value={seoDraft.storeAddress}
                onChange={(e) => setSeoDraft({ ...seoDraft, storeAddress: e.target.value })}
                className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
              />
            </div>

            <ImageUploadField
              label="Homepage Hero Banner Image (Optional)"
              value={seoDraft.heroImageUrl || ''}
              onChange={(nextUrl) => setSeoDraft({ ...seoDraft, heroImageUrl: nextUrl })}
              uploadedByEmail={user.email || BOOTSTRAPPED_ADMIN_EMAIL}
              allowClear
              previewAspect="wide"
              maxDimension={1200}
              placeholder="Leave empty to use default Ayuvera banner"
              onUploaded={(asset) => {
                setMediaAssets((prev) => [asset, ...prev.filter((m) => m.id !== asset.id)]);
                flash('ok', `Uploaded "${asset.name}" for Hero banner.`);
              }}
              onError={(msg) => flash('err', msg)}
            />

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="px-6 py-2.5 bg-[#1B3B2F] text-[#FAF9F6] text-xs font-medium hover:bg-[#142D24] disabled:opacity-50 cursor-pointer"
              >
                Save SEO & Info
              </button>
              <button
                type="button"
                onClick={() => setSeoDraft(DEFAULT_SEO)}
                className="px-4 py-2.5 border border-[#E2DFD6] text-xs cursor-pointer"
              >
                Reset Defaults
              </button>
            </div>
          </form>
        </div>
      )}

      {/* STORE PAGES */}
      {tab === 'pages' && (
        <form onSubmit={handleSavePages} className="bg-white border border-[#E2DFD6] p-6 md:p-8 space-y-5 max-w-3xl">
          <h2 className="font-display text-2xl text-[#1A211D]">Edit Storefront Pages</h2>
          <p className="text-xs text-[#56605A]">
            Changes apply immediately to your About Us, Privacy Policy, and Cookies Policy pages.
          </p>

          <div>
            <label className="block text-xs text-[#56605A] mb-1">About Us Headline</label>
            <input
              type="text"
              value={pagesDraft.aboutHeadline}
              onChange={(e) => setPagesDraft({ ...pagesDraft, aboutHeadline: e.target.value })}
              className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#56605A] mb-1">About Us Story</label>
            <textarea
              rows={3}
              value={pagesDraft.aboutStory}
              onChange={(e) => setPagesDraft({ ...pagesDraft, aboutStory: e.target.value })}
              className="w-full p-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#56605A] mb-1">About Us Mission</label>
            <textarea
              rows={3}
              value={pagesDraft.aboutMission}
              onChange={(e) => setPagesDraft({ ...pagesDraft, aboutMission: e.target.value })}
              className="w-full p-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#56605A] mb-1">Privacy Policy Introduction</label>
            <textarea
              rows={2}
              value={pagesDraft.privacyIntro}
              onChange={(e) => setPagesDraft({ ...pagesDraft, privacyIntro: e.target.value })}
              className="w-full p-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#56605A] mb-1">Cookies Policy Introduction</label>
            <textarea
              rows={2}
              value={pagesDraft.cookiesIntro}
              onChange={(e) => setPagesDraft({ ...pagesDraft, cookiesIntro: e.target.value })}
              className="w-full p-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="px-6 py-2.5 bg-[#1B3B2F] text-[#FAF9F6] text-xs font-medium hover:bg-[#142D24] disabled:opacity-50 cursor-pointer"
            >
              Save Page Copy
            </button>
            <button
              type="button"
              onClick={() => setPagesDraft(DEFAULT_PAGES_CONTENT)}
              className="px-4 py-2.5 border border-[#E2DFD6] text-xs cursor-pointer"
            >
              Restore Defaults
            </button>
          </div>
        </form>
      )}

      {/* INQUIRIES */}
      {tab === 'inquiries' && (
        <div className="space-y-4">
          <h2 className="font-display text-2xl text-[#1A211D]">Contact Us Inquiries</h2>
          {inquiries.length === 0 ? (
            <div className="bg-white border border-[#E2DFD6] p-10 text-center text-sm text-[#56605A]">
              No customer messages yet.
            </div>
          ) : (
            inquiries.map((inq) => (
              <div key={inq.id} className="bg-white border border-[#E2DFD6] p-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#56605A]">
                      <span className="font-medium text-[#1A211D]">{inq.name}</span>
                      <span aria-hidden="true">·</span>
                      <span>{inq.email}</span>
                      {inq.phone && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{inq.phone}</span>
                        </>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-[#1A211D]">{inq.subject}</h3>
                    <p className="text-sm text-[#56605A] leading-relaxed">{inq.message}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={inq.status}
                      onChange={async (e) => {
                        const status = e.target.value as InquiryStatus;
                        try {
                          await adminUpdateInquiryStatus(inq.id, status);
                          setInquiries((prev) =>
                            prev.map((row) => (row.id === inq.id ? { ...row, status } : row))
                          );
                          flash('ok', `Inquiry marked ${status}.`);
                        } catch {
                          flash('err', 'Could not update inquiry.');
                        }
                      }}
                      className="h-9 px-2.5 text-xs bg-[#FAF9F6] border border-[#E2DFD6]"
                    >
                      <option value="new">New</option>
                      <option value="read">Read</option>
                      <option value="resolved">Resolved</option>
                    </select>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await adminDeleteInquiry(inq.id);
                          setInquiries((prev) => prev.filter((r) => r.id !== inq.id));
                          flash('ok', 'Inquiry deleted.');
                        } catch {
                          flash('err', 'Could not delete inquiry.');
                        }
                      }}
                      aria-label={`Delete inquiry from ${inq.name}`}
                      className="h-9 px-2.5 border border-[#E2DFD6] text-[#56605A] hover:text-[#7F1D1D] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
      {/* MEDIA LIBRARY */}
      {tab === 'media' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl text-[#1A211D]">Media Library</h2>
              <p className="text-xs text-[#56605A] mt-0.5">
                Upload images from your computer or phone to use in Products, the Homepage Hero Banner, Pop-Up announcements, or anywhere via their <span className="font-mono">media://</span> link.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                ref={mediaInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/*"
                multiple
                className="hidden"
                onChange={(e) => handleMediaFileUpload(e.target.files)}
              />
              <button
                type="button"
                disabled={mediaUploading}
                onClick={() => mediaInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1B3B2F] text-[#FAF9F6] text-xs font-medium hover:bg-[#142D24] disabled:opacity-50 cursor-pointer"
              >
                {mediaUploading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="w-3.5 h-3.5" />
                )}
                <span>{mediaUploading ? 'Uploading…' : 'Upload Images'}</span>
              </button>
              <button
                type="button"
                onClick={loadMediaLibrary}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 border border-[#E2DFD6] bg-white text-xs text-[#1A211D] hover:bg-[#F2F0EA] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {mediaAssets.length === 0 ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleMediaFileUpload(e.dataTransfer.files);
              }}
              className="bg-white border border-dashed border-[#C9C4B8] p-12 text-center space-y-3"
            >
              <ImagePlus className="w-8 h-8 text-[#56605A]/60 mx-auto" strokeWidth={1.4} />
              <p className="text-sm text-[#1A211D] font-medium">No uploaded images yet</p>
              <p className="text-xs text-[#56605A] max-w-sm mx-auto">
                Drag and drop JPG, PNG, or WebP files here—or click Upload Images above. Photos are automatically compressed so your storefront loads fast.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {mediaAssets.map((asset) => {
                const refUrl = toMediaUrl(asset.id);
                return (
                  <div key={asset.id} className="bg-white border border-[#E2DFD6] flex flex-col">
                    <div className="aspect-square bg-white p-1.5 flex items-center justify-center overflow-hidden border-b border-[#E2DFD6]">
                      <img
                        src={asset.dataUrl}
                        alt={asset.name}
                        className="max-w-full max-h-full w-auto h-auto object-contain"
                      />
                    </div>
                    <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[#1A211D] truncate" title={asset.name}>
                          {asset.name}
                        </div>
                        <div className="text-[11px] text-[#56605A] tabular-nums">
                          {asset.width}×{asset.height} · {formatBytes(asset.sizeBytes)}
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#E2DFD6]">
                        <button
                          type="button"
                          onClick={async () => {
                            await navigator.clipboard.writeText(refUrl).catch(() => {});
                            setCopiedMediaId(asset.id);
                            window.setTimeout(() => setCopiedMediaId(null), 1500);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1B3B2F] hover:underline cursor-pointer"
                        >
                          {copiedMediaId === asset.id ? (
                            <>
                              <Check className="w-3 h-3" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy Link</span>
                            </>
                          )}
                        </button>
                        {confirmDeleteMediaId === asset.id ? (
                          <div className="inline-flex items-center gap-1 text-[11px]">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDeleteMedia(asset.id)}
                              className="px-2 py-0.5 bg-[#7F1D1D] text-white cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteMediaId(null)}
                              className="px-1.5 py-0.5 border border-[#E2DFD6] cursor-pointer"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteMediaId(asset.id)}
                            aria-label={`Delete ${asset.name}`}
                            className="p-1 text-[#56605A] hover:text-[#7F1D1D] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ADMIN ACCESS (Primary Owner Only) */}
      {tab === 'admins' && isPrimaryOwner && (
        <div className="space-y-6 max-w-3xl">
          <div>
            <h2 className="font-display text-2xl text-[#1A211D]">Admin Access</h2>
            <p className="text-xs text-[#56605A] mt-1">
              Add additional verified Google email addresses to grant access to this Admin Dashboard. Only the primary owner can add or remove co-admins.
            </p>
          </div>

          <form onSubmit={handleAddAdminEmail} className="bg-white border border-[#E2DFD6] p-6 space-y-4">
            <h3 className="text-sm font-semibold text-[#1A211D]">Add Co-Admin Email</h3>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-6">
                <label className="block text-xs text-[#56605A] mb-1">Google Email Address</label>
                <input
                  type="email"
                  required
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="partner@gmail.com"
                  className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-xs text-[#56605A] mb-1">Label / Note (Optional)</label>
                <input
                  type="text"
                  maxLength={80}
                  value={newAdminLabel}
                  onChange={(e) => setNewAdminLabel(e.target.value)}
                  placeholder="Store Manager"
                  className="w-full h-10 px-3 text-sm bg-[#FAF9F6] border border-[#E2DFD6]"
                />
              </div>
              <div className="sm:col-span-2 flex items-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full h-10 px-4 bg-[#1B3B2F] text-[#FAF9F6] text-xs font-medium hover:bg-[#142D24] disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </form>

          <div className="bg-white border border-[#E2DFD6] divide-y divide-[#E2DFD6]">
            <div className="px-5 py-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-sm font-medium text-[#1A211D] truncate">
                  {BOOTSTRAPPED_ADMIN_EMAIL}
                </div>
                <div className="text-xs text-[#56605A]">Primary Owner · Cannot be removed</div>
              </div>
              <span className="text-xs font-medium text-[#1B3B2F] shrink-0">Owner</span>
            </div>

            {adminEmails.length === 0 ? (
              <div className="px-5 py-6 text-xs text-[#56605A]">
                No co-admin emails added yet. Enter a Google email above to grant dashboard access.
              </div>
            ) : (
              adminEmails.map((row) => (
                <div key={row.email} className="px-5 py-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#1A211D] truncate">{row.email}</div>
                    <div className="text-xs text-[#56605A]">
                      {row.label ? `${row.label} · ` : ''}
                      Added {new Date(row.addedAtIso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {confirmRemoveAdminEmail === row.email ? (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRemoveAdminEmail(row.email)}
                          className="px-3 py-1.5 bg-[#7F1D1D] text-white text-xs font-medium hover:bg-[#661717] disabled:opacity-50 cursor-pointer"
                        >
                          Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveAdminEmail(null)}
                          className="px-3 py-1.5 border border-[#E2DFD6] text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveAdminEmail(row.email)}
                        aria-label={`Remove admin access for ${row.email}`}
                        className="h-9 px-2.5 border border-[#E2DFD6] text-[#56605A] hover:text-[#7F1D1D] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
