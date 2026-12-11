import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  LoaderCircle,
  LockKeyhole,
  Mail,
  MessageCircle,
  Sun,
  User
} from 'lucide-react';
import { CONTACT_EMAIL, WHATSAPP_NUMBER } from '../config/contact';
import { getBasicKundaliPreview } from '../data/panchang';
import { INSTANT_KUNDALI_FEE } from '../utils/bookingPayment';
import { runRazorpayCheckout } from '../utils/razorpay';
import { useAuth } from '../context/AuthContext';
import { useSiteContent } from '../context/SiteContentContext';
import { supabase } from '../lib/supabase';

function createKundaliOrderCode() {
  const randomPart = Math.floor(100000 + Math.random() * 900000);
  return `MRP-${randomPart}`;
}

function getTodayInIndia() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Kolkata'
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

function PaidKundaliCard({ booking }) {
  const c = booking?.customer || {};
  const preview = getBasicKundaliPreview(c.dob, c.tob);
  if (!preview) return null;

  return (
    <div className="rounded-xl border border-emerald-400/70 bg-emerald-50 p-3.5 text-xs text-stone-900 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-bold text-emerald-950">
          <Sun className="h-4 w-4 text-amber-600" />
          <span>प्राथमिक वैदिक झलक (Instant Kundali · Verified ₹{INSTANT_KUNDALI_FEE})</span>
        </div>
        <span className="rounded-full bg-emerald-700 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
          {booking.order_code}
        </span>
      </div>
      <p className="text-[11px] text-stone-600">
        {c.name} · {c.dob} · {c.tob} · {c.pob}
      </p>
      <div className="grid grid-cols-1 gap-1.5 text-[11px] sm:grid-cols-2">
        <div><span className="text-stone-500">चन्द्र राशि:</span> <strong>{preview.moonRashiHindi}</strong> ({preview.moonRashiEnglish})</div>
        <div><span className="text-stone-500">जन्म नक्षत्र:</span> <strong>{preview.nakshatra}</strong> (चरण {preview.pada})</div>
        <div><span className="text-stone-500">सूर्य राशि:</span> <strong>{preview.sunRashiHindi}</strong></div>
        <div><span className="text-stone-500">तिथि व योग:</span> <strong>{preview.paksha} {preview.tithi}</strong> · {preview.yoga}</div>
      </div>
    </div>
  );
}

function InstantKundaliPaymentBox({
  requestDetails,
  upiPayment,
  onBookingCreated
}) {
  const { user, profile } = useAuth();
  const { createBooking } = useSiteContent();
  const [phone, setPhone] = useState(requestDetails.phone || profile?.phone || '');
  const [email, setEmail] = useState(requestDetails.email || profile?.email || user?.email || '');
  const [upiTxnRef, setUpiTxnRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [copiedUpi, setCopiedUpi] = useState(false);

  const upiId = upiPayment?.upiId || '';
  const payeeName = upiPayment?.payeeName || 'Maa Rajrajeshwari Puja';
  const upiHref = upiId
    ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payeeName)}&am=${INSTANT_KUNDALI_FEE}&cu=INR&tn=${encodeURIComponent(`Instant Kundali - ${requestDetails.name}`)}`
    : '';

  const handleCopyUpi = () => {
    if (!upiId) return;
    navigator.clipboard?.writeText(upiId);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const handleSubmitFeeBooking = async () => {
    setError('');
    const normalizedPhone = normalizePhone(phone);
    const trimmedEmail = String(email || '').trim();
    const trimmedTxn = String(upiTxnRef || '').trim();

    if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
      setError('कृपया मान्य 10-अंकीय WhatsApp मोबाइल नंबर दर्ज करें।');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setError('कृपया मान्य ईमेल पता दर्ज करें (बुकिंग ट्रैकिंग के लिए आवश्यक)।');
      return;
    }
    if (trimmedTxn && trimmedTxn.length < 6) {
      setError('कृपया कम से कम 6 अक्षरों का सही UPI Transaction / UTR नंबर दर्ज करें या खाली छोड़ें।');
      return;
    }

    setSubmitting(true);
    try {
      const orderId = createKundaliOrderCode();
      const todayInIndia = getTodayInIndia();
      await createBooking({
        orderId,
        items: [{
          id: 'instant-kundali',
          name: 'Instant Vedic Kundali (Basic Preview)',
          price: INSTANT_KUNDALI_FEE,
          type: 'kundali',
          quantity: 1
        }],
        total: INSTANT_KUNDALI_FEE,
        customer: {
          name: requestDetails.name.trim(),
          phone: normalizedPhone,
          email: trimmedEmail,
          dob: requestDetails.dob,
          tob: requestDetails.tob,
          pob: requestDetails.pob.trim(),
          gender: requestDetails.gender || '',
          date: todayInIndia,
          timeSlot: 'Instant Digital',
          language: 'Hindi (हिंदी)',
          pujaMode: 'online',
          paymentMode: trimmedTxn ? 'upi' : 'razorpay',
          upiTxnRef: trimmedTxn
        }
      });

      let paidViaGateway = false;
      let paymentId = '';
      if (!trimmedTxn) {
        try {
          const payRes = await runRazorpayCheckout({
            orderCode: orderId,
            description: `Instant Vedic Kundali (₹${INSTANT_KUNDALI_FEE})`
          });
          if (payRes.status === 'paid' || payRes.status === 'already_paid') {
            paidViaGateway = true;
            paymentId = payRes.paymentId || '';
          }
        } catch (payErr) {
          setError(payErr.message || 'Online payment could not be completed. Use your Booking ID below to retry.');
        }
      }

      const savedReceipt = {
        orderId,
        upiTxnRef: paymentId || trimmedTxn,
        paidOnline: paidViaGateway,
        name: requestDetails.name.trim(),
        dob: requestDetails.dob,
        tob: requestDetails.tob,
        pob: requestDetails.pob.trim()
      };
      setReceipt(savedReceipt);
      if (onBookingCreated) onBookingCreated();
    } catch (err) {
      setError(err.message || 'Instant Kundali अनुरोध सहेजा नहीं जा सका। कृपया पुनः प्रयास करें।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetryInstantPay = async () => {
    if (!receipt || submitting) return;
    setError('');
    setSubmitting(true);
    try {
      const payRes = await runRazorpayCheckout({
        orderCode: receipt.orderId,
        description: `Instant Vedic Kundali (₹${INSTANT_KUNDALI_FEE})`
      });
      if (payRes.status === 'paid' || payRes.status === 'already_paid') {
        setReceipt(current => current ? {
          ...current,
          paidOnline: true,
          upiTxnRef: payRes.paymentId || current.upiTxnRef
        } : current);
        if (onBookingCreated) onBookingCreated();
      } else if (payRes.status === 'not_configured') {
        setError('Razorpay keys abhi Admin dwara configured nahi hain — kripya UPI QR / WhatsApp se bhugtan karein.');
      }
    } catch (err) {
      setError(err.message || 'Payment retry failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const receiptWhatsAppText = receipt
    ? [
        'Namaste Pandit ji, maine Instant Kundali (₹101) ka booking request bheja hai.',
        `Booking Code: ${receipt.orderId}`,
        `Naam: ${receipt.name}`,
        `Janm Tithi: ${receipt.dob}`,
        `Janm Samay: ${receipt.tob}`,
        `Janm Sthan: ${receipt.pob}`,
        ...(receipt.upiTxnRef ? [`Payment / UTR Ref: ${receipt.upiTxnRef}`] : []),
        'Kripya ₹101 payment verify karke meri Instant Kundali unlock karein.'
      ].join('\n')
    : '';

  if (receipt) {
    if (receipt.paidOnline) {
      const unlockedBooking = {
        order_code: receipt.orderId,
        customer: {
          name: receipt.name,
          dob: receipt.dob,
          tob: receipt.tob,
          pob: receipt.pob
        }
      };
      return (
        <div className="space-y-3">
          <div className="rounded-xl border border-emerald-400/80 bg-emerald-100 px-3.5 py-2.5 text-xs font-bold text-emerald-950">
            ₹{INSTANT_KUNDALI_FEE} Online Payment Verified! {receipt.upiTxnRef ? `(${receipt.upiTxnRef})` : ''}
          </div>
          <PaidKundaliCard booking={unlockedBooking} />
        </div>
      );
    }
    return (
      <div className="rounded-xl border border-emerald-400/70 bg-emerald-50 p-4 text-xs text-emerald-950 space-y-3">
        <div className="flex items-start gap-2">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
          <div>
            <p className="font-bold text-sm">Instant Kundali (₹{INSTANT_KUNDALI_FEE}) अनुरोध दर्ज हो गया!</p>
            <p className="mt-0.5 text-[11px]">
              Booking ID: <strong className="font-mono">{receipt.orderId}</strong>
            </p>
          </div>
        </div>
        {error && (
          <p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-2 text-[11px] font-semibold text-rose-800">
            {error}
          </p>
        )}
        <p className="text-[11px] leading-relaxed text-emerald-900">
          ऑनलाइन भुगतान पूरा होते ही (या Admin द्वारा ₹{INSTANT_KUNDALI_FEE} सत्यापित होते ही) आपकी प्राथमिक वैदिक झलक यहीं और My Bookings में अनलॉक हो जाएगी।
        </p>
        {!receipt.upiTxnRef && (
          <button
            type="button"
            disabled={submitting}
            onClick={handleRetryInstantPay}
            className="btn-primary w-full justify-center py-2.5 text-xs disabled:opacity-60"
          >
            {submitting ? 'Opening Razorpay…' : `Pay ₹${INSTANT_KUNDALI_FEE} Online Now (Razorpay)`}
          </button>
        )}
        <a
          href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(receiptWhatsAppText)}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#287447] px-3 py-2.5 text-xs font-bold text-white hover:bg-[#1d6038]"
        >
          <MessageCircle className="h-4 w-4" />
          WhatsApp पर ₹{INSTANT_KUNDALI_FEE} रसीद / UTR भेजें
        </a>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-amber-300/60 bg-[#fff9ed] p-3.5 text-xs text-[#3b1d14] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-bold text-[#7c261c]">
          <LockKeyhole className="h-4 w-4 text-[#d97706]" />
          <span>प्राथमिक वैदिक झलक (Instant Basic Preview · ₹{INSTANT_KUNDALI_FEE})</span>
        </div>
        <span className="rounded-full bg-[#A83200] px-2.5 py-0.5 text-[10px] font-bold text-white">
          ₹{INSTANT_KUNDALI_FEE} Fee
        </span>
      </div>

      <p className="text-[11px] leading-relaxed text-stone-700">
        इसमें <strong>चन्द्र राशि, सूर्य राशि, जन्म नक्षत्र व चरण (Pada), पक्ष, तिथि व योग</strong> की त्वरित गणना मिलती है। अनलॉक करने के लिए ₹{INSTANT_KUNDALI_FEE} UPI से भुगतान करके विवरण सबमिट करें:
      </p>

      {upiId ? (
        <div className="space-y-2 rounded-lg border border-amber-300 bg-white p-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-bold text-rose-950">{upiId}</span>
            <button
              type="button"
              onClick={handleCopyUpi}
              className="inline-flex items-center gap-1 rounded border border-amber-400 bg-amber-50 px-2 py-1 text-[10px] font-bold text-rose-950 hover:bg-amber-100"
            >
              <Copy className="h-3 w-3" /> {copiedUpi ? 'Copied' : 'Copy UPI'}
            </button>
          </div>
          <a
            href={upiHref}
            className="btn-primary w-full justify-center py-2 text-[11px]"
          >
            UPI App से ₹{INSTANT_KUNDALI_FEE} भुगतान करें
          </a>
        </div>
      ) : (
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-[11px] text-amber-950">
          ₹{INSTANT_KUNDALI_FEE} UPI QR प्राप्त करने के लिए नीचे विवरण सबमिट करें और WhatsApp पर स्क्रीनशॉट साझा करें।
        </p>
      )}

      {error && (
        <p role="alert" className="flex items-start gap-1.5 rounded-lg border border-rose-300 bg-rose-50 p-2 text-[11px] font-semibold text-rose-800">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="block text-[11px] font-semibold text-stone-700">
          WhatsApp Number *
          <input
            type="tel"
            inputMode="numeric"
            placeholder="10-digit mobile"
            value={phone}
            onChange={e => setPhone(e.target.value)}
            className="mt-1 w-full rounded-lg border border-amber-300 bg-white px-2.5 py-2 text-xs text-stone-900"
          />
        </label>
        <label className="block text-[11px] font-semibold text-stone-700">
          Email Address *
          <input
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            className="mt-1 w-full rounded-lg border border-amber-300 bg-white px-2.5 py-2 text-xs text-stone-900"
          />
        </label>
      </div>

      <label className="block text-[11px] font-semibold text-stone-700">
        UPI UTR / Transaction Reference (₹{INSTANT_KUNDALI_FEE} भुगतान के बाद)
        <input
          type="text"
          maxLength={40}
          placeholder="e.g., 432198765432 (वैकल्पिक — यदि अभी भुगतान किया है)"
          value={upiTxnRef}
          onChange={e => setUpiTxnRef(e.target.value)}
          className="mt-1 w-full rounded-lg border border-amber-300 bg-white px-2.5 py-2 text-xs text-stone-900"
        />
      </label>

      <button
        type="button"
        onClick={handleSubmitFeeBooking}
        disabled={submitting}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#A83200] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#8C2700] disabled:opacity-60"
      >
        {submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
        <span>{submitting ? 'सहेजा जा रहा है…' : `₹${INSTANT_KUNDALI_FEE} Pay Online & Unlock Kundali`}</span>
      </button>
    </div>
  );
}

export default function KundaliCalculator({
  compact = false,
  selectedPackage = '',
  onSelectPackage
}) {
  const { user, profile } = useAuth();
  const { siteSettings } = useSiteContent();
  const [formData, setFormData] = useState({
    name: '',
    dob: '',
    tob: '',
    pob: '',
    gender: '',
    phone: profile?.phone || '',
    email: profile?.email || user?.email || ''
  });
  const [requestDetails, setRequestDetails] = useState(null);
  const [paidKundalis, setPaidKundalis] = useState([]);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    if (!supabase || !user) return undefined;
    let active = true;
    async function loadPaidKundalis() {
      const { data, error } = await supabase
        .from('bookings')
        .select('id, order_code, payment_status, items, customer, created_at')
        .eq('payment_status', 'paid')
        .order('created_at', { ascending: false })
        .limit(12);
      if (!active || error || !Array.isArray(data)) return;
      const matched = data.filter(row =>
        Array.isArray(row.items) && row.items.some(item => item?.type === 'kundali')
      );
      setPaidKundalis(matched);
    }
    loadPaidKundalis();
    return () => { active = false; };
  }, [user, refreshTick]);

  const visiblePaidKundalis = user ? paidKundalis : [];

  const handleRequest = (e) => {
    e.preventDefault();
    setRequestDetails({
      ...formData,
      gender: compact ? '' : formData.gender,
      packageName: compact ? selectedPackage : ''
    });
  };

  const requestMessage = requestDetails
    ? [
        'Namaste Pandit ji, mujhe apni Vedic Kundali banwani hai.',
        `Naam: ${requestDetails.name}`,
        `Janm tithi: ${requestDetails.dob}`,
        `Janm samay: ${requestDetails.tob}`,
        `Janm sthan: ${requestDetails.pob}`,
        ...(requestDetails.packageName ? [`Kundali package: ${requestDetails.packageName}`] : []),
        ...(requestDetails.gender ? [`Ling: ${requestDetails.gender === 'male' ? 'Purush' : 'Mahila'}`] : []),
        ...(requestDetails.phone ? [`WhatsApp: ${requestDetails.phone}`] : []),
        ...(requestDetails.email ? [`Email: ${requestDetails.email}`] : []),
        'Kripya full Kundali ki fees aur aage ki prakriya batayein.'
      ].join('\n')
    : '';
  const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(requestMessage)}`;
  const emailUrl = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Vedic Kundali request')}&body=${encodeURIComponent(requestMessage)}`;

  if (compact) {
    const compactInputClass = 'w-full rounded-lg border border-[#d5a84e] bg-[#fff9ed] px-3 py-2.5 text-sm text-[#452017] placeholder-[#9b8174] outline-none transition focus:border-amber-300 focus:ring-2 focus:ring-amber-300/30';

    return (
      <section id="kundali-section" className="kundali-home-form w-full max-w-xl">
        <div className="kundali-home-card">
          <div className="mb-4 flex items-center gap-3 border-b border-amber-200/20 pb-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-amber-300/80 bg-[#fff1d2] font-serif text-xl text-[#7c261c]">
              ॐ
            </span>
            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-2xl font-bold leading-tight text-[#fff4df] sm:text-[1.7rem]">Vedic Kundali</h2>
                <span className="rounded-full border border-amber-300/60 bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-bold text-[#ffe5a3]">
                  Instant · ₹{INSTANT_KUNDALI_FEE}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#f3d9bd] sm:text-sm">
                जन्म विवरण भरें — Instant Kundali (₹{INSTANT_KUNDALI_FEE}) या Full Kundali अनुरोध भेजें।
              </p>
            </div>
          </div>

          <form onSubmit={handleRequest} className="space-y-3">
            {selectedPackage && (
              <div className="rounded-lg border border-amber-200/40 bg-white/10 px-3 py-2 text-xs font-semibold text-[#fff1d2]">
                Selected package: {selectedPackage}
              </div>
            )}
            <label className="block text-xs font-semibold text-[#f6dfc5]">
              पूरा नाम (Full Name)
              <input
                type="text"
                required
                placeholder="उदा. राहुल शर्मा"
                value={formData.name}
                onChange={e => setFormData({ ...formData, name: e.target.value })}
                className={`${compactInputClass} mt-1`}
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-[#f6dfc5]">
                जन्म तिथि (DOB)
                <input
                  type="date"
                  required
                  value={formData.dob}
                  onChange={e => setFormData({ ...formData, dob: e.target.value })}
                  className={`${compactInputClass} mt-1`}
                />
              </label>
              <label className="block text-xs font-semibold text-[#f6dfc5]">
                जन्म समय (Time)
                <input
                  type="time"
                  required
                  value={formData.tob}
                  onChange={e => setFormData({ ...formData, tob: e.target.value })}
                  className={`${compactInputClass} mt-1`}
                />
              </label>
            </div>

            <label className="block text-xs font-semibold text-[#f6dfc5]">
              जन्म स्थान (Place of Birth)
              <input
                type="text"
                required
                placeholder="उदा. बरेली, U.P."
                value={formData.pob}
                onChange={e => setFormData({ ...formData, pob: e.target.value })}
                className={`${compactInputClass} mt-1`}
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-[#f6dfc5]">
                WhatsApp Number
                <input
                  type="tel"
                  placeholder="+91"
                  value={formData.phone || ''}
                  onChange={e => setFormData({ ...formData, phone: e.target.value })}
                  className={`${compactInputClass} mt-1`}
                />
              </label>
              <label className="block text-xs font-semibold text-[#f6dfc5]">
                Email (ट्रैकिंग हेतु)
                <input
                  type="email"
                  placeholder="your@email.com"
                  value={formData.email || ''}
                  onChange={e => setFormData({ ...formData, email: e.target.value })}
                  className={`${compactInputClass} mt-1`}
                />
              </label>
            </div>

            <button
              type="submit"
              className="kundali-home-submit mt-1 inline-flex w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-bold text-white transition hover:brightness-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"
            >
              <Sun className="h-4 w-4" />
              Instant Kundali (₹{INSTANT_KUNDALI_FEE}) / अनुरोध देखें
            </button>
            {selectedPackage && onSelectPackage && (
              <button
                type="button"
                onClick={() => onSelectPackage('')}
                className="block mx-auto text-xs text-[#f3d9bd] underline underline-offset-2 hover:text-white"
              >
                Package बदलें
              </button>
            )}
          </form>

          {requestDetails && (
            <div className="mt-4 space-y-3">
              <InstantKundaliPaymentBox
                key={`${requestDetails.name}-${requestDetails.dob}-${requestDetails.tob}-${requestDetails.pob}`}
                requestDetails={requestDetails}
                upiPayment={siteSettings.upi_payment}
                onBookingCreated={() => setRefreshTick(v => v + 1)}
              />
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#fff1d2] px-3 py-2.5 text-xs font-bold text-[#762319] transition hover:bg-white"
                >
                  <MessageCircle className="h-4 w-4" />
                  Full Kundali WhatsApp
                </a>
                <a
                  href={emailUrl}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-200/50 bg-white/10 px-3 py-2.5 text-xs font-bold text-[#fff1d2] transition hover:bg-white/15"
                >
                  <Mail className="h-4 w-4" />
                  ईमेल से भेजें
                </a>
              </div>
            </div>
          )}

          {visiblePaidKundalis.length > 0 && (
            <div className="mt-4 space-y-2.5">
              {visiblePaidKundalis.map(booking => (
                <PaidKundaliCard key={booking.id} booking={booking} />
              ))}
            </div>
          )}

          <p className="mt-3 text-center text-[11px] leading-relaxed text-[#e8cbb1]">
            Instant प्राथमिक वैदिक झलक का शुल्क ₹{INSTANT_KUNDALI_FEE} है। विस्तृत Basic (₹2,100) / Detailed (₹4,100) कुंडली के लिए WhatsApp या ईमेल से संपर्क करें।
          </p>
        </div>
      </section>
    );
  }

  return (
    <section id="kundali-section" className="py-16 bg-gradient-to-b from-[#FFF4D7] via-[#FFE6B0] to-[#FFD58A] text-[#3A2418] relative">
      <div className="max-w-7xl mx-auto px-4 space-y-12">
        <div className="text-center space-y-3 max-w-3xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold font-serif text-[#7C2D12]">
            Vedic Kundali
          </h2>
          <p className="text-[#51351F] text-sm md:text-base">
            जन्म तिथि, समय एवं स्थान के आधार पर अपनी कुंडली प्राप्त करें।
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 bg-[#FFFCF5] border border-[#D6A13C]/60 p-6 md:p-8 rounded-3xl shadow-lg space-y-6">
            <div className="flex items-center justify-between border-b border-[#D6A13C]/40 pb-4">
              <h3 className="text-xl font-bold font-serif text-[#7C2D12] flex items-center gap-2">
                <User className="w-5 h-5 text-[#A83200]" />
                <span>अपनी विवरणी दर्ज करें</span>
              </h3>
              <span className="text-[10px] font-bold bg-[#FFF0C2] text-[#713B16] px-2.5 py-1 rounded border border-[#D6A13C]/50">
                Instant · ₹{INSTANT_KUNDALI_FEE}
              </span>
            </div>

            <form onSubmit={handleRequest} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#51351F] mb-1">पूरा नाम (Full Name)</label>
                <input
                  type="text"
                  required
                  placeholder="उदा. राहुल शर्मा"
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-white border border-[#C8A66A] rounded-xl px-4 py-2.5 text-sm text-[#292323] placeholder-stone-500 focus:outline-none focus:border-[#A83200] focus:ring-2 focus:ring-[#D6A13C]/25"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#51351F] mb-1">जन्म तिथि (DOB)</label>
                  <input
                    type="date"
                    required
                    value={formData.dob}
                    onChange={e => setFormData({ ...formData, dob: e.target.value })}
                    className="w-full bg-white border border-[#C8A66A] rounded-xl px-3 py-2 text-xs text-[#292323] focus:outline-none focus:border-[#A83200] focus:ring-2 focus:ring-[#D6A13C]/25"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#51351F] mb-1">जन्म समय (Time)</label>
                  <input
                    type="time"
                    required
                    value={formData.tob}
                    onChange={e => setFormData({ ...formData, tob: e.target.value })}
                    className="w-full bg-white border border-[#C8A66A] rounded-xl px-3 py-2 text-xs text-[#292323] focus:outline-none focus:border-[#A83200] focus:ring-2 focus:ring-[#D6A13C]/25"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#51351F] mb-1">जन्म स्थान (Place of Birth)</label>
                <input
                  type="text"
                  required
                  placeholder="उदा. बरेली, उत्तर प्रदेश"
                  value={formData.pob}
                  onChange={e => setFormData({ ...formData, pob: e.target.value })}
                  className="w-full bg-white border border-[#C8A66A] rounded-xl px-4 py-2.5 text-sm text-[#292323] placeholder-stone-500 focus:outline-none focus:border-[#A83200] focus:ring-2 focus:ring-[#D6A13C]/25"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#51351F] mb-1">लिंग (Gender)</label>
                <div className="flex items-center gap-4 text-xs font-medium text-[#3A2418] pt-1">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="gender"
                      value="male"
                      checked={formData.gender === 'male'}
                      onChange={() => setFormData({ ...formData, gender: 'male' })}
                      className="accent-[#A83200] focus:ring-0"
                    />
                    <span>पुरुष (Male)</span>
                  </label>

                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="gender"
                      value="female"
                      checked={formData.gender === 'female'}
                      onChange={() => setFormData({ ...formData, gender: 'female' })}
                      className="accent-[#A83200] focus:ring-0"
                    />
                    <span>महिला (Female)</span>
                  </label>
                </div>
              </div>

              <button
                type="submit"
                className="w-full justify-center py-3 text-sm mt-4 rounded-xl bg-[#A83200] text-white font-bold shadow-sm transition-colors hover:bg-[#8C2700] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6A13C]"
              >
                Instant Kundali (₹{INSTANT_KUNDALI_FEE}) / अनुरोध देखें
              </button>
            </form>
          </div>

          <div className="lg:col-span-7">
            <div className="h-full min-h-[350px] bg-[#FFFCF5] border border-[#D6A13C]/60 rounded-3xl flex flex-col items-center justify-center p-8 text-center space-y-5 text-[#51351F] shadow-lg">
              <div className="w-16 h-16 rounded-full bg-[#FFF0C2] flex items-center justify-center border border-[#D6A13C]/60 text-[#8C3D12] text-2xl font-serif">
                श्री
              </div>
              <div className="space-y-2">
                <h4 className="text-xl font-bold font-serif text-[#7C2D12]">
                  {requestDetails ? 'Instant Kundali (₹101) व परामर्श विकल्प' : 'पंडित जी से अपनी कुंडली मँगाएँ'}
                </h4>
                <p className="text-sm text-[#51351F] max-w-lg">
                  {requestDetails
                    ? `जन्म जानकारी ${requestDetails.name} के नाम से तैयार है। Instant Preview के लिए ₹${INSTANT_KUNDALI_FEE} UPI भुगतान सबमिट करें या फुल कुंडली हेतु संपर्क करें।`
                    : `जन्म विवरण भरकर ₹${INSTANT_KUNDALI_FEE} में Instant Kundali प्राप्त करें या विस्तृत कुंडली का अनुरोध भेजें।`}
                </p>
              </div>
              {requestDetails && (
                <div className="w-full max-w-lg text-left space-y-3">
                  <InstantKundaliPaymentBox
                    key={`${requestDetails.name}-${requestDetails.dob}-${requestDetails.tob}-${requestDetails.pob}`}
                    requestDetails={requestDetails}
                    upiPayment={siteSettings.upi_payment}
                    onBookingCreated={() => setRefreshTick(v => v + 1)}
                  />
                </div>
              )}
              {visiblePaidKundalis.length > 0 && (
                <div className="w-full max-w-lg text-left space-y-2.5">
                  {visiblePaidKundalis.map(booking => (
                    <PaidKundaliCard key={booking.id} booking={booking} />
                  ))}
                </div>
              )}
              <div className="rounded-2xl border border-[#D6A13C]/50 bg-[#FFF3D4] px-5 py-4 text-sm">
                <p className="font-semibold text-[#713B16]">Instant Basic Preview: ₹{INSTANT_KUNDALI_FEE} · Basic: ₹2,100 · Detailed: ₹4,100</p>
                <p className="mt-1 text-xs text-[#51351F]">
                  विस्तृत कुंडली व उपाय परामर्श के लिए पंडित जी से संपर्क करें।
                </p>
              </div>
              {requestDetails && (
                <div className="flex w-full max-w-lg flex-col gap-3 sm:flex-row">
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#A83200] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-[#8C2700]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    WhatsApp पर भेजें
                  </a>
                  <a
                    href={emailUrl}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#A83200]/50 bg-[#FFF3D4] px-4 py-3 text-sm font-bold text-[#7C2D12] transition-colors hover:bg-[#FFE3A6]"
                  >
                    <Mail className="h-4 w-4" />
                    ईमेल से भेजें
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
