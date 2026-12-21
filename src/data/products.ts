import {
  CustomerReview,
  HerbProfile,
  PagesContentConfig,
  PopupConfig,
  Product,
} from '../types/store';

export const FREE_SHIPPING_THRESHOLD_INR = 499;
export const STANDARD_SHIPPING_FEE_INR = 49;

export const HERO_IMAGE_URL = '/src/assets/images/hero_ayuvera_botanicals_1797853931970.jpg';

export const BUNDLED_IMAGE_PRESETS: { label: string; url: string }[] = [
  { label: 'Kesh Veda Hair Oil Bottle', url: '/src/assets/images/product_kesh_veda_oil_1797853931495.jpg' },
  { label: 'Herbal Shampoo Bottle', url: '/src/assets/images/product_kesh_veda_shampoo_1797853932222.jpg' },
  { label: 'Ashwagandha Supplement Jar', url: '/src/assets/images/product_ashwagandha_supplement_1797853933802.jpg' },
  { label: 'Kumkumadi Facial Oil Dropper', url: '/src/assets/images/product_kumkumadi_serum_1797853932560.jpg' },
  { label: 'Triphala Powder Jar', url: '/src/assets/images/product_triphala_vitality_1797853933822.jpg' },
  { label: 'Botanical Mortar Hero', url: HERO_IMAGE_URL },
];

export const DEFAULT_POPUP_CONFIG: PopupConfig = {
  enabled: false,
  title: 'Festive Wellness Dispatch',
  message:
    'Enjoy complimentary Cash on Delivery shipping on orders above ₹499 across India. Explore our fresh batch of Kesh Veda Hair Oil and daily herbal supplements.',
  promoCode: '',
  ctaLabel: 'Shop Formulations',
  ctaRoute: 'home',
};

export const DEFAULT_PAGES_CONTENT: PagesContentConfig = {
  aboutHeadline: 'Rooted in Sarangpur. Formulated with honest botanicals.',
  aboutStory:
    'Ayuvera Natural began with a simple observation: authentic Ayurvedic care should not depend on heavily diluted commercial extracts or inflated retail markups. From our extraction room in Sarangpur, Madhya Pradesh, we source raw herbs directly, slow-infuse oils using classical methods, and bottle daily supplements free from synthetic fillers.',
  aboutMission:
    'Every bottle of Kesh Veda Hair Oil, sulfate-free Reetha cleanser, and daily herbal capsule is crafted in small batches for real potency, transparent labelling, and straightforward Cash on Delivery accessibility across India.',
  privacyIntro:
    'Ayuvera Natural respects your privacy. We collect only the minimum information required to verify Cash on Delivery orders, dispatch your parcels accurately, and respond to customer support inquiries.',
  cookiesIntro:
    'Our storefront uses lightweight essential browser storage and cookies to preserve your shopping bag, maintain verified Google Sign-In sessions, and remember your notification preferences.',
};

export const GIFT_CARD_OPTIONS = [
  { id: 'gc-500', label: '₹500 Wellness Voucher', amountInr: 500 },
  { id: 'gc-1000', label: '₹1,000 Wellness Voucher', amountInr: 1000 },
  { id: 'gc-2000', label: '₹2,000 Ritual Voucher', amountInr: 2000 },
  { id: 'gc-5000', label: '₹5,000 Family Apothecary Voucher', amountInr: 5000 },
] as const;

export const PRODUCTS: Product[] = [
  {
    id: 'kesh-veda-hair-oil',
    slug: 'kesh-veda-ayurvedic-hair-oil',
    name: 'Kesh Veda Ayurvedic Hair Oil',
    subtitle: 'Slow-infused Bhringraj, Amla & Brahmi scalp nourishment',
    category: 'oils',
    categoryLabel: 'Herbal Oils',
    imageUrl: '/src/assets/images/product_kesh_veda_oil_1797853931495.jpg',
    shortNote: 'Root strength · Hair fall care',
    description:
      'Prepared with in-house herbal extracts following classical Taila Paka distillation. Nourishes the hair follicle, softens brittle ends, and helps maintain a calm, balanced scalp without mineral oil or synthetic fragrance.',
    keyHerbs: ['Bhringraj', 'Amla', 'Brahmi', 'Neem Leaf', 'Cold-Pressed Sesame Oil'],
    howToUse:
      'Warm a small amount between your palms and massage gently into the scalp for 5 minutes. Leave overnight or for at least 60 minutes before washing with Kesh Veda Herbal Shampoo.',
    originNote: 'Small-batch extracted in Sarangpur, Madhya Pradesh',
    rating: 4.8,
    reviewCount: 342,
    tag: 'Bestseller',
    variants: [
      { id: '100ml', label: '100 ml Bottle', priceInr: 299, mrpInr: 499, inStock: true },
      { id: 'combo-2', label: 'Combo Pack of 2 (200 ml)', priceInr: 550, mrpInr: 999, inStock: true },
    ],
  },
  {
    id: 'kesh-veda-shampoo',
    slug: 'kesh-veda-ayurvedic-shampoo',
    name: 'Kesh Veda Herbal Shampoo',
    subtitle: 'Gentle Reetha, Shikakai & Amla sulfate-free cleanser',
    category: 'cleansers',
    categoryLabel: 'Herbal Cleansers',
    imageUrl: '/src/assets/images/product_kesh_veda_shampoo_1797853932222.jpg',
    shortNote: 'Sulfate-free · Daily scalp care',
    description:
      'A low-foam botanical wash anchored in traditional soapnut pods (Reetha) and Shikakai bark. Clears excess oil and urban buildup while preserving the natural lipid barrier of hair and scalp.',
    keyHerbs: ['Reetha', 'Shikakai', 'Amla', 'Aloe Vera Juice', 'Hibiscus Extract'],
    howToUse:
      'Apply evenly to wet hair, lather gently at the roots with your fingertips, and rinse thoroughly. Repeat if rinsing out an overnight oil treatment.',
    originNote: 'No SLS, parabens, or artificial dyes',
    rating: 4.7,
    reviewCount: 218,
    variants: [
      { id: '200ml', label: '200 ml Bottle', priceInr: 299, mrpInr: 499, inStock: true },
      { id: 'combo-2', label: 'Combo Pack of 2 (400 ml)', priceInr: 550, mrpInr: 999, inStock: true },
    ],
  },
  {
    id: 'ashwagandha-vitality-caps',
    slug: 'ashwagandha-root-vitality-capsules',
    name: 'Ashwagandha Root Capsules',
    subtitle: 'Full-spectrum adaptogenic extract for stress & rest',
    category: 'supplements',
    categoryLabel: 'Herbal Supplements',
    imageUrl: '/src/assets/images/product_ashwagandha_supplement_1797853933802.jpg',
    shortNote: '600 mg root extract · Plant capsules',
    description:
      'Standardized whole-root Withania somnifera extract encapsulated in vegan cellulose shells. Formulated to support everyday calm, sustained daytime energy, and restful evening recovery.',
    keyHerbs: ['Organic Ashwagandha Root', 'Black Pepper (Piperine)', 'Vegan HPMC Capsule'],
    howToUse:
      'Take 1 capsule twice daily after meals with warm water or milk, or as guided by an Ayurvedic practitioner.',
    originNote: 'Lab-tested for heavy metals and purity',
    rating: 4.9,
    reviewCount: 184,
    tag: 'New Batch',
    variants: [
      { id: '60-caps', label: '60 Veg Capsules', priceInr: 449, mrpInr: 699, inStock: true },
      { id: '120-caps', label: '120 Veg Capsules', priceInr: 799, mrpInr: 1299, inStock: true },
    ],
  },
  {
    id: 'kumkumadi-radiance-oil',
    slug: 'kumkumadi-saffron-radiance-oil',
    name: 'Kumkumadi Saffron Facial Oil',
    subtitle: 'Illuminating night elixir with Kashmiri kesar & manjistha',
    category: 'oils',
    categoryLabel: 'Herbal Oils',
    imageUrl: '/src/assets/images/product_kumkumadi_serum_1797853932560.jpg',
    shortNote: 'Evening ritual · Even tone',
    description:
      'A concentrated botanical facial oil rooted in Ashtanga Hridaya. Infused with hand-harvested saffron threads, red sandalwood, and licorice root to deeply replenish dry skin and revive natural radiance overnight.',
    keyHerbs: ['Kashmiri Saffron', 'Manjistha', 'Licorice (Yashtimadhu)', 'Rose Petal', 'Vetiver'],
    howToUse:
      'Press 3–4 drops onto clean, slightly damp facial skin at night. Follow upward strokes and allow full absorption before sleep.',
    originNote: 'Cold-macerated over 21 days in amber glass',
    rating: 4.8,
    reviewCount: 156,
    variants: [
      { id: '15ml', label: '15 ml Dropper', priceInr: 599, mrpInr: 899, inStock: true },
      { id: '30ml', label: '30 ml Dropper', priceInr: 999, mrpInr: 1499, inStock: true },
    ],
  },
  {
    id: 'triphala-digestive-churna',
    slug: 'triphala-daily-digestive-churna',
    name: 'Triphala Daily Churna',
    subtitle: 'Balanced three-fruit rasayana for gentle digestion',
    category: 'supplements',
    categoryLabel: 'Herbal Supplements',
    imageUrl: '/src/assets/images/product_triphala_vitality_1797853933822.jpg',
    shortNote: 'Gut balance · Gentle detox',
    description:
      'Equal-part sun-dried Amalaki, Bibhitaki, and Haritaki stone-ground in small batches to protect natural vitamin C and polyphenols. Supports regular digestion, nutrient absorption, and light morning clarity.',
    keyHerbs: ['Amalaki (Amla)', 'Bibhitaki', 'Haritaki'],
    howToUse:
      'Mix 1 teaspoon (3–5 g) in warm water after dinner or before bedtime. Stir well and drink immediately.',
    originNote: 'Zero fillers, anti-caking agents, or sugar',
    rating: 4.7,
    reviewCount: 129,
    variants: [
      { id: '150g', label: '150 g Glass Jar', priceInr: 279, mrpInr: 449, inStock: true },
      { id: '300g', label: '300 g Glass Jar', priceInr: 499, mrpInr: 799, inStock: true },
    ],
  },
  {
    id: 'kesh-veda-ritual-combo',
    slug: 'kesh-veda-complete-ritual-combo',
    name: 'Kesh Veda Hair Revival Combo',
    subtitle: 'Hair Oil (100 ml) paired with Herbal Shampoo (200 ml)',
    category: 'combos',
    categoryLabel: 'Value Combos',
    imageUrl: HERO_IMAGE_URL,
    imagePosition: '76% center',
    shortNote: 'Save ₹449 · Free COD shipping',
    description:
      'Our signature two-step hair care system designed to work together. Pre-wash with slow-infused Kesh Veda Hair Oil to replenish follicles, then cleanse gently with sulfate-free Reetha and Shikakai shampoo.',
    keyHerbs: ['Bhringraj', 'Amla', 'Brahmi', 'Reetha', 'Shikakai'],
    howToUse:
      'Oil scalp twice weekly before washing with Kesh Veda Herbal Shampoo for stronger roots and softer length.',
    originNote: 'Complimentary Cash on Delivery included',
    rating: 4.9,
    reviewCount: 276,
    tag: 'Most Popular',
    variants: [
      { id: 'duo-standard', label: 'Oil 100 ml + Shampoo 200 ml', priceInr: 549, mrpInr: 998, inStock: true },
      { id: 'duo-double', label: 'Family Duo (2 Oils + 2 Shampoos)', priceInr: 999, mrpInr: 1996, inStock: true },
    ],
  },
];

export const SIGNATURE_HERBS: HerbProfile[] = [
  {
    name: 'Bhringraj',
    botanicalName: 'Eclipta prostrata',
    role: 'Scalp & Follicle Tonic',
    benefit: 'Supports hair density and helps soothe dry, stressed scalps through iron and antioxidant compounds.',
  },
  {
    name: 'Amla',
    botanicalName: 'Emblica officinalis',
    role: 'Rasayana Superfruit',
    benefit: 'Naturally rich in vitamin C and tannins to strengthen roots and enhance hair lustre.',
  },
  {
    name: 'Brahmi',
    botanicalName: 'Bacopa monnieri',
    role: 'Calming Adaptogen',
    benefit: 'Helps cool scalp warmth, reduce breakage from tension, and support restorative rest.',
  },
  {
    name: 'Reetha',
    botanicalName: 'Sapindus mukorossi',
    role: 'Botanical Cleanser',
    benefit: 'Natural saponins lift oil and dust gently without stripping protective moisture.',
  },
  {
    name: 'Shikakai',
    botanicalName: 'Acacia concinna',
    role: 'Softening Pod Extract',
    benefit: 'Balances scalp pH and detangles hair naturally for soft, manageable texture.',
  },
];

export const CUSTOMER_REVIEWS: CustomerReview[] = [
  {
    id: 'rev-1',
    author: 'Priya Sharma',
    city: 'Indore, MP',
    productName: 'Kesh Veda Ayurvedic Hair Oil',
    quote:
      'I switched from commercial mineral oils to Kesh Veda about two months ago. My scalp feels noticeably calmer after washes, and shedding during combing has eased considerably.',
    outcome: 'Verified COD Order · 2nd purchase',
  },
  {
    id: 'rev-2',
    author: 'Rohan Deshmukh',
    city: 'Pune, MH',
    productName: 'Ashwagandha Root Capsules',
    quote:
      'Clean packaging, honest ingredient list, and no odd artificial smell. Taking one capsule after dinner helped me unwind after long desk days.',
    outcome: 'Verified COD Order · 120 Veg Caps',
  },
  {
    id: 'rev-3',
    author: 'Ananya Verma',
    city: 'Jaipur, RJ',
    productName: 'Kesh Veda Hair Revival Combo',
    quote:
      'The Cash on Delivery ordering took less than a minute after signing in with Google, and the bottles arrived securely packed within four days.',
    outcome: 'Verified COD Order · Value Combo',
  },
];

export const CATEGORY_OPTIONS: { id: Product['category'] | 'all'; label: string }[] = [
  { id: 'all', label: 'All Products' },
  { id: 'oils', label: 'Herbal Oils' },
  { id: 'supplements', label: 'Supplements' },
  { id: 'cleansers', label: 'Cleansers' },
  { id: 'combos', label: 'Combos' },
];

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function calculateShipping(subtotal: number): number {
  if (subtotal <= 0) return 0;
  return subtotal >= FREE_SHIPPING_THRESHOLD_INR ? 0 : STANDARD_SHIPPING_FEE_INR;
}

export function getProductById(productId: string, list: Product[] = PRODUCTS): Product | undefined {
  return list.find((p) => p.id === productId);
}

export function getCategoryLabel(category: Product['category']): string {
  switch (category) {
    case 'oils':
      return 'Herbal Oils';
    case 'cleansers':
      return 'Herbal Cleansers';
    case 'supplements':
      return 'Herbal Supplements';
    case 'combos':
      return 'Value Combos';
    case 'gifts':
      return 'Gift Cards';
    default:
      return 'Ayurvedic Care';
  }
}
