const COUNTRY_CURRENCY_MAP = {
  pakistan: 'PKR',
  pk: 'PKR',
  'united states': 'USD',
  'united states of america': 'USD',
  usa: 'USD',
  us: 'USD',
  'united kingdom': 'GBP',
  uk: 'GBP',
  gb: 'GBP',
  'united arab emirates': 'AED',
  uae: 'AED',
  'saudi arabia': 'SAR',
  ksa: 'SAR',
  india: 'INR',
  canada: 'CAD',
  australia: 'AUD',
  germany: 'EUR',
  france: 'EUR',
  italy: 'EUR',
  spain: 'EUR',
  europe: 'EUR',
};

export const getCurrencyForCountry = (country) => {
  const key = String(country || '').trim().toLowerCase();
  return COUNTRY_CURRENCY_MAP[key] || null;
};

export const formatCurrency = (amount, currency = 'USD') => {
  const code = String(currency || 'USD').toUpperCase();
  const locale = code === 'PKR' ? 'en-PK' : code === 'INR' ? 'en-IN' : 'en-US';
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency: code }).format(Number(amount || 0));
  } catch {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(amount || 0));
  }
};

export const resolveImageUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('/api/v1/')) {
    const apiBase = import.meta.env.VITE_API_URL || '';
    if (apiBase.startsWith('http://') || apiBase.startsWith('https://')) {
      try {
        return `${new URL(apiBase).origin}${url}`;
      } catch {
        return url;
      }
    }
  }
  return url;
};

const DEMO_SKU_IMAGES = {
  'NS-PCR-100': '/demo-products/pcr-reagent-kit.svg',
  'NS-SWB-200': '/demo-products/sterile-swab-pack.svg',
  'NS-GLV-300': '/demo-products/nitrile-gloves.svg',
  'NS-VIL-400': '/demo-products/sample-vials.svg',
};

export const resolveProductImage = (product) => {
  if (!product) return '';
  if (product.imageUrl) return resolveImageUrl(product.imageUrl);
  const sku = String(product.sku || '').toUpperCase();
  if (DEMO_SKU_IMAGES[sku]) return DEMO_SKU_IMAGES[sku];
  const name = String(product.name || '').toLowerCase();
  if (name.includes('pcr') || name.includes('reagent')) return '/demo-products/pcr-reagent-kit.svg';
  if (name.includes('swab')) return '/demo-products/sterile-swab-pack.svg';
  if (name.includes('glove') || name.includes('nitrile')) return '/demo-products/nitrile-gloves.svg';
  if (name.includes('vial') || name.includes('vacutainer')) return '/demo-products/sample-vials.svg';
  return '';
};

export const formatDate = (value) => {
  if (!value) return '—';
  return new Date(value).toLocaleDateString();
};

export const formatDateTime = (value) => {
  if (!value) return '—';
  return new Date(value).toLocaleString();
};
