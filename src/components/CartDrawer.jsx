import React, { useRef, useState } from 'react';
import { X, Trash2, CheckCircle2, Phone, MapPin, AlertCircle, LockKeyhole, Mail, MessageCircle, Minus, Plus, CalendarCheck2, CreditCard, ShieldCheck, BellPlus } from 'lucide-react';
import confetti from 'canvas-confetti';
import { BOOKINGS_EMAIL, CONTACT_PHONE_DISPLAY, CONTACT_PHONE_LINK, SUPPORT_EMAIL, WHATSAPP_NUMBER } from '../config/contact';
import { useAuth } from '../context/AuthContext';
import { calculateOrderPaymentBreakdown } from '../utils/bookingPayment';
import { buildCustomerPaymentReceiptWhatsAppUrl, downloadCalendarReminderIcs } from '../utils/bookingReminder';
import { runRazorpayCheckout } from '../utils/razorpay';
import ProductImage from './ProductImage';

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

const INITIAL_BOOKING_DATE = getTodayInIndia();

const normalizeIndianPhone = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
};

const validateEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());

function InlineError({ field, errors }) {
  if (!errors[field]) return null;
  return (
    <p className="mt-1 flex items-start gap-1 text-[10px] font-semibold text-rose-700" role="alert">
      <AlertCircle className="mt-px h-3 w-3 shrink-0" />
      <span>{errors[field]}</span>
    </p>
  );
}

function createOrderId() {
  const randomPart = Math.floor(100000 + Math.random() * 900000);
  return `MRP-${randomPart}`;
}

function getOrderDate() {
  return new Date().toLocaleDateString();
}

export default function CartDrawer({
  isOpen,
  onClose,
  cartItems,
  onRemoveItem,
  onUpdateQuantity,
  onClearCart,
  onCreateBooking,
  onOpenAuth,
  onNavigateBookings,
  upiPayment,
  initialPujaMode = 'in-person'
}) {
  const { user, profile } = useAuth();
  const [checkoutStep, setCheckoutStep] = useState('cart'); // 'cart' | 'details' | 'success'
  const [submissionError, setSubmissionError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const submissionLock = useRef(false);

  const [bookingDetails, setBookingDetails] = useState(() => ({
    name: profile?.full_name || user?.user_metadata?.full_name || '',
    phone: profile?.phone || user?.user_metadata?.phone || '',
    email: profile?.email || user?.email || '',
    gotra: profile?.gotra || '',
    date: INITIAL_BOOKING_DATE,
    timeSlot: '07:00 AM - 09:30 AM',
    city: profile?.city || '',
    address: profile?.address || '',
    house: profile?.house || '',
    locality: profile?.locality || '',
    state: profile?.state || 'Uttar Pradesh',
    pincode: profile?.pincode || '',
    pujaMode: initialPujaMode,
    language: 'Hindi (हिंदी)',
    paymentMode: 'razorpay',
    upiTxnRef: ''
  }));

  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [gatewayState, setGatewayState] = useState(null); // { status: 'paid'|'not_configured'|'dismissed'|'error', paymentId?, paidAmount?, message? }
  const [retryingPayment, setRetryingPayment] = useState(false);

  const paymentBreakdown = calculateOrderPaymentBreakdown(cartItems);
  const totalPrice = paymentBreakdown.total;
  const hasPujaBooking = paymentBreakdown.hasPuja;
  const effectivePaymentMode = hasPujaBooking
    ? (bookingDetails.paymentMode === 'upi' ? 'upi' : 'razorpay')
    : bookingDetails.paymentMode;
  const confirmedBreakdown = confirmedOrder ? calculateOrderPaymentBreakdown(confirmedOrder.items) : null;
  const confirmedPujas = confirmedOrder?.items.filter(item => item.type === 'puja') || [];
  const priceConfirmationMessage = confirmedOrder && confirmedPujas.length > 0
    ? [
        'Namaste Pandit ji, please confirm my puja booking request.',
        ...confirmedPujas.map(item => (
          `- ${item.name}${item.packageName ? ` (${item.packageName})` : ''}: package ₹${Number(item.price).toLocaleString()}${item.quantity > 1 ? ` × ${item.quantity}` : ''}`
        )),
        `Advance Payable Now: ₹${Number(confirmedBreakdown?.payableNow || 1100).toLocaleString('en-IN')}`,
        ...(confirmedBreakdown?.balanceOnPoojaDay > 0 ? [`Balance on Pooja Day: ₹${confirmedBreakdown.balanceOnPoojaDay.toLocaleString('en-IN')}`] : []),
        ...(confirmedOrder.customer.upiTxnRef ? [`UPI UTR / Ref: ${confirmedOrder.customer.upiTxnRef}`] : []),
        `Date: ${confirmedOrder.customer.date}`,
        `Mode: ${confirmedOrder.customer.pujaMode === 'online' ? 'Online' : 'At my location'}`,
        `Name: ${confirmedOrder.customer.name}`,
        `City / location: ${confirmedOrder.customer.city}`,
        'Please confirm advance receipt and final arrangements for the puja.'
      ].join('\n')
    : '';
  const whatsappPriceConfirmationUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(priceConfirmationMessage)}`;
  const priceConfirmationSubject = confirmedOrder ? `Puja price confirmation - ${confirmedOrder.orderId}` : '';

  const updatePujaMode = (pujaMode) => {
    setBookingDetails({
      ...bookingDetails,
      pujaMode,
      paymentMode: pujaMode === 'online' && bookingDetails.paymentMode === 'cash' ? 'razorpay' : bookingDetails.paymentMode
    });
    setErrors(current => ({ ...current, address: '', house: '', locality: '', city: '', pincode: '' }));
  };

  const validateBooking = (details) => {
    const nextErrors = {};
    const name = details.name.trim();
    const phone = normalizeIndianPhone(details.phone);
    const email = details.email.trim();

    if (name.length < 2) nextErrors.name = 'Please enter your full name.';
    if (!/^[6-9]\d{9}$/.test(phone)) {
      nextErrors.phone = 'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8 or 9.';
    }
    if (!validateEmail(email)) nextErrors.email = 'Enter a valid email address.';
    if (!details.date) nextErrors.date = 'Please select a booking or delivery date.';
    if (details.date && details.date < getTodayInIndia()) {
      nextErrors.date = 'Past dates are not allowed. Please select today or a future date.';
    }
    if (!details.timeSlot) nextErrors.timeSlot = 'Please select a time slot.';

    if (details.pujaMode === 'in-person') {
      if (details.house.trim().length < 3) nextErrors.house = 'Enter house/flat number or building name.';
      if (details.address.trim().length < 8) nextErrors.address = 'Enter street, colony or landmark (minimum 8 characters).';
      if (details.locality.trim().length < 2) nextErrors.locality = 'Enter a valid locality or area.';
      if (details.city.trim().length < 2) nextErrors.city = 'Enter a valid city.';
      if (!/^[1-9][0-9]{5}$/.test(details.pincode.trim())) {
        nextErrors.pincode = 'Enter a valid 6-digit Indian PIN code.';
      }
    } else if (details.city.trim().length < 2) {
      nextErrors.city = 'Enter your city and country or location.';
    }

    if (!details.language) nextErrors.language = 'Please select a pandit language.';
    if (!(hasPujaBooking ? 'upi' : details.paymentMode)) nextErrors.paymentMode = 'Please select a payment method.';
    return nextErrors;
  };

  const updateField = (field, value) => {
    setBookingDetails(current => ({ ...current, [field]: value }));
    setTouched(current => ({ ...current, [field]: true }));
    setErrors(current => {
      if (!current[field]) return current;
      return { ...current, [field]: '' };
    });
  };

  const touchField = (field) => {
    setTouched(current => ({ ...current, [field]: true }));
    const validation = validateBooking(bookingDetails);
    setErrors(current => ({ ...current, [field]: validation[field] || '' }));
  };

  const fieldClass = (field) => (
    `w-full bg-white rounded-xl px-3 py-2.5 text-xs text-stone-900 outline-none transition ${
      (touched[field] || errors[field])
        ? (errors[field] ? 'border border-rose-500 ring-2 ring-rose-100' : 'border border-emerald-400')
        : 'border border-amber-300 focus:border-amber-600 focus:ring-2 focus:ring-amber-100'
    }`
  );


  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (submissionLock.current) return;

    setSubmissionError('');
    const nextErrors = validateBooking(bookingDetails);
    setErrors(nextErrors);
    setTouched(Object.keys(bookingDetails).reduce((acc, key) => ({ ...acc, [key]: true }), {}));
    if (Object.keys(nextErrors).length > 0) {
      document.querySelector('[role="alert"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }

    submissionLock.current = true;
    setIsSubmitting(true);
    const fullAddress = bookingDetails.pujaMode === 'in-person'
      ? [
          bookingDetails.house,
          bookingDetails.address,
          bookingDetails.locality,
          bookingDetails.city,
          bookingDetails.state,
          `PIN ${bookingDetails.pincode}`
        ].filter(Boolean).join(', ')
      : bookingDetails.city;
    const normalizedDetails = {
      ...bookingDetails,
      paymentMode: effectivePaymentMode,
      upiTxnRef: bookingDetails.upiTxnRef.trim(),
      name: bookingDetails.name.trim(),
      phone: normalizeIndianPhone(bookingDetails.phone),
      email: bookingDetails.email.trim(),
      address: fullAddress,
      advanceAmount: paymentBreakdown.advanceAmount,
      balanceOnPoojaDay: paymentBreakdown.balanceOnPoojaDay,
      payableNow: paymentBreakdown.payableNow
    };
    const orderData = {
      orderId: createOrderId(),
      items: cartItems,
      total: totalPrice,
      customer: {
        ...normalizedDetails,
        pujaSelections: cartItems
          .filter(item => item.type === 'puja')
          .map(item => ({
            id: item.id,
            name: item.name,
            packageName: item.packageName,
            price: item.price
          }))
      },
      date: getOrderDate()
    };
    try {
      await onCreateBooking(orderData);
    } catch (error) {
      setSubmissionError(error.message);
      setIsSubmitting(false);
      submissionLock.current = false;
      return;
    }

    let nextGatewayState = null;
    if (effectivePaymentMode === 'razorpay') {
      try {
        const result = await runRazorpayCheckout({
          orderCode: orderData.orderId,
          description: hasPujaBooking
            ? `Pooja Advance (₹${paymentBreakdown.payableNow.toLocaleString('en-IN')})`
            : `Order ${orderData.orderId}`
        });
        nextGatewayState = result;
      } catch (payError) {
        nextGatewayState = {
          status: 'error',
          message: payError.message || 'Online payment was not completed. You can retry below.'
        };
      }
    }

    setGatewayState(nextGatewayState);
    setConfirmedOrder(orderData);
    onClearCart();
    setCheckoutStep('success');
    setIsSubmitting(false);
    confetti({ particleCount: 80, spread: 80, origin: { y: 0.5 } });
  };

  const resetSuccessState = () => {
    submissionLock.current = false;
    setGatewayState(null);
    setConfirmedOrder(null);
    setCheckoutStep('cart');
  };

  const handleCloseDrawer = () => {
    if (isSubmitting) return;
    if (checkoutStep === 'success') {
      resetSuccessState();
    }
    onClose();
  };

  const handleRetryRazorpay = async () => {
    if (!confirmedOrder || retryingPayment) return;
    setRetryingPayment(true);
    try {
      const result = await runRazorpayCheckout({
        orderCode: confirmedOrder.orderId,
        description: confirmedBreakdown?.hasPuja
          ? `Pooja Advance (₹${Number(confirmedBreakdown.payableNow).toLocaleString('en-IN')})`
          : `Order ${confirmedOrder.orderId}`
      });
      setGatewayState(result);
      if (result.status === 'paid') {
        confetti({ particleCount: 80, spread: 80, origin: { y: 0.5 } });
      }
    } catch (err) {
      setGatewayState({
        status: 'error',
        message: err.message || 'Online payment could not be completed.'
      });
    } finally {
      setRetryingPayment(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end">
      <div className="bg-amber-50 w-full max-w-lg h-full shadow-2xl flex flex-col justify-between border-l-2 border-amber-400 animate-fade-in text-stone-900">
        
        {/* Drawer Header */}
        <div className="bg-rose-950 text-white p-5 flex items-center justify-between border-b border-amber-500/30">
          <div className="flex items-center gap-2">
            <span className="text-amber-400 text-xl">🪷</span>
            <h3 className="text-lg font-bold font-serif text-amber-300">
              {checkoutStep === 'cart' && 'Your Shopping & Booking Cart'}
              {checkoutStep === 'details' && 'Slot & Address Checkout'}
              {checkoutStep === 'success' && 'Booking Confirmation'}
            </h3>
          </div>
          <button
            type="button"
            onClick={handleCloseDrawer}
            disabled={isSubmitting}
            className="p-1 text-amber-200 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            aria-label="Close cart"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* STEP 1: CART LIST */}
        {checkoutStep === 'cart' && (
          <div className="p-5 flex-1 overflow-y-auto space-y-4">
            {cartItems.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center space-y-3 text-stone-500">
                <span className="text-4xl">🛒</span>
                <p className="font-semibold text-sm">Your cart is currently empty</p>
                <p className="text-xs max-w-xs">Add a Vedic Puja booking or Kundali consultation to proceed.</p>
              </div>
            ) : (
              cartItems.map((item, idx) => (
                <div key={idx} className="bg-white p-3.5 rounded-2xl border border-amber-200 shadow-sm flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {item.type === 'product' && (
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-amber-200 bg-amber-50 p-1">
                        <ProductImage
                          productId={item.id}
                          label={item.name}
                          className="h-full w-full object-contain"
                        />
                      </div>
                    )}
                    <div>
                      <span className="text-[10px] font-extrabold text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                        {item.type === 'puja' ? 'Vedic Puja Booking' : 'Store Product'}
                      </span>
                      <h4 className="font-bold text-xs text-stone-900 mt-1">{item.name}</h4>
                      {item.packageName && (
                        <p className="text-[10px] text-rose-900 font-medium">Package: {item.packageName}</p>
                      )}
                      <div className="mt-1 flex items-center gap-2">
                        <p className="text-sm font-bold text-rose-950 font-serif">₹{(item.price * (item.quantity || 1)).toLocaleString()}</p>
                        {onUpdateQuantity && (
                          <div className="inline-flex items-center rounded-lg border border-amber-300 bg-amber-50">
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(idx, -1)}
                              className="p-1 text-stone-700 hover:bg-amber-100"
                              aria-label={`Decrease ${item.name} quantity`}
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="px-2 text-[11px] font-bold text-stone-900">{item.quantity || 1}</span>
                            <button
                              type="button"
                              disabled={item.stockQuantity !== null && item.stockQuantity !== undefined && (item.quantity || 1) >= item.stockQuantity}
                              onClick={() => onUpdateQuantity(idx, 1)}
                              className="p-1 text-stone-700 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-40"
                              aria-label={`Increase ${item.name} quantity`}
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemoveItem(idx)}
                    className="p-2 text-rose-800 hover:bg-rose-50 rounded-lg"
                    aria-label={`Remove ${item.name} from cart`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {/* STEP 2: CHECKOUT DETAILS */}
        {checkoutStep === 'details' && (
          <form onSubmit={handlePlaceOrder} noValidate className="p-5 flex-1 overflow-y-auto space-y-4 text-xs">
            {submissionError && (
              <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-medium text-rose-900">
                {submissionError}
              </p>
            )}
            {hasPujaBooking && (
              <div className="rounded-2xl border border-amber-300 bg-gradient-to-br from-amber-50 to-white p-3">
                <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-amber-800">Selected Puja</p>
                <div className="space-y-2">
                  {cartItems.filter(item => item.type === 'puja').map((item, index) => (
                    <div key={`${item.id}-${index}`} className="flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-white px-3 py-2.5">
                      <div>
                        <p className="font-bold text-stone-900">{item.name}</p>
                        {item.packageName && <p className="mt-0.5 text-[10px] text-amber-800">Package: {item.packageName}</p>}
                      </div>
                      <p className="font-serif text-sm font-bold text-rose-950">₹{item.price.toLocaleString()}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="bg-amber-100/70 p-3.5 rounded-xl border border-amber-300 space-y-1.5 font-medium">
              <div className="flex items-center justify-between text-xs text-stone-700">
                <span>Total Order Value:</span>
                <span className="font-bold font-serif text-stone-900">₹{totalPrice.toLocaleString('en-IN')}</span>
              </div>
              {hasPujaBooking && (
                <>
                  <div className="flex items-center justify-between text-sm font-bold text-rose-950 border-t border-amber-300/70 pt-1.5">
                    <span>Advance Payable Now (पूजा अग्रिम):</span>
                    <span className="font-serif text-lg">₹{paymentBreakdown.payableNow.toLocaleString('en-IN')}</span>
                  </div>
                  {paymentBreakdown.balanceOnPoojaDay > 0 && (
                    <div className="flex items-center justify-between text-xs font-semibold text-emerald-900">
                      <span>Balance on Pooja Day (पूजा वाले दिन देय):</span>
                      <span>₹{paymentBreakdown.balanceOnPoojaDay.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="space-y-3">
              {hasPujaBooking && (
                <fieldset className="space-y-2">
                  <legend className="font-semibold text-stone-800">Pooja Mode / पूजा का तरीका</legend>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label className={`flex cursor-pointer items-start gap-2 rounded-xl border p-3 ${bookingDetails.pujaMode === 'in-person' ? 'border-amber-600 bg-amber-100/70' : 'border-amber-300 bg-white'}`}>
                      <input
                        type="radio"
                        name="pujaMode"
                        checked={bookingDetails.pujaMode === 'in-person'}
                        onChange={() => updatePujaMode('in-person')}
                      />
                      <span>
                        <span className="block font-bold">At your location</span>
                        <span className="mt-0.5 block text-[10px] text-stone-600">Pandit ji performs the puja in person</span>
                      </span>
                    </label>
                    <label className={`flex cursor-pointer items-start gap-2 rounded-xl border p-3 ${bookingDetails.pujaMode === 'online' ? 'border-amber-600 bg-amber-100/70' : 'border-amber-300 bg-white'}`}>
                      <input
                        type="radio"
                        name="pujaMode"
                        checked={bookingDetails.pujaMode === 'online'}
                        onChange={() => updatePujaMode('online')}
                      />
                      <span>
                        <span className="block font-bold">E-Pooja (Online)</span>
                        <span className="mt-0.5 block text-[10px] text-stone-600">Join online from anywhere</span>
                      </span>
                    </label>
                  </div>
                  {bookingDetails.pujaMode === 'online' && (
                    <p className="rounded-lg bg-emerald-50 px-3 py-2 text-[10px] leading-relaxed text-emerald-900">
                      ई-पूजा के लिए आपको घर पर पंडित बुलाने की आवश्यकता नहीं है। बुकिंग की पुष्टि के बाद टीम WhatsApp पर ऑनलाइन जुड़ने की जानकारी साझा करेगी।
                    </p>
                  )}
                </fieldset>
              )}

              <div>
                <label className="block font-semibold text-stone-800 mb-1">Your Full Name <span className="text-rose-700">*</span></label>
                <input 
                  type="text" 
                  required
                  autoComplete="name"
                  placeholder="Enter your name"
                  value={bookingDetails.name}
                  onChange={e => updateField('name', e.target.value)}
                  onBlur={() => touchField('name')}
                  className={fieldClass('name')}
                />
                <InlineError field="name" errors={errors} />
              </div>

              <div>
                <label className="block font-semibold text-stone-800 mb-1">WhatsApp Mobile Number <span className="text-rose-700">*</span></label>
                <input 
                  type="tel" 
                  required
                  inputMode="numeric"
                  autoComplete="tel"
                  maxLength={14}
                  placeholder="+91 98765 43210"
                  value={bookingDetails.phone}
                  onChange={e => updateField('phone', e.target.value)}
                  onBlur={() => touchField('phone')}
                  className={fieldClass('phone')}
                />
                <InlineError field="phone" errors={errors} />
              </div>

              <div>
                <label className="block font-semibold text-stone-800 mb-1">Email Address <span className="text-rose-700">*</span></label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={bookingDetails.email}
                  onChange={e => updateField('email', e.target.value)}
                  onBlur={() => touchField('email')}
                  className={fieldClass('email')}
                />
                <InlineError field="email" errors={errors} />
              </div>

              {hasPujaBooking && (
                <div>
                  <label className="block font-semibold text-stone-800 mb-1">Gotra / गोत्र (Optional — Sankalp के लिए)</label>
                  <input
                    type="text"
                    placeholder="e.g., Bharadwaj, Kashyap (if known)"
                    value={bookingDetails.gotra}
                    onChange={e => updateField('gotra', e.target.value)}
                    className={fieldClass('gotra')}
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-800 mb-1">Puja/Delivery Date <span className="text-rose-700">*</span></label>
                  <input 
                    type="date" 
                    required
                    min={getTodayInIndia()}
                    value={bookingDetails.date}
                    onChange={e => updateField('date', e.target.value)}
                    onBlur={() => touchField('date')}
                    className={fieldClass('date')}
                  />
                  <InlineError field="date" errors={errors} />
                </div>

                <div>
                  <label className="block font-semibold text-stone-800 mb-1">Time Slot <span className="text-rose-700">*</span></label>
                  <select 
                    value={bookingDetails.timeSlot}
                    required
                    onChange={e => updateField('timeSlot', e.target.value)}
                    onBlur={() => touchField('timeSlot')}
                    className={fieldClass('timeSlot')}
                  >
                    <option value="">Select time slot</option>
                    <option>07:00 AM - 09:30 AM</option>
                    <option>09:30 AM - 12:00 PM</option>
                    <option>02:00 PM - 04:30 PM</option>
                    <option>05:00 PM - 07:30 PM</option>
                  </select>
                  <InlineError field="timeSlot" errors={errors} />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-stone-800 mb-1">Pandit Language Preference <span className="text-rose-700">*</span></label>
                <select 
                  value={bookingDetails.language}
                  required
                  onChange={e => updateField('language', e.target.value)}
                  onBlur={() => touchField('language')}
                  className={fieldClass('language')}
                >
                  <option>Hindi (हिंदी)</option>
                  <option>Sanskrit (संस्कृत)</option>
                  <option>English</option>
                </select>
              </div>

              {bookingDetails.pujaMode === 'online' ? (
                <div>
                  <label className="block font-semibold text-stone-800 mb-1">City / Country <span className="text-rose-700">*</span></label>
                  <input
                    type="text"
                    required
                    autoComplete="address-level2"
                    placeholder="City, Country (e.g., Dubai, UAE)"
                    value={bookingDetails.city}
                    onChange={e => updateField('city', e.target.value)}
                    onBlur={() => touchField('city')}
                    className={fieldClass('city')}
                  />
                  <InlineError field="city" errors={errors} />
                </div>
              ) : (
                <div className="rounded-2xl border border-amber-300 bg-amber-50/50 p-3 space-y-3">
                  <div className="flex items-center gap-2 text-rose-950">
                    <MapPin className="h-4 w-4 text-amber-700" />
                    <p className="font-bold">Puja Location / Home Address <span className="text-rose-700">*</span></p>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-semibold text-stone-800">House / Flat / Building</label>
                      <input
                        type="text"
                        required
                        autoComplete="address-line1"
                        placeholder="House 21, Tower B"
                        value={bookingDetails.house}
                        onChange={e => updateField('house', e.target.value)}
                        onBlur={() => touchField('house')}
                        className={fieldClass('house')}
                      />
                      <InlineError field="house" errors={errors} />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-stone-800">Locality / Area</label>
                      <input
                        type="text"
                        required
                        autoComplete="address-level3"
                        placeholder="Civil Lines"
                        value={bookingDetails.locality}
                        onChange={e => updateField('locality', e.target.value)}
                        onBlur={() => touchField('locality')}
                        className={fieldClass('locality')}
                      />
                      <InlineError field="locality" errors={errors} />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-stone-800">Street / Colony / Landmark</label>
                    <textarea
                      required
                      rows="2"
                      autoComplete="street-address"
                      placeholder="Street name, colony, nearby landmark"
                      value={bookingDetails.address}
                      onChange={e => updateField('address', e.target.value)}
                      onBlur={() => touchField('address')}
                      className={fieldClass('address')}
                    />
                    <InlineError field="address" errors={errors} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block font-semibold text-stone-800">City</label>
                      <input
                        type="text"
                        required
                        autoComplete="address-level2"
                        placeholder="Bareilly"
                        value={bookingDetails.city}
                        onChange={e => updateField('city', e.target.value)}
                        onBlur={() => touchField('city')}
                        className={fieldClass('city')}
                      />
                      <InlineError field="city" errors={errors} />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-stone-800">PIN Code</label>
                      <input
                        type="text"
                        required
                        inputMode="numeric"
                        autoComplete="postal-code"
                        maxLength={6}
                        placeholder="243001"
                        value={bookingDetails.pincode}
                        onChange={e => updateField('pincode', e.target.value.replace(/\D/g, '').slice(0, 6))}
                        onBlur={() => touchField('pincode')}
                        className={fieldClass('pincode')}
                      />
                      <InlineError field="pincode" errors={errors} />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-stone-800">State</label>
                    <input
                      type="text"
                      autoComplete="address-level1"
                      value={bookingDetails.state}
                      onChange={e => updateField('state', e.target.value)}
                      className={fieldClass('state')}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <label className="block font-semibold text-stone-800">Payment Method <span className="text-rose-700">*</span></label>
                {hasPujaBooking ? (
                  <div className="rounded-xl border border-amber-400 bg-white p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-rose-950">Advance Payment: ₹{paymentBreakdown.payableNow.toLocaleString('en-IN')} Now</span>
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900">Mandatory for Puja</span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-stone-600">
                      पूजा बुकिंग के लिए ₹{paymentBreakdown.advanceAmount.toLocaleString('en-IN')} अग्रिम राशि ऑनलाइन देय है{paymentBreakdown.otherSubtotal > 0 ? ` (+ ₹${paymentBreakdown.otherSubtotal.toLocaleString('en-IN')} सामग्री राशि)` : ''}। शेष ₹{paymentBreakdown.balanceOnPoojaDay.toLocaleString('en-IN')} पूजा वाले दिन देय होगा।
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 font-medium">
                      <label className={`flex items-center gap-1.5 p-2 rounded-lg border cursor-pointer ${effectivePaymentMode === 'razorpay' ? 'border-amber-600 bg-amber-50' : 'border-amber-300 bg-white'}`}>
                        <input type="radio" name="pay" checked={effectivePaymentMode === 'razorpay'} onChange={() => updateField('paymentMode', 'razorpay')} />
                        <span>Online Gateway (UPI / Card / QR)</span>
                      </label>
                      <label className={`flex items-center gap-1.5 p-2 rounded-lg border cursor-pointer ${effectivePaymentMode === 'upi' ? 'border-amber-600 bg-amber-50' : 'border-amber-300 bg-white'}`}>
                        <input type="radio" name="pay" checked={effectivePaymentMode === 'upi'} onChange={() => updateField('paymentMode', 'upi')} />
                        <span>Direct UPI / UTR Ref</span>
                      </label>
                    </div>
                    {effectivePaymentMode === 'upi' && (
                      <div>
                        <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                          UPI UTR / Transaction Ref (वैकल्पिक — यदि अभी भुगतान किया है)
                        </label>
                        <input
                          type="text"
                          maxLength={40}
                          placeholder="e.g., 432198765432 (or pay on next step)"
                          value={bookingDetails.upiTxnRef}
                          onChange={e => updateField('upiTxnRef', e.target.value)}
                          className={fieldClass('upiTxnRef')}
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 font-medium">
                    <label className={`flex items-center gap-1.5 p-2 rounded-lg border cursor-pointer ${bookingDetails.paymentMode === 'razorpay' ? 'border-amber-600 bg-amber-50' : 'border-amber-300 bg-white'}`}>
                      <input type="radio" name="pay" checked={bookingDetails.paymentMode === 'razorpay'} onChange={() => updateField('paymentMode', 'razorpay')} />
                      <span>Online (UPI / Card)</span>
                    </label>
                    <label className={`flex items-center gap-1.5 p-2 rounded-lg border cursor-pointer ${bookingDetails.paymentMode === 'upi' ? 'border-amber-600 bg-amber-50' : 'border-amber-300 bg-white'}`}>
                      <input type="radio" name="pay" checked={bookingDetails.paymentMode === 'upi'} onChange={() => updateField('paymentMode', 'upi')} />
                      <span>Direct UPI / QR</span>
                    </label>
                    <label className={`flex items-center gap-1.5 p-2 rounded-lg border cursor-pointer ${bookingDetails.paymentMode === 'cash' ? 'border-amber-600 bg-amber-50' : 'border-amber-300 bg-white'}`}>
                      <input type="radio" name="pay" checked={bookingDetails.paymentMode === 'cash'} onChange={() => updateField('paymentMode', 'cash')} />
                      <span>Cash on Delivery</span>
                    </label>
                  </div>
                )}
              </div>
            </div>
          </form>
        )}

        {/* STEP 3: SUCCESS & WHATSAPP PREVIEW */}
        {checkoutStep === 'success' && confirmedOrder && (
          <div className="p-5 flex-1 overflow-y-auto space-y-5 text-xs">
            <div className="bg-emerald-100 border border-emerald-300 text-emerald-950 p-4 rounded-2xl text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <h4 className="text-lg font-bold font-serif">
                {confirmedOrder.items.some(item => item.type === 'puja') ? 'Booking Request Saved!' : 'Order Request Saved!'}
              </h4>
              <p className="text-xs">Order ID: <strong className="font-mono">{confirmedOrder.orderId}</strong></p>
              {onNavigateBookings && (
                <button
                  type="button"
                  onClick={() => {
                    onClearCart();
                    resetSuccessState();
                    onClose();
                    onNavigateBookings();
                  }}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800"
                >
                  <CalendarCheck2 className="h-3.5 w-3.5" />
                  {user ? 'Track in My Bookings & Reminder' : 'Track Booking & Save Reminder'}
                </button>
              )}
              {!user && onOpenAuth && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="mt-2 ml-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-700 bg-white px-3 py-1.5 text-[11px] font-bold text-emerald-900 hover:bg-emerald-50"
                >
                  Sign in to auto-sync
                </button>
              )}
            </div>

            {(gatewayState?.status === 'paid' || gatewayState?.status === 'already_paid') ? (() => {
              const paidAmt = Number(gatewayState.paidAmount || confirmedBreakdown?.payableNow || confirmedOrder.total);
              const confirmedWaHref = buildCustomerPaymentReceiptWhatsAppUrl({
                order_code: confirmedOrder.orderId,
                items: confirmedOrder.items,
                total: confirmedOrder.total,
                paid_amount: paidAmt,
                razorpay_payment_id: gatewayState.paymentId || '',
                customer: confirmedOrder.customer
              });
              const calendarBookingObj = {
                order_code: confirmedOrder.orderId,
                items: confirmedOrder.items,
                customer: confirmedOrder.customer
              };
              return (
                <div className="rounded-2xl border border-emerald-400 bg-emerald-50 p-4 text-emerald-950 space-y-2.5">
                  <p className="flex items-center gap-2 font-bold text-sm">
                    <ShieldCheck className="h-4 w-4 text-emerald-700" />
                    ✅ Your Payment is Confirmed! (₹{paidAmt.toLocaleString('en-IN')})
                  </p>
                  {gatewayState.paymentId && (
                    <p className="text-[11px]">
                      Razorpay Payment ID: <strong className="font-mono">{gatewayState.paymentId}</strong>
                      {gatewayState.billNumber ? <> · Bill No: <strong className="font-mono">{gatewayState.billNumber}</strong></> : null}
                    </p>
                  )}
                  {confirmedBreakdown?.balanceOnPoojaDay > 0 && (
                    <p className="text-[11px] font-semibold text-emerald-900">
                      शेष ₹{confirmedBreakdown.balanceOnPoojaDay.toLocaleString('en-IN')} पूजा वाले दिन देय होगा।
                    </p>
                  )}
                  <p className="text-[11px] text-emerald-900">
                    रसीद आपकी ईमेल पर भेज दी गई है। नीचे WhatsApp व कैलेंडर रिमाइंडर भी सेव कर सकते हैं:
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <a
                      href={confirmedWaHref}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#287447] px-3 py-2 text-[11px] font-bold text-white hover:bg-[#1d6038]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp Payment Receipt
                    </a>
                    <button
                      type="button"
                      onClick={() => downloadCalendarReminderIcs(calendarBookingObj)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-700 bg-white px-3 py-2 text-[11px] font-bold text-emerald-950 hover:bg-emerald-100"
                    >
                      <BellPlus className="h-3.5 w-3.5" />
                      Save Reminder (.ics)
                    </button>
                  </div>
                </div>
              );
            })() : (confirmedOrder.customer.paymentMode === 'razorpay' || confirmedOrder.customer.paymentMode === 'upi') && (
              <div className="rounded-2xl border border-amber-400 bg-white p-4 text-stone-900 space-y-2.5">
                {gatewayState?.status === 'error' && (
                  <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-2.5 text-[11px] font-semibold text-rose-900">
                    {gatewayState.message}
                  </p>
                )}
                {gatewayState?.status === 'dismissed' && (
                  <p className="rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-[11px] font-semibold text-amber-950">
                    भुगतान पूरा नहीं हुआ था। आपकी बुकिंग सहेजी जा चुकी है — नीचे क्लिक करके अभी भुगतान पूरा करें।
                  </p>
                )}
                {gatewayState?.status === 'not_configured' && (
                  <p className="rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-[11px] text-amber-950">
                    ऑनलाइन Razorpay गेटवे कीज़ अभी सेट नहीं हुई हैं — तब तक नीचे दिए UPI / WhatsApp विकल्प से भुगतान करें।
                  </p>
                )}
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-sm text-rose-950">
                    {confirmedBreakdown?.hasPuja ? `Advance Payment Due Now: ₹${Number(confirmedBreakdown.payableNow).toLocaleString('en-IN')}` : `Amount Due Now: ₹${Number(confirmedBreakdown?.payableNow ?? confirmedOrder.total).toLocaleString('en-IN')}`}
                  </p>
                  {confirmedBreakdown?.balanceOnPoojaDay > 0 && (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-900">
                      Rest ₹{confirmedBreakdown.balanceOnPoojaDay.toLocaleString('en-IN')} on Pooja Day
                    </span>
                  )}
                </div>
                {confirmedOrder.customer.paymentMode === 'razorpay' && gatewayState?.status !== 'not_configured' && (
                  <button
                    type="button"
                    disabled={retryingPayment}
                    onClick={handleRetryRazorpay}
                    className="btn-primary w-full justify-center py-2.5 text-xs disabled:opacity-60"
                  >
                    <CreditCard className="h-4 w-4" />
                    <span>{retryingPayment ? 'Opening Razorpay…' : `Pay ₹${Number(confirmedBreakdown?.payableNow ?? confirmedOrder.total).toLocaleString('en-IN')} Online (Razorpay)`}</span>
                  </button>
                )}
                {upiPayment?.upiId ? (
                  <>
                    <p className="text-[11px] text-stone-600">
                      Or pay directly via UPI to: <strong>{upiPayment.payeeName || 'Maa Rajrajeshwari Puja'}</strong>
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2">
                      <span className="font-mono text-xs font-bold text-rose-950">{upiPayment.upiId}</span>
                      <button
                        type="button"
                        onClick={() => navigator.clipboard?.writeText(upiPayment.upiId)}
                        className="rounded-lg border border-amber-400 bg-white px-2.5 py-1 text-[10px] font-bold text-rose-950 hover:bg-amber-100"
                      >
                        Copy UPI ID
                      </button>
                    </div>
                    <a
                      href={`upi://pay?pa=${encodeURIComponent(upiPayment.upiId)}&pn=${encodeURIComponent(upiPayment.payeeName || 'Maa Rajrajeshwari Puja')}&am=${encodeURIComponent(String(confirmedBreakdown?.payableNow ?? confirmedOrder.total))}&cu=INR&tn=${encodeURIComponent(`Order ${confirmedOrder.orderId}`)}`}
                      className="inline-flex w-full items-center justify-center rounded-full border border-amber-500 bg-amber-50 py-2 text-xs font-bold text-rose-950 hover:bg-amber-100"
                    >
                      Open UPI App to Pay ₹{Number(confirmedBreakdown?.payableNow ?? confirmedOrder.total).toLocaleString('en-IN')}
                    </a>
                  </>
                ) : (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-950">
                    ₹{Number(confirmedBreakdown?.payableNow ?? confirmedOrder.total).toLocaleString('en-IN')} के UPI / QR भुगतान के लिए नीचे दिए WhatsApp बटन पर क्लिक करके पंडित जी से QR प्राप्त करें और बुकिंग नंबर <strong>{confirmedOrder.orderId}</strong> साझा करें।
                  </p>
                )}
              </div>
            )}

            {confirmedPujas.length > 0 && (
              <div className="rounded-2xl border border-amber-400 bg-amber-100 p-4 text-amber-950 space-y-3">
                <h5 className="font-bold text-sm">Confirm the final puja price with Pandit ji</h5>
                <p className="text-[11px] leading-relaxed">
                  Your request is saved. Please send one message with all pujas in this booking and wait for Pandit ji to confirm the final price before making payment.
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <a
                    href={whatsappPriceConfirmationUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Confirm price on WhatsApp
                  </a>
                  <a
                    href={`mailto:${BOOKINGS_EMAIL}?subject=${encodeURIComponent(priceConfirmationSubject)}&body=${encodeURIComponent(priceConfirmationMessage)}`}
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-amber-700 bg-white px-3 py-2 text-xs font-bold text-amber-950 hover:bg-amber-50"
                  >
                    <Mail className="h-4 w-4" />
                    Confirm price by email
                  </a>
                </div>
              </div>
            )}

            {/* WhatsApp notification */}
            <div className="bg-emerald-900 text-emerald-100 p-4 rounded-2xl border border-emerald-400 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold border-b border-emerald-700 pb-2 text-amber-300">
                <span className="flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5" />
                  WhatsApp Booking Follow-up
                </span>
                <span className="text-[10px] bg-emerald-800 px-2 py-0.5 rounded">Acharya Ankit Mishra</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                "Pranam <strong>{confirmedOrder.customer.name}</strong> ji, your {confirmedOrder.items.some(item => item.type === 'puja') ? (confirmedOrder.customer.pujaMode === 'online' ? 'E-Pooja online booking request' : 'puja booking request') : 'store order request'} for <strong>{confirmedOrder.customer.date}</strong> at <strong>{confirmedOrder.customer.timeSlot}</strong> has been saved. Our team will contact you at <strong>{confirmedOrder.customer.phone}</strong>{confirmedOrder.customer.pujaMode === 'online' ? ' with online joining details after confirming the booking.' : ' to confirm the order details.'}"
              </p>
              <div className="flex flex-wrap items-center gap-x-1 text-[10px] font-semibold text-emerald-300">
                <span>Need help?</span>
                <a href={`tel:${CONTACT_PHONE_LINK}`} className="underline hover:text-white">Call {CONTACT_PHONE_DISPLAY}</a>
                <span>or email</span>
                <a href={`mailto:${SUPPORT_EMAIL}`} className="break-all underline hover:text-white">{SUPPORT_EMAIL}</a>
              </div>
            </div>

            {/* Order Items Summary */}
            <div className="bg-white p-3.5 rounded-xl border border-amber-200 space-y-2">
              <span className="font-bold text-stone-800 text-xs block">Order Summary:</span>
              {confirmedOrder.items.map((it, i) => (
                <div key={i} className="flex justify-between text-xs text-stone-700">
                  <span>{it.name}{(it.quantity || 1) > 1 ? ` × ${it.quantity}` : ''}</span>
                  <span className="font-bold font-serif">₹{(Number(it.price) * (it.quantity || 1)).toLocaleString('en-IN')}</span>
                </div>
              ))}
              <div className="border-t border-stone-200 pt-2 flex justify-between font-bold text-stone-800 text-xs">
                <span>Total Amount</span>
                <span>₹{confirmedOrder.total.toLocaleString('en-IN')}</span>
              </div>
              {confirmedBreakdown?.hasPuja && (
                <>
                  <div className="flex justify-between font-bold text-rose-950 text-sm">
                    <span>Advance Payable Now</span>
                    <span>₹{confirmedBreakdown.payableNow.toLocaleString('en-IN')}</span>
                  </div>
                  {confirmedBreakdown.balanceOnPoojaDay > 0 && (
                    <div className="flex justify-between font-semibold text-emerald-900 text-xs">
                      <span>Balance on Pooja Day</span>
                      <span>₹{confirmedBreakdown.balanceOnPoojaDay.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* Drawer Footer Actions */}
        <div className="p-4 bg-white border-t border-amber-200 flex items-center justify-between gap-3">
          {checkoutStep === 'cart' && (
            <>
              <div>
                <span className="text-[10px] text-stone-500 uppercase block font-semibold">
                  {hasPujaBooking ? `Payable Now (₹${paymentBreakdown.advanceAmount.toLocaleString('en-IN')} Advance)` : 'Subtotal'}
                </span>
                <span className="text-xl font-bold font-serif text-rose-950">
                  ₹{(hasPujaBooking ? paymentBreakdown.payableNow : totalPrice).toLocaleString('en-IN')}
                </span>
                {hasPujaBooking && paymentBreakdown.balanceOnPoojaDay > 0 && (
                  <span className="block text-[10px] font-semibold text-emerald-800">
                    Total ₹{totalPrice.toLocaleString('en-IN')} · Rest ₹{paymentBreakdown.balanceOnPoojaDay.toLocaleString('en-IN')} on Pooja Day
                  </span>
                )}
              </div>

              <button 
                disabled={cartItems.length === 0}
                onClick={() => setCheckoutStep('details')}
                className="btn-primary text-xs py-3 px-6 shadow-lg disabled:opacity-50"
              >
                <span>Proceed to Checkout</span>
              </button>
            </>
          )}

          {checkoutStep === 'details' && (
            <>
              <button 
                type="button"
                onClick={() => setCheckoutStep('cart')}
                disabled={isSubmitting}
                className="text-xs font-semibold text-stone-600 hover:text-stone-900"
              >
                Back to Cart
              </button>

              <button 
                type="button"
                onClick={handlePlaceOrder}
                disabled={isSubmitting}
                className="btn-gold text-xs py-3 px-6 shadow-lg disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <LockKeyhole className="h-3.5 w-3.5 animate-pulse" />
                    <span>Saving securely…</span>
                  </>
                ) : (
                  <span>{effectivePaymentMode === 'razorpay' ? `Confirm & Pay ₹${paymentBreakdown.payableNow.toLocaleString('en-IN')}` : 'Confirm & Place Order'}</span>
                )}
              </button>
            </>
          )}

          {checkoutStep === 'success' && (
            <button 
              onClick={() => {
                onClearCart();
                resetSuccessState();
                onClose();
              }}
              className="w-full btn-primary justify-center py-3 text-xs"
            >
              <span>Done (Back to Store)</span>
            </button>
          )}
        </div>

      </div>
    </div>
  );
}
