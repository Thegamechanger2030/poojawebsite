import React from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY, CONTACT_PHONE_LINK, SUPPORT_EMAIL } from '../config/contact';
import { STORE_AND_GEMSTONES_ENABLED } from '../config/features';

const POLICY_PAGES = {
  'privacy-policy': {
    tab: 'privacy-policy',
    path: '/privacy-policy',
    shortTitle: 'Privacy Policy',
    title: 'Privacy Policy (गोपनीयता नीति)',
    updated: 'Last Updated: December 2026',
    points: [
      'Entity & Scope: This website is operated by Maa Rajrajeshwari Jyotish & Rashi Ratna Kendra (Founder: Acharya Ankit Mishra, Bareilly, Uttar Pradesh, India). By accessing or booking services on this website, you consent to the practices described in this Privacy Policy in accordance with the Information Technology Act, 2000 and applicable Indian data protection rules.',
      STORE_AND_GEMSTONES_ENABLED
        ? 'Information We Collect: During booking, checkout, account creation, or Kundali requests, we collect your full name, 10-digit mobile/WhatsApp number, email address, gotra (optional), birth details (date, time, and place of birth), and residential/delivery address (street, locality, city, state, and PIN code).'
        : 'Information We Collect: During booking, checkout, account creation, or Kundali requests, we collect your full name, 10-digit mobile/WhatsApp number, email address, gotra (optional), birth details (date, time, and place of birth), and residential/pooja venue address (street, locality, city, state, and PIN code).',
      'How We Use Your Information: Your details are used strictly to schedule and conduct Vedic pujas, prepare personalized Kundalis, issue official payment receipts/bills, send booking status or completion review links, and provide customer support.',
      'Payment Security (Razorpay PCI-DSS): Online Pooja booking advance payments are processed securely through Razorpay (while Kundali consultations are settled via Direct UPI / WhatsApp verification). We never collect, view, or store your debit/credit card numbers, CVV, net-banking passwords, or UPI PINs on our website or database. Transaction reference IDs are retained solely for verification and billing.',
      STORE_AND_GEMSTONES_ENABLED
        ? 'Third-Party Services & Confidentiality: We never sell, rent, or trade your personal information to third-party advertisers or marketing brokers. Data is shared only with essential service infrastructure (Razorpay for payments, Supabase for encrypted storage/authentication, and transactional email/courier partners strictly for order fulfillment).'
        : 'Third-Party Services & Confidentiality: We never sell, rent, or trade your personal information to third-party advertisers or marketing brokers. Data is shared only with essential service infrastructure (Razorpay for Pooja advance payments, Supabase for encrypted storage/authentication, and transactional email service strictly for booking receipts and notifications).',
      'Cookies & Local Storage: We use browser local storage and essential session tokens only to preserve your shopping cart items, prevent duplicate Kundali submissions, and keep your authenticated "My Bookings" session active.',
      'Data Retention, Correction & Deletion: You may update your saved profile inside My Bookings or request correction/deletion of personal records (subject to statutory billing/tax retention requirements) by writing to our Grievance Officer below.',
      `Grievance & Privacy Contact: Acharya Ankit Mishra · Support Email: ${SUPPORT_EMAIL} · Contact: ${CONTACT_EMAIL} · Phone/WhatsApp: ${CONTACT_PHONE_DISPLAY} (Responses within 24–48 business hours).`
    ]
  },
  terms: {
    tab: 'terms',
    path: '/terms',
    shortTitle: 'Terms & Conditions',
    title: 'Terms & Conditions (सेवा की शर्तें)',
    updated: 'Last Updated: December 2026',
    points: [
      'Acceptance & Eligibility: By placing an order or booking a ritual through Maa Rajrajeshwari Jyotish & Rashi Ratna Kendra, you confirm that you are at least 18 years old (or using the service under parental/guardian supervision) and provide accurate contact and address information.',
      STORE_AND_GEMSTONES_ENABLED
        ? 'Transparent Pricing (INR ₹): All prices for Pooja services, Kundali consultations, and Store items are listed in Indian Rupees (₹). Pooja bookings require ₹1,100 advance dakshina online at checkout, with the remaining dakshina payable on the pooja day. Travel/outstation expenses outside Bareilly (if applicable) are confirmed transparently before finalizing.'
        : 'Transparent Pricing (INR ₹): All prices for Pooja services and Kundali consultations are listed in Indian Rupees (₹). Pooja bookings require ₹1,100 advance dakshina online at checkout, with the remaining dakshina payable on the pooja day. Travel/outstation expenses outside Bareilly (if applicable) are confirmed transparently before finalizing.',
      'Digital & Custom Consultation Terms: Instant Basic Kundali + 6-Hour Pandit WhatsApp review carries a ₹101 fee; Basic Sampoorna Kundali (₹2,100) and Detailed Life + Remedies Kundali (₹4,100) are personally hand-analyzed (non-AI) by Acharya Ankit Mishra and delivered via WhatsApp in a minimum of 7 days.',
      'Intellectual Property & Permissible Use: All Digital Sanatan Library texts, Panchang calculations, and website content are for personal spiritual use only; automated scraping, unauthorized commercial redistribution, or abusive bookings/reviews are prohibited.',
      'Limitation of Liability: Our services represent traditional Vedic rituals, spiritual counseling, and astrological guidance based on Shastra principles. We shall not be liable for indirect or consequential damages beyond the fee paid for the specific service.',
      'Governing Law & Jurisdiction: These Terms are governed by the laws of India, and any disputes shall be subject to the exclusive jurisdiction of courts in Bareilly, Uttar Pradesh, India.'
    ]
  },
  'refund-policy': {
    tab: 'refund-policy',
    path: '/refund-policy',
    shortTitle: 'Refund & Cancellation',
    title: 'Refund & Cancellation Policy (रिफंड एवं रद्दीकरण नीति)',
    updated: 'Last Updated: December 2026',
    points: [
      'Pending Booking Cancellations: Pending ("new") puja booking requests can be cancelled directly from My Bookings at zero cancellation fee.',
      'Confirmed Pooja Cancellations: Cancellations requested at least 24 hours prior to the scheduled muhurat slot qualify for a 100% refund of advance dakshina paid. Cancellations within 24 hours of the ritual may deduct slot reservation or travel expenses already incurred.',
      'Instant & Detailed Kundali Policy: The ₹101 Instant Kundali preview unlocks digitally immediately upon payment and is non-refundable once unlocked. Custom Basic (₹2,100) or Detailed (₹4,100) Kundali bookings (min. 7-day preparation) are eligible for a full refund if cancelled before preparation begins; once analysis has commenced, refunds are evaluated pro-rata.',
      ...(STORE_AND_GEMSTONES_ENABLED
        ? ['Physical Samagri & Gemstones: Unopened, sealed Samagri items damaged in transit or delivered incorrectly can be returned or replaced within 7 days of delivery (unboxing video/photo requested). Custom-energized gemstones are verified via lab certification details prior to dispatch.']
        : []),
      'Refund Processing Timeline: Approved refunds for Razorpay Pooja advance bookings are credited back to your original payment method (UPI/Card/NetBanking via Razorpay) within 5–7 business days; Direct UPI consultation refunds are returned to the source UPI/bank account within 5–7 business days.',
    ]
  },
  'shipping-policy': {
    tab: 'shipping-policy',
    path: '/shipping-policy',
    shortTitle: STORE_AND_GEMSTONES_ENABLED ? 'Shipping Policy' : 'Service Delivery',
    title: STORE_AND_GEMSTONES_ENABLED
      ? 'Shipping & Delivery Policy (शिपिंग एवं डिलीवरी नीति)'
      : 'Service & Consultation Delivery Policy (सेवा एवं डिलीवरी नीति)',
    updated: 'Last Updated: December 2026',
    points: STORE_AND_GEMSTONES_ENABLED
      ? [
          'Shipping Charges: Standard shipping on Pooja Samagri store products across India is Free (unless an express courier surcharge is explicitly agreed upon prior to dispatch).',
          'Order Dispatch Timeline: Confirmed physical Samagri kits and certified gemstones are packed and dispatched from Bareilly, Uttar Pradesh within 1–3 business days.',
          'Delivery Timeline: Pan-India courier delivery typically completes within 3–7 business days from dispatch depending on PIN code serviceability. Tracking details are shared via WhatsApp and Email.',
          'Digital & Consultation Delivery: Instant Kundali (₹101) unlocks on screen immediately upon verified payment with Pandit WhatsApp review within 6 hours. Basic/Detailed Sampoorna Kundalis (₹2,100 / ₹4,100) are delivered via WhatsApp/Email within a minimum of 7 days.'
        ]
      : [
          'In-Person Pooja Delivery: Confirmed Vedic Pujas in Bareilly and surrounding regions are performed by Acharya Ankit Mishra or assigned Vedic Acharyas on your scheduled date and muhurat slot.',
          'Online E-Pooja Service: E-Pooja rituals are conducted via live sankalp by name and gotra on your chosen muhurat date, with sankalp/darshan confirmation shared on WhatsApp.',
          'Kundali Consultation Delivery: Instant Basic Kundali (₹101) unlocks on screen immediately upon verified payment with Pandit WhatsApp review within 6 hours. Basic/Detailed Sampoorna Kundalis (₹2,100 / ₹4,100) are hand-analyzed and delivered via WhatsApp/Email within a minimum of 7 days.',
          'Digital Receipts & Tracking: Official confirmation receipts and live status updates are delivered via Email and WhatsApp, and trackable anytime on My Bookings.'
        ]
  },
  'astrology-disclaimer': {
    tab: 'astrology-disclaimer',
    path: '/astrology-disclaimer',
    shortTitle: 'Astrology Disclaimer',
    title: 'Astrology Disclaimer (ज्योतिष परामर्श डिस्क्लेमर)',
    updated: 'Last Updated: December 2026',
    points: [
      'Instant basic Kundali previews and Panchang timings are computed using astronomical planetary positions (Lahiri Ayanamsa) and traditional Vedic formulas.',
      STORE_AND_GEMSTONES_ENABLED
        ? 'Astrological guidance, remedies, rituals, and gemstone suggestions are rooted in traditional Shastra principles and personal spiritual faith.'
        : 'Astrological guidance, Vedic remedies, and spiritual rituals are rooted in traditional Shastra principles and personal spiritual faith.',
      'Spiritual outcomes depend on individual karma, effort, and devotion; we never promote superstition, fear-mongering claims, or guaranteed medical, legal, or financial results.'
    ]
  },
  'contact-us': {
    tab: 'contact-us',
    path: '/contact-us',
    shortTitle: 'Contact Us',
    title: 'Contact Us & Merchant Details (संपर्क विवरण)',
    updated: 'Active Support · Bareilly, Uttar Pradesh',
    points: [
      'Trade / Operating Name: Maa Rajrajeshwari Jyotish & Rashi Ratna Kendra',
      'Founder & Authorized Signatory: Acharya Ankit Mishra',
      'Operating Location: Bareilly, Uttar Pradesh, India (Pujas across Bareilly & nearby cities + Worldwide E-Pooja)',
      `Official Phone & WhatsApp Support: ${CONTACT_PHONE_DISPLAY}`,
      `Official Contact Email: ${CONTACT_EMAIL} (Support & Refunds: ${SUPPORT_EMAIL})`,
      'Support Working Hours: Daily (Monday – Sunday), 7:00 AM to 9:00 PM IST (Response within 24 hours)'
    ]
  }
};

export default function PolicyPage({ activePolicyKey = 'privacy-policy', onNavigatePolicy, onBackHome }) {
  const policy = POLICY_PAGES[activePolicyKey] || POLICY_PAGES['privacy-policy'];

  return (
    <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 rounded-full border border-amber-300 bg-white px-4 py-2 text-xs font-bold text-[#741b1b] transition hover:bg-amber-50"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Home
        </button>

        <div className="flex flex-wrap gap-1.5">
          {Object.values(POLICY_PAGES).map(item => (
            <button
              key={item.tab}
              type="button"
              onClick={() => onNavigatePolicy(item.tab)}
              className={`rounded-full border px-3 py-1.5 text-[11px] font-bold transition ${
                item.tab === policy.tab
                  ? 'border-[#b91c1c] bg-[#b91c1c] text-white'
                  : 'border-amber-300 bg-white text-[#54251f] hover:bg-amber-50'
              }`}
            >
              {item.shortTitle}
            </button>
          ))}
        </div>
      </div>

      <article className="rounded-3xl border-2 border-amber-300/80 bg-[#FFFDF9] p-6 shadow-lg sm:p-10">
        <div className="flex items-start gap-3 border-b border-amber-200 pb-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-950 text-amber-300">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
              Maa Rajrajeshwari Jyotish &amp; Rashi Ratna Kendra · Bareilly
            </p>
            <h1 className="mt-1 font-serif text-2xl font-bold text-[#741b1b] sm:text-3xl">{policy.title}</h1>
            <p className="mt-1 text-xs text-stone-500">{policy.updated}</p>
          </div>
        </div>

        <ul className="mt-6 list-disc space-y-3 pl-5 text-sm leading-relaxed text-stone-700">
          {policy.points.map(point => (
            <li key={point}>{point}</li>
          ))}
        </ul>

        <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-stone-700">
          <p className="font-bold text-[#741b1b]">Contact &amp; Grievance Desk (संपर्क एवं शिकायत निवारण)</p>
          <p className="mt-1">
            Acharya Ankit Mishra · Maa Rajrajeshwari Jyotish &amp; Rashi Ratna Kendra, Bareilly, Uttar Pradesh
          </p>
          <p className="mt-1">
            Phone / WhatsApp:{' '}
            <a href={`tel:${CONTACT_PHONE_LINK}`} className="font-semibold text-[#b91c1c] underline">
              {CONTACT_PHONE_DISPLAY}
            </a>{' '}
            · Contact:{' '}
            <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-[#b91c1c] underline">
              {CONTACT_EMAIL}
            </a>{' '}
            · Support:{' '}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-[#b91c1c] underline">
              {SUPPORT_EMAIL}
            </a>
          </p>
        </div>
      </article>
    </section>
  );
}
