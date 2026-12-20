import React, { useRef, useState } from 'react';
import {
  AlertCircle, ArrowDownRight, ArrowUpRight, Bell, BookOpen, CalendarDays, Check, Compass,
  ChevronDown, CircleDollarSign, Copy, Download, Eye, EyeOff, FilePlus2, FileText, Gem,
  Hourglass, LibraryBig, Mail, MessageCircle, Package, Pencil, Plus, RefreshCw, Save,
  Flame, Megaphone, ShoppingBag, Smartphone, Star, Trash2, TrendingUp, Upload, X
} from 'lucide-react';
import { PRODUCT_IMAGE_OPTIONS } from '../../data/productImageOptions';
import { getBasicKundaliPreview } from '../../data/panchang';
import { STORE_AND_GEMSTONES_ENABLED } from '../../config/features';
import { getBookingPaymentBreakdown } from '../../utils/bookingPayment';
import { buildCustomerPaymentReceiptWhatsAppUrl, getBookingTrackerInfo } from '../../utils/bookingReminder';
import { DEFAULT_KUNDALI_PRICING, normalizeKundaliPricing } from '../../utils/kundaliPricing';
import LiveCountdownBadge from '../LiveCountdownBadge';

const INPUT_CLASS = 'mt-2 min-h-11 w-full rounded-xl border border-[#E4D4B8] bg-[#F5E9D1] px-3 py-2.5 text-sm text-[#3D1F2C] outline-none placeholder:text-[#90777D] focus:border-[#F57C00] focus:ring-2 focus:ring-[#F57C00]/20';
const TEXTAREA_CLASS = `${INPUT_CLASS} min-h-28 resize-y leading-6`;
const SECONDARY_BUTTON = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#E4D4B8] px-3 py-2 text-xs font-bold text-[#7A1E2D] transition hover:border-[#F57C00]/60 hover:bg-[#F5E9D1] disabled:cursor-not-allowed disabled:opacity-50';
const PRIMARY_BUTTON = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#F57C00] px-4 py-2 text-xs font-extrabold text-[#3D1F2C] transition hover:bg-[#FFE2B8] disabled:cursor-not-allowed disabled:opacity-50';

const PUJA_CATEGORIES = ['Nitya Pooja', 'Vishesh Anushthan', 'E-Pooja', 'Graha Shanti', 'Vrat & Katha', 'Shiv Pooja', 'Devi Pooja', 'Havan & Shanti Pooja'];
const LIBRARY_CATEGORIES = [
  ['aarti', 'Aarti / आरती'],
  ['stotra', 'Stotra / स्तोत्र'],
  ['mantra', 'Mantra / मंत्र'],
  ['shlok', 'Shlok / श्लोक'],
  ['chaupai', 'Chaupai / चौपाई'],
  ['puja_vidhi', 'Puja Vidhi / पूजा-विधि']
];
const SERVICE_ICON_OPTIONS = ['Compass', 'Gem', 'Flame', 'ShieldAlert', 'Feather', 'Flower2', 'HeartHandshake', 'Crown'];
const SERVICE_TARGET_OPTIONS = [
  ['pooja', 'Pooja services'],
  ...(STORE_AND_GEMSTONES_ENABLED ? [['gemstones', 'Gemstones'], ['shop', 'Pooja store']] : []),
  ['kundali', 'Kundali section']
];
const LANGUAGES = [
  ['hi', 'Hindi / हिन्दी'],
  ['sa', 'Sanskrit / संस्कृत'],
  ['en', 'English']
];

function formatCurrency(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`;
}

function dateKeyInIndia(value) {
  if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return String(value);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Kolkata'
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${values.year}-${values.month}-${values.day}`;
}

function todayInIndia() {
  return dateKeyInIndia(new Date().toISOString());
}

function slugify(value) {
  const slug = String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug || `content-${Date.now()}`;
}

function Panel({ title, subtitle, icon: Icon, action, children, className = '', panelRef }) {
  return (
    <section ref={panelRef} className={`admin-panel-enter rounded-3xl border border-[#E4D4B8] bg-[#FFFCF5] ${className}`}>
      {(title || action) && (
        <div className="flex flex-col gap-3 border-b border-[#E4D4B8] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex min-w-0 items-start gap-3">
            {Icon && <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F5E9D1] text-[#F57C00]"><Icon className="h-5 w-5" /></span>}
            <div className="min-w-0">
              {title && <h2 className="text-base font-bold text-[#7A1E2D] sm:text-lg">{title}</h2>}
              {subtitle && <p className="mt-1 text-xs leading-5 text-[#765D64]">{subtitle}</p>}
            </div>
          </div>
          {action}
        </div>
      )}
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

function Field({ label, helper, children, className = '' }) {
  return (
    <label className={`block text-xs font-bold text-[#7A1E2D] ${className}`}>
      {label}
      {children}
      {helper && <span className="mt-1.5 block text-[10px] font-medium leading-4 text-[#765D64]">{helper}</span>}
    </label>
  );
}

function Toggle({ checked, onChange, label, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition disabled:cursor-not-allowed disabled:opacity-50 ${checked ? 'border-[#22C55E] bg-[#166534]' : 'border-[#D8C6A7] bg-[#F5E9D1]'}`}
    >
      <span className={`h-5 w-5 rounded-full bg-[#3D1F2C] shadow transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  );
}

function EmptyState({ icon: Icon = CircleDollarSign, title, description, action }) {
  return (
    <div className="flex min-h-52 flex-col items-center justify-center rounded-2xl border border-dashed border-[#D8C6A7] bg-[#FBF3E5] px-5 py-8 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F5E9D1] text-[#F57C00]"><Icon className="h-6 w-6" /></span>
      <h3 className="mt-4 text-sm font-bold text-[#3D1F2C]">{title}</h3>
      <p className="mt-2 max-w-md text-xs leading-5 text-[#765D64]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

function MetricCard({ label, value, note, trend, icon: Icon, accent = 'gold' }) {
  const colors = {
    gold: 'text-[#7A1E2D] bg-[#F57C00]/10 border-[#F57C00]/20',
    green: 'text-[#166534] bg-[#22C55E]/10 border-[#22C55E]/20',
    red: 'text-[#B42318] bg-[#EF4444]/10 border-[#EF4444]/20',
    maroon: 'text-[#F0A69D] bg-[#7A1E2D]/20 border-[#7A1E2D]/40'
  };
  const trendColor = trend >= 0 ? 'text-[#166534]' : 'text-[#B42318]';
  return (
    <article className="rounded-2xl border border-[#E4D4B8] bg-[#FFFCF5] p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <span className={`flex h-10 w-10 items-center justify-center rounded-xl border ${colors[accent]}`}><Icon className="h-5 w-5" /></span>
        {trend !== undefined && (
          <span className={`inline-flex items-center gap-1 text-[10px] font-bold ${trendColor}`}>
            {trend >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
            {Math.abs(trend)}%
          </span>
        )}
      </div>
      <p className="mt-4 text-xs font-semibold text-[#765D64]">{label}</p>
      <p className="mt-1 text-2xl font-extrabold tracking-tight text-[#3D1F2C]">{value}</p>
      <p className="mt-1 text-[10px] text-[#90777D]">{note}</p>
    </article>
  );
}

function getTrend(current, previous) {
  if (!previous) return current ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}

export function OverviewPanel({
  bookings,
  products,
  libraryEntries,
  services,
  onNavigate,
  onConfirmBooking,
  onMarkPaid,
  onRestock,
  liveMeta = {}
}) {
  const [todayLabel] = useState(() => new Intl.DateTimeFormat('en-IN', { dateStyle: 'full', timeZone: 'Asia/Kolkata' }).format(new Date()));
  const today = todayInIndia();
  const yesterdayDate = new Date(`${today}T12:00:00+05:30`);
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = dateKeyInIndia(yesterdayDate.toISOString());
  const todayBookings = bookings.filter(item => dateKeyInIndia(item.customer?.date || item.booking_date) === today);
  const yesterdayBookings = bookings.filter(item => dateKeyInIndia(item.customer?.date || item.booking_date) === yesterday);
  const pendingProductBookings = bookings.filter(item => (
    ['new', 'pending'].includes(item.status)
    && (item.items || []).some(cartItem => cartItem.type === 'product')
  ));
  const priorPendingProductBookings = bookings.filter(item => (
    ['new', 'pending'].includes(item.status)
    && dateKeyInIndia(item.created_at || item.booking_date) < today
    && (item.items || []).some(cartItem => cartItem.type === 'product')
  ));
  const revenue = bookings
    .filter(item => ['confirmed', 'completed'].includes(item.status))
    .reduce((sum, item) => sum + Number(item.total || 0), 0);
  const pendingKundaliBookings = bookings.filter(item => (
    !['cancelled', 'completed'].includes(item.status)
    && (item.items || []).some(cartItem => cartItem.type === 'kundali')
  ));
  const priorPendingKundaliBookings = bookings.filter(item => (
    !['cancelled', 'completed'].includes(item.status)
    && dateKeyInIndia(item.created_at || item.booking_date) < today
    && (item.items || []).some(cartItem => cartItem.type === 'kundali')
  ));
  const lowStock = STORE_AND_GEMSTONES_ENABLED
    ? products.filter(product => product.is_active && product.stock_quantity !== null && product.stock_quantity <= 3)
    : [];
  const publishedTexts = libraryEntries.filter(item => item.is_published);
  const activeServices = services.filter(item => item.is_active);

  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(`${today}T12:00:00+05:30`);
    date.setDate(date.getDate() - (6 - index));
    const key = dateKeyInIndia(date.toISOString());
    const records = bookings.filter(item => dateKeyInIndia(item.customer?.date || item.created_at || item.booking_date) === key);
    return {
      key,
      label: new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'Asia/Kolkata' }).format(date),
      bookings: records.length,
      revenue: records.reduce((sum, item) => sum + (['confirmed', 'completed'].includes(item.status) ? Number(item.total || 0) : 0), 0)
    };
  });
  const maxBookings = Math.max(1, ...days.map(day => day.bookings));
  const maxRevenue = Math.max(1, ...days.map(day => day.revenue));
  const pendingBookings = bookings.filter(item => ['new', 'pending'].includes(item.status)).slice(0, 5);
  const liveCountdownBookings = bookings
    .filter(item => !['cancelled', 'completed'].includes(item.status))
    .filter(item => {
      const info = getBookingTrackerInfo(item);
      return info.hasKundali || ['rose', 'amber', 'emerald'].includes(info.reminderTone);
    })
    .slice(0, 6);

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-[#F57C00]/35 bg-gradient-to-r from-[#FFF3D6] via-[#FFFCF5] to-[#FFF3D6] p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#7A1E2D] text-[#FFD6A0]">
              <Smartphone className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-[#3D1F2C]">
                📱 फ़ोन मेन स्क्रीन ऐप &amp; लाइव अलर्ट / Admin Phone App
              </h2>
              <p className="mt-0.5 text-[11px] leading-relaxed text-[#6D5960]">
                {liveMeta.isStandalone
                  ? '✅ यह Admin App आपके फ़ोन की मेन स्क्रीन से चल रहा है · बुकिंग हर 12 सेकंड में ऑटो-सिंक होती है।'
                  : 'Android Chrome में ⋮ → "Add to Home screen / Install app" या iPhone Safari में Share → "Add to Home Screen" दबाकर इसे फ़ोन की मुख्य स्क्रीन पर लगाएँ।'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {liveMeta.installPrompt && !liveMeta.isStandalone && (
              <button type="button" onClick={liveMeta.onInstallApp} className={PRIMARY_BUTTON}>
                <Smartphone className="h-4 w-4" /> Install Admin App
              </button>
            )}
            {liveMeta.notificationPermission !== 'unsupported' && liveMeta.notificationPermission !== 'granted' && (
              <button type="button" onClick={liveMeta.onEnableNotifications} className={SECONDARY_BUTTON}>
                <Bell className="h-4 w-4" /> Live Alerts ऑन करें
              </button>
            )}
            {liveMeta.notificationPermission === 'granted' && (
              <span className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#22C55E]/30 bg-[#22C55E]/10 px-3 text-[11px] font-bold text-[#166534]">
                <Bell className="h-3.5 w-3.5" /> Alerts ON
              </span>
            )}
            {liveMeta.bellRinging && liveMeta.onStopAlertSound && (
              <button type="button" onClick={liveMeta.onStopAlertSound} className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[#EF4444] px-3 py-2 text-xs font-extrabold text-white shadow-md animate-pulse hover:bg-[#DC2626]">
                <span>🔕 Stop Bell</span>
              </button>
            )}
            {liveMeta.onToggleSoundAlerts && (
              <button type="button" onClick={liveMeta.onToggleSoundAlerts} className={SECONDARY_BUTTON} title="Tap to mute or unmute booking bell sound">
                <span>{liveMeta.soundAlertsEnabled ? '🔊 Sound: ON (Tap to Mute)' : '🔇 Sound: OFF (Tap to Enable)'}</span>
              </button>
            )}
            {liveMeta.onTestAlertSound && (
              <button type="button" onClick={liveMeta.onTestAlertSound} className={PRIMARY_BUTTON}>
                <span>🔔 Test Bell (12s)</span>
              </button>
            )}
            {liveMeta.onRefreshBookings && (
              <button type="button" onClick={liveMeta.onRefreshBookings} className={SECONDARY_BUTTON}>
                <RefreshCw className={`h-3.5 w-3.5 ${liveMeta.syncingBookings ? 'animate-spin' : ''}`} />
                Sync Now
              </button>
            )}
          </div>
        </div>
      </section>

      {liveCountdownBookings.length > 0 && (
        <section className="rounded-2xl border border-[#E4D4B8] bg-[#FFFCF5] p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-[#3D1F2C]">
              <Hourglass className="h-4 w-4 text-[#F57C00]" />
              <span>लाइव काउंटडाउन व रिमाइंडर / Live Kundali &amp; Pooja Countdowns ({liveCountdownBookings.length})</span>
            </h2>
            <button type="button" onClick={() => onNavigate('bookings')} className="text-xs font-bold text-[#7A1E2D] hover:underline">
              सभी बुकिंग देखें →
            </button>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {liveCountdownBookings.map(item => {
              const customer = item.customer || {};
              const phoneDigits = String(customer.phone || '').replace(/\D/g, '');
              const waPhone = phoneDigits.startsWith('91') ? phoneDigits : phoneDigits.length === 10 ? `91${phoneDigits}` : '';
              return (
                <div key={item.id} className="flex flex-col justify-between gap-2.5 rounded-xl border border-[#E4D4B8] bg-[#FBF3E5] p-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-extrabold text-[#7A1E2D]">{item.order_code}</span>
                      <span className="text-xs font-bold text-[#3D1F2C]">{formatCurrency(item.total)}</span>
                    </div>
                    <p className="truncate text-xs font-bold text-[#3D1F2C]">
                      {customer.name || 'Devotee'}{customer.phone ? ` · ${customer.phone}` : ''}
                    </p>
                    {customer.upiTxnRef && (
                      <p className="font-mono text-[10px] font-bold text-[#7A1E2D]">UTR: {customer.upiTxnRef}</p>
                    )}
                    {(customer.address || customer.pincode) && (item.items || []).some(cartItem => cartItem?.type === 'kundali') && (
                      <p className="truncate text-[10px] font-semibold text-[#6D5960]">
                        📦 {customer.city || ''} {customer.pincode ? `- ${customer.pincode}` : ''}
                      </p>
                    )}
                    <LiveCountdownBadge booking={item} compact className="w-full justify-between" />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {item.payment_status !== 'paid' && onMarkPaid && (
                      <button
                        type="button"
                        onClick={() => onMarkPaid(item)}
                        className="inline-flex min-h-8 flex-1 items-center justify-center gap-1 rounded-lg bg-[#22C55E] px-2.5 text-[11px] font-bold text-white hover:bg-[#16A34A]"
                      >
                        <Check className="h-3.5 w-3.5" /> Confirm Paid &amp; Unlock
                      </button>
                    )}
                    {item.payment_status === 'paid' && waPhone && (
                      <a
                        href={buildCustomerPaymentReceiptWhatsAppUrl(item, { toPhoneDigits: waPhone })}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-8 flex-1 items-center justify-center gap-1 rounded-lg bg-[#166534] px-2.5 text-[11px] font-bold text-white hover:bg-[#15803D]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> WA Receipt
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F57C00]">Maa Rajrajeshwari Pooja · Admin: Acharya Ankit Mishra</p>
            <h2 className="mt-1 text-xl font-extrabold text-[#3D1F2C] sm:text-2xl">प्रणाम आचार्य अंकित मिश्रा जी / Daily Overview</h2>
          </div>
          <span className="hidden text-xs text-[#765D64] sm:inline">{todayLabel}</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { title: '+ नयी पूजा जोड़ें', subtitle: 'Add a Pooja service', view: 'poojas', icon: Flame, accent: 'maroon' },
            { title: '+ नया स्तोत्र / आरती', subtitle: 'Add Stotra or Aarti', view: 'library', icon: BookOpen, accent: 'gold' },
            { title: '+ ज़रूरी निर्देश', subtitle: 'Post an important notice', view: 'updates', icon: AlertCircle, accent: 'red' },
            STORE_AND_GEMSTONES_ENABLED
              ? { title: '+ सामग्री / रत्न', subtitle: 'Add Samagri or Gemstone', view: 'store', icon: Gem, accent: 'green' }
              : { title: 'कुंडली शुल्क बदलें', subtitle: 'Edit Kundali fees & packages', view: 'updates', icon: Compass, accent: 'green' }
          ].map(action => (
            <button type="button" key={action.view} onClick={() => onNavigate(action.view)} className="group flex min-h-24 items-center gap-3 rounded-2xl border border-[#E4D4B8] bg-[#FFFCF5] p-4 text-left transition hover:-translate-y-0.5 hover:border-[#F57C00]/60 hover:bg-[#F5E9D1]">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${action.accent === 'red' ? 'bg-[#EF4444]/10 text-[#B42318]' : action.accent === 'green' ? 'bg-[#22C55E]/10 text-[#166534]' : action.accent === 'maroon' ? 'bg-[#7A1E2D]/10 text-[#7A1E2D]' : 'bg-[#F57C00]/10 text-[#7A1E2D]'}`}>
                <action.icon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-extrabold text-[#3D1F2C]">{action.title}</span>
                <span className="mt-1 block text-[10px] text-[#765D64]">{action.subtitle}</span>
              </span>
              <ChevronDown className="ml-auto h-4 w-4 -rotate-90 text-[#90777D] transition group-hover:text-[#F57C00]" />
            </button>
          ))}
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="आज की पूजा बुकिंग / Today's bookings" value={todayBookings.length} note={`${yesterdayBookings.length} yesterday`} trend={getTrend(todayBookings.length, yesterdayBookings.length)} icon={CalendarDays} />
        {STORE_AND_GEMSTONES_ENABLED ? (
          <MetricCard label="Pending Samagri orders" value={pendingProductBookings.length} note={`${lowStock.length} products need restock`} trend={getTrend(pendingProductBookings.length, priorPendingProductBookings.length)} icon={Package} accent={lowStock.length ? 'red' : 'green'} />
        ) : (
          <MetricCard label="सक्रिय कुंडली कार्य / Active Kundali queue" value={pendingKundaliBookings.length} note="Pending 6h & 7+ day reports" trend={getTrend(pendingKundaliBookings.length, priorPendingKundaliBookings.length)} icon={Compass} accent={pendingKundaliBookings.length ? 'red' : 'green'} />
        )}
        <MetricCard label="कुल दक्षिणा व बिक्री / Confirmed revenue" value={formatCurrency(revenue)} note="Confirmed + completed bookings" icon={CircleDollarSign} accent="green" />
        <MetricCard label="प्रकाशित पाठ / Published library texts" value={publishedTexts.length} note={`${activeServices.length} active Pooja services`} icon={LibraryBig} accent="maroon" />
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(18rem,0.8fr)]">
        <Panel title="7-दिन का रुझान / 7-day bookings & revenue" subtitle="Bar height shows bookings; gold line shows confirmed revenue." icon={TrendingUp}>
          <div className="grid grid-cols-7 gap-2 sm:gap-4">
            {days.map((day, index) => {
              const barHeight = Math.max(day.bookings ? 12 : 4, (day.bookings / maxBookings) * 112);
              const lineY = 108 - (day.revenue / maxRevenue) * 72;
              return (
                <div key={day.key} className="relative flex min-w-0 flex-col items-center">
                  <div className="relative flex h-32 w-full items-end justify-center rounded-t-xl border-b border-[#E4D4B8] bg-[#FBF3E5] px-1">
                    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 120" preserveAspectRatio="none" aria-hidden="true">
                      <polyline
                        points={days.map((point, pointIndex) => {
                          const x = ((pointIndex + 0.5) / days.length) * 100;
                          const y = 108 - (point.revenue / maxRevenue) * 72;
                          return `${x},${y}`;
                        }).join(' ')}
                        fill="none"
                        stroke="#FFD6A0"
                        strokeWidth="2"
                      />
                      {days.map((point, pointIndex) => {
                        const x = ((pointIndex + 0.5) / days.length) * 100;
                        const y = 108 - (point.revenue / maxRevenue) * 72;
                        return <circle key={point.key} cx={x} cy={y} r="2" fill="#F57C00" />;
                      })}
                    </svg>
                    <div className={`relative z-10 w-3/5 rounded-t-lg ${day.bookings ? 'bg-[#22C55E]/75' : 'bg-[#E4D4B8]'}`} style={{ height: `${barHeight}px` }} title={`${day.bookings} bookings`} />
                  </div>
                  <span className="mt-2 text-[10px] font-semibold text-[#765D64]">{day.label}</span>
                  <span className="mt-1 text-[9px] text-[#90777D]">{day.bookings} booking{day.bookings === 1 ? '' : 's'}</span>
                  <span className="sr-only">Revenue {formatCurrency(day.revenue)}, line position {lineY}, day {index + 1}</span>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-4 text-[10px] text-[#765D64]">
            <span className="inline-flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-sm bg-[#22C55E]" /> Bookings</span>
            <span className="inline-flex items-center gap-2"><i className="h-0.5 w-4 bg-[#FFE2B8]" /> Confirmed revenue</span>
          </div>
        </Panel>

        <Panel title="ध्यान देने योग्य / Needs attention" subtitle="Quick actions for requests that need a response." icon={AlertCircle}>
          <div className="space-y-3">
            {pendingBookings.map(booking => (
              <div key={booking.id} className="flex items-center gap-3 rounded-xl border border-[#E4D4B8] bg-[#FBF3E5] p-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EF4444]/10 text-[#B42318]"><CalendarDays className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-[#3D1F2C]">{booking.customer?.name || 'Devotee'}</p>
                  <p className="mt-1 truncate text-[10px] text-[#765D64]">{booking.order_code} · {formatCurrency(booking.total)}</p>
                </div>
                <button type="button" onClick={() => onConfirmBooking(booking)} className="rounded-lg bg-[#22C55E]/15 px-2.5 py-2 text-[10px] font-bold text-[#166534] hover:bg-[#22C55E]/25">Confirm</button>
              </div>
            ))}
            {lowStock.slice(0, 3).map(product => (
              <div key={product.id} className="flex items-center gap-3 rounded-xl border border-[#E4D4B8] bg-[#FBF3E5] p-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EF4444]/10 text-[#B42318]"><ShoppingBag className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-[#3D1F2C]">{product.name}</p>
                  <p className="mt-1 text-[10px] text-[#B42318]">Only {product.stock_quantity} left</p>
                </div>
                <button type="button" onClick={() => onRestock(product)} className="rounded-lg border border-[#F57C00]/30 px-2.5 py-2 text-[10px] font-bold text-[#7A1E2D] hover:bg-[#F57C00]/10">Restock</button>
              </div>
            ))}
            {!pendingBookings.length && !lowStock.length && (
              <EmptyState icon={Check} title="सब ठीक है / All caught up" description="No pending booking or low-stock alert right now." />
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}

function BookingStatus({ status }) {
  const colors = {
    new: 'border-[#EF4444]/25 bg-[#EF4444]/10 text-[#B42318]',
    pending: 'border-[#EF4444]/25 bg-[#EF4444]/10 text-[#B42318]',
    confirmed: 'border-[#22C55E]/25 bg-[#22C55E]/10 text-[#166534]',
    completed: 'border-[#F57C00]/25 bg-[#F57C00]/10 text-[#7A1E2D]',
    cancelled: 'border-[#D8C6A7] bg-[#F5E9D1] text-[#765D64]'
  };
  const label = status === 'new' ? 'Pending / लंबित' : status;
  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold capitalize ${colors[status] || colors.new}`}>{label}</span>;
}

function exportBookingsCsv(bookings) {
  const escape = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const headers = ['Order Code', 'Status', 'Payment Status', 'Paid Amount (INR)', 'Razorpay Payment ID', 'UPI UTR Ref', 'Customer Name', 'Phone', 'Email', 'Gotra', 'Date', 'Time Slot', 'Mode', 'Items', 'Total (INR)', 'Payable Now / Advance (INR)', 'Balance on Pooja Day (INR)', 'Address/City'];
  const rows = bookings.map(b => {
    const c = b.customer || {};
    const breakdown = getBookingPaymentBreakdown(b);
    const itemsText = (Array.isArray(b.items) ? b.items : []).map(i => `${i.name}${i.packageName ? ` (${i.packageName})` : ''} x${i.quantity || 1}`).join('; ');
    return [
      b.order_code,
      b.status,
      b.payment_status || 'unpaid',
      b.paid_amount || 0,
      b.razorpay_payment_id || '',
      c.upiTxnRef || '',
      c.name,
      c.phone,
      c.email,
      c.gotra,
      c.date,
      c.timeSlot,
      c.pujaMode,
      itemsText,
      b.total,
      breakdown.payableNow,
      breakdown.balanceOnPoojaDay,
      c.address || c.city || (c.pob ? `DOB ${c.dob || ''} ${c.tob || ''} (${c.pob})` : '')
    ].map(escape).join(',');
  });
  const csv = [headers.map(escape).join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `bookings-${todayInIndia()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function BookingsPanel({
  bookings,
  hasMoreBookings = false,
  onLoadMoreBookings,
  search,
  saving,
  onStatusChange,
  onPaymentStatusChange,
  onSendRatingEmail,
  onSendBillEmail,
  onUploadKundaliReport,
  onRemoveKundaliReport,
  onPreviewKundaliReport
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  const query = search.trim().toLowerCase();
  const visibleBookings = bookings.filter(booking => {
    const matchesStatus = statusFilter === 'all'
      || (statusFilter === 'new' ? ['new', 'pending'].includes(booking.status) : booking.status === statusFilter);
    const matchesQuery = !query || [
      booking.order_code, booking.customer?.name, booking.customer?.phone,
      booking.items?.map(item => item.name).join(' ')
    ].some(value => String(value || '').toLowerCase().includes(query));
    return matchesStatus && matchesQuery;
  });

  return (
    <div className="space-y-5">
      <Panel
        title="Pooja bookings / पूजा बुकिंग"
        subtitle="Search by devotee, mobile number or booking code. Status changes save directly to Supabase."
        icon={CalendarDays}
        action={(
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[#E4D4B8] bg-[#F5E9D1] px-3 py-1.5 text-[10px] font-bold text-[#7A1E2D]">{visibleBookings.length} records</span>
            {visibleBookings.length > 0 && (
              <button type="button" onClick={() => exportBookingsCsv(visibleBookings)} className={SECONDARY_BUTTON}>
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
            )}
          </div>
        )}
      >
          <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
            {[['all', 'All'], ['new', 'Pending'], ['confirmed', 'Confirmed'], ['completed', 'Completed'], ['cancelled', 'Cancelled']].map(([value, label]) => (
              <button type="button" key={value} onClick={() => setStatusFilter(value)} className={`min-h-9 shrink-0 rounded-full border px-3 text-[10px] font-bold transition ${statusFilter === value ? 'border-[#F57C00] bg-[#F57C00]/15 text-[#7A1E2D]' : 'border-[#E4D4B8] text-[#765D64] hover:bg-[#F5E9D1]'}`}>{label}</button>
            ))}
          </div>
          {(() => {
            const reminderBookings = visibleBookings.filter(item => {
              const info = getBookingTrackerInfo(item);
              return item.status !== 'cancelled' && item.status !== 'completed' && ((info.hasKundali && info.isPaid) || ['rose', 'amber'].includes(info.reminderTone));
            });
            if (!reminderBookings.length) return null;
            return (
              <div className="mb-4 rounded-2xl border border-[#F57C00]/45 bg-[#FFF3D6] p-3 text-xs text-[#7A1E2D]">
                <p className="font-bold">🔔 Active Reminders · 6-Hr Instant &amp; 7-Day Detailed Kundali ({reminderBookings.length})</p>
                    <div className="mt-1.5 space-y-1.5">
                      {reminderBookings.slice(0, 6).map(item => (
                        <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4D4B8] bg-white px-2.5 py-1.5 text-[10px]">
                          <span className="font-semibold">
                            <strong className="font-mono">{item.order_code}</strong> · {item.customer?.name || 'Devotee'}
                          </span>
                          <LiveCountdownBadge booking={item} compact />
                        </div>
                      ))}
                    </div>
              </div>
            );
          })()}
          {!visibleBookings.length ? (
            <EmptyState icon={CalendarDays} title={query ? 'कोई मिलान नहीं / No matching booking' : 'अभी कोई बुकिंग नहीं / No bookings yet'} description={query ? 'Try another name, phone number or booking code.' : 'New devotee booking requests will appear here.'} />
          ) : (
            <div className="space-y-3">
              {visibleBookings.map(booking => {
                const customer = booking.customer || {};
                const phoneDigits = String(customer.phone || '').replace(/\D/g, '');
                const waPhone = phoneDigits.startsWith('91') ? phoneDigits : phoneDigits.length === 10 ? `91${phoneDigits}` : '';
                const items = Array.isArray(booking.items) ? booking.items : [];
                const pujas = items.filter(item => item.type === 'puja');
                const trackerInfo = getBookingTrackerInfo(booking);
                const hasKundali = trackerInfo.hasKundali;
                const kundaliBadgeLabel = trackerInfo.hasPanditWhatsappKundali
                  ? `Kundali 7+ Days (${formatCurrency(booking.total)})`
                  : `Instant Kundali (${formatCurrency(booking.total)})`;
                const breakdown = getBookingPaymentBreakdown(booking);
                const kundaliPreview = hasKundali ? getBasicKundaliPreview(customer.dob, customer.tob) : null;
                const message = hasKundali && kundaliPreview
                  ? [
                      `Namaste ${customer.name || ''}, your Instant Kundali (${booking.order_code}) details:`,
                      `Chandra Rashi: ${kundaliPreview.moonRashiHindi} (${kundaliPreview.moonRashiEnglish})`,
                      `Nakshatra: ${kundaliPreview.nakshatra} (Pada ${kundaliPreview.pada})`,
                      `Surya Rashi: ${kundaliPreview.sunRashiHindi}`,
                      `Tithi & Yoga: ${kundaliPreview.paksha} ${kundaliPreview.tithi}, ${kundaliPreview.yoga}`
                    ].join('\n')
                  : `Namaste ${customer.name || ''}, your puja booking ${booking.order_code} for ${customer.date || 'your selected date'} is now ${booking.status === 'new' ? 'pending confirmation' : booking.status}.${breakdown.hasPuja && breakdown.balanceOnPoojaDay > 0 ? ` Advance: Rs.${breakdown.payableNow}, Balance on Pooja Day: Rs.${breakdown.balanceOnPoojaDay}.` : ''}`;
                const hasKundaliReport = Boolean(customer.kundaliReportPath || customer.hasKundaliReport);
                const myBookingsUrl = `${window.location.origin}/my-bookings`;
                const kundaliReadyMessage = `प्रणाम ${customer.name || ''} जी,\n\nआपकी वैदिक कुंडली रिपोर्ट (${booking.order_code}) तैयार होकर वेबसाइट पर अपलोड कर दी गई है।\n\nडाउनलोड करने के लिए नीचे दिए लिंक पर जाकर अपना Booking Code (${booking.order_code}) और मोबाइल नंबर डालें:\n${myBookingsUrl}\n\n— आचार्य अंकित मिश्रा (+91 9410202087)`;
                const customerUpdateEmailHref = customer.email
                  ? `mailto:${customer.email}?subject=${encodeURIComponent(`🙏 ${hasKundali ? 'Kundali' : 'Booking'} Update — ${booking.order_code}`)}&body=${encodeURIComponent(hasKundali && hasKundaliReport ? kundaliReadyMessage : `${message}\n\nTrack booking: ${myBookingsUrl}\n\n— आचार्य अंकित मिश्रा (+91 9410202087)`)}`
                  : '';
                return (
                  <article key={booking.id} className="rounded-2xl border border-[#E4D4B8] bg-[#FBF3E5] p-4 sm:p-5">
                    <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-extrabold text-[#7A1E2D]">{booking.order_code}</span>
                          <BookingStatus status={booking.status} />
                          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${hasKundali ? 'bg-amber-200 text-amber-950' : customer.pujaMode === 'online' ? 'bg-[#7A1E2D]/25 text-[#F0A69D]' : 'bg-[#F5E9D1] text-[#6D5960]'}`}>
                            {hasKundali ? kundaliBadgeLabel : customer.pujaMode === 'online' ? 'E-Pooja / ऑनलाइन' : 'At location / स्थल पर'}
                          </span>
                          <LiveCountdownBadge booking={booking} compact />
                        </div>
                        <h3 className="mt-3 text-lg font-extrabold text-[#3D1F2C]">{customer.name || 'Devotee'}</h3>
                        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#6D5960]">
                          <span>{customer.phone || 'Phone not provided'}</span>
                          {customer.email && <span>{customer.email}</span>}
                          {!hasKundali && <span>Gotra: {customer.gotra || 'Not provided'}</span>}
                          {customer.upiTxnRef && <span className="font-mono font-bold text-[#7A1E2D]">UTR: {customer.upiTxnRef}</span>}
                        </div>
                        <div className="mt-4 grid gap-3 sm:grid-cols-2">
                          <div className="rounded-xl border border-[#E4D4B8] bg-[#FFFCF5] p-3">
                            <p className="text-[10px] font-bold uppercase tracking-wide text-[#765D64]">
                              {hasKundali ? 'Kundali Birth Details' : 'Pooja / Items'}
                            </p>
                            <div className="mt-2 space-y-1">
                              {(pujas.length ? pujas : items).map((item, index) => (
                                <p key={`${item.id || item.name}-${index}`} className="text-xs font-semibold text-[#3D1F2C]">
                                  {item.name || 'Item'}{item.packageName ? ` · ${item.packageName}` : ''} × {item.quantity || 1}
                                </p>
                              ))}
                              {hasKundali && (
                                <>
                                  <p className="text-[11px] text-[#6D5960]">
                                    DOB: {customer.dob} · Time: {customer.tob} · Place: {customer.pob}
                                  </p>
                                  {(customer.address || customer.pincode) && (
                                    <p className="mt-1.5 rounded-lg border border-amber-300/70 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-[#7A1E2D]">
                                      📦 Delivery Address: {customer.address || [customer.house, customer.locality, customer.city, customer.state, customer.pincode].filter(Boolean).join(', ')}
                                    </p>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                          <div className="rounded-xl border border-[#E4D4B8] bg-[#FFFCF5] p-3 text-xs">
                            {hasKundali && kundaliPreview ? (
                              <div className="space-y-1 text-[11px] text-[#3D1F2C]">
                                <p className="font-bold text-[#7A1E2D]">Calculated Instant Kundali:</p>
                                <p>चन्द्र राशि: <strong>{kundaliPreview.moonRashiHindi}</strong> · नक्षत्र: <strong>{kundaliPreview.nakshatra}</strong> (चरण {kundaliPreview.pada})</p>
                                <p>सूर्य राशि: <strong>{kundaliPreview.sunRashiHindi}</strong> · {kundaliPreview.paksha} {kundaliPreview.tithi} · {kundaliPreview.yoga}</p>
                              </div>
                            ) : (
                              <>
                                <p className="font-bold text-[#7A1E2D]">{customer.date || 'Date not set'} · {customer.timeSlot || 'Muhurat not set'}</p>
                                <p className="mt-2 text-[#6D5960]">{customer.address || customer.city || 'Location not provided'}</p>
                              </>
                            )}
                            <p className="mt-2 text-[10px] text-[#765D64]">
                              कुल राशि: <strong className="text-[#3D1F2C]">{formatCurrency(booking.total)}</strong>
                              {breakdown.hasPuja && breakdown.balanceOnPoojaDay > 0 && (
                                <> · Advance: <strong className="text-[#166534]">{formatCurrency(breakdown.payableNow)}</strong> · Pooja Day: <strong className="text-[#7A1E2D]">{formatCurrency(breakdown.balanceOnPoojaDay)}</strong></>
                              )}
                              {' '}· Payment: {booking.payment_status || customer.paymentStatus || customer.paymentMode || 'Not recorded'}
                              {Number(booking.paid_amount) > 0 && (
                                <> · Paid: <strong className="text-[#166534]">{formatCurrency(booking.paid_amount)}</strong></>
                              )}
                              {booking.razorpay_payment_id && (
                                <> · Razorpay: <strong className="font-mono text-[#3D1F2C]">{booking.razorpay_payment_id}</strong></>
                              )}
                            </p>
                          </div>
                        </div>
                        {hasKundali && onUploadKundaliReport && (
                          <div className="mt-3 rounded-xl border border-[#D6A13C]/70 bg-[#FFF8EC] p-3 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="flex items-center gap-1.5 font-bold text-[#7A1E2D]">
                                  <FileText className="h-3.5 w-3.5 shrink-0 text-[#A83200]" />
                                  <span>Kundali Report (Devotee Download)</span>
                                </p>
                                {hasKundaliReport ? (
                                  <p className="mt-0.5 truncate text-[11px] font-medium text-[#166534]">
                                    ✓ Uploaded: <strong>{customer.kundaliReportName || 'Kundali-Report.pdf'}</strong>
                                    {customer.kundaliReportUploadedAt && ` · ${new Date(customer.kundaliReportUploadedAt).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}`}
                                  </p>
                                ) : (
                                  <p className="mt-0.5 text-[11px] text-[#765D64]">
                                    PDF / JPG / PNG अपलोड करें — पेमेंट कन्फर्म यजमान My Bookings व Kundali पेज से डाउनलोड कर सकेंगे।
                                  </p>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {hasKundaliReport && onPreviewKundaliReport && (
                                  <button
                                    type="button"
                                    disabled={saving === 'Preview Kundali report'}
                                    onClick={() => onPreviewKundaliReport(booking)}
                                    className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[#166534]/40 bg-[#DCFCE7] px-2.5 text-[11px] font-bold text-[#166534] hover:bg-[#BBF7D0] disabled:opacity-50"
                                  >
                                    <Download className="h-3 w-3" /> View / PDF
                                  </button>
                                )}
                                <label className={`inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg bg-[#A83200] px-2.5 text-[11px] font-bold text-white hover:bg-[#8C2700] ${saving === 'Upload Kundali report' ? 'pointer-events-none opacity-60' : ''}`}>
                                  <Upload className="h-3 w-3" />
                                  <span>{saving === 'Upload Kundali report' ? 'Uploading…' : (hasKundaliReport ? 'Replace File' : 'Upload PDF / Image')}</span>
                                  <input
                                    type="file"
                                    accept=".pdf,image/jpeg,image/png,image/webp,application/pdf"
                                    className="hidden"
                                    disabled={saving === 'Upload Kundali report'}
                                    onChange={(event) => {
                                      const selected = event.target.files?.[0];
                                      event.target.value = '';
                                      if (selected) onUploadKundaliReport(booking, selected);
                                    }}
                                  />
                                </label>
                                {hasKundaliReport && onRemoveKundaliReport && (
                                  <button
                                    type="button"
                                    disabled={saving === 'Remove Kundali report'}
                                    onClick={() => onRemoveKundaliReport(booking)}
                                    className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-rose-300 bg-white px-2 text-[11px] font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                                    title="Remove report"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                            {hasKundaliReport && (waPhone || customer.email) && (
                              <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-[#E4D4B8] pt-2">
                                {waPhone && (
                                  <a
                                    href={`https://wa.me/${waPhone}?text=${encodeURIComponent(kundaliReadyMessage)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-[#166534] px-2.5 text-[11px] font-bold text-white hover:bg-[#15803D]"
                                  >
                                    <MessageCircle className="h-3 w-3" /> WA: Report Ready Link
                                  </a>
                                )}
                                {customer.email && (
                                  <a
                                    href={`mailto:${customer.email}?subject=${encodeURIComponent(`✅ आपकी कुंडली रिपोर्ट तैयार है — ${booking.order_code}`)}&body=${encodeURIComponent(kundaliReadyMessage)}`}
                                    className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-[#7A1E2D]/35 bg-white px-2.5 text-[11px] font-bold text-[#7A1E2D] hover:bg-[#F5E9D1]"
                                  >
                                    <Mail className="h-3 w-3" /> Email Report Link
                                  </a>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col gap-2 xl:w-56">
                        <label className="text-[10px] font-bold text-[#765D64]">
                          Booking status / स्थिति
                          <select
                            value={booking.status === 'pending' ? 'new' : booking.status}
                            disabled={saving === 'Update booking' || saving === 'Cancel booking'}
                            onChange={event => onStatusChange(booking, event.target.value)}
                            className={`${INPUT_CLASS} mt-1 min-h-10 py-2 capitalize`}
                          >
                            <option value="new">Pending / लंबित</option>
                            <option value="confirmed">Confirmed / पुष्टि</option>
                            <option value="completed">Completed / पूर्ण</option>
                            <option value="cancelled">Cancelled / रद्द</option>
                          </select>
                        </label>
                        {onPaymentStatusChange && (
                          <label className="text-[10px] font-bold text-[#765D64]">
                            Payment / भुगतान
                            <select
                              value={booking.payment_status || 'unpaid'}
                              disabled={saving === 'Update payment'}
                              onChange={event => onPaymentStatusChange(booking, event.target.value)}
                              className={`${INPUT_CLASS} mt-1 min-h-10 py-2`}
                            >
                              <option value="unpaid">Unpaid</option>
                              <option value="pending_verification">Pending Verification</option>
                              <option value="paid">Paid</option>
                              <option value="refunded">Refunded</option>
                            </select>
                          </label>
                        )}
                        {waPhone ? (
                          <div className="space-y-1.5">
                            <a
                              href={`https://wa.me/${waPhone}?text=${encodeURIComponent(message)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#166534] px-3 text-xs font-bold text-[#DCFCE7] hover:bg-[#15803D]"
                            >
                              <MessageCircle className="h-4 w-4" /> WhatsApp update
                            </a>
                            {booking.payment_status === 'paid' && (
                              <a
                                href={buildCustomerPaymentReceiptWhatsAppUrl(booking, { toPhoneDigits: waPhone })}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#166534]/40 bg-[#DCFCE7] px-3 text-[11px] font-bold text-[#166534] hover:bg-[#BBF7D0]"
                              >
                                <MessageCircle className="h-3.5 w-3.5" /> WA: Payment Confirmed
                              </a>
                            )}
                          </div>
                        ) : (
                          <span className="rounded-xl border border-[#E4D4B8] px-3 py-2 text-center text-[10px] text-[#90777D]">Phone number missing</span>
                        )}
                        {customerUpdateEmailHref && (
                          <a
                            href={customerUpdateEmailHref}
                            className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#7A1E2D]/35 bg-white px-3 text-[11px] font-bold text-[#7A1E2D] hover:bg-[#F5E9D1]"
                          >
                            <Mail className="h-3.5 w-3.5" /> Email Customer
                          </a>
                        )}
                        {['confirmed', 'completed'].includes(booking.status) && booking.review_token && (() => {
                          const reviewUrl = `${window.location.origin}/?rate=${encodeURIComponent(booking.order_code)}&token=${encodeURIComponent(booking.review_token)}#reviews-section`;
                          const emailHref = customer.email
                            ? `mailto:${customer.email}?subject=${encodeURIComponent(`🙏 अपनी पूजा / सेवा अनुभव की रेटिंग दें — ${booking.order_code}`)}&body=${encodeURIComponent(`प्रणाम ${customer.name || ''} जी,\n\nकृपया नीचे दिए लिंक पर अपनी रेटिंग व अनुभव साझा करें:\n${reviewUrl}\n\nधन्यवाद,\nआचार्य अंकित मिश्रा`)}`
                            : '';
                          return (
                            <div className="space-y-1.5 rounded-xl border border-[#E4D4B8] bg-[#FFFCF5] p-2.5">
                              <p className="text-[10px] font-bold text-[#7A1E2D]">
                                Rating link {booking.review_email_sent_at ? '· Emailed ✓' : ''}
                              </p>
                              <div className="grid grid-cols-2 gap-1.5">
                                {onSendRatingEmail && customer.email && (
                                  <button
                                    type="button"
                                    disabled={saving === 'Send rating email'}
                                    onClick={() => onSendRatingEmail(booking)}
                                    className="inline-flex min-h-8 items-center justify-center gap-1 rounded-lg bg-[#7A1E2D] px-2 text-[10px] font-bold text-white hover:bg-[#5E1622] disabled:opacity-50"
                                  >
                                    <Mail className="h-3 w-3" /> Email link
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => navigator.clipboard?.writeText(reviewUrl)}
                                  className="inline-flex min-h-8 items-center justify-center gap-1 rounded-lg border border-[#E4D4B8] bg-white px-2 text-[10px] font-bold text-[#7A1E2D] hover:bg-[#F5E9D1]"
                                >
                                  <Copy className="h-3 w-3" /> Copy link
                                </button>
                                {emailHref && (
                                  <a
                                    href={emailHref}
                                    className="inline-flex min-h-8 items-center justify-center gap-1 rounded-lg border border-[#E4D4B8] bg-white px-2 text-[10px] font-bold text-[#7A1E2D] hover:bg-[#F5E9D1]"
                                  >
                                    <Mail className="h-3 w-3" /> Mail app
                                  </a>
                                )}
                                {waPhone && (
                                  <a
                                    href={`https://wa.me/${waPhone}?text=${encodeURIComponent(`प्रणाम ${customer.name || ''} जी, आपकी सेवा (${booking.order_code}) पूर्ण हुई। कृपया यहाँ रेटिंग दें: ${reviewUrl}`)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex min-h-8 items-center justify-center gap-1 rounded-lg border border-[#166534]/30 bg-[#DCFCE7]/60 px-2 text-[10px] font-bold text-[#166534] hover:bg-[#DCFCE7]"
                                  >
                                    <MessageCircle className="h-3 w-3" /> WA link
                                  </a>
                                )}
                              </div>
                            </div>
                          );
                        })()}
                        {booking.payment_status === 'paid' && (() => {
                          const paidAmount = Number(booking.paid_amount) > 0 ? Number(booking.paid_amount) : breakdown.payableNow;
                          const balanceDue = booking.balance_amount != null ? Number(booking.balance_amount) : breakdown.balanceOnPoojaDay;
                          const billEmailHref = customer.email
                            ? `mailto:${customer.email}?subject=${encodeURIComponent(`🙏 Payment Receipt / Bill — ${booking.order_code}`)}&body=${encodeURIComponent([
                              '॥ श्री गणेशाय नमः ॥',
                              STORE_AND_GEMSTONES_ENABLED ? 'माँ राजराजेश्वरी ज्योतिष एवं राशि रत्न केंद्र' : 'माँ राजराजेश्वरी पूजा एवं ज्योतिष केंद्र',
                              '',
                              `Order Code: ${booking.order_code}`,
                              `Customer: ${customer.name || ''} (${customer.phone || ''})`,
                              `Total Amount: ₹${Number(booking.total || 0).toLocaleString('en-IN')}`,
                              `Amount Paid: ₹${paidAmount.toLocaleString('en-IN')}`,
                              ...(balanceDue > 0 ? [`Balance Due on Pooja Day: ₹${balanceDue.toLocaleString('en-IN')}`] : []),
                              ...(booking.razorpay_payment_id || booking.payment_ref || customer.upiTxnRef ? [`Transaction Ref: ${booking.razorpay_payment_id || booking.payment_ref || customer.upiTxnRef}`] : []),
                              '',
                              'धन्यवाद, आचार्य अंकित मिश्रा (+91 9410202087)'
                            ].join('\n'))}`
                            : '';
                          return (
                            <div className="space-y-1.5 rounded-xl border border-[#E4D4B8] bg-[#FFFCF5] p-2.5">
                              <p className="text-[10px] font-bold text-[#166534]">
                                Payment Bill · Mail only
                              </p>
                              <div className="grid grid-cols-2 gap-1.5">
                                {onSendBillEmail && (
                                  <button
                                    type="button"
                                    disabled={saving === 'Send bill email'}
                                    onClick={() => onSendBillEmail(booking)}
                                    className="inline-flex min-h-8 items-center justify-center gap-1 rounded-lg bg-[#166534] px-2 text-[10px] font-bold text-white hover:bg-[#15803D] disabled:opacity-50"
                                  >
                                    <Mail className="h-3 w-3" /> Email bill
                                  </button>
                                )}
                                {billEmailHref && (
                                  <a
                                    href={billEmailHref}
                                    className="inline-flex min-h-8 items-center justify-center gap-1 rounded-lg border border-[#E4D4B8] bg-white px-2 text-[10px] font-bold text-[#7A1E2D] hover:bg-[#F5E9D1]"
                                  >
                                    <Mail className="h-3 w-3" /> Mail app
                                  </a>
                                )}
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  </article>
                );
              })}
              {hasMoreBookings && onLoadMoreBookings && (
                <div className="pt-2 text-center">
                  <button type="button" onClick={onLoadMoreBookings} disabled={saving === 'Load bookings'} className={SECONDARY_BUTTON}>
                    {saving === 'Load bookings' ? 'Loading…' : 'Load older bookings'}
                  </button>
                </div>
              )}
            </div>
          )}
      </Panel>
    </div>
  );
}

function emptyPoojaDraft() {
  const id = `pooja-${Date.now()}`;
  return {
    id,
    slug: id,
    name: '',
    nameHindi: '',
    category: 'Nitya Pooja',
    startingPrice: '',
    duration: '1.5 Hours',
    shortDesc: '',
    benefits: '',
    samagriIncluded: false,
    prePoojaInstructions: '',
    isActive: true,
    packages: [{ name: 'Standard Package', price: '', pandits: 1, desc: '' }],
    details: {}
  };
}

function hydratePoojaDraft(record) {
  const payload = { ...(record.payload || {}) };
  return {
    ...payload,
    id: record.id,
    name: record.name || payload.name || '',
    nameHindi: payload.nameHindi || '',
    category: record.category || payload.category || 'Nitya Pooja',
    startingPrice: record.starting_price ?? payload.startingPrice ?? '',
    duration: record.duration || payload.duration || '',
    shortDesc: payload.shortDesc || '',
    benefits: record.benefits || payload.details?.introduction || payload.benefits || '',
    samagriIncluded: record.samagri_included ?? payload.samagriIncluded ?? false,
    prePoojaInstructions: record.pre_pooja_instructions || payload.prePoojaInstructions || '',
    isActive: record.is_active ?? payload.isActive ?? true,
    packages: Array.isArray(payload.packages) && payload.packages.length
      ? payload.packages
      : [{ name: 'Standard Package', price: record.starting_price ?? '', pandits: 1, desc: '' }],
    details: payload.details || {}
  };
}

function scrollToEditor(editorRef) {
  window.requestAnimationFrame(() => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.scrollIntoView({ behavior: 'smooth', block: 'start' });
    editor.querySelector('form input:not([type="hidden"])')?.focus({ preventScroll: true });
  });
}

export function PoojaServicesPanel({ records, search, saving, onSave, onDelete }) {
  const [selectedId, setSelectedId] = useState(records[0]?.id || '');
  const [draftOverride, setDraftOverride] = useState(null);
  const [formError, setFormError] = useState('');
  const editorRef = useRef(null);
  const query = search.trim().toLowerCase();
  const visibleRecords = records.filter(record => !query || [record.name, record.category, record.payload?.nameHindi].some(value => String(value || '').toLowerCase().includes(query)));
  const selectedRecord = records.find(item => item.id === selectedId) || records[0] || null;
  const draft = draftOverride || (selectedRecord ? hydratePoojaDraft(selectedRecord) : null);

  const update = (key, value) => {
    setFormError('');
    setDraftOverride(current => ({ ...(current || draft), [key]: value }));
  };
  const updatePackage = (index, key, value) => {
    setFormError('');
    setDraftOverride(current => {
      const base = current || draft;
      return {
        ...base,
        packages: base.packages.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item)
      };
    });
  };
  const startNew = () => {
    const next = emptyPoojaDraft();
    setSelectedId(next.id);
    setDraftOverride(next);
    setFormError('');
    scrollToEditor(editorRef);
  };
  const fillSample = () => {
    setFormError('');
    setDraftOverride(current => ({
      ...(current || draft),
      name: 'Maha Rudrabhishek Pooja',
      nameHindi: 'महा रुद्राभिषेक पूजा',
      category: 'Graha Shanti',
      startingPrice: '3100',
      duration: '2.5 Hours',
      shortDesc: 'A guided Vedic Shiva ritual performed by experienced Pandit ji.',
      benefits: 'परंपरा में यह पूजा शांति, श्रद्धा और मंगलकामना के लिए की जाती है।',
      samagriIncluded: false,
      prePoojaInstructions: 'Please keep a clean space, flowers and a water vessel ready.',
      packages: [{ name: 'Standard Vidhi', price: '3100', pandits: 1, desc: 'Abhishek, mantra path and aarti.' }]
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    const startingPrice = Number(draft.startingPrice);
    if (!draft.name.trim()) {
      setFormError('Please enter a Pooja title before saving.');
      return;
    }
    if (!Number.isFinite(startingPrice) || startingPrice < 0) {
      setFormError('Please enter a valid, non-negative starting price.');
      return;
    }
    if (!draft.packages.length || draft.packages.some(item => (
      !String(item.name || '').trim()
      || !String(item.price ?? '').trim()
      || !Number.isFinite(Number(item.price))
      || Number(item.price) < 0
      || !Number.isInteger(Number(item.pandits))
      || Number(item.pandits) < 1
    ))) {
      setFormError('Each package needs a name, a valid non-negative price, and at least one Pandit.');
      return;
    }
    setFormError('');
    const packages = draft.packages.map(item => ({
      ...item,
      price: Number(item.price || 0),
      pandits: Number(item.pandits || 1)
    }));
    const payload = {
      ...draft,
      id: draft.id || slugify(draft.name),
      slug: draft.slug || slugify(draft.name),
      startingPrice: Number(draft.startingPrice || 0),
      packages,
      isActive: draft.isActive,
      samagriIncluded: draft.samagriIncluded,
      prePoojaInstructions: draft.prePoojaInstructions.trim(),
      details: { ...(draft.details || {}), introduction: draft.benefits.trim() }
    };
    const saved = await onSave({
      id: payload.id,
      name: payload.name.trim(),
      category: payload.category,
      starting_price: payload.startingPrice,
      duration: payload.duration.trim(),
      benefits: payload.benefits.trim(),
      samagri_included: payload.samagriIncluded,
      pre_pooja_instructions: payload.prePoojaInstructions,
      is_active: payload.isActive,
      sort_order: records.find(item => item.id === payload.id)?.sort_order ?? records.length,
      payload
    });
    if (saved) {
      setSelectedId(payload.id);
      setDraftOverride(null);
    }
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(18rem,0.7fr)_minmax(0,1.5fr)]">
      <Panel title="पूजा सूची / Pooja list" subtitle="Choose a service to update its price, packages or public visibility." icon={Flame} action={<button type="button" onClick={startNew} className={PRIMARY_BUTTON}><Plus className="h-4 w-4" /> नयी पूजा / Add</button>}>
        {!visibleRecords.length ? (
          <EmptyState icon={Flame} title={query ? 'कोई मिलान नहीं / No match' : 'नयी पूजा जोड़ें / Add your first Pooja'} description="Use the form to create a clear package devotees can understand." action={!query ? <button type="button" onClick={startNew} className={PRIMARY_BUTTON}>+ Add Pooja</button> : null} />
        ) : (
          <div className="space-y-2">
            {visibleRecords.map(record => (
              <button type="button" key={record.id} onClick={() => { setSelectedId(record.id); setDraftOverride(null); setFormError(''); scrollToEditor(editorRef); }} className={`flex min-h-16 w-full items-center gap-3 rounded-xl border p-3 text-left transition hover:-translate-y-0.5 hover:shadow-md ${(selectedRecord?.id === record.id && selectedId === record.id) ? 'border-[#F57C00]/60 bg-[#F57C00]/10' : 'border-[#E4D4B8] bg-[#FBF3E5] hover:bg-[#F5E9D1]'}`}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#7A1E2D]/10 text-[#7A1E2D]"><Flame className="h-4 w-4" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-bold text-[#3D1F2C]">{record.name}</span>
                  <span className="mt-1 block truncate text-[10px] text-[#765D64]">{record.category} · {formatCurrency(record.starting_price)}</span>
                </span>
                {record.is_active ? <Eye className="h-4 w-4 text-[#22C55E]" /> : <EyeOff className="h-4 w-4 text-[#EF4444]" />}
              </button>
            ))}
          </div>
        )}
      </Panel>

      <Panel key={selectedId || 'pooja-editor'} panelRef={editorRef} className="admin-editor-panel scroll-mt-24" title={draft?.id && records.some(record => record.id === draft.id) ? 'पूजा संपादित करें / Edit Pooja' : 'पूजा बनाएं / Create Pooja'} subtitle="Use familiar fields; the public catalog updates after you save." icon={Pencil} action={<div className="flex flex-wrap gap-2"><button type="button" onClick={fillSample} className={SECONDARY_BUTTON}><FilePlus2 className="h-4 w-4" /> नमूना भरें / Fill sample</button>{onDelete && draft?.id && records.some(record => record.id === draft.id) && <button type="button" onClick={() => onDelete(selectedRecord)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#EF4444]/30 px-3 text-xs font-bold text-[#B42318] hover:bg-[#EF4444]/10"><Trash2 className="h-4 w-4" /> Delete</button>}</div>}>
        {!draft ? (
          <EmptyState icon={FilePlus2} title="Select or add a Pooja" description="Your selected service editor will appear here." />
        ) : (
          <form onSubmit={submit} className="space-y-5">
            {formError && <p role="alert" className="rounded-xl border border-[#EF4444]/35 bg-[#FCE8E6] px-3 py-2 text-xs font-semibold text-[#B42318]">{formError}</p>}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="पूजा का नाम / Pooja title"><input required value={draft.name} onChange={event => update('name', event.target.value)} className={INPUT_CLASS} placeholder="Maha Rudrabhishek" /></Field>
              <Field label="हिन्दी नाम / Hindi title"><input value={draft.nameHindi} onChange={event => update('nameHindi', event.target.value)} className={INPUT_CLASS} placeholder="महा रुद्राभिषेक" /></Field>
              <Field label="श्रेणी / Category">
                <select value={draft.category} onChange={event => update('category', event.target.value)} className={INPUT_CLASS}>
                  {[...new Set([...PUJA_CATEGORIES, ...records.map(item => item.category)])].map(category => <option key={category} value={category}>{category}</option>)}
                </select>
              </Field>
              <Field label="दक्षिणा / Starting price (₹)"><input required min="0" type="number" step="1" value={draft.startingPrice} onChange={event => update('startingPrice', event.target.value)} className={INPUT_CLASS} placeholder="2100" /></Field>
              <Field label="समय / Duration"><input value={draft.duration} onChange={event => update('duration', event.target.value)} className={INPUT_CLASS} placeholder="1.5 Hours" /></Field>
              <Field label="लाभ / Benefits & Mahatva"><input value={draft.benefits} onChange={event => update('benefits', event.target.value)} className={INPUT_CLASS} placeholder="Write a short, respectful description" /></Field>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <label className="flex items-center justify-between gap-3 rounded-xl border border-[#E4D4B8] bg-[#FBF3E5] p-3">
                <span><span className="block text-xs font-bold text-[#7A1E2D]">सामग्री शामिल / Samagri included</span><span className="mt-1 block text-[10px] text-[#765D64]">Show this package includes samagri.</span></span>
                <Toggle checked={Boolean(draft.samagriIncluded)} onChange={value => update('samagriIncluded', value)} label="Samagri included" />
              </label>
              <label className="flex items-center justify-between gap-3 rounded-xl border border-[#E4D4B8] bg-[#FBF3E5] p-3">
                <span><span className="block text-xs font-bold text-[#7A1E2D]">वेबसाइट पर दिखाएँ / Active</span><span className="mt-1 block text-[10px] text-[#765D64]">Turn off to hide without deleting.</span></span>
                <Toggle checked={Boolean(draft.isActive)} onChange={value => update('isActive', value)} label="Pooja active" />
              </label>
            </div>
            <Field label="पूजा से पहले निर्देश / Pre-Pooja instructions">
              <textarea value={draft.prePoojaInstructions} onChange={event => update('prePoojaInstructions', event.target.value)} className={TEXTAREA_CLASS} placeholder="Tell devotees what to keep ready." />
            </Field>

            <div className="rounded-2xl border border-[#E4D4B8] bg-[#FBF3E5] p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div><h3 className="text-sm font-bold text-[#3D1F2C]">पूजा पैकेज / Packages</h3><p className="mt-1 text-[10px] text-[#765D64]">Set the price devotees see before requesting confirmation.</p></div>
                <button type="button" onClick={() => update('packages', [...draft.packages, { name: '', price: '', pandits: 1, desc: '' }])} className={SECONDARY_BUTTON}><Plus className="h-4 w-4" /> Add package</button>
              </div>
              <div className="space-y-3">
                {draft.packages.map((item, index) => (
                  <div key={`${index}-${item.name}`} className="grid gap-3 rounded-xl border border-[#E4D4B8] bg-[#FFFCF5] p-3 sm:grid-cols-[1.2fr_0.7fr_0.6fr_auto]">
                    <Field label={`Package ${index + 1} name`}><input value={item.name} onChange={event => updatePackage(index, 'name', event.target.value)} className={INPUT_CLASS} /></Field>
                    <Field label="Price (₹)"><input type="number" min="0" value={item.price} onChange={event => updatePackage(index, 'price', event.target.value)} className={INPUT_CLASS} /></Field>
                    <Field label="Pandits"><input type="number" min="1" value={item.pandits || 1} onChange={event => updatePackage(index, 'pandits', event.target.value)} className={INPUT_CLASS} /></Field>
                    <button type="button" disabled={draft.packages.length <= 1} onClick={() => update('packages', draft.packages.filter((_, itemIndex) => itemIndex !== index))} className="mt-5 rounded-lg p-2 text-[#B42318] hover:bg-[#EF4444]/10 disabled:opacity-30" aria-label="Remove package"><Trash2 className="h-4 w-4" /></button>
                    <Field label="Package details" className="sm:col-span-4"><input value={item.desc || ''} onChange={event => updatePackage(index, 'desc', event.target.value)} className={INPUT_CLASS} /></Field>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4D4B8] pt-4">
              <p className="text-[10px] text-[#765D64]">Changes publish after Supabase confirms the save.</p>
              <button type="submit" disabled={saving} className={PRIMARY_BUTTON}>{saving ? 'Saving…' : <><Save className="h-4 w-4" /> सेव करें / Save Pooja</>}</button>
            </div>
          </form>
        )}
      </Panel>
    </div>
  );
}

function emptyProductDraft() {
  const id = `product-${Date.now()}`;
  return { id, name: '', nameHindi: '', category: 'Puja Samagri', price: '', originalPrice: '', desc: '', tag: '', imageUrl: '', stockQuantity: '', isActive: true, contactOnly: false, gemstoneWeight: '', labCertificateUrl: '' };
}

function hydrateProductDraft(record) {
  return {
    ...(record.payload || {}),
    id: record.id,
    name: record.name || record.payload?.name || '',
    nameHindi: record.payload?.nameHindi || '',
    category: record.category || '',
    price: record.price ?? '',
    stockQuantity: record.stock_quantity ?? '',
    imageUrl: record.image_url || '',
    imageUrls: Array.isArray(record.payload?.imageUrls) ? record.payload.imageUrls : [],
    gemstoneWeight: record.gemstone_weight || '',
    labCertificateUrl: record.lab_certificate_url || '',
    isActive: record.is_active ?? true,
    contactOnly: Boolean(record.payload?.contactOnly),
    desc: record.payload?.desc || '',
    tag: record.payload?.tag || ''
  };
}

function emptyServiceDraft() {
  return {
    id: null,
    titleHindi: '',
    titleEng: '',
    subTitle: '',
    iconName: 'Compass',
    desc: '',
    badge: '',
    target: 'pooja',
    isActive: true
  };
}

function serviceDraftFromRecord(record) {
  const defaultTarget = record.id === 'kundali-analysis'
    ? 'kundali'
    : record.id === 'ratna-analysis'
      ? 'gemstones'
      : ['herbal-kumkum', 'yagyopaveet'].includes(record.id)
        ? 'shop'
        : 'pooja';
  return { ...record, target: record.target || defaultTarget, isActive: record.isActive !== false };
}

export function ServiceCatalogPanel({ records, search, saving, onSave, onDelete }) {
  const initialRecord = records[0];
  const [selectedId, setSelectedId] = useState(initialRecord?.id || '__new__');
  const [draftOverride, setDraftOverride] = useState(null);
  const [formError, setFormError] = useState('');
  const editorRef = useRef(null);
  const query = search.trim().toLowerCase();
  const selectedRecord = records.find(item => item.id === selectedId);
  const draft = draftOverride || (selectedRecord ? serviceDraftFromRecord(selectedRecord) : emptyServiceDraft());
  const visibleRecords = records.filter(record => !query || [
    record.titleHindi, record.titleEng, record.subTitle, record.desc, record.badge
  ].some(value => String(value || '').toLowerCase().includes(query)));

  const update = (key, value) => {
    setFormError('');
    setDraftOverride(current => ({ ...(current || draft), [key]: value }));
  };
  const startNew = () => {
    setSelectedId('__new__');
    setDraftOverride(emptyServiceDraft());
    setFormError('');
    scrollToEditor(editorRef);
  };
  const submit = async (event) => {
    event.preventDefault();
    if (!draft.titleHindi.trim() || !draft.titleEng.trim()) {
      setFormError('Please enter the service title in Hindi and English.');
      return;
    }
    if (!draft.subTitle.trim() || !draft.desc.trim()) {
      setFormError('Please add a short subtitle and service description.');
      return;
    }

    const baseId = slugify(draft.titleEng || draft.titleHindi);
    let id = draft.id || baseId;
    let suffix = 2;
    while (!draft.id && records.some(record => record.id === id)) {
      id = `${baseId}-${suffix}`;
      suffix += 1;
    }
    const service = {
      ...draft,
      id,
      titleHindi: draft.titleHindi.trim(),
      titleEng: draft.titleEng.trim(),
      subTitle: draft.subTitle.trim(),
      desc: draft.desc.trim(),
      badge: draft.badge.trim(),
      isActive: Boolean(draft.isActive)
    };
    const nextRecords = draft.id
      ? records.map(record => record.id === service.id ? service : record)
      : [...records, service];
    setFormError('');
    const saved = await onSave(nextRecords);
    if (saved) {
      setSelectedId(service.id);
      setDraftOverride(service);
    }
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(18rem,0.7fr)_minmax(0,1.5fr)]">
      <Panel title="मुख्य सेवाएँ / Main services" subtitle="Edit the service cards shown on the public homepage, or add a new card." icon={Compass} action={<button type="button" onClick={startNew} className={PRIMARY_BUTTON}><Plus className="h-4 w-4" /> Add service</button>}>
        {!visibleRecords.length ? (
          <EmptyState icon={Compass} title="कोई सेवा नहीं / No services found" description="Add a service card for the homepage." action={<button type="button" onClick={startNew} className={PRIMARY_BUTTON}>+ Add service</button>} />
        ) : (
          <div className="space-y-2">
            {visibleRecords.map(record => (
              <button
                type="button"
                key={record.id}
                onClick={() => { setSelectedId(record.id); setDraftOverride(null); setFormError(''); scrollToEditor(editorRef); }}
                className={`flex min-h-16 w-full items-center gap-3 rounded-xl border p-3 text-left transition hover:-translate-y-0.5 hover:shadow-md ${selectedId === record.id ? 'border-[#F57C00]/60 bg-[#F57C00]/10' : 'border-[#E4D4B8] bg-[#FBF3E5] hover:bg-[#F5E9D1]'}`}
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#7A1E2D]/10 text-[#7A1E2D]"><Compass className="h-4 w-4" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-bold text-[#3D1F2C]">{record.titleHindi}</span>
                  <span className="mt-1 block truncate text-[10px] text-[#765D64]">{record.titleEng} · {record.isActive === false ? 'Hidden' : 'Active'}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </Panel>

      <Panel key={selectedId} panelRef={editorRef} className="admin-editor-panel scroll-mt-24" title={draft.id ? 'सेवा संपादित करें / Edit service' : 'नई सेवा / Add service'} subtitle="These details appear on the public homepage service cards." icon={Pencil} action={onDelete && draft.id ? <button type="button" onClick={() => onDelete(selectedRecord)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#EF4444]/30 px-3 text-xs font-bold text-[#B42318] hover:bg-[#EF4444]/10"><Trash2 className="h-4 w-4" /> Delete</button> : null}>
        <form onSubmit={submit} className="space-y-5">
          {formError && <p role="alert" className="rounded-xl border border-[#EF4444]/35 bg-[#FCE8E6] px-3 py-2 text-xs font-semibold text-[#B42318]">{formError}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="हिन्दी शीर्षक / Hindi title"><input required value={draft.titleHindi} onChange={event => update('titleHindi', event.target.value)} className={INPUT_CLASS} /></Field>
            <Field label="English title"><input required value={draft.titleEng} onChange={event => update('titleEng', event.target.value)} className={INPUT_CLASS} /></Field>
            <Field label="उपशीर्षक / Subtitle"><input required value={draft.subTitle} onChange={event => update('subTitle', event.target.value)} className={INPUT_CLASS} /></Field>
            <Field label="Badge"><input value={draft.badge} onChange={event => update('badge', event.target.value)} className={INPUT_CLASS} placeholder="Popular, By Consultation…" /></Field>
            <Field label="Icon">
              <select value={draft.iconName} onChange={event => update('iconName', event.target.value)} className={INPUT_CLASS}>
                {SERVICE_ICON_OPTIONS.map(icon => <option key={icon} value={icon}>{icon}</option>)}
              </select>
            </Field>
            <Field label="Card click destination">
              <select value={draft.target} onChange={event => update('target', event.target.value)} className={INPUT_CLASS}>
                {SERVICE_TARGET_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </Field>
          </div>
          <Field label="विवरण / Service description"><textarea required value={draft.desc} onChange={event => update('desc', event.target.value)} className={TEXTAREA_CLASS} /></Field>
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E4D4B8] bg-[#FBF3E5] p-3">
            <span className="text-xs font-bold text-[#7A1E2D]">Show on homepage</span>
            <Toggle checked={Boolean(draft.isActive)} onChange={value => update('isActive', value)} label="Service active" />
          </div>
          <div className="flex justify-end border-t border-[#E4D4B8] pt-4">
            <button type="submit" disabled={saving} className={PRIMARY_BUTTON}>{saving ? 'Saving…' : <><Save className="h-4 w-4" /> Save service</>}</button>
          </div>
        </form>
      </Panel>
    </div>
  );
}

export function ProductsPanel({ records, search, saving, onSave, onDelete }) {
  const [selectedId, setSelectedId] = useState(records[0]?.id || '');
  const [draftOverride, setDraftOverride] = useState(null);
  const [formError, setFormError] = useState('');
  const editorRef = useRef(null);
  const query = search.trim().toLowerCase();
  const visibleRecords = records.filter(record => !query || [record.name, record.category, record.payload?.nameHindi].some(value => String(value || '').toLowerCase().includes(query)));
  const selectedRecord = records.find(item => item.id === selectedId) || records[0] || null;
  const draft = draftOverride || (selectedRecord ? hydrateProductDraft(selectedRecord) : null);
  const isGemstone = /gemstone|ratna|rashi ratna/i.test(draft?.category || '');
  const selectedImages = Array.isArray(draft?.imageUrls) ? draft.imageUrls : [];
  const photoOptions = PRODUCT_IMAGE_OPTIONS.filter(imageUrl => (
    isGemstone
      ? imageUrl.includes('/gemstones/')
      : imageUrl.includes('/puja-samagri/')
  ));

  const update = (key, value) => {
    setFormError('');
    setDraftOverride(current => ({ ...(current || draft), [key]: value }));
  };
  const startNew = () => {
    const next = emptyProductDraft();
    setSelectedId(next.id);
    setDraftOverride(next);
    setFormError('');
    scrollToEditor(editorRef);
  };
  const fillSample = () => {
    setFormError('');
    setDraftOverride(current => ({
      ...(current || draft),
      name: 'Certified Yellow Sapphire',
      nameHindi: 'प्रमाणित पीला पुखराज',
      category: 'Gemstone',
      price: '6500',
      stockQuantity: '4',
      gemstoneWeight: '5.25 Ratti',
      labCertificateUrl: 'https://example.com/certificate',
      desc: 'Certified gemstone; confirm suitability with a qualified advisor.',
      tag: 'Certificate available'
    }));
  };
  const submit = async (event) => {
    event.preventDefault();
    if (!draft.name.trim() || !draft.category.trim()) {
      setFormError('Please enter both a product name and category.');
      return;
    }
    const parsedPrice = draft.price === '' || draft.contactOnly ? null : Number(draft.price);
    if (parsedPrice !== null && (!Number.isFinite(parsedPrice) || parsedPrice < 0)) {
      setFormError('Please enter a valid, non-negative product price.');
      return;
    }
    const stockQuantity = draft.stockQuantity === '' ? null : Number(draft.stockQuantity);
    if (stockQuantity !== null && (!Number.isInteger(stockQuantity) || stockQuantity < 0)) {
      setFormError('Stock quantity must be a non-negative whole number.');
      return;
    }
    const originalPrice = draft.originalPrice === '' ? undefined : Number(draft.originalPrice);
    if (originalPrice !== undefined && (!Number.isFinite(originalPrice) || originalPrice < 0)) {
      setFormError('Compare-at price must be a valid, non-negative amount.');
      return;
    }
    const enteredImageUrl = String(draft.imageUrl || '').trim();
    const isPublicAssetPath = enteredImageUrl.startsWith('/') && !enteredImageUrl.startsWith('//');
    if (enteredImageUrl && !isPublicAssetPath && !/^https?:\/\/\S+$/i.test(enteredImageUrl)) {
      setFormError('Use a public http(s) image URL or choose a bundled photo.');
      return;
    }
    setFormError('');
    const imageUrls = [...new Set([
      enteredImageUrl,
      ...selectedImages
    ].filter(Boolean))];
    const price = parsedPrice;
    const payload = {
      ...draft,
      id: draft.id || slugify(draft.name),
      name: draft.name.trim(),
      category: draft.category.trim(),
      price,
      originalPrice,
      imageUrl: imageUrls[0] || '',
      imageUrls,
      stockQuantity,
      inStock: stockQuantity === null ? draft.inStock !== false : stockQuantity > 0,
      isActive: Boolean(draft.isActive),
      gemstoneWeight: draft.gemstoneWeight.trim(),
      labCertificateUrl: draft.labCertificateUrl.trim()
    };
    const saved = await onSave({
      id: payload.id,
      name: payload.name,
      category: payload.category || 'Uncategorized',
      price,
      stock_quantity: stockQuantity,
      image_url: payload.imageUrl || null,
      gemstone_weight: payload.gemstoneWeight || null,
      lab_certificate_url: payload.labCertificateUrl || null,
      is_active: payload.isActive,
      sort_order: records.find(item => item.id === payload.id)?.sort_order ?? records.length,
      payload
    });
    if (saved) {
      setSelectedId(payload.id);
      setDraftOverride(null);
    }
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(18rem,0.7fr)_minmax(0,1.5fr)]">
      <Panel title="सामग्री व रत्न / Store stock" subtitle="Update product prices, stock and visibility. Zero stock shows as out of stock." icon={Package} action={<button type="button" onClick={startNew} className={PRIMARY_BUTTON}><Plus className="h-4 w-4" /> Add item</button>}>
        {!visibleRecords.length ? (
          <EmptyState icon={ShoppingBag} title={query ? 'कोई मिलान नहीं / No match' : 'दुकान खाली है / Add your first item'} description="Products added here will be published to the public store." action={!query ? <button type="button" onClick={startNew} className={PRIMARY_BUTTON}>+ Add Samagri</button> : null} />
        ) : (
          <div className="space-y-2">
            {visibleRecords.map(record => (
              <button type="button" key={record.id} onClick={() => { setSelectedId(record.id); setDraftOverride(null); setFormError(''); scrollToEditor(editorRef); }} className={`flex min-h-16 w-full items-center gap-3 rounded-xl border p-3 text-left transition hover:-translate-y-0.5 hover:shadow-md ${(selectedRecord?.id === record.id && selectedId === record.id) ? 'border-[#F57C00]/60 bg-[#F57C00]/10' : 'border-[#E4D4B8] bg-[#FBF3E5] hover:bg-[#F5E9D1]'}`}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F57C00]/10 text-[#7A1E2D]"><Package className="h-4 w-4" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-bold text-[#3D1F2C]">{record.name}</span>
                  <span className="mt-1 block truncate text-[10px] text-[#765D64]">{record.category} · {record.stock_quantity === null ? 'Stock not tracked' : `${record.stock_quantity} in stock`}</span>
                </span>
                {record.is_active ? <Eye className="h-4 w-4 text-[#22C55E]" /> : <EyeOff className="h-4 w-4 text-[#EF4444]" />}
              </button>
            ))}
          </div>
        )}
      </Panel>

      <Panel key={selectedId || 'product-editor'} panelRef={editorRef} className="admin-editor-panel scroll-mt-24" title={draft && records.some(item => item.id === draft.id) ? 'सामग्री संपादित करें / Edit item' : 'नया उत्पाद / New product'} subtitle="Set a clear price and stock count; leave stock blank if inventory is not tracked." icon={Pencil} action={<div className="flex flex-wrap gap-2"><button type="button" onClick={fillSample} className={SECONDARY_BUTTON}><FilePlus2 className="h-4 w-4" /> नमूना भरें / Fill sample</button>{onDelete && draft?.id && records.some(item => item.id === draft.id) && <button type="button" onClick={() => onDelete(selectedRecord)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#EF4444]/30 px-3 text-xs font-bold text-[#B42318] hover:bg-[#EF4444]/10"><Trash2 className="h-4 w-4" /> Delete</button>}</div>}>
        {!draft ? (
          <EmptyState icon={Package} title="Select or add a product" description="The product editor will appear here." />
        ) : (
          <form onSubmit={submit} className="space-y-5">
            {formError && <p role="alert" className="rounded-xl border border-[#EF4444]/35 bg-[#FCE8E6] px-3 py-2 text-xs font-semibold text-[#B42318]">{formError}</p>}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="उत्पाद का नाम / Product name"><input required value={draft.name} onChange={event => update('name', event.target.value)} className={INPUT_CLASS} placeholder="Puja Samagri Kit" /></Field>
              <Field label="हिन्दी नाम / Hindi name"><input value={draft.nameHindi} onChange={event => update('nameHindi', event.target.value)} className={INPUT_CLASS} /></Field>
              <Field label="श्रेणी / Category"><input required list="store-category-options" value={draft.category} onChange={event => update('category', event.target.value)} className={INPUT_CLASS} placeholder="Puja Samagri or Gemstone" /><datalist id="store-category-options"><option value="Puja Samagri" /><option value="Gemstone" /><option value="Herbal Kumkum & Chandan" /><option value="Puja Kits" /></datalist></Field>
              <Field label="कीमत / Price (₹)" helper={draft.contactOnly ? 'Contact-only items can keep the price blank.' : ''}><input type="number" min="0" step="1" disabled={draft.contactOnly} value={draft.price} onChange={event => update('price', event.target.value)} className={INPUT_CLASS} placeholder="1499" /></Field>
              <Field label="स्टॉक संख्या / Stock quantity" helper="Leave blank to show stock as not tracked."><input type="number" min="0" step="1" value={draft.stockQuantity} onChange={event => update('stockQuantity', event.target.value)} className={INPUT_CLASS} placeholder="e.g. 12" /></Field>
              <Field label="पुरानी कीमत / Compare-at price (₹)"><input type="number" min="0" value={draft.originalPrice || ''} onChange={event => update('originalPrice', event.target.value)} className={INPUT_CLASS} placeholder="Optional" /></Field>
              <Field label="चित्र लिंक / Image URL"><input type="text" value={draft.imageUrl} onChange={event => update('imageUrl', event.target.value)} className={INPUT_CLASS} placeholder="https://… or /product-images/…" /></Field>
              <Field label="Badge / छोटा टैग"><input value={draft.tag || ''} onChange={event => update('tag', event.target.value)} className={INPUT_CLASS} placeholder="Featured" /></Field>
            </div>
            <section className="rounded-2xl border border-[#E4D4B8] bg-[#FBF3E5] p-4" aria-label="Product photo gallery">
              <div className="mb-3">
                <h3 className="text-sm font-bold text-[#3D1F2C]">उत्पाद की तस्वीरें / Product photos</h3>
                <p className="mt-1 text-[10px] leading-4 text-[#765D64]">Choose one or more bundled photos, or paste a public image URL above. Selected photos appear in the storefront.</p>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {photoOptions.map(imageUrl => {
                  const selected = selectedImages.includes(imageUrl);
                  const label = imageUrl.split('/').pop().replace(/\.jpeg$/i, '').replace(/-/g, ' ');
                  return (
                    <button
                      type="button"
                      key={imageUrl}
                      aria-pressed={selected}
                      onClick={() => update('imageUrls', selected ? selectedImages.filter(image => image !== imageUrl) : [...selectedImages, imageUrl])}
                      className={`group overflow-hidden rounded-xl border text-left transition hover:-translate-y-0.5 hover:shadow-md ${selected ? 'border-[#F57C00] ring-2 ring-[#F57C00]/30' : 'border-[#E4D4B8]'}`}
                    >
                      <img src={imageUrl} alt={label} loading="lazy" decoding="async" className="h-24 w-full bg-white object-contain p-2 transition-transform duration-300 group-hover:scale-105" />
                      <span className="block truncate px-2 py-1.5 text-[9px] font-semibold capitalize text-[#765D64]">{label}</span>
                    </button>
                  );
                })}
              </div>
              {selectedImages.length > 0 && (
                <div className="mt-4 border-t border-[#E4D4B8] pt-3">
                  <p className="mb-2 text-[10px] font-semibold text-[#166534]">{selectedImages.length} photo{selectedImages.length === 1 ? '' : 's'} selected</p>
                  <div className="flex flex-wrap gap-2">
                    {selectedImages.map(imageUrl => (
                      <button
                        type="button"
                        key={imageUrl}
                        onClick={() => update('imageUrls', selectedImages.filter(image => image !== imageUrl))}
                        className="group relative h-16 w-16 overflow-hidden rounded-lg border border-[#F57C00]/50 bg-white"
                        aria-label={`Remove photo ${imageUrl.split('/').pop()}`}
                      >
                        <img src={imageUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-contain p-1" />
                        <span className="absolute inset-0 hidden items-center justify-center bg-[#3D1F2C]/65 text-white group-hover:flex"><X className="h-4 w-4" /></span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>
            <Field label="विवरण / Product description"><textarea value={draft.desc || ''} onChange={event => update('desc', event.target.value)} className={TEXTAREA_CLASS} placeholder="Describe the item in simple language." /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex items-center justify-between gap-3 rounded-xl border border-[#E4D4B8] bg-[#FBF3E5] p-3">
                <span><span className="block text-xs font-bold text-[#7A1E2D]">वेबसाइट पर दिखाएँ / Active</span><span className="mt-1 block text-[10px] text-[#765D64]">Hide without deleting records.</span></span>
                <Toggle checked={Boolean(draft.isActive)} onChange={value => update('isActive', value)} label="Product active" />
              </label>
              <label className="flex items-center justify-between gap-3 rounded-xl border border-[#E4D4B8] bg-[#FBF3E5] p-3">
                <span><span className="block text-xs font-bold text-[#7A1E2D]">कीमत पूछें / Contact for price</span><span className="mt-1 block text-[10px] text-[#765D64]">For gemstones priced after consultation.</span></span>
                <Toggle checked={Boolean(draft.contactOnly)} onChange={value => update('contactOnly', value)} label="Contact for price" />
              </label>
            </div>
            {isGemstone && (
              <div className="rounded-2xl border border-[#F57C00]/30 bg-[#F57C00]/5 p-4">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#7A1E2D]"><Gem className="h-4 w-4" /> रत्न विवरण / Gemstone details</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="रत्न का वजन / Ratti or Carat"><input value={draft.gemstoneWeight || ''} onChange={event => update('gemstoneWeight', event.target.value)} className={INPUT_CLASS} placeholder="5.25 Ratti" /></Field>
                  <Field label="लैब प्रमाणपत्र लिंक / Lab certificate URL"><input type="url" value={draft.labCertificateUrl || ''} onChange={event => update('labCertificateUrl', event.target.value)} className={INPUT_CLASS} placeholder="https://…" /></Field>
                </div>
              </div>
            )}
            <div className="flex justify-end border-t border-[#E4D4B8] pt-4">
              <button type="submit" disabled={saving} className={PRIMARY_BUTTON}>{saving ? 'Saving…' : <><Save className="h-4 w-4" /> सेव करें / Save product</>}</button>
            </div>
          </form>
        )}
      </Panel>
    </div>
  );
}

function newLibraryDraft() {
  return {
    id: null,
    slug: '',
    title: '',
    category: 'aarti',
    deity: 'Maa Rajrajeshwari',
    languages: ['hi'],
    content_by_language: { hi: '' },
    summary: '',
    keywords: [],
    meaning_hindi: '',
    meaning_english: '',
    audio_url: '',
    is_popular: false,
    is_daily_shlok: false,
    is_published: false
  };
}

function libraryDraftFromEntry(entry) {
  return {
    ...entry,
    content_by_language: entry.content_by_language || {},
    languages: entry.languages || ['hi']
  };
}

export function LibraryPanel({ entries, search, saving, onSave, onDelete, onTogglePopular, onSetDailyShlok }) {
  const [selectedId, setSelectedId] = useState(entries[0]?.id || '');
  const [draftOverride, setDraftOverride] = useState(null);
  const [languageOverride, setLanguageOverride] = useState(null);
  const [formError, setFormError] = useState('');
  const editorRef = useRef(null);
  const textRef = useRef(null);
  const query = search.trim().toLowerCase();
  const visibleEntries = entries.filter(entry => !query || [entry.title, entry.deity, entry.slug, entry.category].some(value => String(value || '').toLowerCase().includes(query)));
  const selectedEntry = selectedId === '__new__' ? null : (entries.find(item => item.id === selectedId) || entries[0] || null);
  const draft = draftOverride || (selectedEntry ? libraryDraftFromEntry(selectedEntry) : newLibraryDraft());
  const language = languageOverride || draft.languages?.[0] || 'hi';
  const body = draft.content_by_language?.[language] || '';

  const update = (key, value) => {
    setFormError('');
    setDraftOverride(current => ({ ...(current || draft), [key]: value }));
  };
  const setBody = (value) => {
    setFormError('');
    setDraftOverride(current => {
      const base = current || draft;
      return {
        ...base,
        languages: [...new Set([...(base.languages || []), language])],
        content_by_language: { ...(base.content_by_language || {}), [language]: value }
      };
    });
  };
  const insertSymbol = (symbol) => {
    const element = textRef.current;
    if (!element) {
      setBody(`${body}${symbol}`);
      return;
    }
    const start = element.selectionStart;
    const end = element.selectionEnd;
    const nextBody = `${body.slice(0, start)}${symbol}${body.slice(end)}`;
    setBody(nextBody);
    requestAnimationFrame(() => {
      element.focus();
      element.setSelectionRange(start + symbol.length, start + symbol.length);
    });
  };
  const startNew = () => {
    setSelectedId('__new__');
    setDraftOverride(newLibraryDraft());
    setLanguageOverride('hi');
    setFormError('');
    scrollToEditor(editorRef);
  };
  const fillSample = () => {
    setFormError('');
    setDraftOverride(current => {
      const base = current || draft;
      return {
        ...base,
        title: 'माँ राजराजेश्वरी की सरल पूजा-विधि',
        slug: 'maa-rajrajeshwari-saral-puja-vidhi',
        category: 'puja_vidhi',
        deity: 'Maa Rajrajeshwari',
        languages: [...new Set([...(base.languages || []), language])],
        content_by_language: {
          ...(base.content_by_language || {}),
          [language]: 'ॐ श्रीमात्रे नमः॥\nस्वच्छ स्थान पर दीपक जलाएँ और श्रद्धापूर्वक माँ का स्मरण करें॥'
        },
        summary: 'घर पर श्रद्धापूर्वक की जाने वाली सरल पूजा-विधि।',
        meaning_hindi: 'स्वच्छता, श्रद्धा और कृतज्ञता के साथ पूजा करें।',
        is_published: false
      };
    });
  };
  const submit = async (event) => {
    event.preventDefault();
    if (!draft.title.trim()) {
      setFormError('Please enter a title for this devotional text.');
      return;
    }
    if (!body.trim()) {
      setFormError('Please enter the devotional text before saving.');
      return;
    }
    setFormError('');
    const slug = draft.slug.trim() || slugify(draft.title);
    const saved = await onSave({
      ...draft,
      id: draft.id || undefined,
      slug,
      title: draft.title.trim(),
      category: draft.category,
      deity: draft.deity.trim(),
      languages: [...new Set([...(draft.languages || []), language])],
      content_by_language: { ...(draft.content_by_language || {}), [language]: body },
      summary: draft.summary.trim(),
      keywords: Array.isArray(draft.keywords) ? draft.keywords : [],
      audio_url: draft.audio_url.trim() || null,
      updated_at: new Date().toISOString()
    });
    if (saved && typeof saved === 'object') {
      setSelectedId(saved.id);
      setDraftOverride(null);
      setLanguageOverride(saved.languages?.[0] || language);
    }
  };

  return (
    <div className="grid gap-5 2xl:grid-cols-[minmax(15rem,0.62fr)_minmax(0,1.7fr)_minmax(16rem,0.78fr)]">
      <Panel title="पाठ सूची / Text library" subtitle="Manage published devotional texts." icon={BookOpen} action={<button type="button" onClick={startNew} className={PRIMARY_BUTTON}><Plus className="h-4 w-4" /> Add text</button>}>
        {!visibleEntries.length ? (
          <EmptyState icon={BookOpen} title={query ? 'कोई मिलान नहीं / No match' : 'लाइब्रेरी खाली है / Add a text'} description="Create an Aarti, Stotra, Mantra or Puja Vidhi entry." action={!query ? <button type="button" onClick={startNew} className={PRIMARY_BUTTON}>+ Add Stotra / Aarti</button> : null} />
        ) : (
          <div className="max-h-[70vh] space-y-2 overflow-y-auto pr-1">
            {visibleEntries.map(entry => (
              <article key={entry.id} className={`rounded-xl border p-3 transition hover:-translate-y-0.5 hover:shadow-md ${selectedEntry?.id === entry.id ? 'border-[#F57C00]/60 bg-[#F57C00]/10' : 'border-[#E4D4B8] bg-[#FBF3E5]'}`}>
                <button type="button" onClick={() => { setSelectedId(entry.id); setDraftOverride(null); setLanguageOverride(entry.languages?.[0] || 'hi'); setFormError(''); scrollToEditor(editorRef); }} className="w-full text-left">
                  <span className="block truncate text-xs font-bold text-[#3D1F2C]">{entry.title}</span>
                  <span className="mt-1 block text-[10px] text-[#765D64]">{entry.category} · {entry.deity} · {entry.is_published ? 'Published' : 'Draft'}</span>
                </button>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" onClick={() => onTogglePopular(entry, !entry.is_popular)} className={`rounded-lg px-2 py-1 text-[9px] font-bold ${entry.is_popular ? 'bg-[#F57C00]/15 text-[#7A1E2D]' : 'bg-[#F5E9D1] text-[#765D64]'}`}>Popular {entry.is_popular ? '✓' : ''}</button>
                  {entry.category === 'shlok' && <button type="button" onClick={() => onSetDailyShlok(entry, !entry.is_daily_shlok)} className={`rounded-lg px-2 py-1 text-[9px] font-bold ${entry.is_daily_shlok ? 'bg-[#22C55E]/15 text-[#166534]' : 'bg-[#F5E9D1] text-[#765D64]'}`}>{entry.is_daily_shlok ? 'Daily Shlok ✓' : 'Set daily'}</button>}
                </div>
              </article>
            ))}
          </div>
        )}
      </Panel>

      <Panel key={selectedId || 'new-library-text'} panelRef={editorRef} className="admin-editor-panel scroll-mt-24" title={draft.id ? 'पाठ संपादित करें / Edit devotional text' : 'नया पाठ / Create devotional text'} subtitle="Your preview updates while you type." icon={Pencil} action={<div className="flex flex-wrap gap-2"><button type="button" onClick={fillSample} className={SECONDARY_BUTTON}><FilePlus2 className="h-4 w-4" /> Sample</button>{draft.id && <button type="button" onClick={() => onDelete(draft)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#EF4444]/30 px-3 text-xs font-bold text-[#B42318] hover:bg-[#EF4444]/10"><Trash2 className="h-4 w-4" /> Delete</button>}</div>}>
        <form onSubmit={submit} className="space-y-4">
          {formError && <p role="alert" className="rounded-xl border border-[#EF4444]/35 bg-[#FCE8E6] px-3 py-2 text-xs font-semibold text-[#B42318]">{formError}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="शीर्षक / Title"><input required value={draft.title} onChange={event => update('title', event.target.value)} className={INPUT_CLASS} /></Field>
            <Field label="Slug / लिंक नाम"><input value={draft.slug || ''} onChange={event => update('slug', event.target.value)} className={INPUT_CLASS} placeholder="Automatically created from title" /></Field>
            <Field label="श्रेणी / Category"><select value={draft.category} onChange={event => update('category', event.target.value)} className={INPUT_CLASS}>{LIBRARY_CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
            <Field label="देवता / Deity"><select value={draft.deity} onChange={event => update('deity', event.target.value)} className={INPUT_CLASS}>{['All', 'Maa Rajrajeshwari', 'Shiv', 'Hanuman', 'Ganesh', 'Vishnu', 'Durga'].map(item => <option key={item} value={item}>{item}</option>)}</select></Field>
            <Field label="भाषा / Language"><select value={language} onChange={event => setLanguageOverride(event.target.value)} className={INPUT_CLASS}>{LANGUAGES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
            <Field label="Audio URL (optional)"><input type="url" value={draft.audio_url || ''} onChange={event => update('audio_url', event.target.value)} className={INPUT_CLASS} placeholder="https://…" /></Field>
          </div>
          <Field label="पाठ / Devotional text">
            <div className="mb-2 flex gap-2">
              <button type="button" onClick={() => insertSymbol('ॐ')} className={SECONDARY_BUTTON}>ॐ जोड़ें / Insert Om</button>
              <button type="button" onClick={() => insertSymbol('॥')} className={SECONDARY_BUTTON}>॥ जोड़ें / Insert danda</button>
            </div>
            <textarea ref={textRef} required value={body} onChange={event => setBody(event.target.value)} className={`${TEXTAREA_CLASS} min-h-48 font-serif text-base leading-8`} placeholder="यहाँ पाठ लिखें… / Type or paste the devotional text here." />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="भावार्थ / Simple meaning"><textarea value={draft.meaning_hindi || draft.meaning_english || ''} onChange={event => update('meaning_hindi', event.target.value)} className={`${TEXTAREA_CLASS} min-h-24`} placeholder="Explain the meaning in simple words." /></Field>
            <Field label="संक्षिप्त परिचय / Short description"><textarea value={draft.summary || ''} onChange={event => update('summary', event.target.value)} className={`${TEXTAREA_CLASS} min-h-24`} /></Field>
          </div>
          <div className="flex flex-wrap gap-4 border-t border-[#E4D4B8] pt-3">
            {[
              ['is_published', 'वेबसाइट पर प्रकाशित / Published'],
              ['is_popular', 'Popular में दिखाएँ / Mark popular']
            ].map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-[10px] font-semibold text-[#6D5960]">
                <Toggle checked={Boolean(draft[key])} onChange={value => update(key, value)} label={label} />
                {label}
              </label>
            ))}
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={saving} className={PRIMARY_BUTTON}>{saving ? 'Saving…' : <><Save className="h-4 w-4" /> सेव / Save text</>}</button>
          </div>
        </form>
      </Panel>

      <Panel title="पाठ पूर्वावलोकन / Reader preview" subtitle="Mobile-style preview for devotees." icon={Eye}>
        <div className="mx-auto max-w-[19rem] rounded-[2rem] border-[5px] border-[#E4D4B8] bg-[#F5EBDD] p-3 text-[#271A15] shadow-xl">
          <div className="rounded-[1.4rem] bg-[#FFFDF9] px-4 py-5">
            <div className="text-[9px] font-bold uppercase tracking-[0.15em] text-[#7A1E2D]">{draft.deity || 'Devotional library'} · {draft.category}</div>
            <h3 className="mt-3 font-serif text-lg font-bold leading-snug">{draft.title || 'आपका शीर्षक यहाँ दिखेगा'}</h3>
            <div className="mt-3 h-px bg-[#EADBC8]" />
            <p className="mt-4 whitespace-pre-wrap font-serif text-sm leading-8">{body || 'आपका पाठ यहाँ दिखाई देगा।'}</p>
            {(draft.meaning_hindi || draft.meaning_english) && (
              <div className="mt-4 rounded-xl bg-[#FAF3E6] p-3">
                <p className="text-[9px] font-bold uppercase tracking-wider text-[#7A1E2D]">भावार्थ</p>
                <p className="mt-1 text-xs leading-5">{draft.meaning_hindi || draft.meaning_english}</p>
              </div>
            )}
          </div>
        </div>
      </Panel>
    </div>
  );
}

function emptyNoticeDraft() {
  return { title: '', body: '', priority: 'normal', show_on_homepage: false, is_active: true };
}

export function ReviewsPanel({ reviews, search, saving, onToggleApprove, onDelete }) {
  const [filter, setFilter] = useState('all');
  const query = search.trim().toLowerCase();
  const visibleReviews = reviews.filter(review => {
    const matchesStatus = filter === 'all'
      || (filter === 'pending' ? !review.is_approved : review.is_approved);
    const matchesQuery = !query || [
      review.reviewer_name, review.city, review.puja_name, review.comment
    ].some(val => String(val || '').toLowerCase().includes(query));
    return matchesStatus && matchesQuery;
  });

  return (
    <Panel
      title="यजमान समीक्षाएँ / Devotee Reviews"
      subtitle="Approve submitted ratings before they appear on the public website. Only admins can publish or remove reviews."
      icon={Star}
      action={<span className="rounded-full border border-[#E4D4B8] bg-[#F5E9D1] px-3 py-1.5 text-[10px] font-bold text-[#7A1E2D]">{visibleReviews.length} reviews</span>}
    >
      <div className="mb-4 flex flex-wrap gap-2">
        {[
          ['all', `All (${reviews.length})`],
          ['pending', `Pending Approval (${reviews.filter(r => !r.is_approved).length})`],
          ['approved', `Published (${reviews.filter(r => r.is_approved).length})`]
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`min-h-9 rounded-full border px-3 text-[10px] font-bold transition ${filter === id ? 'border-[#F57C00] bg-[#F57C00]/15 text-[#7A1E2D]' : 'border-[#E4D4B8] text-[#765D64] hover:bg-[#F5E9D1]'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {!visibleReviews.length ? (
        <EmptyState icon={Star} title="कोई समीक्षा नहीं / No reviews found" description="Submitted devotee reviews will appear here for approval." />
      ) : (
        <div className="space-y-3">
          {visibleReviews.map(review => (
            <article key={review.id} className="rounded-2xl border border-[#E4D4B8] bg-[#FBF3E5] p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map(star => (
                        <Star key={star} className={`h-3.5 w-3.5 ${star <= review.rating ? 'fill-[#F57C00] text-[#F57C00]' : 'text-[#D8C6A7]'}`} />
                      ))}
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${review.is_approved ? 'bg-[#22C55E]/15 text-[#166534]' : 'bg-[#EF4444]/10 text-[#B42318]'}`}>
                      {review.is_approved ? 'Published' : 'Pending Approval'}
                    </span>
                    {review.library_slug && (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                        Library: {review.library_slug === '__library_section__' ? 'Main Library' : review.library_slug}
                      </span>
                    )}
                    {review.is_verified && (
                      <span className="rounded-full bg-[#F57C00]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#7A1E2D]">
                        Verified Booking
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-[#3D1F2C]">{review.reviewer_name} {review.city ? `· ${review.city}` : ''}</h3>
                  {review.puja_name && <p className="text-[11px] font-semibold text-[#7A1E2D]">{review.puja_name}</p>}
                  <p className="text-xs leading-6 text-[#6D5960]">{review.comment}</p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => onToggleApprove(review, !review.is_approved)}
                    className={review.is_approved ? SECONDARY_BUTTON : 'inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#166534] px-3 text-xs font-bold text-[#DCFCE7] hover:bg-[#15803D]'}
                  >
                    {review.is_approved ? <><EyeOff className="h-4 w-4" /> Hide</> : <><Check className="h-4 w-4" /> Approve</>}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => onDelete(review)}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#EF4444]/30 px-3 text-xs font-bold text-[#B42318] hover:bg-[#EF4444]/10"
                  >
                    <Trash2 className="h-4 w-4" /> Delete
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </Panel>
  );
}

export function SiteUpdatesPanel({ settings, instructions, saving, onSaveSetting, onSaveInstruction, onDeleteInstruction, onUpdateInstruction }) {
  const tickerValue = typeof settings.announcement_ticker === 'string'
    ? settings.announcement_ticker
    : '॥ जय गौ माता • जय गोपाल • जय महामायी ॥';
  const panchangValue = settings.daily_panchang && typeof settings.daily_panchang === 'object'
    ? settings.daily_panchang
    : {};
  const upiValue = settings.upi_payment && typeof settings.upi_payment === 'object'
    ? settings.upi_payment
    : {};
  const savedKundaliPricing = normalizeKundaliPricing(settings.kundali_pricing);
  const defaultPanchang = {
    date: panchangValue.date || todayInIndia(),
    tithi: panchangValue.tithi || '',
    nakshatra: panchangValue.nakshatra || '',
    rahukaal: panchangValue.rahukaal || '',
    abhijitMuhurat: panchangValue.abhijitMuhurat || ''
  };
  const [tickerOverride, setTickerOverride] = useState(null);
  const [panchangOverride, setPanchangOverride] = useState(null);
  const [upiOverride, setUpiOverride] = useState(null);
  const [kundaliPricingOverride, setKundaliPricingOverride] = useState(null);
  const [kundaliError, setKundaliError] = useState('');
  const ticker = tickerOverride ?? tickerValue;
  const panchang = panchangOverride ?? defaultPanchang;
  const upi = upiOverride ?? {
    upiId: upiValue.upiId || '',
    payeeName: upiValue.payeeName || 'Maa Rajrajeshwari Puja'
  };
  const kundaliPricing = kundaliPricingOverride ?? savedKundaliPricing;
  const [noticeDraft, setNoticeDraft] = useState(null);
  const [editingNoticeId, setEditingNoticeId] = useState(null);
  const [noticeError, setNoticeError] = useState('');

  const updateKundaliField = (key, value) => {
    setKundaliError('');
    setKundaliPricingOverride(current => ({ ...(current || kundaliPricing), [key]: value }));
  };

  const saveKundaliPricing = async () => {
    const instantNum = Math.round(Number(kundaliPricing.instantPrice));
    const basicNum = Math.round(Number(kundaliPricing.basicPrice));
    const detailedNum = Math.round(Number(kundaliPricing.detailedPrice));
    if (!Number.isFinite(instantNum) || instantNum < 1 || !Number.isFinite(basicNum) || basicNum < 1 || !Number.isFinite(detailedNum) || detailedNum < 1) {
      setKundaliError('कृपया तीनों कुंडली पैकेज के लिए मान्य शुल्क (कम से कम ₹1) दर्ज करें। / Please enter valid prices (at least ₹1) for all three Kundali plans.');
      return;
    }
    setKundaliError('');
    const cleanPayload = normalizeKundaliPricing({
      ...kundaliPricing,
      instantPrice: instantNum,
      basicPrice: basicNum,
      detailedPrice: detailedNum
    });
    const ok = await onSaveSetting('kundali_pricing', cleanPayload);
    if (ok) setKundaliPricingOverride(null);
  };

  const savePanchang = async () => {
    if (!panchang.date || !panchang.tithi.trim() || !panchang.nakshatra.trim()) return;
    const saved = await onSaveSetting('daily_panchang', panchang);
    if (saved) setPanchangOverride(null);
  };
  const startEditNotice = (notice) => {
    setNoticeDraft({ ...notice });
    setEditingNoticeId(notice.id);
    setNoticeError('');
  };
  const startNewNotice = () => {
    setNoticeDraft(emptyNoticeDraft());
    setEditingNoticeId(null);
    setNoticeError('');
  };
  const saveNotice = (event) => {
    event.preventDefault();
    if (!noticeDraft.title.trim() || !noticeDraft.body.trim()) {
      setNoticeError('शीर्षक और निर्देश दोनों भरें / Please enter both a title and instructions.');
      return;
    }
    setNoticeError('');
    onSaveInstruction({ ...noticeDraft, ...(editingNoticeId ? { id: editingNoticeId } : {}) });
  };
  const fillSampleNotice = () => {
    setNoticeDraft(current => ({
      ...(current || emptyNoticeDraft()),
      title: 'पूजा से पहले आवश्यक निर्देश',
      body: 'कृपया पूजा-स्थान स्वच्छ रखें और पुष्प, दीपक तथा जल की व्यवस्था पहले से कर लें। अंतिम सामग्री और दक्षिणा पंडित जी से पुष्टि करें।',
      priority: 'important',
      show_on_homepage: true,
      is_active: true
    }));
  };

  return (
    <div className="space-y-5">
      <Panel
        title="कुंडली शुल्क एवं पैकेज / Kundali Pricing & Packages"
        subtitle="Edit prices, titles, and delivery notes shown in the Homepage Kundali Calculator and Packages. Changes update Supabase live."
        icon={Compass}
        action={(
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              setKundaliError('');
              setKundaliPricingOverride({ ...DEFAULT_KUNDALI_PRICING });
            }}
            className={SECONDARY_BUTTON}
          >
            Reset Defaults (₹101 / ₹2,100 / ₹4,100)
          </button>
        )}
      >
        {kundaliError && <p role="alert" className="mb-4 rounded-xl border border-[#EF4444]/35 bg-[#FCE8E6] px-3 py-2 text-xs font-semibold text-[#B42318]">{kundaliError}</p>}
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-[#E4D4B8] bg-[#FBF3E5] p-4 space-y-3">
            <p className="text-xs font-extrabold text-[#7A1E2D]">1. Instant Kundali (6-Hr WA + Preview)</p>
            <Field label="शुल्क (₹) / Fee (INR)">
              <input type="number" min="1" step="1" value={kundaliPricing.instantPrice} onChange={event => updateKundaliField('instantPrice', event.target.value)} className={INPUT_CLASS} />
            </Field>
            <Field label="शीर्षक / Option Title">
              <input value={kundaliPricing.instantTitle} onChange={event => updateKundaliField('instantTitle', event.target.value)} className={INPUT_CLASS} />
            </Field>
            <Field label="विवरण / Delivery Description">
              <textarea value={kundaliPricing.instantDeliveryNote} onChange={event => updateKundaliField('instantDeliveryNote', event.target.value)} className={`${TEXTAREA_CLASS} min-h-20`} />
            </Field>
          </div>

          <div className="rounded-2xl border border-[#E4D4B8] bg-[#FBF3E5] p-4 space-y-3">
            <p className="text-xs font-extrabold text-[#7A1E2D]">2. Basic Kundali (Min 7 Days · Not AI)</p>
            <Field label="शुल्क (₹) / Fee (INR)">
              <input type="number" min="1" step="1" value={kundaliPricing.basicPrice} onChange={event => updateKundaliField('basicPrice', event.target.value)} className={INPUT_CLASS} />
            </Field>
            <Field label="शीर्षक / Option Title">
              <input value={kundaliPricing.basicTitle} onChange={event => updateKundaliField('basicTitle', event.target.value)} className={INPUT_CLASS} />
            </Field>
            <Field label="विवरण / Delivery Description">
              <textarea value={kundaliPricing.basicDeliveryNote} onChange={event => updateKundaliField('basicDeliveryNote', event.target.value)} className={`${TEXTAREA_CLASS} min-h-20`} />
            </Field>
          </div>

          <div className="rounded-2xl border border-[#E4D4B8] bg-[#FBF3E5] p-4 space-y-3">
            <p className="text-xs font-extrabold text-[#7A1E2D]">3. Detailed Kundali (Min 7 Days · Remedies)</p>
            <Field label="शुल्क (₹) / Fee (INR)">
              <input type="number" min="1" step="1" value={kundaliPricing.detailedPrice} onChange={event => updateKundaliField('detailedPrice', event.target.value)} className={INPUT_CLASS} />
            </Field>
            <Field label="शीर्षक / Option Title">
              <input value={kundaliPricing.detailedTitle} onChange={event => updateKundaliField('detailedTitle', event.target.value)} className={INPUT_CLASS} />
            </Field>
            <Field label="विवरण / Delivery Description">
              <textarea value={kundaliPricing.detailedDeliveryNote} onChange={event => updateKundaliField('detailedDeliveryNote', event.target.value)} className={`${TEXTAREA_CLASS} min-h-20`} />
            </Field>
          </div>
        </div>
        <div className="mt-4 flex justify-end">
          <button type="button" disabled={saving} onClick={saveKundaliPricing} className={PRIMARY_BUTTON}>
            <Save className="h-4 w-4" /> कुंडली शुल्क सेव करें / Save Kundali Pricing
          </button>
        </div>
      </Panel>

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="ऊपर चलने वाली सूचना / Top ticker" subtitle="The saved message appears in the scrolling strip on the public homepage." icon={Megaphone}>
          <Field label="Ticker संदेश / Announcement">
            <textarea value={ticker} onChange={event => setTickerOverride(event.target.value)} className={`${TEXTAREA_CLASS} min-h-24`} placeholder="॥ जय गौ माता • जय गोपाल • जय महामायी ॥" />
          </Field>
          <div className="mt-3 rounded-xl border border-[#E4D4B8] bg-[#FBF3E5] p-3">
            <p className="text-[9px] font-bold uppercase tracking-widest text-[#765D64]">Live preview</p>
            <p className="mt-2 truncate text-sm font-bold text-[#7A1E2D]">{ticker || 'Ticker text will appear here.'}</p>
          </div>
          <div className="mt-4 flex justify-end"><button type="button" disabled={saving} onClick={async () => { const ok = await onSaveSetting('announcement_ticker', ticker.trim()); if (ok) setTickerOverride(null); }} className={PRIMARY_BUTTON}><Save className="h-4 w-4" /> सेव करें / Save ticker</button></div>
        </Panel>

        <Panel title="आज का पंचांग / Daily Panchang" subtitle="These values are shown on the homepage quick-access card." icon={CalendarDays}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="तारीख / Date"><input type="date" value={panchang.date} onChange={event => setPanchangOverride(current => ({ ...(current || panchang), date: event.target.value }))} className={INPUT_CLASS} /></Field>
            <Field label="तिथि / Tithi"><input value={panchang.tithi} onChange={event => setPanchangOverride(current => ({ ...(current || panchang), tithi: event.target.value }))} className={INPUT_CLASS} placeholder="शुक्ल पक्ष पंचमी" /></Field>
            <Field label="नक्षत्र / Nakshatra"><input value={panchang.nakshatra} onChange={event => setPanchangOverride(current => ({ ...(current || panchang), nakshatra: event.target.value }))} className={INPUT_CLASS} placeholder="रोहिणी" /></Field>
            <Field label="राहुकाल / Rahukaal"><input value={panchang.rahukaal} onChange={event => setPanchangOverride(current => ({ ...(current || panchang), rahukaal: event.target.value }))} className={INPUT_CLASS} placeholder="10:30 AM – 12:00 PM" /></Field>
            <Field label="अभिजित मुहूर्त / Abhijit Muhurat" className="sm:col-span-2"><input value={panchang.abhijitMuhurat} onChange={event => setPanchangOverride(current => ({ ...(current || panchang), abhijitMuhurat: event.target.value }))} className={INPUT_CLASS} placeholder="11:45 AM – 12:30 PM" /></Field>
          </div>
          <div className="mt-4 flex justify-end"><button type="button" disabled={saving || !panchang.tithi.trim() || !panchang.nakshatra.trim()} onClick={savePanchang} className={PRIMARY_BUTTON}><Save className="h-4 w-4" /> पंचांग सेव करें / Save Panchang</button></div>
        </Panel>
      </div>

      <Panel title="UPI भुगतान विवरण / Direct UPI Payment & Auto QR" subtitle="Save your official UPI ID here to automatically generate exact-amount UPI QR codes in Kundali (₹101 / ₹2,100 / ₹4,100) and Checkout." icon={CircleDollarSign}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="UPI ID (e.g. name@okaxis)"><input value={upi.upiId} onChange={event => setUpiOverride(current => ({ ...(current || upi), upiId: event.target.value }))} className={INPUT_CLASS} placeholder="yourname@upi" /></Field>
          <Field label="Payee Name / प्राप्तकर्ता"><input value={upi.payeeName} onChange={event => setUpiOverride(current => ({ ...(current || upi), payeeName: event.target.value }))} className={INPUT_CLASS} placeholder="Maa Rajrajeshwari Puja" /></Field>
        </div>
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={async () => {
              const ok = await onSaveSetting('upi_payment', {
                upiId: upi.upiId.trim(),
                payeeName: upi.payeeName.trim() || 'Maa Rajrajeshwari Puja'
              });
              if (ok) setUpiOverride(null);
            }}
            className={PRIMARY_BUTTON}
          >
            <Save className="h-4 w-4" /> UPI सेटिंग सेव करें / Save UPI
          </button>
        </div>
      </Panel>

      <div className="grid gap-5 xl:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.2fr)]">
        <Panel title="नई सूचना / Notice board" subtitle="Create festival announcements and pre-Pooja guidance." icon={AlertCircle} action={<button type="button" onClick={startNewNotice} className={SECONDARY_BUTTON}><Plus className="h-4 w-4" /> नया निर्देश / New</button>}>
          {!noticeDraft ? (
            <EmptyState icon={AlertCircle} title="नया निर्देश जोड़ें / Add an instruction" description="Give devotees clear festival news or a short checklist before their Pooja." action={<button type="button" onClick={startNewNotice} className={PRIMARY_BUTTON}>+ Post Important Notice</button>} />
          ) : (
            <form onSubmit={saveNotice} className="space-y-3">
              <Field label="शीर्षक / Notice title"><input required maxLength={160} value={noticeDraft.title} onChange={event => setNoticeDraft(current => ({ ...current, title: event.target.value }))} className={INPUT_CLASS} /></Field>
              <Field label="निर्देश / Notice details"><textarea required maxLength={4000} value={noticeDraft.body} onChange={event => setNoticeDraft(current => ({ ...current, body: event.target.value }))} className={TEXTAREA_CLASS} /></Field>
              {noticeError && <p role="alert" className="text-xs text-[#B42318]">{noticeError}</p>}
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="प्राथमिकता / Priority"><select value={noticeDraft.priority} onChange={event => setNoticeDraft(current => ({ ...current, priority: event.target.value }))} className={INPUT_CLASS}><option value="normal">Normal</option><option value="important">Important</option><option value="urgent">Urgent</option></select></Field>
                <div className="flex items-end gap-3 pb-2">
                  <Toggle checked={Boolean(noticeDraft.show_on_homepage)} onChange={value => setNoticeDraft(current => ({ ...current, show_on_homepage: value }))} label="Show on homepage" />
                  <span className="text-[10px] font-semibold text-[#6D5960]">होमपेज पर दिखाएँ</span>
                </div>
                <div className="flex items-center gap-3 sm:col-span-2">
                  <Toggle checked={Boolean(noticeDraft.is_active)} onChange={value => setNoticeDraft(current => ({ ...current, is_active: value }))} label="Notice active" />
                  <span className="text-[10px] font-semibold text-[#6D5960]">सूचना चालू / Active</span>
                </div>
              </div>
              <div className="flex flex-wrap justify-between gap-2 border-t border-[#E4D4B8] pt-3">
                <div className="flex gap-2">
                  <button type="button" onClick={fillSampleNotice} className={SECONDARY_BUTTON}><FilePlus2 className="h-4 w-4" /> Sample data</button>
                  <button type="button" onClick={() => { setNoticeDraft(null); setEditingNoticeId(null); }} className={SECONDARY_BUTTON}>बंद करें / Close</button>
                </div>
                <button type="submit" disabled={saving} className={PRIMARY_BUTTON}><Save className="h-4 w-4" /> {editingNoticeId ? 'Update notice' : 'Save notice'}</button>
              </div>
            </form>
          )}
        </Panel>

        <Panel title="प्रकाशित निर्देश / Saved notices" subtitle="Only active notices with “Show on homepage” are visible to visitors." icon={Eye}>
          {!instructions.length ? (
            <EmptyState icon={AlertCircle} title="अभी कोई सूचना नहीं / No notices yet" description="Use the form to publish a clear notice for devotees." />
          ) : (
            <div className="space-y-3">
              {instructions.map(item => (
                <article key={item.id} className="rounded-xl border border-[#E4D4B8] bg-[#FBF3E5] p-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-xs font-bold text-[#3D1F2C]">{item.title}</h3>
                        <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${item.priority === 'urgent' ? 'bg-[#EF4444]/15 text-[#B42318]' : item.priority === 'important' ? 'bg-[#F57C00]/15 text-[#7A1E2D]' : 'bg-[#F5E9D1] text-[#6D5960]'}`}>{item.priority}</span>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-[#6D5960]">{item.body}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => startEditNotice(item)} className="rounded-lg p-2 text-[#7A1E2D] hover:bg-[#F5E9D1]" aria-label="Edit notice"><Pencil className="h-4 w-4" /></button>
                      <button type="button" onClick={() => onDeleteInstruction(item)} className="rounded-lg p-2 text-[#B42318] hover:bg-[#EF4444]/10" aria-label="Delete notice"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-[#E4D4B8] pt-3">
                    <label className="flex items-center gap-2 text-[10px] text-[#765D64]"><Toggle checked={Boolean(item.show_on_homepage)} onChange={value => onUpdateInstruction(item, { show_on_homepage: value })} label="Show on homepage" /> Home page</label>
                    <label className="flex items-center gap-2 text-[10px] text-[#765D64]"><Toggle checked={Boolean(item.is_active)} onChange={value => onUpdateInstruction(item, { is_active: value })} label="Notice active" /> Active</label>
                  </div>
                </article>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
