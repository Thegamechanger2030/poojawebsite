export const DEFAULT_KUNDALI_PRICING = {
  instantPrice: 101,
  instantTitle: 'Instant Kundali + Pandit WhatsApp (Within 6 Hrs)',
  instantDeliveryNote: 'स्क्रीन पर तुरंत झलक + आचार्य जी द्वारा समीक्षा की हुई समग्र कुंडली (गैर-AI) 6 घंटे में WhatsApp पर।',
  basicPrice: 2100,
  basicTitle: 'Basic Sampoorna Kundali (WhatsApp · Min 7 Days)',
  basicDeliveryNote: 'AI से अलग — आचार्य अंकित मिश्रा जी द्वारा हस्त-विश्लेषित संपूर्ण जन्म कुंडली कम से कम 7 दिनों में WhatsApp पर।',
  detailedPrice: 4100,
  detailedTitle: 'Detailed Life + Remedies Kundali (WhatsApp · Min 7 Days)',
  detailedDeliveryNote: 'गहन जीवन, करियर, विवाह, दोष-निवारण एवं संपूर्ण उपाय रिपोर्ट कम से कम 7 दिनों में WhatsApp पर।'
};

function sanitizeRupeeAmount(value, fallback) {
  const num = Math.round(Number(value));
  return Number.isFinite(num) && num >= 1 ? num : fallback;
}

function sanitizeLabel(value, fallback) {
  const trimmed = String(value ?? '').trim();
  return trimmed || fallback;
}

/**
 * Normalizes raw site_settings.kundali_pricing with safe positive rupee defaults.
 */
export function normalizeKundaliPricing(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return {
    instantPrice: sanitizeRupeeAmount(source.instantPrice, DEFAULT_KUNDALI_PRICING.instantPrice),
    instantTitle: sanitizeLabel(source.instantTitle, DEFAULT_KUNDALI_PRICING.instantTitle),
    instantDeliveryNote: sanitizeLabel(source.instantDeliveryNote, DEFAULT_KUNDALI_PRICING.instantDeliveryNote),
    basicPrice: sanitizeRupeeAmount(source.basicPrice, DEFAULT_KUNDALI_PRICING.basicPrice),
    basicTitle: sanitizeLabel(source.basicTitle, DEFAULT_KUNDALI_PRICING.basicTitle),
    basicDeliveryNote: sanitizeLabel(source.basicDeliveryNote, DEFAULT_KUNDALI_PRICING.basicDeliveryNote),
    detailedPrice: sanitizeRupeeAmount(source.detailedPrice, DEFAULT_KUNDALI_PRICING.detailedPrice),
    detailedTitle: sanitizeLabel(source.detailedTitle, DEFAULT_KUNDALI_PRICING.detailedTitle),
    detailedDeliveryNote: sanitizeLabel(source.detailedDeliveryNote, DEFAULT_KUNDALI_PRICING.detailedDeliveryNote)
  };
}

/**
 * Returns the 3 Kundali consultation options in display order with live INR pricing.
 */
export function getKundaliOptions(rawPricing) {
  const p = normalizeKundaliPricing(rawPricing);
  return [
    {
      id: 'instant-kundali',
      price: p.instantPrice,
      title: p.instantTitle,
      badge: `₹${p.instantPrice.toLocaleString('en-IN')} · 6 घंटे में WA + Preview`,
      desc: p.instantDeliveryNote
    },
    {
      id: 'pandit-whatsapp-basic',
      price: p.basicPrice,
      title: p.basicTitle,
      badge: `₹${p.basicPrice.toLocaleString('en-IN')} · Not AI · 7+ दिन`,
      desc: p.basicDeliveryNote
    },
    {
      id: 'pandit-whatsapp-detailed',
      price: p.detailedPrice,
      title: p.detailedTitle,
      badge: `₹${p.detailedPrice.toLocaleString('en-IN')} · विस्तृत · 7+ दिन`,
      desc: p.detailedDeliveryNote
    }
  ];
}
