import { useEffect } from 'react';
import { RouteKey, SeoConfig } from '../types/store';

export const DEFAULT_SEO: SeoConfig = {
  metaTitle: 'Ayuvera Natural – Ayurvedic Oils & Herbal Supplements',
  metaDescription:
    'Shop pure Ayurvedic herbal oils, cleansers, and daily supplements from Ayuvera Natural. Enjoy Cash on Delivery across India.',
  announcementText: 'Cash on Delivery across India · Free shipping above ₹499',
  contactEmail: 'care@ayuvera.co.in',
  contactPhone: '+91 98260 00000',
  storeAddress: 'Sarangpur, District Rajgarh, Madhya Pradesh 465697, India',
};

function setMetaTag(selector: string, attribute: 'name' | 'property', key: string, value: string) {
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attribute, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', value);
}

function setCanonical(url: string) {
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

export function getRouteSeo(route: RouteKey, seo: SeoConfig): { title: string; description: string; path: string } {
  switch (route) {
    case 'about':
      return {
        title: 'About Us – Ayuvera Natural | Ayurvedic Craft',
        description:
          'Discover Ayuvera Natural from Sarangpur, Madhya Pradesh. Learn how we craft pure herbal oils and daily Ayurvedic supplements from in-house extracts.',
        path: '/about',
      };
    case 'contact':
      return {
        title: 'Contact Us – Ayuvera Natural Customer Care',
        description:
          'Reach Ayuvera Natural for Cash on Delivery order support, herbal product guidance, or wholesale inquiries. Our Sarangpur team responds within 24 hours.',
        path: '/contact',
      };
    case 'privacy':
      return {
        title: 'Privacy Policy – Ayuvera Natural',
        description:
          'Read how Ayuvera Natural protects your Google Sign-In details, Cash on Delivery shipping addresses, and order history.',
        path: '/privacy-policy',
      };
    case 'cookies':
      return {
        title: 'Cookies Policy – Ayuvera Natural',
        description:
          'Learn how Ayuvera Natural uses essential browser storage and cookies for shopping bags, Google Sign-In sessions, and preferences.',
        path: '/cookies',
      };
    case 'gift-cards':
      return {
        title: 'Gift Cards – Ayuvera Natural Wellness Vouchers',
        description:
          'Share authentic Ayurvedic self-care with Ayuvera Natural Gift Cards. Purchase wellness vouchers or redeem a gift card code at Cash on Delivery checkout.',
        path: '/gift-cards',
      };
    case 'admin':
      return {
        title: 'Admin Dashboard – Ayuvera Natural',
        description: 'Authorized store management dashboard for Ayuvera Natural.',
        path: '/admin',
      };
    default:
      return {
        title: seo.metaTitle || DEFAULT_SEO.metaTitle,
        description: seo.metaDescription || DEFAULT_SEO.metaDescription,
        path: '/',
      };
  }
}

export function usePageSeo(
  route: RouteKey,
  seo: SeoConfig,
  productSeo?: { title: string; description: string; slug: string } | null
): void {
  useEffect(() => {
    const base = getRouteSeo(route, seo);
    const title =
      route === 'product' && productSeo
        ? `${productSeo.title} – Ayuvera Natural`
        : base.title;
    const description =
      route === 'product' && productSeo
        ? productSeo.description.slice(0, 160)
        : base.description;
    const path =
      route === 'product' && productSeo
        ? `/product/${productSeo.slug}`
        : base.path;

    document.title = title;
    setMetaTag('meta[name="description"]', 'name', 'description', description);
    setMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
    setMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
    setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', title);
    setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);
    const canonicalUrl = `${window.location.origin}${path}`;
    setMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    setCanonical(canonicalUrl);
  }, [route, seo.metaTitle, seo.metaDescription, productSeo?.title, productSeo?.description, productSeo?.slug]);
}
