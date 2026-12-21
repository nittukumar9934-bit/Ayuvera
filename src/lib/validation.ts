import { ShippingAddress } from '../types/store';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'nittukumar9934@gmail.com';

// Synced verbatim with firebase-blueprint.json
export const SCHEMA_LIMITS = {
  idMax: 128,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  emailMax: 200,
  nameMin: 1,
  nameMax: 120,
  phoneMin: 10,
  phoneMax: 15,
  phonePattern: /^[0-9+\-\s]{10,15}$/,
  addressLine1Min: 4,
  addressLine1Max: 200,
  addressLine2Max: 160,
  cityMin: 2,
  cityMax: 80,
  stateMin: 2,
  stateMax: 80,
  postalCodeLength: 6,
  postalCodePattern: /^[0-9]{6}$/,
  deliveryNotesMax: 240,
  orderNumberPattern: /^AYV-[A-Z0-9-]+$/,
  orderNumberMax: 32,
  summaryTitleMax: 180,
  productNameMax: 140,
  variantLabelMax: 80,
  quantityMin: 1,
  quantityMax: 20,
  giftCardCodePattern: /^[A-Z0-9-]+$/,
  giftCardCodeMin: 4,
  giftCardCodeMax: 32,
  inquirySubjectMax: 140,
  inquiryMessageMax: 1500,
  metaTitleMax: 120,
  metaDescriptionMax: 280,
  popupTitleMax: 120,
  popupMessageMax: 500,
  pageBodyMax: 2000,
} as const;

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
] as const;

export function sanitizeText(value: string, maxLen: number): string {
  return value.trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

export function normalizeGiftCardCode(code: string): string {
  return code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, SCHEMA_LIMITS.giftCardCodeMax);
}

export function slugifyProductId(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || `product-${Date.now()}`;
}

export function validateShippingAddress(
  input: ShippingAddress
): { valid: boolean; errors: Partial<Record<keyof ShippingAddress, string>> } {
  const errors: Partial<Record<keyof ShippingAddress, string>> = {};

  const name = sanitizeText(input.customerName, SCHEMA_LIMITS.nameMax);
  if (name.length < SCHEMA_LIMITS.nameMin) {
    errors.customerName = 'Please enter the recipient’s full name.';
  }

  const phone = sanitizeText(input.phone, SCHEMA_LIMITS.phoneMax);
  const digitsOnly = phone.replace(/\D/g, '');
  if (!SCHEMA_LIMITS.phonePattern.test(phone) || digitsOnly.length < 10) {
    errors.phone = 'Enter a valid 10-digit mobile number for COD verification.';
  }

  const line1 = sanitizeText(input.addressLine1, SCHEMA_LIMITS.addressLine1Max);
  if (line1.length < SCHEMA_LIMITS.addressLine1Min) {
    errors.addressLine1 = 'Enter your house/flat number and street address.';
  }

  const city = sanitizeText(input.city, SCHEMA_LIMITS.cityMax);
  if (city.length < SCHEMA_LIMITS.cityMin) {
    errors.city = 'Enter your city or town.';
  }

  const state = sanitizeText(input.state, SCHEMA_LIMITS.stateMax);
  if (state.length < SCHEMA_LIMITS.stateMin) {
    errors.state = 'Select your state.';
  }

  const postalCode = input.postalCode.trim();
  if (!SCHEMA_LIMITS.postalCodePattern.test(postalCode)) {
    errors.postalCode = 'Enter a valid 6-digit Indian PIN code.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function generateOrderNumber(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  const year = new Date().getFullYear().toString().slice(-2);
  return `AYV-${year}-${suffix}`;
}
