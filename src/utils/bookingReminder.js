import { WHATSAPP_NUMBER } from '../config/contact';
import { getBookingPaymentBreakdown } from './bookingPayment';

const IST_TIMEZONE = 'Asia/Kolkata';

function getTodayDateKeyInIndia() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: IST_TIMEZONE
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function diffDaysFromToday(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || '').trim())) return null;
  const todayStr = getTodayDateKeyInIndia();
  const targetMs = Date.parse(`${dateStr}T00:00:00+05:30`);
  const todayMs = Date.parse(`${todayStr}T00:00:00+05:30`);
  if (Number.isNaN(targetMs) || Number.isNaN(todayMs)) return null;
  return Math.round((targetMs - todayMs) / (24 * 60 * 60 * 1000));
}

export function isPanditWhatsappKundaliItem(item) {
  return item?.type === 'kundali' && String(item?.id || '').startsWith('pandit-whatsapp-');
}

export function getBookingTrackerInfo(booking) {
  const customer = booking?.customer || {};
  const items = Array.isArray(booking?.items) ? booking.items : [];
  const hasKundali = items.some(item => item?.type === 'kundali');
  const hasPanditWhatsappKundali = items.some(isPanditWhatsappKundaliItem);
  const isInstantKundali = hasKundali && !hasPanditWhatsappKundali;
  const isPaid = booking?.payment_status === 'paid';
  const isCancelled = booking?.status === 'cancelled';
  const isCompleted = booking?.status === 'completed';
  const isConfirmed = booking?.status === 'confirmed';

  const steps = hasPanditWhatsappKundali
    ? [
        { label: 'Requested', done: true },
        { label: 'Payment Confirmed', done: isPaid },
        { label: 'Analyzing (Min 7 Days)', done: isPaid && (isConfirmed || isCompleted) },
        { label: 'Sent on WhatsApp', done: isCompleted }
      ]
    : hasKundali
      ? [
          { label: 'Requested', done: true },
          { label: 'Payment Confirmed', done: isPaid },
          { label: 'Preview Unlocked', done: isPaid },
          { label: 'Sent on WhatsApp (6h)', done: isCompleted }
        ]
      : [
          { label: 'Requested', done: true },
          { label: 'Advance / Paid', done: isPaid || booking?.payment_status === 'pending_verification' },
          { label: 'Confirmed', done: isConfirmed || isCompleted },
          { label: 'Completed', done: isCompleted }
        ];

  let reminderTone = 'neutral';
  let reminderText = 'सक्रिय बुकिंग / Active Booking';

  if (isCancelled) {
    reminderTone = 'muted';
    reminderText = 'बुकिंग रद्द / Booking Cancelled';
  } else if (isCompleted) {
    reminderTone = 'emerald';
    reminderText = hasKundali
      ? '✅ कुंडली WhatsApp पर भेजी जा चुकी है'
      : '✅ सेवा पूर्ण हो चुकी है';
  } else if (hasPanditWhatsappKundali && isPaid) {
    const startIso = booking?.paid_at || booking?.created_at;
    const startMs = startIso ? Date.parse(startIso) : Date.now();
    const deadlineMs = startMs + 7 * 24 * 60 * 60 * 1000;
    const remainingMs = deadlineMs - Date.now();
    if (remainingMs > 0) {
      const days = Math.floor(remainingMs / (24 * 60 * 60 * 1000));
      const hrs = Math.floor((remainingMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
      reminderTone = 'emerald';
      reminderText = `⏳ गहन हस्त-विश्लेषण जारी — लगभग ${days} दिन ${hrs} घं में WhatsApp पर (न्यूनतम 7 दिन)`;
    } else {
      reminderTone = 'amber';
      reminderText = '⏰ 7 दिन पूर्ण हो रहे हैं — WhatsApp पर कुंडली स्थिति देखें';
    }
  } else if (isInstantKundali && isPaid) {
    const startIso = booking?.paid_at || booking?.created_at;
    const startMs = startIso ? Date.parse(startIso) : Date.now();
    const deadlineMs = startMs + 6 * 60 * 60 * 1000;
    const remainingMs = deadlineMs - Date.now();
    if (remainingMs > 0) {
      const hrs = Math.floor(remainingMs / (60 * 60 * 1000));
      const mins = Math.max(1, Math.floor((remainingMs % (60 * 60 * 1000)) / (60 * 1000)));
      reminderTone = 'amber';
      reminderText = `⏳ Instant कुंडली अनलॉक · पंडित जी ${hrs}घं ${mins}मि में WhatsApp पर भेजेंगे (6-hr)`;
    } else {
      reminderTone = 'rose';
      reminderText = '⏰ 6 घंटे पूरे हो रहे हैं — WhatsApp पर कुंडली प्राप्त करें';
    }
  } else if (hasKundali && !isPaid) {
    reminderTone = 'amber';
    reminderText = '💳 भुगतान पूर्ण होते ही कुंडली प्रक्रिया शुरू होगी';
  } else {
    const daysLeft = diffDaysFromToday(customer.date);
    if (daysLeft === 0) {
      reminderTone = 'rose';
      reminderText = `🔔 आज का दिन (${customer.date} · ${customer.timeSlot || ''})`;
    } else if (daysLeft === 1) {
      reminderTone = 'amber';
      reminderText = `⏰ कल होने वाली सेवा (${customer.date} · ${customer.timeSlot || ''})`;
    } else if (daysLeft !== null && daysLeft > 1) {
      reminderTone = 'emerald';
      reminderText = `📅 ${daysLeft} दिन शेष (${customer.date}${customer.timeSlot ? ` · ${customer.timeSlot}` : ''})`;
    } else if (daysLeft !== null && daysLeft < 0) {
      reminderTone = 'neutral';
      reminderText = `पिछली तिथि (${customer.date})`;
    }
  }

  return {
    hasKundali,
    hasPanditWhatsappKundali,
    isInstantKundali,
    isPaid,
    steps,
    reminderTone,
    reminderText
  };
}

function parsePoojaSlotStartMs(dateStr, timeSlot) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || '').trim())) return null;
  let hour24 = 8;
  let minute = 0;
  const match = String(timeSlot || '').match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (match) {
    let h = Number(match[1]);
    minute = Number(match[2]);
    const meridiem = match[3].toUpperCase();
    if (meridiem === 'PM' && h < 12) h += 12;
    if (meridiem === 'AM' && h === 12) h = 0;
    hour24 = h;
  }
  const parsed = Date.parse(`${dateStr}T${String(hour24).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+05:30`);
  return Number.isNaN(parsed) ? null : parsed;
}

export function formatCountdownDuration(ms) {
  const absSeconds = Math.max(0, Math.floor(Math.abs(ms) / 1000));
  const days = Math.floor(absSeconds / 86400);
  const hours = Math.floor((absSeconds % 86400) / 3600);
  const minutes = Math.floor((absSeconds % 3600) / 60);
  const seconds = absSeconds % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (days > 0) {
    return `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
  }
  return `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
}

export function getBookingCountdown(booking, nowMs = Date.now()) {
  if (!booking || ['cancelled', 'completed'].includes(booking.status)) return null;

  const customer = booking.customer || {};
  const items = Array.isArray(booking.items) ? booking.items : [];
  const hasKundali = items.some(item => item?.type === 'kundali');
  const hasPanditWhatsappKundali = items.some(isPanditWhatsappKundaliItem);
  const isPaid = booking.payment_status === 'paid';

  if (hasKundali && !isPaid) {
    return {
      kind: 'waiting_payment',
      tone: 'amber',
      isOverdue: false,
      formatted: '',
      label: 'भुगतान सत्यापन के बाद काउंटडाउन शुरू होगा'
    };
  }

  if (hasKundali && isPaid) {
    const startMs = Date.parse(booking.paid_at || booking.created_at || '') || nowMs;
    const targetMs = startMs + (hasPanditWhatsappKundali ? 7 * 24 : 6) * 3600 * 1000;
    const diffMs = targetMs - nowMs;
    const isOverdue = diffMs <= 0;
    const formatted = formatCountdownDuration(diffMs);
    const tone = isOverdue
      ? 'rose'
      : (!hasPanditWhatsappKundali && diffMs <= 60 * 60 * 1000) || (hasPanditWhatsappKundali && diffMs <= 24 * 3600 * 1000)
        ? 'rose'
        : hasPanditWhatsappKundali
          ? 'emerald'
          : 'amber';

    return {
      kind: hasPanditWhatsappKundali ? 'kundali_7d' : 'kundali_6h',
      tone,
      targetMs,
      diffMs,
      isOverdue,
      formatted,
      label: isOverdue
        ? (hasPanditWhatsappKundali ? '7 दिन पूर्ण — अभी WhatsApp पर भेजें' : '6 घंटे पूर्ण — अभी WhatsApp पर भेजें')
        : (hasPanditWhatsappKundali ? 'विस्तृत कुंडली शेष समय (7+ दिन)' : 'WhatsApp डिलीवरी शेष समय (6 घंटे)')
    };
  }

  const slotStartMs = parsePoojaSlotStartMs(customer.date, customer.timeSlot);
  if (!slotStartMs) return null;

  const diffMs = slotStartMs - nowMs;
  if (diffMs <= -4 * 3600 * 1000) return null;
  const isOverdue = diffMs <= 0;
  return {
    kind: 'pooja_schedule',
    tone: isOverdue ? 'rose' : diffMs <= 24 * 3600 * 1000 ? 'amber' : 'emerald',
    targetMs: slotStartMs,
    diffMs,
    isOverdue,
    formatted: formatCountdownDuration(diffMs),
    label: isOverdue ? 'पूजा समय चल रहा है / Muhurat Active' : 'पूजा मुहूर्त शेष समय'
  };
}

export function buildPaymentConfirmedMessage({
  orderCode,
  customerName,
  itemsSummary,
  paidAmount,
  balanceDue = 0,
  paymentRef = '',
  isPanditWhatsappKundali = false,
  isKundali = false,
  birthLine = ''
}) {
  return [
    '॥ श्री गणेशाय नमः ॥',
    `✅ *Your Payment is Confirmed — ${orderCode}*`,
    `नमस्ते ${customerName || 'यजमान'} जी, आपका भुगतान सफलतापूर्वक प्राप्त व सत्यापित हो गया है।`,
    ...(itemsSummary ? [`सेवा: ${itemsSummary}`] : []),
    `भुगतान राशि: ₹${Number(paidAmount || 0).toLocaleString('en-IN')}`,
    ...(Number(balanceDue) > 0 ? [`पूजा वाले दिन शेष राशि: ₹${Number(balanceDue).toLocaleString('en-IN')}`] : []),
    ...(paymentRef ? [`Payment / Razorpay Ref: ${paymentRef}`] : []),
    ...(birthLine ? [`जन्म विवरण: ${birthLine}`] : []),
    ...(isPanditWhatsappKundali
      ? ['⏳ आचार्य अंकित मिश्रा जी आपकी विस्तृत हस्तलिखित/वैदिक कुंडली (गैर-AI विश्लेषण) तैयार कर रहे हैं — यह *कम से कम 7 दिनों* के भीतर इसी WhatsApp पर भेजी जाएगी।']
      : isKundali
        ? ['✨ आपकी Instant प्राथमिक कुंडली अनलॉक हो चुकी है, और आचार्य जी द्वारा तैयार समग्र कुंडली अगले *6 घंटे* के भीतर इसी WhatsApp पर भेजी जाएगी।']
        : ['🔔 कृपया समय व तिथि का रिमाइंडर सुरक्षित रखें — हमारी टीम आपसे संपर्क करेगी।']),
    'धन्यवाद, आचार्य अंकित मिश्रा (बरेली)'
  ].join('\n');
}

export function buildCustomerPaymentReceiptWhatsAppUrl(booking, overrides = {}) {
  const customer = booking?.customer || {};
  const items = Array.isArray(booking?.items) ? booking.items : [];
  const breakdown = getBookingPaymentBreakdown(booking);
  const itemsSummary = items.map(i => `${i?.name || 'Item'}${i?.packageName ? ` (${i.packageName})` : ''}`).join(', ');
  const isKundali = items.some(i => i?.type === 'kundali');
  const isPanditWhatsapp = items.some(isPanditWhatsappKundaliItem);
  const paidAmt = overrides.paidAmount ?? (Number(booking?.paid_amount) > 0 ? Number(booking.paid_amount) : breakdown.payableNow);
  const paymentRef = overrides.paymentRef || booking?.razorpay_payment_id || customer.upiTxnRef || '';
  const birthLine = isKundali && customer.dob ? `${customer.dob}, ${customer.tob || ''}, ${customer.pob || ''}` : '';

  const text = buildPaymentConfirmedMessage({
    orderCode: booking?.order_code || overrides.orderCode,
    customerName: customer.name,
    itemsSummary,
    paidAmount: paidAmt,
    balanceDue: breakdown.balanceOnPoojaDay,
    paymentRef,
    isPanditWhatsappKundali: isPanditWhatsapp,
    isKundali,
    birthLine
  });

  const targetPhone = overrides.toPhoneDigits || WHATSAPP_NUMBER;
  return `https://wa.me/${targetPhone}?text=${encodeURIComponent(text)}`;
}

function toIcsUtcStamp(dateObj) {
  return dateObj.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export function downloadCalendarReminderIcs(booking) {
  const customer = booking?.customer || {};
  const items = Array.isArray(booking?.items) ? booking.items : [];
  const hasKundali = items.some(item => item?.type === 'kundali');
  const hasPanditWhatsappKundali = items.some(isPanditWhatsappKundaliItem);
  const titleItems = items.map(i => i?.name).filter(Boolean).join(', ') || 'Maa Rajrajeshwari Puja';

  let startDate;
  let endDate;
  let description;

  if (hasPanditWhatsappKundali) {
    const baseMs = Date.parse(booking?.paid_at || booking?.created_at || '') || Date.now();
    startDate = new Date(baseMs + 7 * 24 * 60 * 60 * 1000);
    endDate = new Date(startDate.getTime() + 30 * 60 * 1000);
    description = `Order ${booking.order_code}: Detailed Pandit-crafted Kundali WhatsApp delivery (minimum 7 days). Acharya Ankit Mishra (+91 9410202087)`;
  } else if (hasKundali) {
    const baseMs = Date.parse(booking?.paid_at || booking?.created_at || '') || Date.now();
    startDate = new Date(baseMs + 6 * 60 * 60 * 1000);
    endDate = new Date(startDate.getTime() + 30 * 60 * 1000);
    description = `Order ${booking.order_code}: Instant Kundali WhatsApp delivery window (within 6 hours). Acharya Ankit Mishra (+91 9410202087)`;
  } else {
    const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(customer.date || ''))
      ? customer.date
      : getTodayDateKeyInIndia();
    startDate = new Date(`${dateStr}T08:00:00+05:30`);
    if (Number.isNaN(startDate.getTime())) startDate = new Date();
    endDate = new Date(startDate.getTime() + 2 * 60 * 60 * 1000);
    description = `Order ${booking.order_code}: ${titleItems} (${customer.timeSlot || 'Scheduled slot'}). Acharya Ankit Mishra (+91 9410202087)`;
  }

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Maa Rajrajeshwari Puja//Booking Reminder//EN',
    'BEGIN:VEVENT',
    `UID:${booking.order_code || Date.now()}@maarajrajeshwaripooja.in`,
    `DTSTAMP:${toIcsUtcStamp(new Date())}`,
    `DTSTART:${toIcsUtcStamp(startDate)}`,
    `DTEND:${toIcsUtcStamp(endDate)}`,
    `SUMMARY:🙏 ${titleItems} (${booking.order_code})`,
    `DESCRIPTION:${description.replace(/\n/g, ' ')}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT120M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Upcoming Pooja / Kundali Reminder',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `reminder-${booking.order_code || 'booking'}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
