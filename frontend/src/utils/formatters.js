const COUNTRY_CURRENCY_MAP = {
  afghanistan: 'AFN', af: 'AFN',
  albania: 'ALL', al: 'ALL',
  algeria: 'DZD', dz: 'DZD',
  andorra: 'EUR', ad: 'EUR',
  angola: 'AOA', ao: 'AOA',
  argentina: 'ARS', ar: 'ARS',
  armenia: 'AMD', am: 'AMD',
  australia: 'AUD', au: 'AUD',
  austria: 'EUR', at: 'EUR',
  azerbaijan: 'AZN', az: 'AZN',
  bahrain: 'BHD', bh: 'BHD',
  bangladesh: 'BDT', bd: 'BDT',
  belarus: 'BYN', by: 'BYN',
  belgium: 'EUR', be: 'EUR',
  bhutan: 'BTN', bt: 'BTN',
  bolivia: 'BOB', bo: 'BOB',
  'bosnia and herzegovina': 'BAM', ba: 'BAM',
  botswana: 'BWP', bw: 'BWP',
  brazil: 'BRL', br: 'BRL',
  brunei: 'BND', bn: 'BND',
  bulgaria: 'BGN', bg: 'BGN',
  cambodia: 'KHR', kh: 'KHR',
  cameroon: 'XAF', cm: 'XAF',
  canada: 'CAD', ca: 'CAD',
  chile: 'CLP', cl: 'CLP',
  china: 'CNY', cn: 'CNY',
  colombia: 'COP', co: 'COP',
  'costa rica': 'CRC', cr: 'CRC',
  croatia: 'EUR', hr: 'EUR',
  cyprus: 'EUR', cy: 'EUR',
  'czech republic': 'CZK', czechia: 'CZK', cz: 'CZK',
  denmark: 'DKK', dk: 'DKK',
  'dominican republic': 'DOP', do: 'DOP',
  ecuador: 'USD', ec: 'USD',
  egypt: 'EGP', eg: 'EGP',
  estonia: 'EUR', ee: 'EUR',
  ethiopia: 'ETB', et: 'ETB',
  fiji: 'FJD', fj: 'FJD',
  finland: 'EUR', fi: 'EUR',
  france: 'EUR', fr: 'EUR',
  georgia: 'GEL', ge: 'GEL',
  germany: 'EUR', de: 'EUR',
  ghana: 'GHS', gh: 'GHS',
  greece: 'EUR', gr: 'EUR',
  guatemala: 'GTQ', gt: 'GTQ',
  'hong kong': 'HKD', hk: 'HKD',
  hungary: 'HUF', hu: 'HUF',
  iceland: 'ISK', is: 'ISK',
  india: 'INR', in: 'INR',
  indonesia: 'IDR', id: 'IDR',
  iran: 'IRR', ir: 'IRR',
  iraq: 'IQD', iq: 'IQD',
  ireland: 'EUR', ie: 'EUR',
  israel: 'ILS', il: 'ILS',
  italy: 'EUR', it: 'EUR',
  jamaica: 'JMD', jm: 'JMD',
  japan: 'JPY', jp: 'JPY',
  jordan: 'JOD', jo: 'JOD',
  kazakhstan: 'KZT', kz: 'KZT',
  kenya: 'KES', ke: 'KES',
  kuwait: 'KWD', kw: 'KWD',
  kyrgyzstan: 'KGS', kg: 'KGS',
  laos: 'LAK', la: 'LAK',
  latvia: 'EUR', lv: 'EUR',
  lebanon: 'LBP', lb: 'LBP',
  libya: 'LYD', ly: 'LYD',
  lithuania: 'EUR', lt: 'EUR',
  luxembourg: 'EUR', lu: 'EUR',
  malaysia: 'MYR', my: 'MYR',
  maldives: 'MVR', mv: 'MVR',
  malta: 'EUR', mt: 'EUR',
  mauritius: 'MUR', mu: 'MUR',
  mexico: 'MXN', mx: 'MXN',
  morocco: 'MAD', ma: 'MAD',
  myanmar: 'MMK', mm: 'MMK',
  nepal: 'NPR', np: 'NPR',
  netherlands: 'EUR', nl: 'EUR',
  'new zealand': 'NZD', nz: 'NZD',
  nigeria: 'NGN', ng: 'NGN',
  norway: 'NOK', no: 'NOK',
  oman: 'OMR', om: 'OMR',
  pakistan: 'PKR', pk: 'PKR',
  palestine: 'ILS', ps: 'ILS',
  panama: 'PAB', pa: 'PAB',
  paraguay: 'PYG', py: 'PYG',
  peru: 'PEN', pe: 'PEN',
  philippines: 'PHP', ph: 'PHP',
  poland: 'PLN', pl: 'PLN',
  portugal: 'EUR', pt: 'EUR',
  qatar: 'QAR', qa: 'QAR',
  romania: 'RON', ro: 'RON',
  russia: 'RUB', 'russian federation': 'RUB', ru: 'RUB',
  rwanda: 'RWF', rw: 'RWF',
  'saudi arabia': 'SAR', ksa: 'SAR', sa: 'SAR',
  senegal: 'XOF', sn: 'XOF',
  serbia: 'RSD', rs: 'RSD',
  singapore: 'SGD', sg: 'SGD',
  slovakia: 'EUR', sk: 'EUR',
  slovenia: 'EUR', si: 'EUR',
  'south africa': 'ZAR', za: 'ZAR',
  'south korea': 'KRW', kr: 'KRW',
  spain: 'EUR', es: 'EUR',
  'sri lanka': 'LKR', lk: 'LKR',
  sudan: 'SDG', sd: 'SDG',
  sweden: 'SEK', se: 'SEK',
  switzerland: 'CHF', ch: 'CHF',
  syria: 'SYP', sy: 'SYP',
  taiwan: 'TWD', tw: 'TWD',
  tajikistan: 'TJS', tj: 'TJS',
  tanzania: 'TZS', tz: 'TZS',
  thailand: 'THB', th: 'THB',
  tunisia: 'TND', tn: 'TND',
  turkey: 'TRY', turkiye: 'TRY', tr: 'TRY',
  uganda: 'UGX', ug: 'UGX',
  ukraine: 'UAH', ua: 'UAH',
  'united arab emirates': 'AED', uae: 'AED', ae: 'AED',
  'united kingdom': 'GBP', uk: 'GBP', gb: 'GBP', 'great britain': 'GBP', england: 'GBP',
  'united states': 'USD', 'united states of america': 'USD', usa: 'USD', us: 'USD',
  uruguay: 'UYU', uy: 'UYU',
  uzbekistan: 'UZS', uz: 'UZS',
  venezuela: 'VES', ve: 'VES',
  vietnam: 'VND', vn: 'VND',
  yemen: 'YER', ye: 'YER',
  zambia: 'ZMW', zm: 'ZMW',
  zimbabwe: 'ZWL', zw: 'ZWL',
  europe: 'EUR',
};

export const getCurrencyForCountry = (country) => {
  const key = String(country || '').trim().toLowerCase();
  return COUNTRY_CURRENCY_MAP[key] || null;
};

const ALIAS_KEYS = new Set(['usa', 'us', 'uk', 'gb', 'uae', 'ksa', 'europe', 'czechia', 'turkiye', 'russian federation', 'united states of america', 'great britain', 'england']);

export const COUNTRY_OPTIONS = Array.from(
  new Set(
    Object.keys(COUNTRY_CURRENCY_MAP)
      .filter((k) => k.length > 2 && !ALIAS_KEYS.has(k))
      .map((k) =>
        k
          .split(' ')
          .map((w) => (w === 'and' || w === 'of' || w === 'the' ? w : w.charAt(0).toUpperCase() + w.slice(1)))
          .join(' ')
      )
  )
).sort((a, b) => a.localeCompare(b));

export const CURRENCY_OPTIONS = Array.from(new Set(Object.values(COUNTRY_CURRENCY_MAP))).sort((a, b) =>
  a.localeCompare(b)
);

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
