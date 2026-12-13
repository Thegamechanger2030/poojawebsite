import React from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY, CONTACT_PHONE_LINK } from '../config/contact';

const POLICY_PAGES = {
  'privacy-policy': {
    tab: 'privacy-policy',
    path: '/privacy-policy',
    shortTitle: 'Privacy Policy',
    title: 'Privacy Policy (गोपनीयता नीति)',
    updated: 'Last Updated: December 2026',
    points: [
      'Maa Rajrajeshwari Jyotish & Rashi Ratna Kendra (led by Acharya Ankit Mishra, Bareilly, Uttar Pradesh) respects your privacy and collects only essential information required to fulfill your puja booking, Instant Kundali generation, or Samagri delivery.',
      'Information collected during checkout (name, mobile number, email address, gotra, birth date/time/place, and home address) is stored securely with row-level access controls in Supabase and is used strictly for ritual arrangements, order receipts, and customer support.',
      'Online payments are processed securely through Razorpay. We never store your UPI PIN, card number, CVV, or net-banking credentials on our servers.',
      'We do not sell, rent, or trade devotee personal details to third-party advertisers or marketing agencies.',
      `For privacy or data deletion requests, contact us at ${CONTACT_EMAIL} or ${CONTACT_PHONE_DISPLAY}.`
    ]
  },
  terms: {
    tab: 'terms',
    path: '/terms',
    shortTitle: 'Terms & Conditions',
    title: 'Terms & Conditions (सेवा की शर्तें)',
    updated: 'Last Updated: December 2026',
    points: [
      'Pooja bookings follow a transparent advance structure: ₹1,100 advance dakshina at the time of booking, with the remaining balance payable on the pooja day (or post confirmation for special rituals).',
      'Instant Basic Kundali Preview carries a one-time ₹101 digital fee and unlocks immediately upon verified online payment.',
      'Store products (Puja Samagri kits and Rashi Ratna) are dispatched after order confirmation; travel charges outside Bareilly (if applicable) are communicated clearly beforehand.',
      'All ritual schedules are coordinated around authentic Vedic Panchang muhurat and mutual availability with Acharya Ankit Mishra.'
    ]
  },
  'refund-policy': {
    tab: 'refund-policy',
    path: '/refund-policy',
    shortTitle: 'Refund & Cancellation',
    title: 'Refund & Cancellation Policy (रिफंड एवं रद्दीकरण नीति)',
    updated: 'Last Updated: December 2026',
    points: [
      'Pending ("new") puja booking requests can be cancelled directly from My Bookings at no extra charge.',
      'Confirmed puja cancellations made at least 24 hours before the scheduled muhurat slot are eligible for a 100% refund of advance dakshina paid.',
      'Cancellations within 24 hours of the ritual may deduct samagri preparation or travel expenses already incurred.',
      'Sealed Samagri items can be returned or replaced within 7 days of delivery if unopened and undamaged (custom-energized gemstones are verified prior to dispatch).',
      'Verified refunds are initiated to the original payment method within 5–7 business days.'
    ]
  },
  'shipping-policy': {
    tab: 'shipping-policy',
    path: '/shipping-policy',
    shortTitle: 'Shipping Policy',
    title: 'Shipping & Delivery Policy (शिपिंग एवं डिलीवरी नीति)',
    updated: 'Last Updated: December 2026',
    points: [
      'Samagri kits and lab-certified gemstones are dispatched from Bareilly (Uttar Pradesh) after order confirmation.',
      'Estimated dispatch timeline is 1–3 business days; courier tracking details are shared via WhatsApp and Email once shipped.',
      'Pan-India delivery typically completes within 3–7 business days depending on PIN code serviceability.',
      'Instant Kundali Preview is delivered digitally right on the website and in My Bookings with zero shipping delay.'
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
      'Astrological guidance, remedies, and gemstone suggestions are rooted in traditional Shastra principles and spiritual faith.',
      'Results depend on individual karma, effort, and faith; we never promote superstition, fear-mongering claims, or guaranteed medical, legal, or financial outcomes.'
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
          <p className="font-bold text-[#741b1b]">Contact for Policy &amp; Support Queries (संपर्क)</p>
          <p className="mt-1">
            Acharya Ankit Mishra · Maa Rajrajeshwari Jyotish &amp; Rashi Ratna Kendra, Bareilly, Uttar Pradesh
          </p>
          <p className="mt-1">
            Phone / WhatsApp:{' '}
            <a href={`tel:${CONTACT_PHONE_LINK}`} className="font-semibold text-[#b91c1c] underline">
              {CONTACT_PHONE_DISPLAY}
            </a>{' '}
            · Email:{' '}
            <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-[#b91c1c] underline">
              {CONTACT_EMAIL}
            </a>
          </p>
        </div>
      </article>
    </section>
  );
}
