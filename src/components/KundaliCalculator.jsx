import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BellPlus,
  CheckCircle2,
  Clock,
  Copy,
  LoaderCircle,
  LockKeyhole,
  Mail,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Sun,
  User
} from 'lucide-react';
import { BOOKINGS_EMAIL, WHATSAPP_NUMBER } from '../config/contact';
import { getBasicKundaliPreview } from '../data/panchang';
import { getKundaliOptions } from '../utils/kundaliPricing';
import { buildCustomerPaymentReceiptWhatsAppUrl, downloadCalendarReminderIcs } from '../utils/bookingReminder';
import LiveCountdownBadge from './LiveCountdownBadge';
import KundaliReportBox from './KundaliReportBox';
import UpiQrCode from './UpiQrCode';
import { useAuth } from '../context/AuthContext';
import { useSiteContent } from '../context/SiteContentContext';
import { supabase } from '../lib/supabase';

function getInitialKundaliOptionId(packageName = '') {
  if (/detailed|4,100|4100/i.test(packageName)) return 'pandit-whatsapp-detailed';
  if (/basic|2,100|2100/i.test(packageName)) return 'pandit-whatsapp-basic';
  return 'instant-kundali';
}

function getKundaliDedupKey(details, optionId) {
  return [
    optionId,
    String(details?.dob || '').trim(),
    String(details?.tob || '').trim().toLowerCase(),
    String(details?.pob || '').trim().toLowerCase()
  ].join('|');
}

function saveRecentKundaliLookup(dedupKey, orderId) {
  try {
    const storageKey = 'maa-rajrajeshwari-recent-kundali';
    const recentMap = JSON.parse(window.localStorage.getItem(storageKey) || '{}') || {};
    recentMap[dedupKey] = { orderId, savedAt: new Date().toISOString() };
    window.localStorage.setItem(storageKey, JSON.stringify(recentMap));
  } catch {
    // Ignore storage errors
  }
}

const ACTIVE_KUNDALI_STORAGE_KEY = 'maa-rajrajeshwari-active-kundali';
const ACTIVE_KUNDALI_TTL_MS = 24 * 60 * 60 * 1000;

function readActiveKundaliSession(expectedSource) {
  try {
    const raw = window.localStorage.getItem(ACTIVE_KUNDALI_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (Date.now() - Number(parsed.savedAt || 0) > ACTIVE_KUNDALI_TTL_MS) {
      window.localStorage.removeItem(ACTIVE_KUNDALI_STORAGE_KEY);
      return null;
    }
    if (parsed.source && expectedSource && parsed.source !== expectedSource) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveActiveKundaliSession(payload) {
  try {
    window.localStorage.setItem(ACTIVE_KUNDALI_STORAGE_KEY, JSON.stringify({
      ...payload,
      savedAt: Date.now()
    }));
  } catch {
    // Ignore storage quota errors
  }
}

function clearActiveKundaliSession() {
  try {
    window.localStorage.removeItem(ACTIVE_KUNDALI_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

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

function PaidKundaliCard({ booking, defaultFee = 101, showReport = true }) {
  const c = booking?.customer || {};
  const preview = getBasicKundaliPreview(c.dob, c.tob);
  const hasReport = Boolean(c.hasKundaliReport || c.kundaliReportPath);
  if (!preview && !hasReport) return null;
  const paidFee = Number(booking?.paid_amount || booking?.total || defaultFee);

  return (
    <div className="rounded-xl border border-emerald-400/70 bg-emerald-50 p-3.5 text-xs text-stone-900 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-bold text-emerald-950">
          <Sun className="h-4 w-4 text-amber-600" />
          <span>प्राथमिक वैदिक झलक (Instant Kundali · Verified ₹{paidFee.toLocaleString('en-IN')})</span>
        </div>
        <span className="rounded-full bg-emerald-700 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
          {booking.order_code}
        </span>
      </div>
      <p className="text-[11px] text-stone-600">
        {c.name} · {c.dob} · {c.tob} · {c.pob}
      </p>
      <LiveCountdownBadge booking={booking} compact />
      {preview && (
        <div className="grid grid-cols-1 gap-1.5 text-[11px] sm:grid-cols-2">
          <div><span className="text-stone-500">चन्द्र राशि:</span> <strong>{preview.moonRashiHindi}</strong> ({preview.moonRashiEnglish})</div>
          <div><span className="text-stone-500">जन्म नक्षत्र:</span> <strong>{preview.nakshatra}</strong> (चरण {preview.pada})</div>
          <div><span className="text-stone-500">सूर्य राशि:</span> <strong>{preview.sunRashiHindi}</strong></div>
          <div><span className="text-stone-500">तिथि व योग:</span> <strong>{preview.paksha} {preview.tithi}</strong> · {preview.yoga}</div>
        </div>
      )}
      {showReport && <KundaliReportBox booking={{ payment_status: 'paid', ...booking }} compact />}
    </div>
  );
}

function InstantKundaliPaymentBox({
  requestDetails,
  selectedPackage = '',
  upiPayment,
  kundaliOptions,
  initialReceipt = null,
  sessionSource = 'full',
  onResetSession,
  onBookingCreated
}) {
  const { user, profile } = useAuth();
  const { createBooking } = useSiteContent();
  const [selectedOptionId, setSelectedOptionId] = useState(() => (
    initialReceipt?.optionId || getInitialKundaliOptionId(selectedPackage || requestDetails.packageName)
  ));
  const [lastPkgProp, setLastPkgProp] = useState(selectedPackage);
  const [phone, setPhone] = useState(initialReceipt?.phone || requestDetails.phone || profile?.phone || '');
  const [email, setEmail] = useState(requestDetails.email || profile?.email || user?.email || '');
  const [house, setHouse] = useState(profile?.house || '');
  const [streetAddress, setStreetAddress] = useState(profile?.address || '');
  const [locality, setLocality] = useState(profile?.locality || '');
  const [city, setCity] = useState(profile?.city || '');
  const [stateName, setStateName] = useState(profile?.state || 'Uttar Pradesh');
  const [pincode, setPincode] = useState(profile?.pincode || '');
  const [upiTxnRef, setUpiTxnRef] = useState(initialReceipt?.upiTxnRef || '');
  const [utrSubmittedMsg, setUtrSubmittedMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [savingUtr, setSavingUtr] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [showAllOptions, setShowAllOptions] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(initialReceipt);
  if (selectedPackage !== lastPkgProp) {
    setLastPkgProp(selectedPackage);
    if (selectedPackage && !receipt) {
      setSelectedOptionId(getInitialKundaliOptionId(selectedPackage));
    }
  }
  const selectedOption = kundaliOptions.find(opt => opt.id === selectedOptionId) || kundaliOptions[0];
  const isPanditWhatsapp = selectedOption.id !== 'instant-kundali';
  const isDetailedDelivery = selectedOption.id === 'pandit-whatsapp-detailed';
  const feeAmount = selectedOption.price;

  const upiId = upiPayment?.upiId || '';
  const payeeName = upiPayment?.payeeName || 'Maa Rajrajeshwari Puja';

  const handleCopyBookingId = () => {
    if (!receipt?.orderId) return;
    navigator.clipboard?.writeText(receipt.orderId);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handleSubmitFeeBooking = async () => {
    setError('');
    const normalizedPhone = normalizePhone(phone);
    const trimmedEmail = String(email || '').trim();
    const trimmedTxn = String(upiTxnRef || '').trim();
    const cleanHouse = house.trim();
    const cleanStreet = streetAddress.trim();
    const cleanLocality = locality.trim();
    const cleanCity = city.trim();
    const cleanState = stateName.trim() || 'Uttar Pradesh';
    const cleanPin = pincode.trim();

    if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
      setError('कृपया मान्य 10-अंकीय WhatsApp मोबाइल नंबर दर्ज करें।');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setError('कृपया मान्य ईमेल पता दर्ज करें (बुकिंग ट्रैकिंग व रसीद के लिए आवश्यक)।');
      return;
    }
    if (isDetailedDelivery) {
      if (cleanHouse.length < 2) {
        setError('Detailed Kundali डिलीवरी के लिए मकान / फ्लैट नं. दर्ज करें।');
        return;
      }
      if (cleanStreet.length < 8) {
        setError('Detailed Kundali डिलीवरी के लिए पूरा गली / मोहल्ला / लैंडमार्क पता लिखें।');
        return;
      }
      if (cleanLocality.length < 2 || cleanCity.length < 2) {
        setError('कृपया डिलीवरी क्षेत्र (Locality) और शहर (City) दर्ज करें।');
        return;
      }
      if (!/^[1-9][0-9]{5}$/.test(cleanPin)) {
        setError('कृपया मान्य 6-अंकीय पिनकोड (PIN Code) दर्ज करें।');
        return;
      }
    }
    if (trimmedTxn && trimmedTxn.length < 6) {
      setError('कृपया कम से कम 6 अक्षरों का सही UPI Transaction / UTR नंबर दर्ज करें या खाली छोड़ें।');
      return;
    }

    setSubmitting(true);
    try {
      const dedupKey = getKundaliDedupKey(requestDetails, selectedOption.id);
      const storageKey = 'maa-rajrajeshwari-recent-kundali';
      let recentMap = {};
      try {
        recentMap = JSON.parse(window.localStorage.getItem(storageKey) || '{}') || {};
      } catch {
        recentMap = {};
      }
      const existingLocal = recentMap[dedupKey];
      const generatedOrderId = existingLocal?.orderId || createKundaliOrderCode();
      const todayInIndia = getTodayInIndia();
      const fullDeliveryAddress = isDetailedDelivery
        ? `${cleanHouse}, ${cleanStreet}, ${cleanLocality}, ${cleanCity}, ${cleanState} - ${cleanPin}`
        : '';
      const bookingCustomer = {
        name: requestDetails.name.trim(),
        phone: normalizedPhone,
        email: trimmedEmail,
        dob: requestDetails.dob,
        tob: requestDetails.tob,
        pob: requestDetails.pob.trim(),
        gender: requestDetails.gender || '',
        ...(isDetailedDelivery
          ? {
              house: cleanHouse,
              address: fullDeliveryAddress,
              locality: cleanLocality,
              city: cleanCity,
              state: cleanState,
              pincode: cleanPin
            }
          : {}),
        kundaliDeliveryMode: isDetailedDelivery
          ? 'whatsapp_and_physical_7days'
          : isPanditWhatsapp
            ? 'whatsapp_pandit_7days'
            : 'whatsapp_instant_6hr',
        date: todayInIndia,
        timeSlot: isDetailedDelivery
          ? 'WhatsApp + Physical Delivery (Min 7 Days)'
          : isPanditWhatsapp
            ? 'WhatsApp Delivery (Min 7 Days)'
            : 'Instant Preview + WA (Within 6 Hrs)',
        language: 'Hindi (हिंदी)',
        pujaMode: 'online',
        paymentMode: 'upi',
        upiTxnRef: trimmedTxn
      };
      const bookingItems = [{
        id: selectedOption.id,
        name: selectedOption.title,
        price: feeAmount,
        type: 'kundali',
        quantity: 1
      }];

      const authoritativeOrderId = await createBooking({
        orderId: generatedOrderId,
        items: bookingItems,
        total: feeAmount,
        customer: bookingCustomer
      });

      saveRecentKundaliLookup(dedupKey, authoritativeOrderId);

      const savedReceipt = {
        orderId: authoritativeOrderId,
        optionId: selectedOption.id,
        optionTitle: selectedOption.title,
        feeAmount,
        isPanditWhatsapp,
        upiTxnRef: trimmedTxn,
        paidOnline: false,
        name: requestDetails.name.trim(),
        phone: normalizedPhone,
        dob: requestDetails.dob,
        tob: requestDetails.tob,
        pob: requestDetails.pob.trim(),
        deliveryAddress: fullDeliveryAddress,
        isDetailedDelivery,
        items: bookingItems
      };
      setReceipt(savedReceipt);
      saveActiveKundaliSession({
        source: sessionSource,
        requestDetails,
        receipt: savedReceipt
      });
      if (onBookingCreated) onBookingCreated();
    } catch (err) {
      setError(err.message || 'कुंडली अनुरोध सहेजा नहीं जा सका। कृपया पुनः प्रयास करें।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitUtr = async (event) => {
    event?.preventDefault();
    if (!receipt || savingUtr) return;
    setError('');
    setUtrSubmittedMsg('');
    const cleanUtr = String(upiTxnRef || '').trim();
    if (cleanUtr.length < 6 || cleanUtr.length > 40) {
      setError('कृपया भुगतान के बाद प्राप्त सही 6 से 40 अक्षरों का UPI UTR / Transaction नंबर दर्ज करें।');
      return;
    }
    if (!supabase) {
      setError('Database connection unavailable.');
      return;
    }
    setSavingUtr(true);
    try {
      const { data, error: rpcError } = await supabase.rpc('submit_kundali_utr', {
        p_order_code: receipt.orderId,
        p_phone: receipt.phone,
        p_upi_txn_ref: cleanUtr
      });
      if (rpcError) throw rpcError;
      const updatedBooking = data?.booking;
      const isNowPaid = updatedBooking?.payment_status === 'paid';
      const nextReceipt = {
        ...receipt,
        upiTxnRef: cleanUtr,
        paidOnline: isNowPaid,
        paidAt: updatedBooking?.paid_at || receipt.paidAt
      };
      setReceipt(nextReceipt);
      saveActiveKundaliSession({
        source: sessionSource,
        requestDetails,
        receipt: nextReceipt
      });
      setUtrSubmittedMsg('✅ UTR नंबर दर्ज हो गया! एडमिन सत्यापन होते ही यहीं ऑटो-अनलॉक होगा।');
      if (onBookingCreated) onBookingCreated();
    } catch (err) {
      setError(err.message || 'UTR सहेजा नहीं जा सका। कृपया WhatsApp पर रसीद भेजें।');
    } finally {
      setSavingUtr(false);
    }
  };

  const receiptWhatsAppText = receipt
    ? [
        `Namaste Pandit ji, maine ${receipt.optionTitle} (₹${receipt.feeAmount.toLocaleString('en-IN')}) ke liye booking bheji hai.`,
        `Booking Code: ${receipt.orderId}`,
        `Naam: ${receipt.name}`,
        `Janm Tithi: ${receipt.dob}`,
        `Janm Samay: ${receipt.tob}`,
        `Janm Sthan: ${receipt.pob}`,
        ...(receipt.deliveryAddress ? [`Delivery Address: ${receipt.deliveryAddress}`] : []),
        ...(receipt.upiTxnRef ? [`Payment / UTR Ref: ${receipt.upiTxnRef}`] : []),
        receipt.isPanditWhatsapp
          ? 'Kripya payment verify karke kam se kam 7 din mein meri Detailed Sampoorna (Non-AI) Kundali WhatsApp par bhejein.'
          : `Kripya ₹${receipt.feeAmount.toLocaleString('en-IN')} payment verify karke meri Instant Kundali unlock karein aur 6 ghante ke bhitar WhatsApp par bhejein.`
      ].join('\n')
    : '';

  const receiptOrderId = receipt?.orderId || '';
  const receiptPhone = receipt?.phone || '';
  const receiptPaidOnline = Boolean(receipt?.paidOnline);
  const receiptHasReport = Boolean(receipt?.hasKundaliReport);

  const checkLiveUnlockStatus = async ({ silent = false } = {}) => {
    if (!supabase || !receiptOrderId || !receiptPhone || (receiptPaidOnline && receiptHasReport)) return;
    if (!silent) setCheckingStatus(true);
    try {
      const { data, error: rpcError } = await supabase.rpc('track_my_booking', {
        p_order_code: receiptOrderId,
        p_phone: receiptPhone
      });
      if (rpcError) throw rpcError;
      if (data?.found && data?.booking?.payment_status === 'paid') {
        const b = data.booking;
        const hasReport = Boolean(b.customer?.hasKundaliReport || b.customer?.kundaliReportPath);
        setReceipt(current => {
          if (!current) return current;
          const next = {
            ...current,
            paidOnline: true,
            paidAt: b.paid_at || current.paidAt || new Date().toISOString(),
            upiTxnRef: b.razorpay_payment_id || b.customer?.upiTxnRef || current.upiTxnRef,
            hasKundaliReport: hasReport,
            kundaliReportName: b.customer?.kundaliReportName || current.kundaliReportName || '',
            kundaliReportUploadedAt: b.customer?.kundaliReportUploadedAt || current.kundaliReportUploadedAt || ''
          };
          saveActiveKundaliSession({
            source: sessionSource,
            requestDetails,
            receipt: next
          });
          return next;
        });
        if (onBookingCreated) onBookingCreated();
      }
    } catch (err) {
      if (!silent) setError(err.message || 'Status could not be checked right now.');
    } finally {
      if (!silent) setCheckingStatus(false);
    }
  };

  useEffect(() => {
    if (!supabase || !receiptOrderId || !receiptPhone || (receiptPaidOnline && receiptHasReport)) return undefined;
    let cancelled = false;
    const poll = async () => {
      try {
        const { data } = await supabase.rpc('track_my_booking', {
          p_order_code: receiptOrderId,
          p_phone: receiptPhone
        });
        if (!cancelled && data?.found && data?.booking?.payment_status === 'paid') {
          const b = data.booking;
          const hasReport = Boolean(b.customer?.hasKundaliReport || b.customer?.kundaliReportPath);
          setReceipt(current => {
            if (!current) return current;
            const next = {
              ...current,
              paidOnline: true,
              paidAt: b.paid_at || current.paidAt || new Date().toISOString(),
              upiTxnRef: b.razorpay_payment_id || b.customer?.upiTxnRef || current.upiTxnRef,
              hasKundaliReport: hasReport,
              kundaliReportName: b.customer?.kundaliReportName || current.kundaliReportName || '',
              kundaliReportUploadedAt: b.customer?.kundaliReportUploadedAt || current.kundaliReportUploadedAt || ''
            };
            saveActiveKundaliSession({
              source: sessionSource,
              requestDetails,
              receipt: next
            });
            return next;
          });
          if (onBookingCreated) onBookingCreated();
        }
      } catch {
        // Ignore transient network poll failures
      }
    };
    const onWake = () => {
      if (document.visibilityState !== 'hidden') poll();
    };
    poll();
    const interval = window.setInterval(poll, receiptPaidOnline ? 12000 : 5000);
    window.addEventListener('focus', onWake);
    document.addEventListener('visibilitychange', onWake);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener('focus', onWake);
      document.removeEventListener('visibilitychange', onWake);
    };
  }, [onBookingCreated, receiptHasReport, receiptOrderId, receiptPaidOnline, receiptPhone, requestDetails, sessionSource]);

  if (receipt) {
    const receiptBookingObj = {
      order_code: receipt.orderId,
      payment_status: receipt.paidOnline ? 'paid' : 'pending_verification',
      items: receipt.items,
      total: receipt.feeAmount,
      paid_amount: receipt.feeAmount,
      paid_at: receipt.paidAt,
      razorpay_payment_id: receipt.upiTxnRef,
      customer: {
        name: receipt.name,
        phone: receipt.phone,
        dob: receipt.dob,
        tob: receipt.tob,
        pob: receipt.pob,
        kundaliDeliveryMode: receipt.isPanditWhatsapp ? 'whatsapp_pandit_7days' : 'whatsapp_instant_6hr',
        hasKundaliReport: Boolean(receipt.hasKundaliReport),
        kundaliReportName: receipt.kundaliReportName || '',
        kundaliReportUploadedAt: receipt.kundaliReportUploadedAt || ''
      }
    };
    const confirmedWaHref = buildCustomerPaymentReceiptWhatsAppUrl(receiptBookingObj);

    if (receipt.paidOnline) {
      return (
        <div className="space-y-3">
          <div className="rounded-xl border border-emerald-400 bg-emerald-100 p-3.5 text-xs text-emerald-950 space-y-2">
            <p className="flex items-center gap-1.5 font-bold text-sm">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              ✅ Your Payment is Confirmed! (₹{receipt.feeAmount.toLocaleString('en-IN')})
            </p>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span>Booking ID: <strong className="font-mono">{receipt.orderId}</strong></span>
              <button
                type="button"
                onClick={handleCopyBookingId}
                className="inline-flex items-center gap-1 rounded border border-emerald-600/40 bg-white px-2 py-0.5 text-[10px] font-bold text-emerald-950 hover:bg-emerald-50"
              >
                <Copy className="h-3 w-3" /> {copiedId ? 'Copied' : 'Copy ID'}
              </button>
              {receipt.upiTxnRef ? <> · Payment ID: <strong className="font-mono">{receipt.upiTxnRef}</strong></> : null}
            </div>
            <LiveCountdownBadge booking={receiptBookingObj} />
            {receipt.isPanditWhatsapp ? (
              <p className="flex items-start gap-1.5 rounded-lg border border-amber-300 bg-amber-50 p-2 text-[11px] font-semibold text-amber-950">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                <span>आचार्य अंकित मिश्रा जी आपकी विस्तृत (गैर-AI, हस्त-विश्लेषित) कुंडली तैयार कर रहे हैं — यह <strong>कम से कम 7 दिनों</strong> में आपके WhatsApp पर भेजी जाएगी। रसीद ईमेल पर भी भेज दी गई है।</span>
              </p>
            ) : (
              <p className="flex items-start gap-1.5 rounded-lg border border-amber-300 bg-amber-50 p-2 text-[11px] font-semibold text-amber-950">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                <span>आपकी प्राथमिक झलक नीचे अनलॉक हो गई है, और पंडित जी द्वारा तैयार Instant कुंडली अगले <strong>6 घंटे</strong> के भीतर WhatsApp पर भेजी जाएगी।</span>
              </p>
            )}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 pt-1">
              <a
                href={confirmedWaHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#287447] px-3 py-2 text-[11px] font-bold text-white hover:bg-[#1d6038]"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                {receipt.isPanditWhatsapp ? 'WhatsApp Receipt (7+ Days)' : 'WhatsApp Receipt (6h Delivery)'}
              </a>
              <button
                type="button"
                onClick={() => downloadCalendarReminderIcs(receiptBookingObj)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-700 bg-white px-3 py-2 text-[11px] font-bold text-emerald-950 hover:bg-emerald-50"
              >
                <BellPlus className="h-3.5 w-3.5" />
                {receipt.isPanditWhatsapp ? 'Save 7-Day Reminder (.ics)' : 'Save 6-Hr Reminder (.ics)'}
              </button>
            </div>
          </div>
          <KundaliReportBox booking={receiptBookingObj} compact />
          {!receipt.isPanditWhatsapp && <PaidKundaliCard booking={receiptBookingObj} defaultFee={kundaliOptions[0].price} showReport={false} />}
        </div>
      );
    }
    return (
      <div className="rounded-xl border border-emerald-400/70 bg-emerald-50 p-4 text-xs text-emerald-950 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
            <div>
              <p className="font-bold text-sm">{receipt.optionTitle} (₹{receipt.feeAmount.toLocaleString('en-IN')}) — बुकिंग सुरक्षित!</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px]">
                <span>Booking ID: <strong className="font-mono">{receipt.orderId}</strong></span>
                <button
                  type="button"
                  onClick={handleCopyBookingId}
                  className="inline-flex items-center gap-1 rounded border border-emerald-600/40 bg-white px-2 py-0.5 text-[10px] font-bold text-emerald-950 hover:bg-emerald-50"
                >
                  <Copy className="h-3 w-3" /> {copiedId ? 'Copied' : 'Copy ID'}
                </button>
                {receipt.upiTxnRef ? <> · UTR: <strong className="font-mono text-emerald-800">{receipt.upiTxnRef}</strong></> : null}
              </div>
            </div>
          </div>
          {onResetSession && (
            <button
              type="button"
              onClick={onResetSession}
              className="rounded-lg border border-amber-400 bg-white px-2.5 py-1 text-[10px] font-bold text-[#7c261c] hover:bg-amber-50"
            >
              नई कुंडली / Reset
            </button>
          )}
        </div>
        {error && (
          <p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-2 text-[11px] font-semibold text-rose-800">
            {error}
          </p>
        )}
        {utrSubmittedMsg && (
          <p className="rounded-lg border border-emerald-400 bg-emerald-100 p-2 text-[11px] font-bold text-emerald-950">
            {utrSubmittedMsg}
          </p>
        )}
        <p className="text-[11px] leading-relaxed text-emerald-900">
          {receipt.isPanditWhatsapp
            ? 'अब नीचे QR स्कैन करके ₹' + receipt.feeAmount.toLocaleString('en-IN') + ' भुगतान करें व UTR दर्ज करें। भुगतान सत्यापित होते ही "Payment Confirmed" रसीद जारी होगी और विस्तृत कुंडली कम से कम 7 दिनों में भेजी जाएगी।'
            : 'अब नीचे QR स्कैन करके ₹' + receipt.feeAmount.toLocaleString('en-IN') + ' भुगतान करें व UTR दर्ज करें। भुगतान सत्यापित होते ही यहीं ऑटो-अनलॉक होगी और 6 घंटे में WhatsApp पर कुंडली भेजी जाएगी।'}
        </p>
        {upiId ? (
          <UpiQrCode
            upiId={upiId}
            payeeName={payeeName}
            amount={receipt.feeAmount}
            note={`Kundali ${receipt.orderId}`}
            title="Step 2: Scan QR & Pay Exact Amount"
          />
        ) : null}
        <form onSubmit={handleSubmitUtr} className="space-y-2 rounded-xl border border-amber-300 bg-white p-3">
          <label className="block text-[11px] font-bold text-[#7c261c]">
            भुगतान के बाद 12-अंकीय UPI UTR / Transaction ID यहाँ दर्ज करें:
            <input
              type="text"
              maxLength={40}
              placeholder="e.g., 432198765432"
              value={upiTxnRef}
              onChange={e => setUpiTxnRef(e.target.value)}
              className="mt-1 w-full rounded-lg border border-amber-300 bg-[#fffaf0] px-2.5 py-2 text-xs text-stone-900"
            />
          </label>
          <button
            type="submit"
            disabled={savingUtr}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#A83200] px-3 py-2 text-xs font-bold text-white hover:bg-[#8C2700] disabled:opacity-60"
          >
            {savingUtr ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            <span>{savingUtr ? 'UTR सहेजा जा रहा है…' : '✅ UTR सबमिट करें / Verify Payment'}</span>
          </button>
        </form>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-[11px] font-semibold text-emerald-900">
          <span>🔄 लाइव भुगतान जाँच चालू है — एडमिन कन्फर्म करते ही यहीं ऑटो-अनलॉक होगा</span>
          <button
            type="button"
            disabled={checkingStatus}
            onClick={() => checkLiveUnlockStatus({ silent: false })}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-400 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-950 hover:bg-emerald-100 disabled:opacity-60"
          >
            <RefreshCw className={`h-3 w-3 ${checkingStatus ? 'animate-spin' : ''}`} />
            {checkingStatus ? 'Checking…' : 'Check Now'}
          </button>
        </div>
        <a
          href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(receiptWhatsAppText)}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#287447] px-3 py-2.5 text-xs font-bold text-white hover:bg-[#1d6038]"
        >
          <MessageCircle className="h-4 w-4" />
          WhatsApp पर ₹{receipt.feeAmount.toLocaleString('en-IN')} रसीद / UTR व QR भेजें
        </a>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-amber-300/60 bg-[#fff9ed] p-3.5 text-xs text-[#3b1d14] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-bold text-[#7c261c]">
          <LockKeyhole className="h-4 w-4 text-[#d97706]" />
          <span>{showAllOptions ? 'कुंडली सेवा विकल्प चुनें' : `चयनित सेवा: ${selectedOption.title}`}</span>
        </div>
        <span className="rounded-full bg-[#A83200] px-2.5 py-0.5 text-[10px] font-bold text-white">
          ₹{feeAmount.toLocaleString('en-IN')}
        </span>
      </div>

      <div className="space-y-2" role="radiogroup" aria-label="Kundali delivery option">
        {(showAllOptions ? kundaliOptions : kundaliOptions.filter(opt => opt.id === selectedOption.id)).map(opt => {
          const active = opt.id === selectedOption.id;
          return (
            <label
              key={opt.id}
              className={`block cursor-pointer rounded-xl border p-2.5 transition ${
                active
                  ? 'border-[#A83200] bg-amber-100/80 ring-1 ring-[#A83200]'
                  : 'border-amber-300 bg-white hover:bg-amber-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-bold text-[#741b1b]">
                  <input
                    type="radio"
                    name={`kundali-option-${requestDetails.dob}-${requestDetails.tob}`}
                    checked={active}
                    onChange={() => setSelectedOptionId(opt.id)}
                  />
                  <span>{opt.title}</span>
                </span>
                <span className="shrink-0 rounded-full bg-rose-950 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                  {opt.badge}
                </span>
              </div>
              <p className="mt-1 pl-5 text-[11px] leading-snug text-stone-700">{opt.desc}</p>
            </label>
          );
        })}
      </div>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setShowAllOptions(v => !v)}
          className="text-[11px] font-bold text-[#A83200] underline underline-offset-2 hover:text-[#7c261c]"
        >
          {showAllOptions ? 'केवल चयनित पैकेज दिखाएँ' : 'अन्य कुंडली विकल्प देखें / पैकेज बदलें'}
        </button>
      </div>

      <p className="rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-[11px] text-amber-950">
        {isPanditWhatsapp
          ? `Step 1: नीचे "Proceed to Pay (₹${feeAmount.toLocaleString('en-IN')})" दबाकर बुकिंग सुरक्षित करें। अगले ही स्टेप में आपका Booking ID व Exact Amount UPI QR कोड खुलेगा।`
          : `Step 1: नीचे "Proceed to Pay (₹${feeAmount.toLocaleString('en-IN')})" दबाकर बुकिंग सुरक्षित करें। अगले ही स्टेप में Exact ₹${feeAmount.toLocaleString('en-IN')} का UPI QR कोड व भुगतान बटन खुलेगा।`}
      </p>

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
        UPI UTR / Transaction Reference (सीधे UPI से भुगतान करने पर दर्ज करें)
        <input
          type="text"
          maxLength={40}
          placeholder="e.g., 432198765432 (या सबमिट करके WhatsApp पर QR पाएं)"
          value={upiTxnRef}
          onChange={e => setUpiTxnRef(e.target.value)}
          className="mt-1 w-full rounded-lg border border-amber-300 bg-white px-2.5 py-2 text-xs text-stone-900"
        />
      </label>

      {isDetailedDelivery && (
        <div className="space-y-2 rounded-xl border border-amber-300 bg-white p-3">
          <p className="text-[11px] font-bold text-[#7c261c]">
            📦 विस्तृत कुंडली डिलीवरी पता / Full Delivery Address (Detailed Kundali हेतु अनिवार्य)
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="block text-[10px] font-semibold text-stone-700">
              House / Flat / Building *
              <input
                type="text"
                placeholder="e.g., House No. 42, First Floor"
                value={house}
                onChange={e => setHouse(e.target.value)}
                className="mt-1 w-full rounded-lg border border-amber-300 bg-[#fffaf0] px-2.5 py-2 text-xs text-stone-900"
              />
            </label>
            <label className="block text-[10px] font-semibold text-stone-700">
              Locality / Area *
              <input
                type="text"
                placeholder="e.g., Civil Lines"
                value={locality}
                onChange={e => setLocality(e.target.value)}
                className="mt-1 w-full rounded-lg border border-amber-300 bg-[#fffaf0] px-2.5 py-2 text-xs text-stone-900"
              />
            </label>
          </div>
          <label className="block text-[10px] font-semibold text-stone-700">
            Street / Colony / Landmark *
            <input
              type="text"
              placeholder="e.g., Near Hanuman Mandir Road, Prem Nagar"
              value={streetAddress}
              onChange={e => setStreetAddress(e.target.value)}
              className="mt-1 w-full rounded-lg border border-amber-300 bg-[#fffaf0] px-2.5 py-2 text-xs text-stone-900"
            />
          </label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <label className="block text-[10px] font-semibold text-stone-700">
              City *
              <input
                type="text"
                placeholder="e.g., Bareilly"
                value={city}
                onChange={e => setCity(e.target.value)}
                className="mt-1 w-full rounded-lg border border-amber-300 bg-[#fffaf0] px-2.5 py-2 text-xs text-stone-900"
              />
            </label>
            <label className="block text-[10px] font-semibold text-stone-700">
              State *
              <input
                type="text"
                placeholder="Uttar Pradesh"
                value={stateName}
                onChange={e => setStateName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-amber-300 bg-[#fffaf0] px-2.5 py-2 text-xs text-stone-900"
              />
            </label>
            <label className="block text-[10px] font-semibold text-stone-700">
              PIN Code *
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="243001"
                value={pincode}
                onChange={e => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="mt-1 w-full rounded-lg border border-amber-300 bg-[#fffaf0] px-2.5 py-2 text-xs text-stone-900"
              />
            </label>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={handleSubmitFeeBooking}
        disabled={submitting}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#A83200] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#8C2700] disabled:opacity-60"
      >
        {submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
        <span>
          {submitting
            ? 'बुकिंग सुरक्षित हो रही है…'
            : `₹${feeAmount.toLocaleString('en-IN')} बुकिंग सुरक्षित करें व UPI QR पाएं`}
        </span>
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
  const kundaliOptions = getKundaliOptions(siteSettings?.kundali_pricing);
  const [instantOpt, basicOpt, detailedOpt] = kundaliOptions;
  const instantFee = instantOpt.price;
  const instantFeeText = instantFee.toLocaleString('en-IN');
  const basicFeeText = basicOpt.price.toLocaleString('en-IN');
  const detailedFeeText = detailedOpt.price.toLocaleString('en-IN');
  const sessionSource = compact ? 'compact' : 'full';
  const [restoredSession] = useState(() => readActiveKundaliSession(sessionSource));
  const [formData, setFormData] = useState(() => restoredSession?.requestDetails || {
    name: '',
    dob: '',
    tob: '',
    pob: '',
    gender: '',
    phone: profile?.phone || '',
    email: profile?.email || user?.email || ''
  });
  const [requestDetails, setRequestDetails] = useState(() => restoredSession?.requestDetails || null);
  const [restoredReceipt, setRestoredReceipt] = useState(() => restoredSession?.receipt || null);
  const [paidKundalis, setPaidKundalis] = useState([]);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    if (!restoredReceipt || restoredReceipt.paidOnline) return undefined;
    const timer = window.setTimeout(() => {
      document.getElementById('kundali-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [restoredReceipt]);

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

  const hasAwaitingKundaliReport = paidKundalis.some(
    row => !row.customer?.kundaliReportPath && !row.customer?.hasKundaliReport
  );

  useEffect(() => {
    if (!supabase || !user || !hasAwaitingKundaliReport) return undefined;
    const timer = window.setInterval(() => {
      setRefreshTick(v => v + 1);
    }, 15000);
    return () => window.clearInterval(timer);
  }, [user, hasAwaitingKundaliReport]);

  const visiblePaidKundalis = (() => {
    if (!user) return [];
    const seenKeys = new Set();
    return paidKundalis.filter(row => {
      const c = row.customer || {};
      const itemId = Array.isArray(row.items) && row.items[0]?.id ? row.items[0].id : 'kundali';
      const key = `${itemId}|${c.dob || ''}|${String(c.tob || '').trim().toLowerCase()}|${String(c.pob || '').trim().toLowerCase()}`;
      if (seenKeys.has(key)) return false;
      seenKeys.add(key);
      return true;
    });
  })();

  const handleRequest = (e) => {
    e.preventDefault();
    clearActiveKundaliSession();
    setRestoredReceipt(null);
    setRequestDetails({
      ...formData,
      gender: compact ? '' : formData.gender,
      packageName: compact ? selectedPackage : ''
    });
  };

  const handleResetSession = () => {
    clearActiveKundaliSession();
    setRestoredReceipt(null);
    setRequestDetails(null);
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
  const emailUrl = `mailto:${BOOKINGS_EMAIL}?subject=${encodeURIComponent('Vedic Kundali request')}&body=${encodeURIComponent(requestMessage)}`;

  const activeFormOpt = kundaliOptions.find(opt => opt.id === getInitialKundaliOptionId(selectedPackage)) || instantOpt;
  const activeFormFeeText = activeFormOpt.price.toLocaleString('en-IN');
  const submitButtonLabel = selectedPackage
    ? `${activeFormOpt.id === 'pandit-whatsapp-detailed' ? 'Detailed Kundali' : activeFormOpt.id === 'pandit-whatsapp-basic' ? 'Basic Kundali' : 'Instant Kundali'} (₹${activeFormFeeText}) — आगे बढ़ें`
    : `Instant Kundali (₹${instantFeeText}) / अनुरोध देखें`;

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
                  Instant · ₹{instantFeeText}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#f3d9bd] sm:text-sm">
                जन्म विवरण भरें — Instant Kundali (₹{instantFeeText}) या Full Kundali अनुरोध भेजें।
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
              {submitButtonLabel}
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
                key={`${requestDetails.name}-${requestDetails.dob}-${requestDetails.tob}-${requestDetails.pob}-${restoredReceipt?.orderId || 'new'}`}
                requestDetails={requestDetails}
                selectedPackage={selectedPackage}
                upiPayment={siteSettings.upi_payment}
                kundaliOptions={kundaliOptions}
                initialReceipt={restoredReceipt}
                sessionSource={sessionSource}
                onResetSession={handleResetSession}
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
                <PaidKundaliCard key={booking.id} booking={booking} defaultFee={instantFee} />
              ))}
            </div>
          )}

          <p className="mt-3 text-center text-[11px] leading-relaxed text-[#e8cbb1]">
            Instant प्राथमिक वैदिक झलक का शुल्क ₹{instantFeeText} है। विस्तृत Basic (₹{basicFeeText}) / Detailed (₹{detailedFeeText}) कुंडली के लिए WhatsApp या ईमेल से संपर्क करें।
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
                Instant · ₹{instantFeeText}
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
                {submitButtonLabel}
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
                  {requestDetails ? `Instant Kundali (₹${instantFeeText}) व परामर्श विकल्प` : 'पंडित जी से अपनी कुंडली मँगाएँ'}
                </h4>
                <p className="text-sm text-[#51351F] max-w-lg">
                  {requestDetails
                    ? `जन्म जानकारी ${requestDetails.name} के नाम से तैयार है। Instant Preview के लिए ₹${instantFeeText} UPI भुगतान सबमिट करें या फुल कुंडली हेतु संपर्क करें।`
                    : `जन्म विवरण भरकर ₹${instantFeeText} में Instant Kundali प्राप्त करें या विस्तृत कुंडली का अनुरोध भेजें।`}
                </p>
              </div>
              {requestDetails && (
                <div className="w-full max-w-lg text-left space-y-3">
                  <InstantKundaliPaymentBox
                    key={`${requestDetails.name}-${requestDetails.dob}-${requestDetails.tob}-${requestDetails.pob}-${restoredReceipt?.orderId || 'new'}`}
                    requestDetails={requestDetails}
                    selectedPackage={selectedPackage}
                    upiPayment={siteSettings.upi_payment}
                    kundaliOptions={kundaliOptions}
                    initialReceipt={restoredReceipt}
                    sessionSource={sessionSource}
                    onResetSession={handleResetSession}
                    onBookingCreated={() => setRefreshTick(v => v + 1)}
                  />
                </div>
              )}
              {visiblePaidKundalis.length > 0 && (
                <div className="w-full max-w-lg text-left space-y-2.5">
                  {visiblePaidKundalis.map(booking => (
                    <PaidKundaliCard key={booking.id} booking={booking} defaultFee={instantFee} />
                  ))}
                </div>
              )}
              <div className="rounded-2xl border border-[#D6A13C]/50 bg-[#FFF3D4] px-5 py-4 text-sm">
                <p className="font-semibold text-[#713B16]">Instant Basic Preview: ₹{instantFeeText} · Basic: ₹{basicFeeText} · Detailed: ₹{detailedFeeText}</p>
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
