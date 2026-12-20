import React, { useEffect, useState } from 'react';
import {
  AlertCircle, BellPlus, CalendarDays, CheckCircle2, Clock, CreditCard, LoaderCircle,
  LogOut, MapPin, MessageCircle, RefreshCw, Save, Search, ShieldCheck, Star, Sun, User, X, XCircle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { WHATSAPP_NUMBER } from '../config/contact';
import { getBasicKundaliPreview } from '../data/panchang';
import { getBookingPaymentBreakdown } from '../utils/bookingPayment';
import {
  buildCustomerPaymentReceiptWhatsAppUrl,
  downloadCalendarReminderIcs,
  getBookingTrackerInfo
} from '../utils/bookingReminder';
import LiveCountdownBadge from './LiveCountdownBadge';
import KundaliReportBox from './KundaliReportBox';
import { runRazorpayCheckout } from '../utils/razorpay';

const STATUS_BADGE = {
  new: { label: 'Pending Confirmation', cls: 'border-amber-300 bg-amber-100 text-amber-900' },
  pending: { label: 'Pending Confirmation', cls: 'border-amber-300 bg-amber-100 text-amber-900' },
  confirmed: { label: 'Confirmed', cls: 'border-emerald-300 bg-emerald-100 text-emerald-900' },
  completed: { label: 'Completed', cls: 'border-sky-300 bg-sky-100 text-sky-900' },
  cancelled: { label: 'Cancelled', cls: 'border-stone-300 bg-stone-100 text-stone-600' }
};

const REMINDER_TONE_CLASS = {
  rose: 'border-rose-300 bg-rose-50 text-rose-950',
  amber: 'border-amber-300 bg-amber-50 text-amber-950',
  emerald: 'border-emerald-300 bg-emerald-50 text-emerald-950',
  muted: 'border-stone-300 bg-stone-100 text-stone-600',
  neutral: 'border-amber-200 bg-[#FFF8EC] text-stone-800'
};

function BookingTrackerCard({
  booking,
  payingId,
  cancellingId,
  userReviews = [],
  allowCancelAndReview = true,
  onPayOnline,
  onCancelBooking,
  onOpenReview
}) {
  const customer = booking.customer || {};
  const items = Array.isArray(booking.items) ? booking.items : [];
  const badge = STATUS_BADGE[booking.status] || STATUS_BADGE.new;
  const breakdown = getBookingPaymentBreakdown(booking);
  const tracker = getBookingTrackerInfo(booking);
  const hasKundaliItem = tracker.hasKundali;
  const unlockedKundali = hasKundaliItem && !tracker.hasPanditWhatsappKundali && booking.payment_status === 'paid'
    ? getBasicKundaliPreview(customer.dob, customer.tob)
    : null;
  const waText = `Namaste Pandit ji, I am checking on my booking ${booking.order_code} (${customer.date || ''}).`;
  const confirmedWaHref = buildCustomerPaymentReceiptWhatsAppUrl(booking);

  return (
    <article className="rounded-3xl border border-amber-300/80 bg-[#FFFDF9] p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200/70 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-extrabold text-rose-950">{booking.order_code}</span>
          <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.cls}`}>{badge.label}</span>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
            Payment: {booking.payment_status || customer.paymentMode || 'unpaid'}
          </span>
        </div>
        <div className="text-right">
          <span className="font-serif text-lg font-bold text-[#D94E1F]">₹{Number(booking.total || 0).toLocaleString('en-IN')}</span>
          {breakdown.hasPuja && breakdown.balanceOnPoojaDay > 0 && (
            <p className="text-[11px] font-semibold text-emerald-900">
              Advance ₹{breakdown.payableNow.toLocaleString('en-IN')} · Rest ₹{breakdown.balanceOnPoojaDay.toLocaleString('en-IN')} on Pooja Day
            </p>
          )}
        </div>
      </div>

      {/* Live Step-by-Step Progress + Reminder Banner */}
      {booking.status !== 'cancelled' && (
        <div className="mt-4 space-y-2.5">
          <div className={`grid gap-2 ${tracker.steps.length === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
            {tracker.steps.map((step, idx) => (
              <div
                key={step.label}
                className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold ${
                  step.done
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    : 'border-amber-200 bg-white text-stone-500'
                }`}
              >
                <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-extrabold ${
                  step.done ? 'bg-emerald-700 text-white' : 'bg-amber-200 text-stone-700'
                }`}>
                  {step.done ? '✓' : idx + 1}
                </span>
                <span className="truncate">{step.label}</span>
              </div>
            ))}
          </div>

          <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${REMINDER_TONE_CLASS[tracker.reminderTone] || REMINDER_TONE_CLASS.neutral}`}>
            <span>{tracker.reminderText}</span>
            <button
              type="button"
              onClick={() => downloadCalendarReminderIcs(booking)}
              className="inline-flex items-center gap-1 rounded-full border border-current/25 bg-white px-2.5 py-1 text-[10px] font-bold text-[#741b1b] hover:bg-amber-50"
            >
              <BellPlus className="h-3 w-3" />
              Save Reminder (.ics)
            </button>
          </div>
          <LiveCountdownBadge booking={booking} className="w-full justify-between sm:w-auto" />
        </div>
      )}

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="space-y-1.5 text-xs">
          <p className="font-bold uppercase tracking-wider text-stone-500">Items</p>
          {items.map((item, idx) => (
            <p key={`${item.id || item.name}-${idx}`} className="font-semibold text-stone-900">
              • {item.name}{item.packageName ? ` (${item.packageName})` : ''} × {item.quantity || 1} — ₹{Number(item.price || 0).toLocaleString('en-IN')}
            </p>
          ))}
          {customer.gotra && <p className="pt-1 text-stone-600">Gotra: <strong>{customer.gotra}</strong></p>}
          {customer.upiTxnRef && <p className="text-stone-600">Payment / UTR Ref: <strong className="font-mono">{customer.upiTxnRef}</strong></p>}
          {booking.razorpay_payment_id && <p className="text-emerald-800">Razorpay ID: <strong className="font-mono">{booking.razorpay_payment_id}</strong></p>}
        </div>
        <div className="space-y-1.5 text-xs text-stone-700">
          {hasKundaliItem ? (
            <>
              <p className="font-semibold text-stone-900">
                Birth Details: {customer.dob} · {customer.tob} · {customer.pob}
              </p>
              {(customer.address || customer.pincode) && (
                <p className="flex items-start gap-1.5 text-[11px] text-stone-800">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A83200]" />
                  <span>
                    Delivery Address: <strong>{customer.address || [customer.house, customer.locality, customer.city, customer.state, customer.pincode].filter(Boolean).join(', ')}</strong>
                  </span>
                </p>
              )}
              {tracker.hasPanditWhatsappKundali ? (
                <p className="text-[11px] font-medium text-amber-900">
                  Acharya Ankit Mishra · Non-AI Hand-Analyzed Kundali · WhatsApp in Min 7 Days
                </p>
              ) : (
                <p className="text-[11px] font-medium text-amber-900">
                  Acharya Ankit Mishra · Instant Preview + WhatsApp within 6 Hours
                </p>
              )}
            </>
          ) : (
            <>
              <p className="flex items-center gap-1.5 font-semibold text-stone-900">
                <CalendarDays className="h-3.5 w-3.5 text-[#D94E1F]" /> {customer.date || 'Date not set'}
                <Clock className="ml-2 h-3.5 w-3.5 text-[#D94E1F]" /> {customer.timeSlot || 'Slot not set'}
              </p>
              <p className="flex items-start gap-1.5">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                <span>{customer.pujaMode === 'online' ? `E-Pooja (Online) · ${customer.city || ''}` : (customer.address || customer.city || 'Address on file')}</span>
              </p>
            </>
          )}
        </div>
      </div>

      {hasKundaliItem && !tracker.hasPanditWhatsappKundali && (
        unlockedKundali ? (
          <div className="mt-4 rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-stone-900 space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-emerald-950">
              <Sun className="h-4 w-4 text-amber-600" />
              <span>Unlocked Instant Kundali (प्राथमिक वैदिक झलक · IST)</span>
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              <div>चन्द्र राशि: <strong>{unlockedKundali.moonRashiHindi}</strong> ({unlockedKundali.moonRashiEnglish})</div>
              <div>जन्म नक्षत्र: <strong>{unlockedKundali.nakshatra}</strong> (चरण {unlockedKundali.pada})</div>
              <div>सूर्य राशि: <strong>{unlockedKundali.sunRashiHindi}</strong></div>
              <div>तिथि व योग: <strong>{unlockedKundali.paksha} {unlockedKundali.tithi}</strong> · {unlockedKundali.yoga}</div>
            </div>
          </div>
        ) : (
          <p className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
            ₹{Number(booking?.total || 101).toLocaleString('en-IN')} भुगतान सत्यापन के बाद आपकी Instant Kundali यहीं अनलॉक हो जाएगी।
          </p>
        )
      )}

      {hasKundaliItem && booking.payment_status === 'paid' && (
        <div className="mt-3">
          <KundaliReportBox booking={booking} />
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-amber-100 pt-3">
        {booking.payment_status === 'paid' && (
          <a
            href={confirmedWaHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-600 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
          >
            <ShieldCheck className="h-3.5 w-3.5" /> Payment Confirmed WA Receipt
          </a>
        )}
        {booking.payment_status !== 'paid' && booking.status !== 'cancelled' && breakdown.isPujaOnly && (
          <button
            type="button"
            disabled={payingId === booking.id}
            onClick={() => onPayOnline(booking, breakdown.payableNow)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#A83200] px-4 py-2 text-xs font-bold text-white hover:bg-[#812800] disabled:opacity-50"
          >
            <CreditCard className="h-3.5 w-3.5" />
            {payingId === booking.id ? 'Opening…' : `Pay ₹${breakdown.payableNow.toLocaleString('en-IN')} Now (Razorpay)`}
          </button>
        )}
        {booking.payment_status !== 'paid' && booking.status !== 'cancelled' && breakdown.isKundaliOnly && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-950">
            UPI / WhatsApp Verification Pending (₹{breakdown.payableNow.toLocaleString('en-IN')})
          </span>
        )}
        <a
          href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waText)}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#287447] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1d6038]"
        >
          <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Support
        </a>
        {allowCancelAndReview && ['new', 'pending'].includes(booking.status) && (
          <button
            type="button"
            disabled={cancellingId === booking.id}
            onClick={() => onCancelBooking(booking)}
            className="inline-flex items-center gap-1.5 rounded-full border border-rose-300 bg-white px-3.5 py-2 text-xs font-bold text-rose-800 hover:bg-rose-50 disabled:opacity-50"
          >
            <XCircle className="h-3.5 w-3.5" />
            {cancellingId === booking.id ? 'Cancelling…' : 'Cancel Booking'}
          </button>
        )}
        {allowCancelAndReview && ['confirmed', 'completed'].includes(booking.status) && (() => {
          const existingReview = userReviews.find(r => r.booking_id === booking.id);
          if (existingReview) {
            return (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1.5 text-[11px] font-bold text-amber-900">
                <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                Rated {existingReview.rating}/5 {existingReview.is_approved ? '· Published' : '· Pending Approval'}
              </span>
            );
          }
          return (
            <button
              type="button"
              onClick={() => onOpenReview(booking)}
              className="btn-gold px-4 py-2 text-xs"
            >
              <Star className="h-3.5 w-3.5" /> Rate &amp; Review
            </button>
          );
        })()}
      </div>
    </article>
  );
}

export default function MyBookingsPage({ onOpenAuth, onNavigatePooja }) {
  const { user, authLoading, profile, saveProfile, signOut, isConfigured } = useAuth();
  const [activeSubTab, setActiveSubTab] = useState('bookings');
  const [bookings, setBookings] = useState([]);
  const [userReviews, setUserReviews] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [bookingsError, setBookingsError] = useState('');
  const [cancellingId, setCancellingId] = useState('');
  const [payingId, setPayingId] = useState('');
  const [reviewBooking, setReviewBooking] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [profileDraft, setProfileDraft] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [profileError, setProfileError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [quickOrderCode, setQuickOrderCode] = useState('');
  const [quickPhone, setQuickPhone] = useState('');
  const [quickSearching, setQuickSearching] = useState(false);
  const [quickError, setQuickError] = useState('');
  const [quickResult, setQuickResult] = useState(null);

  const handleQuickTrack = async (event) => {
    event.preventDefault();
    if (!supabase) return;
    setQuickError('');
    setQuickSearching(true);
    try {
      const { data, error } = await supabase.rpc('track_my_booking', {
        p_order_code: quickOrderCode,
        p_phone: quickPhone
      });
      if (error) throw error;
      if (!data?.found || !data?.booking) {
        setQuickResult(null);
        setQuickError('इस Order ID और मोबाइल नंबर से कोई बुकिंग नहीं मिली। कृपया विवरण जाँचें।');
      } else {
        setQuickResult(data.booking);
      }
    } catch (err) {
      setQuickResult(null);
      setQuickError(err.message || 'Booking could not be looked up.');
    } finally {
      setQuickSearching(false);
    }
  };

  const formProfile = profileDraft || profile;

  useEffect(() => {
    if (!supabase || !user) return undefined;
    let active = true;

    async function fetchMyBookings() {
      setLoadingBookings(true);
      setBookingsError('');
      const [bookingRes, reviewRes] = await Promise.all([
        supabase
          .from('bookings')
          .select('id, order_code, items, total, customer, booking_date, status, payment_status, razorpay_payment_id, paid_amount, paid_at, created_at')
          .order('created_at', { ascending: false })
          .limit(100),
        supabase
          .from('reviews')
          .select('id, booking_id, rating, is_approved')
          .eq('user_id', user.id)
      ]);
      if (!active) return;
      if (bookingRes.error) {
        setBookingsError(bookingRes.error.message);
      } else {
        setBookings(bookingRes.data || []);
      }
      if (!reviewRes.error && reviewRes.data) {
        setUserReviews(reviewRes.data);
      }
      setLoadingBookings(false);
    }

    fetchMyBookings();
    return () => { active = false; };
  }, [user, refreshTick]);

  const hasPendingPayment = bookings.some(
    b => b.status !== 'cancelled' && b.payment_status !== 'paid'
  );
  const hasPaidKundaliAwaitingReport = bookings.some(
    b => b.status !== 'cancelled'
      && b.payment_status === 'paid'
      && Array.isArray(b.items)
      && b.items.some(item => item?.type === 'kundali')
      && !b.customer?.kundaliReportPath
      && !b.customer?.hasKundaliReport
  );

  useEffect(() => {
    if (!supabase || !user || (!hasPendingPayment && !hasPaidKundaliAwaitingReport)) return undefined;
    const intervalMs = hasPendingPayment ? 10000 : 15000;
    const timer = window.setInterval(() => {
      setRefreshTick(v => v + 1);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [user, hasPendingPayment, hasPaidKundaliAwaitingReport]);

  const quickCode = quickResult?.order_code || '';
  const quickResPhone = quickResult?.customer?.phone || '';
  const quickPaid = quickResult?.payment_status === 'paid';
  const quickKundaliPendingReport = Boolean(
    quickPaid
    && Array.isArray(quickResult?.items)
    && quickResult.items.some(item => item?.type === 'kundali')
    && !quickResult?.customer?.hasKundaliReport
    && !quickResult?.customer?.kundaliReportPath
  );

  useEffect(() => {
    if (!supabase || !quickCode || !quickResPhone || (quickPaid && !quickKundaliPendingReport)) return undefined;
    let cancelled = false;
    const intervalMs = quickPaid ? 12000 : 6000;
    const timer = window.setInterval(async () => {
      try {
        const { data } = await supabase.rpc('track_my_booking', {
          p_order_code: quickCode,
          p_phone: quickResPhone
        });
        if (!cancelled && data?.found && data?.booking) {
          setQuickResult(data.booking);
        }
      } catch {
        // Ignore transient poll error
      }
    }, intervalMs);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [quickCode, quickResPhone, quickPaid, quickKundaliPendingReport]);

  const handleSubmitBookingReview = async (event) => {
    event.preventDefault();
    if (!supabase || !reviewBooking) return;
    if (reviewComment.trim().length < 10) {
      setReviewError('Please write at least 10 characters.');
      return;
    }
    setReviewSubmitting(true);
    setReviewError('');
    try {
      const c = reviewBooking.customer || {};
      const items = Array.isArray(reviewBooking.items) ? reviewBooking.items : [];
      const pujaLabel = items.map(i => i.name).filter(Boolean).join(', ') || 'Vedic Pooja';
      const { data, error } = await supabase.rpc('submit_review_v2', {
        p_reviewer_name: c.name || formProfile.full_name || 'Devotee',
        p_city: c.city || formProfile.city || '',
        p_puja_name: pujaLabel,
        p_rating: reviewRating,
        p_comment: reviewComment.trim(),
        p_booking_id: reviewBooking.id,
        p_review_token: null,
        p_library_slug: null
      });
      if (error) throw error;
      setUserReviews(current => [...current, { id: data, booking_id: reviewBooking.id, rating: reviewRating, is_approved: false }]);
      setReviewBooking(null);
      setReviewComment('');
      setReviewRating(5);
    } catch (err) {
      setReviewError(err.message || 'Could not submit review.');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleCancelBooking = async (booking) => {
    if (!supabase) return;
    setCancellingId(booking.id);
    setBookingsError('');
    try {
      const { error } = await supabase.rpc('cancel_my_booking', { p_booking_id: booking.id });
      if (error) throw error;
      setBookings(current => current.map(item => item.id === booking.id ? { ...item, status: 'cancelled' } : item));
    } catch (err) {
      setBookingsError(err.message || 'Could not cancel this booking. Please contact Pandit ji on WhatsApp.');
    } finally {
      setCancellingId('');
    }
  };

  const handlePayBookingOnline = async (booking, payableNow) => {
    const breakdown = getBookingPaymentBreakdown(booking);
    if (!breakdown.isPujaOnly) {
      setBookingsError('Online Razorpay payments are enabled for Pooja bookings only. Please use Direct UPI / WhatsApp for Kundali payments.');
      return;
    }
    setPayingId(booking.id);
    setBookingsError('');
    try {
      const result = await runRazorpayCheckout({
        orderCode: booking.order_code,
        description: `Booking ${booking.order_code} (₹${Number(payableNow).toLocaleString('en-IN')})`
      });
      if (result.status === 'paid' || result.status === 'already_paid') {
        setRefreshTick(v => v + 1);
      } else if (result.status === 'not_configured') {
        setBookingsError('Online payment gateway keys abhi Admin dwara configured nahi hain. Kripya WhatsApp par UPI QR prapt karein.');
      }
    } catch (err) {
      setBookingsError(err.message || 'Online payment could not be completed.');
    } finally {
      setPayingId('');
    }
  };

  const handleSaveProfile = async (event) => {
    event.preventDefault();
    setSavingProfile(true);
    setProfileMessage('');
    setProfileError('');
    try {
      await saveProfile(formProfile);
      setProfileDraft(null);
      setProfileMessage('Profile & default address saved. Checkout forms will now auto-fill.');
    } catch (err) {
      setProfileError(err.message || 'Could not save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  if (authLoading) {
    return (
      <section className="mx-auto max-w-5xl px-4 py-16 text-center text-stone-700">
        <LoaderCircle className="mx-auto h-7 w-7 animate-spin text-[#D94E1F]" />
        <p className="mt-3 text-sm font-semibold">Loading your account…</p>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="mx-auto max-w-3xl space-y-6 px-4 py-12">
        <div className="rounded-3xl border-2 border-amber-300 bg-[#FFFDF9] p-6 shadow-lg sm:p-8">
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-[#7A1E2D]">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <h1 className="mt-4 font-serif text-2xl font-bold text-[#3D1F2C]">Track Booking &amp; Reminders</h1>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              बिना लॉगिन के केवल <strong>Booking ID (e.g., MRP-123456)</strong> और मोबाइल नंबर से तुरंत अपनी बुकिंग, रिमाइंडर व कुंडली स्टेटस देखें — या सभी बुकिंग एक साथ देखने के लिए साइन-इन करें।
            </p>
          </div>

          <form onSubmit={handleQuickTrack} className="mt-6 grid gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 sm:grid-cols-12">
            <label className="block text-xs font-bold text-stone-800 sm:col-span-4">
              Booking / Order ID
              <input
                type="text"
                required
                placeholder="MRP-123456"
                value={quickOrderCode}
                onChange={e => setQuickOrderCode(e.target.value)}
                className="mt-1 w-full rounded-xl border border-amber-300 bg-white px-3 py-2.5 text-xs uppercase text-stone-900 outline-none focus:border-amber-600"
              />
            </label>
            <label className="block text-xs font-bold text-stone-800 sm:col-span-5">
              10-Digit Mobile Number
              <input
                type="tel"
                inputMode="numeric"
                required
                placeholder="9876543210"
                value={quickPhone}
                onChange={e => setQuickPhone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-amber-300 bg-white px-3 py-2.5 text-xs text-stone-900 outline-none focus:border-amber-600"
              />
            </label>
            <div className="flex items-end sm:col-span-3">
              <button
                type="submit"
                disabled={quickSearching || !isConfigured}
                className="btn-primary w-full justify-center py-2.5 text-xs disabled:opacity-50"
              >
                {quickSearching ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                <span>Track Now</span>
              </button>
            </div>
          </form>

          {quickError && (
            <p role="alert" className="mt-3 flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-semibold text-rose-900">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{quickError}</span>
            </p>
          )}

          <div className="mt-6 flex flex-wrap justify-center gap-3 border-t border-amber-200/70 pt-5">
            <button
              type="button"
              onClick={onOpenAuth}
              disabled={!isConfigured}
              className="btn-primary px-6 py-2.5 text-xs"
            >
              Sign In / Create Account (See All Bookings)
            </button>
            <button
              type="button"
              onClick={onNavigatePooja}
              className="rounded-full border border-amber-400 bg-white px-5 py-2.5 text-xs font-bold text-rose-950 hover:bg-amber-50"
            >
              Explore Pujas
            </button>
          </div>
        </div>

        {quickResult && (
          <BookingTrackerCard
            booking={quickResult}
            payingId={payingId}
            cancellingId={cancellingId}
            allowCancelAndReview={false}
            onPayOnline={async (b, payableNow) => {
              await handlePayBookingOnline(b, payableNow);
              const refreshed = await supabase.rpc('track_my_booking', {
                p_order_code: quickOrderCode,
                p_phone: quickPhone
              });
              if (refreshed?.data?.found) setQuickResult(refreshed.data.booking);
            }}
          />
        )}
      </section>
    );
  }

  const inputClass = 'mt-1 w-full rounded-xl border border-amber-300 bg-white px-3 py-2.5 text-xs text-stone-900 outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-100';

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex flex-col gap-4 rounded-3xl border border-amber-300 bg-[#FFFDF9] p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-950 text-amber-300">
            <User className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-serif text-xl font-bold text-[#3D1F2C]">
              Namaste, {formProfile.full_name || user.email || user.phone || 'Devotee'}
            </h1>
            <p className="text-xs text-stone-600">{user.email || user.phone}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveSubTab('bookings')}
            className={`rounded-full px-4 py-2 text-xs font-bold transition ${activeSubTab === 'bookings' ? 'bg-[#D94E1F] text-white' : 'border border-amber-300 bg-white text-stone-700'}`}
          >
            My Bookings ({bookings.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('profile')}
            className={`rounded-full px-4 py-2 text-xs font-bold transition ${activeSubTab === 'profile' ? 'bg-[#D94E1F] text-white' : 'border border-amber-300 bg-white text-stone-700'}`}
          >
            Profile & Address
          </button>
          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-rose-50 hover:text-rose-900"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </div>

      {activeSubTab === 'bookings' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-bold text-[#3D1F2C]">Your Pooja & Store Bookings</h2>
            <button
              type="button"
              onClick={() => setRefreshTick(v => v + 1)}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-amber-50"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>

          {bookingsError && (
            <p role="alert" className="flex items-center gap-2 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-xs font-medium text-rose-900">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{bookingsError}</span>
            </p>
          )}

          {loadingBookings ? (
            <div className="flex items-center justify-center rounded-3xl border border-amber-200 bg-[#FFFDF9] p-12 text-sm text-stone-600">
              <LoaderCircle className="mr-2 h-5 w-5 animate-spin text-[#D94E1F]" /> Loading bookings…
            </div>
          ) : bookings.length === 0 ? (
            <div className="rounded-3xl border border-amber-200 bg-[#FFFDF9] p-10 text-center">
              <p className="font-serif text-lg font-bold text-[#3D1F2C]">No bookings found for this account yet</p>
              <p className="mt-2 text-xs text-stone-600">
                Note: Previous guest bookings appear here automatically if you used the same verified email address.
              </p>
              <button type="button" onClick={onNavigatePooja} className="btn-primary mt-5 px-6 py-2.5 text-xs">
                Book a Vedic Pooja
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {bookings.map(booking => (
                <BookingTrackerCard
                  key={booking.id}
                  booking={booking}
                  payingId={payingId}
                  cancellingId={cancellingId}
                  userReviews={userReviews}
                  allowCancelAndReview
                  onPayOnline={handlePayBookingOnline}
                  onCancelBooking={handleCancelBooking}
                  onOpenReview={(target) => {
                    setReviewBooking(target);
                    setReviewRating(5);
                    setReviewComment('');
                    setReviewError('');
                  }}
                />
              ))}
            </div>
          )}

          {reviewBooking && (
            <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
              <section role="dialog" aria-modal="true" aria-label="Rate booking" className="w-full max-w-md overflow-hidden rounded-3xl border-2 border-amber-400 bg-amber-50 text-stone-900 shadow-2xl">
                <div className="flex items-center justify-between bg-rose-950 p-4 text-white">
                  <div>
                    <h3 className="font-serif text-base font-bold text-amber-300">Rate Your Experience</h3>
                    <p className="text-[10px] text-amber-100/80">Order: {reviewBooking.order_code}</p>
                  </div>
                  <button type="button" onClick={() => setReviewBooking(null)} className="rounded-lg p-1 text-amber-200 hover:text-white" aria-label="Close rating modal">
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <form onSubmit={handleSubmitBookingReview} className="space-y-4 p-5 text-xs">
                  {reviewError && (
                    <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 font-medium text-rose-900">{reviewError}</p>
                  )}
                  <div>
                    <span className="mb-1.5 block font-semibold text-stone-800">Rating</span>
                    <div className="flex items-center gap-2">
                      {[1, 2, 3, 4, 5].map(star => (
                        <button key={star} type="button" onClick={() => setReviewRating(star)} className="p-1" aria-label={`${star} stars`}>
                          <Star className={`h-7 w-7 ${star <= reviewRating ? 'fill-amber-400 text-amber-500' : 'text-stone-300'}`} />
                        </button>
                      ))}
                      <span className="ml-2 font-bold text-rose-950">{reviewRating} / 5</span>
                    </div>
                  </div>
                  <label className="block font-semibold text-stone-800">
                    Your Experience <span className="text-rose-700">*</span>
                    <textarea
                      required
                      rows="3"
                      minLength={10}
                      maxLength={1500}
                      value={reviewComment}
                      onChange={e => setReviewComment(e.target.value)}
                      placeholder="Share your feedback about the ritual and Pandit ji…"
                      className={inputClass}
                    />
                  </label>
                  <button type="submit" disabled={reviewSubmitting} className="btn-primary w-full justify-center py-2.5 text-xs">
                    {reviewSubmitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Star className="h-4 w-4" />}
                    <span>{reviewSubmitting ? 'Submitting…' : 'Submit Verified Review'}</span>
                  </button>
                </form>
              </section>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSaveProfile} className="rounded-3xl border border-amber-300 bg-[#FFFDF9] p-6 shadow-sm space-y-4 text-xs">
          <h2 className="font-serif text-lg font-bold text-[#3D1F2C]">Saved Devotee Profile & Default Address</h2>
          {profileMessage && (
            <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 font-medium text-emerald-900">
              <CheckCircle2 className="h-4 w-4" /> {profileMessage}
            </p>
          )}
          {profileError && (
            <p role="alert" className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 font-medium text-rose-900">
              <AlertCircle className="h-4 w-4" /> {profileError}
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block font-semibold text-stone-800">
              Full Name
              <input type="text" value={formProfile.full_name} onChange={e => setProfileDraft({ ...formProfile, full_name: e.target.value })} className={inputClass} />
            </label>
            <label className="block font-semibold text-stone-800">
              WhatsApp Number
              <input type="tel" value={formProfile.phone} onChange={e => setProfileDraft({ ...formProfile, phone: e.target.value })} className={inputClass} placeholder="9876543210" />
            </label>
            <label className="block font-semibold text-stone-800">
              Gotra / गोत्र (Optional)
              <input type="text" value={formProfile.gotra} onChange={e => setProfileDraft({ ...formProfile, gotra: e.target.value })} className={inputClass} placeholder="Bharadwaj" />
            </label>
            <label className="block font-semibold text-stone-800">
              House / Flat / Building
              <input type="text" value={formProfile.house} onChange={e => setProfileDraft({ ...formProfile, house: e.target.value })} className={inputClass} />
            </label>
            <label className="block font-semibold text-stone-800">
              Locality / Area
              <input type="text" value={formProfile.locality} onChange={e => setProfileDraft({ ...formProfile, locality: e.target.value })} className={inputClass} />
            </label>
            <label className="block font-semibold text-stone-800">
              PIN Code
              <input type="text" maxLength={6} value={formProfile.pincode} onChange={e => setProfileDraft({ ...formProfile, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })} className={inputClass} />
            </label>
            <label className="block font-semibold text-stone-800 sm:col-span-2">
              Street / Colony / Landmark
              <input type="text" value={formProfile.address} onChange={e => setProfileDraft({ ...formProfile, address: e.target.value })} className={inputClass} />
            </label>
            <label className="block font-semibold text-stone-800">
              City
              <input type="text" value={formProfile.city} onChange={e => setProfileDraft({ ...formProfile, city: e.target.value })} className={inputClass} />
            </label>
          </div>
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={savingProfile} className="btn-primary px-6 py-2.5 text-xs">
              {savingProfile ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              <span>Save Profile</span>
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
