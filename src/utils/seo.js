import { STORE_AND_GEMSTONES_ENABLED } from '../config/features';

const SITE_ORIGIN = 'https://maarajrajeshwaripooja.in';

const DEFAULT_SEO = {
  path: '/',
  title: 'Maa Rajrajeshwari Puja & Astrology Services | आचार्य अंकित मिश्रा, बरेली',
  description: STORE_AND_GEMSTONES_ENABLED
    ? 'Official website of Maa Rajrajeshwari Jyotish & Rashi Ratna Kendra. Book Vedic Pujas, E-Pooja, Pure Samagri, Certified Gemstones & Kundali Consultation by Acharya Ankit Mishra, Bareilly.'
    : 'Official website of Maa Rajrajeshwari Puja & Jyotish Kendra. Book authentic Vedic Pujas, E-Pooja, Panchang & Kundali Consultation by Acharya Ankit Mishra, Bareilly.',
  robots: 'index, follow, max-image-preview:large',
};

const PAGE_SEO = {
  home: DEFAULT_SEO,
  pooja: {
    path: '/pooja',
    title: 'Vedic Puja Booking in Bareilly & India | ऑनलाइन पूजा बुकिंग — Maa Rajrajeshwari',
    description:
      'Book Satyanarayan Katha, Rudrabhishek, Navgraha Shanti, Kaal Sarp Dosh Shanti, Vastu Pooja & Griha Pravesh with Acharya Ankit Mishra in Bareilly and across India.',
  },
  epooja: {
    path: '/epooja',
    title: 'Online E-Pooja & Live Sankalp Video Service | ई-पूजा — आचार्य अंकित मिश्रा',
    description:
      'Perform authentic Vedic E-Pooja & Anushthan by name and Gotra Sankalp from anywhere in India or abroad with Acharya Ankit Mishra, Bareilly.',
  },
  gemstones: {
    path: '/gemstones',
    title: 'Certified Rashi Ratna & Gemstones in Bareilly | प्रमाणित राशि रत्न — Maa Rajrajeshwari',
    description:
      'Order lab-certified Rashi Ratna gemstones including Pukhraj, Neelam, Panna, Moonga, Manik, Moti, Gomed & Lehsunia with Vedic guidance by Acharya Ankit Mishra.',
  },
  panchang: {
    path: '/panchang',
    title: 'Aaj Ka Hindu Panchang, Tithi, Nakshatra & Shubh Muhurat | आज का पंचांग',
    description:
      'Check daily Hindu Panchang, Tithi, Nakshatra, Yoga, Rahu Kaal, Sunrise-Sunset and Shubh Muhurat timings accurately for Bareilly and Indian cities.',
  },
  shop: {
    path: '/shop',
    title: 'Pure Puja Samagri, Hawan Kits & Mandir Essentials | शुद्ध पूजा सामग्री',
    description:
      'Shop pure Vedic hawan samagri kits, organic dhoop, herbal kumkum, and essential pooja items prepared by Maa Rajrajeshwari Jyotish & Rashi Ratna Kendra.',
  },
  library: {
    path: '/library',
    title: 'Sanatan Dharma Granth & Sacred Texts | सनातन धर्म ग्रंथालय — Maa Rajrajeshwari',
    description:
      'Read Chalisa, Stotra, Aarti, Mantra Sangrah, and Sanatan Dharma sacred literature free online in the Maa Rajrajeshwari Sacred Library.',
  },
  'privacy-policy': {
    path: '/privacy-policy',
    title: 'Privacy Policy | Maa Rajrajeshwari Jyotish & Rashi Ratna Kendra',
    description:
      'Read the Privacy Policy for Maa Rajrajeshwari Jyotish & Rashi Ratna Kendra explaining booking data protection, Razorpay payments, and customer privacy.',
  },
  terms: {
    path: '/terms',
    title: 'Terms & Conditions | Maa Rajrajeshwari Jyotish & Rashi Ratna Kendra',
    description:
      'Terms and Conditions for Vedic Puja bookings, E-Pooja, Kundali consultations, and Rashi Ratna orders with Maa Rajrajeshwari Jyotish & Rashi Ratna Kendra.',
  },
  'refund-policy': {
    path: '/refund-policy',
    title: 'Cancellation & Refund Policy | Maa Rajrajeshwari Puja & Astrology Services',
    description: STORE_AND_GEMSTONES_ENABLED
      ? 'Cancellation, rescheduling, and refund policy for Puja advance bookings, Kundali consultations, and Samagri or Gemstone orders.'
      : 'Cancellation, rescheduling, and refund policy for Puja advance bookings and Kundali consultations.',
  },
  'shipping-policy': {
    path: '/shipping-policy',
    title: STORE_AND_GEMSTONES_ENABLED
      ? 'Shipping & Delivery Policy | Maa Rajrajeshwari Jyotish & Rashi Ratna Kendra'
      : 'Service & Consultation Delivery Policy | Maa Rajrajeshwari Puja Services',
    description: STORE_AND_GEMSTONES_ENABLED
      ? 'Delivery timelines for Puja Samagri, Certified Gemstones, Instant Kundali WhatsApp review (within 6 hours), and Hand-Analyzed Kundali (minimum 7 days).'
      : 'Service and delivery timelines for Vedic Puja, Live E-Pooja, Instant Kundali WhatsApp review (within 6 hours), and Hand-Analyzed Kundali (minimum 7 days).',
  },
  'astrology-disclaimer': {
    path: '/astrology-disclaimer',
    title: 'Astrology & Spiritual Guidance Disclaimer | Maa Rajrajeshwari',
    description:
      'Vedic Astrology, Kundali, and Ratna guidance disclaimer for Maa Rajrajeshwari Jyotish & Rashi Ratna Kendra led by Acharya Ankit Mishra.',
  },
  'contact-us': {
    path: '/contact-us',
    title: 'Contact Us — Acharya Ankit Mishra, Bareilly | संपर्क करें',
    description:
      'Contact Maa Rajrajeshwari Jyotish & Rashi Ratna Kendra in Bareilly, Uttar Pradesh. Call or WhatsApp +91 9410202087 for Pooja booking and Kundali guidance.',
  },
  'my-bookings': {
    path: '/my-bookings',
    title: 'Track Your Booking & Orders | Maa Rajrajeshwari Puja',
    description: 'Track your Pooja booking, Kundali status, and Samagri order with Order ID and mobile number.',
    robots: 'noindex, nofollow',
  },
  admin: {
    path: '/admin',
    title: 'Admin Dashboard | Acharya Ankit Mishra',
    description: 'Admin management portal for Maa Rajrajeshwari Jyotish & Rashi Ratna Kendra.',
    robots: 'noindex, nofollow',
  },
  'not-found': {
    path: '/',
    title: 'Page Not Found | Maa Rajrajeshwari Puja & Astrology Services',
    description: DEFAULT_SEO.description,
    robots: 'noindex, nofollow',
  },
};

function upsertMeta(attrName, attrValue, content) {
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href) {
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertManifest(href) {
  let el = document.head.querySelector('link[rel="manifest"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'manifest');
    document.head.appendChild(el);
  }
  if (el.getAttribute('href') !== href) {
    el.setAttribute('href', href);
  }
}

function formatSlugTitle(slug) {
  return String(slug || '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
}

/**
 * Updates document title, meta tags, Open Graph tags, robots directive, and canonical URL for the active route.
 */
export function applyPageSeo(activeTab, librarySlug = null) {
  if (typeof document === 'undefined') return;
  const base = PAGE_SEO[activeTab] || DEFAULT_SEO;

  let path = base.path;
  let title = base.title;
  let description = base.description;

  if (activeTab === 'library' && librarySlug) {
    const readable = formatSlugTitle(librarySlug);
    path = `/library/${encodeURIComponent(librarySlug)}`;
    if (readable) {
      title = `${readable} | सनातन धर्म ग्रंथालय — Maa Rajrajeshwari`;
      description = `Read ${readable} online in the Maa Rajrajeshwari Sanatan Dharma Sacred Library curated by Acharya Ankit Mishra, Bareilly.`;
    }
  }

  const canonicalUrl = `${SITE_ORIGIN}${path}`;
  const robots = base.robots || DEFAULT_SEO.robots;

  document.title = title;
  upsertCanonical(canonicalUrl);
  upsertManifest(activeTab === 'admin' ? '/admin-manifest.webmanifest' : '/manifest.webmanifest');
  upsertMeta('name', 'apple-mobile-web-app-title', activeTab === 'admin' ? 'MRR Admin' : 'Maa Rajrajeshwari');
  upsertMeta('name', 'description', description);
  upsertMeta('name', 'robots', robots);
  upsertMeta('property', 'og:title', title);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('name', 'twitter:title', title);
  upsertMeta('name', 'twitter:description', description);
}
