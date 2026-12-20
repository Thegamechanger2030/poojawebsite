import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle, ArrowUpRight, BookOpen, CalendarDays, CheckCircle2, ChevronRight,
  CircleHelp, Compass, ExternalLink, Home, LoaderCircle, LogOut,
  Flame, Menu, Package, RefreshCw, Search, Settings2, ShieldCheck, Star, X
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useSiteContent } from '../context/SiteContentContext';
import { STORE_AND_GEMSTONES_ENABLED } from '../config/features';
import { getBookingPaymentBreakdown } from '../utils/bookingPayment';
import { downloadKundaliReport } from '../utils/kundaliReportDownload';
import {
  BookingsPanel, LibraryPanel, OverviewPanel, ProductsPanel,
  PoojaServicesPanel, ReviewsPanel, ServiceCatalogPanel, SiteUpdatesPanel
} from './admin/AdminPanels';

const NAV_ITEMS = [
  { id: 'overview', label: 'Dashboard', hindi: 'मुख्य पटल', icon: Home },
  { id: 'bookings', label: 'Pooja bookings', hindi: 'पूजा बुकिंग', icon: CalendarDays },
  { id: 'poojas', label: 'Pooja services', hindi: 'पूजा सेवाएँ', icon: Flame },
  { id: 'services', label: 'Main services', hindi: 'मुख्य सेवाएँ', icon: Compass },
  { id: 'library', label: 'Digital library', hindi: 'डिजिटल लाइब्रेरी', icon: BookOpen },
  { id: 'updates', label: 'Site & Kundali', hindi: 'कुंडली शुल्क व पंचांग', icon: Settings2 },
  { id: 'reviews', label: 'Reviews', hindi: 'यजमान समीक्षा', icon: Star },
  {
    id: 'store',
    label: STORE_AND_GEMSTONES_ENABLED ? 'Store & stock' : 'Store (Hidden)',
    hindi: STORE_AND_GEMSTONES_ENABLED ? 'सामग्री व रत्न' : 'सामग्री व रत्न (छुपा है)',
    icon: Package
  }
];

function serviceRecordFromContent(puja, index) {
  return {
    id: String(puja.id),
    name: puja.name || '',
    category: puja.category || 'Other',
    starting_price: Number(puja.startingPrice) || 0,
    duration: puja.duration || '',
    benefits: puja.details?.introduction || puja.benefits || '',
    samagri_included: Boolean(puja.samagriIncluded),
    pre_pooja_instructions: puja.prePoojaInstructions || '',
    is_active: puja.isActive !== false,
    sort_order: index,
    payload: puja
  };
}

function productRecordFromContent(product, index) {
  return {
    id: String(product.id),
    name: product.name || '',
    category: product.category || 'Uncategorized',
    price: product.price === undefined ? null : Number(product.price),
    stock_quantity: Number.isInteger(product.stockQuantity) ? product.stockQuantity : null,
    image_url: product.imageUrl || product.image || '',
    gemstone_weight: product.gemstoneWeight || product.ratti || '',
    lab_certificate_url: product.labCertificateUrl || '',
    is_active: product.isActive !== false,
    sort_order: index,
    payload: product
  };
}

function mergeCatalogRows(contentRecords, databaseRecords, mapper) {
  const merged = new Map(contentRecords.map((record, index) => {
    const mapped = mapper(record, index);
    return [mapped.id, mapped];
  }));
  databaseRecords.forEach(record => {
    const previous = merged.get(String(record.id));
    merged.set(String(record.id), {
      ...previous,
      ...record,
      payload: { ...(previous?.payload || {}), ...(record.payload || {}) }
    });
  });
  return [...merged.values()].sort((first, second) => first.sort_order - second.sort_order);
}

function Spinner({ className = 'h-5 w-5' }) {
  return <LoaderCircle className={`${className} animate-spin`} aria-hidden="true" />;
}

function AdminLogin({
  email,
  setEmail,
  password,
  setPassword,
  onSubmit,
  onResetPassword,
  resetSent,
  busy,
  error,
  configured
}) {
  const [forgotMode, setForgotMode] = useState(false);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FFF8EC] px-4 py-10 text-[#3D1F2C]">
      <section className="w-full max-w-md rounded-[2rem] border border-[#E4D4B8] bg-[#FFFCF5] p-6 shadow-2xl shadow-black/30 sm:p-9">
        <div className="mb-7 flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F57C00]/50 bg-[#F5E9D1] text-[#7A1E2D]">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#7A1E2D]">Maa Rajrajeshwari Pooja</p>
            <h1 className="mt-1 text-2xl font-bold">{forgotMode ? 'Reset admin password' : 'Admin sign in'}</h1>
          </div>
        </div>
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-[#A83200]">
          Admin: Acharya Ankit Mishra (आचार्य अंकित मिश्रा)
        </p>
        <p className="mb-6 text-sm leading-6 text-[#6D5960]">
          अधिकृत व्यवस्थापक / Authorized sole administrator login
        </p>
        {!configured && (
          <div role="alert" className="mb-5 flex gap-3 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-sm text-[#B42318]">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <span>Supabase keys are missing. Add the project URL and public anon key to the app environment.</span>
          </div>
        )}
        {error && (
          <div role="alert" className="mb-5 flex gap-3 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-sm text-[#B42318]">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {resetSent && (
          <div role="status" className="mb-5 flex gap-3 rounded-xl border border-[#22C55E]/40 bg-[#E8F5EA] p-3 text-sm text-[#166534]">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <span>{resetSent}</span>
          </div>
        )}
        {forgotMode ? (
          <form onSubmit={onResetPassword} className="space-y-4">
            <label className="block text-sm font-semibold text-[#7A1E2D]">
              ईमेल / Admin Email
              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={event => setEmail(event.target.value)}
                className="mt-2 w-full rounded-xl border border-[#E4D4B8] bg-[#F5E9D1] px-4 py-3 text-[#3D1F2C] outline-none transition placeholder:text-[#90777D] focus:border-[#F57C00] focus:ring-2 focus:ring-[#F57C00]/25"
              />
            </label>
            <button
              type="submit"
              disabled={busy || !configured}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#F57C00] px-4 py-3 font-bold text-[#3D1F2C] transition hover:bg-[#FFE2B8] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? <Spinner /> : <ShieldCheck className="h-5 w-5" />}
              {busy ? 'Sending link…' : 'Send password reset link'}
            </button>
            <button
              type="button"
              onClick={() => setForgotMode(false)}
              className="block w-full text-center text-xs font-semibold text-[#7A1E2D] underline underline-offset-2"
            >
              Back to sign in
            </button>
          </form>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            <label className="block text-sm font-semibold text-[#7A1E2D]">
              ईमेल / Email
              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={event => setEmail(event.target.value)}
                className="mt-2 w-full rounded-xl border border-[#E4D4B8] bg-[#F5E9D1] px-4 py-3 text-[#3D1F2C] outline-none transition placeholder:text-[#90777D] focus:border-[#F57C00] focus:ring-2 focus:ring-[#F57C00]/25"
              />
            </label>
            <label className="block text-sm font-semibold text-[#7A1E2D]">
              पासवर्ड / Password
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={event => setPassword(event.target.value)}
                className="mt-2 w-full rounded-xl border border-[#E4D4B8] bg-[#F5E9D1] px-4 py-3 text-[#3D1F2C] outline-none transition placeholder:text-[#90777D] focus:border-[#F57C00] focus:ring-2 focus:ring-[#F57C00]/25"
              />
            </label>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setForgotMode(true)}
                className="text-xs font-semibold text-[#7A1E2D] underline underline-offset-2 hover:text-[#A83200]"
              >
                Forgot password?
              </button>
            </div>
            <button
              type="submit"
              disabled={busy || !configured}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#F57C00] px-4 py-3 font-bold text-[#3D1F2C] transition hover:bg-[#FFE2B8] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? <Spinner /> : <ShieldCheck className="h-5 w-5" />}
              {busy ? 'Signing in…' : 'सुरक्षित लॉगिन / Sign in securely'}
            </button>
          </form>
        )}
        <p className="mt-6 text-center text-xs leading-5 text-[#765D64]">
          Access is checked against the protected Supabase admin list.
        </p>
      </section>
    </main>
  );
}

function AdminRecoveryForm({ onUpdatePassword, busy, error }) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [localError, setLocalError] = useState('');

  const submit = (event) => {
    event.preventDefault();
    if (newPassword.length < 8) {
      setLocalError('Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }
    setLocalError('');
    onUpdatePassword(newPassword);
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FFF8EC] px-4 py-10 text-[#3D1F2C]">
      <section className="w-full max-w-md rounded-[2rem] border border-[#E4D4B8] bg-[#FFFCF5] p-6 shadow-2xl shadow-black/30 sm:p-9">
        <div className="mb-6 flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F57C00]/50 bg-[#F5E9D1] text-[#7A1E2D]">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#7A1E2D]">Maa Rajrajeshwari Pooja</p>
            <h1 className="mt-1 text-2xl font-bold">Set new admin password</h1>
          </div>
        </div>
        {(localError || error) && (
          <div role="alert" className="mb-5 flex gap-3 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-sm text-[#B42318]">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <span>{localError || error}</span>
          </div>
        )}
        <form onSubmit={submit} className="space-y-4">
          <label className="block text-sm font-semibold text-[#7A1E2D]">
            New Password
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={event => setNewPassword(event.target.value)}
              className="mt-2 w-full rounded-xl border border-[#E4D4B8] bg-[#F5E9D1] px-4 py-3 text-[#3D1F2C] outline-none"
            />
          </label>
          <label className="block text-sm font-semibold text-[#7A1E2D]">
            Confirm Password
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={event => setConfirmPassword(event.target.value)}
              className="mt-2 w-full rounded-xl border border-[#E4D4B8] bg-[#F5E9D1] px-4 py-3 text-[#3D1F2C] outline-none"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#F57C00] px-4 py-3 font-bold text-[#3D1F2C] transition hover:bg-[#FFE2B8] disabled:opacity-50"
          >
            {busy ? <Spinner /> : <ShieldCheck className="h-5 w-5" />}
            {busy ? 'Updating…' : 'Update Password'}
          </button>
        </form>
      </section>
    </main>
  );
}
function Toast({ toast, onClose }) {
  if (!toast) return null;
  const isError = toast.type === 'error';
  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`fixed right-4 top-4 z-[80] flex max-w-sm items-start gap-3 rounded-2xl border px-4 py-3 shadow-2xl ${
        isError
          ? 'border-[#EF4444]/50 bg-[#FCE8E6] text-[#B42318]'
          : 'border-[#22C55E]/40 bg-[#E8F5EA] text-[#166534]'
      }`}
    >
      {isError ? <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">{toast.title}</p>
        {toast.message && <p className="mt-1 text-xs leading-5 opacity-90">{toast.message}</p>}
      </div>
      <button type="button" onClick={onClose} className="rounded-lg p-1 text-current/70 hover:bg-white/10" aria-label="Dismiss notification">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

function ConfirmationDialog({ confirmation, busy, onCancel, onConfirm }) {
  if (!confirmation) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4" role="presentation">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-confirm-title"
        className="w-full max-w-md rounded-3xl border border-[#E4D4B8] bg-[#FFFCF5] p-6 text-[#3D1F2C] shadow-2xl"
      >
        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${confirmation.danger ? 'bg-[#EF4444]/15 text-[#EF4444]' : 'bg-[#F57C00]/15 text-[#7A1E2D]'}`}>
          <CircleHelp className="h-6 w-6" />
        </div>
        <h2 id="admin-confirm-title" className="mt-4 text-xl font-bold">{confirmation.title}</h2>
        <p className="mt-2 text-sm leading-6 text-[#6D5960]">{confirmation.message}</p>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onCancel} disabled={busy} className="rounded-xl border border-[#E4D4B8] px-4 py-2.5 text-sm font-semibold text-[#7A1E2D] hover:bg-[#F5E9D1]">
            वापस / Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60 ${confirmation.danger ? 'bg-[#7A1E2D] hover:bg-[#A83200]' : 'bg-[#F57C00] text-[#3D1F2C] hover:bg-[#FFE2B8]'}`}
          >
            {busy && <Spinner className="h-4 w-4" />}
            {confirmation.confirmLabel || 'हाँ, जारी रखें / Confirm'}
          </button>
        </div>
      </section>
    </div>
  );
}

function SideNavigation({ activeView, onNavigate, onSignOut, mobile = false, onClose }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-[#E4D4B8] px-5 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#7A1E2D] text-[#FFF8EC]">
            <Flame className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-bold tracking-wide text-[#7A1E2D]">MAA RAJRAJESHWARI</p>
            <p className="mt-0.5 text-xs font-bold text-[#3D1F2C]">Acharya Ankit Mishra</p>
            <p className="text-[10px] text-[#765D64]">आचार्य अंकित मिश्रा · Sole Admin</p>
          </div>
        </div>
        {mobile && (
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-[#6D5960] hover:bg-[#F5E9D1]" aria-label="Close navigation">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>
      <nav aria-label="Admin sections" className="flex-1 space-y-1 overflow-y-auto p-3">
        {NAV_ITEMS.map(({ id, label, hindi, icon: Icon }) => {
          const active = activeView === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => { onNavigate(id); onClose?.(); }}
              className={`group flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left transition ${
                active
                  ? 'bg-[#F57C00] text-[#3D1F2C] shadow-lg shadow-[#F57C00]/10'
                  : 'text-[#6D5960] hover:bg-[#F5E9D1] hover:text-[#3D1F2C]'
              }`}
            >
              <Icon className={`h-5 w-5 shrink-0 ${active ? 'text-[#3D1F2C]' : 'text-[#7A1E2D]'}`} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold">{label}</span>
                <span className={`mt-0.5 block text-[10px] ${active ? 'text-[#3D1F2C]' : 'text-[#90777D]'}`}>{hindi}</span>
              </span>
              {active && <ChevronRight className="h-4 w-4" />}
            </button>
          );
        })}
      </nav>
      <div className="border-t border-[#E4D4B8] p-3">
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="mb-2 flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-[#7A1E2D] hover:bg-[#F5E9D1]"
        >
          <ExternalLink className="h-4 w-4" />
          Live website देखें
        </a>
        <button type="button" onClick={onSignOut} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-[#6D5960] hover:bg-[#F5E9D1] hover:text-[#B42318]">
          <LogOut className="h-4 w-4" />
          सुरक्षित लॉगआउट / Sign out
        </button>
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const { content, refreshContent, refreshSiteUpdates, saveCollection, isConfigured } = useSiteContent();
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(Boolean(supabase));
  const [adminChecked, setAdminChecked] = useState(!supabase);
  const [isAdmin, setIsAdmin] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [authError, setAuthError] = useState('');
  const [resetSent, setResetSent] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [activeView, setActiveView] = useState('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [connected, setConnected] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [savingAction, setSavingAction] = useState('');
  const [dataErrors, setDataErrors] = useState([]);
  const [toast, setToast] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [hasMoreBookings, setHasMoreBookings] = useState(false);
  const [databaseServices, setDatabaseServices] = useState([]);
  const [databaseProducts, setDatabaseProducts] = useState([]);
  const [libraryEntries, setLibraryEntries] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [settings, setSettings] = useState({});
  const [instructions, setInstructions] = useState([]);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(() => (
    typeof window !== 'undefined'
    && (window.matchMedia?.('(display-mode: standalone)')?.matches || window.navigator?.standalone === true)
  ));
  const [notificationPermission, setNotificationPermission] = useState(() => (
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  ));
  const [lastSyncAt, setLastSyncAt] = useState('');
  const [syncingBookings, setSyncingBookings] = useState(false);
  const [soundAlertsEnabled, setSoundAlertsEnabled] = useState(() => {
    try {
      return window.localStorage.getItem('mrr-admin-sound-alerts') !== 'false';
    } catch {
      return true;
    }
  });
  const [bellRinging, setBellRinging] = useState(false);
  const knownBookingStatesRef = useRef(new Map());
  const bellTimersRef = useRef({ intervalId: null, timeoutId: null });
  const sharedAudioCtxRef = useRef(null);

  const ensureUnlockedAudioCtx = useCallback(() => {
    if (typeof window === 'undefined') return null;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!sharedAudioCtxRef.current || sharedAudioCtxRef.current.state === 'closed') {
        sharedAudioCtxRef.current = new AudioCtx();
      }
      const ctx = sharedAudioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (!isAdmin || typeof document === 'undefined') return undefined;
    const unlock = () => { ensureUnlockedAudioCtx(); };
    document.addEventListener('pointerdown', unlock, { passive: true });
    document.addEventListener('keydown', unlock, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('keydown', unlock);
    };
  }, [ensureUnlockedAudioCtx, isAdmin]);

  const stopAlertChime = useCallback(() => {
    const refs = bellTimersRef.current;
    if (refs.intervalId) {
      window.clearInterval(refs.intervalId);
      refs.intervalId = null;
    }
    if (refs.timeoutId) {
      window.clearTimeout(refs.timeoutId);
      refs.timeoutId = null;
    }
    setBellRinging(false);
  }, []);

  const playAlertChime = useCallback((durationSeconds = 12) => {
    if (typeof window === 'undefined') return;
    stopAlertChime();
    try {
      const ctx = ensureUnlockedAudioCtx();
      if (!ctx) return;
      setBellRinging(true);

      const triggerRing = () => {
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const now = ctx.currentTime;
        [660, 880, 1046.5, 880].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(freq, now + idx * 0.16);
          gain.gain.setValueAtTime(0.001, now + idx * 0.16);
          gain.gain.exponentialRampToValueAtTime(0.28, now + idx * 0.16 + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.36);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.16);
          osc.stop(now + idx * 0.16 + 0.38);
        });
      };

      triggerRing();
      bellTimersRef.current.intervalId = window.setInterval(triggerRing, 1000);
      bellTimersRef.current.timeoutId = window.setTimeout(() => {
        stopAlertChime();
      }, Math.max(10, Number(durationSeconds) || 12) * 1000);
    } catch {
      setBellRinging(false);
    }
  }, [ensureUnlockedAudioCtx, stopAlertChime]);

  useEffect(() => () => {
    stopAlertChime();
    if (sharedAudioCtxRef.current && sharedAudioCtxRef.current.state !== 'closed') {
      sharedAudioCtxRef.current.close().catch(() => {});
      sharedAudioCtxRef.current = null;
    }
  }, [stopAlertChime]);

  const serviceRecords = useMemo(
    () => mergeCatalogRows(content.pujas || [], databaseServices, serviceRecordFromContent),
    [content.pujas, databaseServices]
  );
  const productRecords = useMemo(
    () => mergeCatalogRows(content.products || [], databaseProducts, productRecordFromContent),
    [content.products, databaseProducts]
  );

  useEffect(() => {
    if (!supabase) return undefined;

    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setAuthError(error.message);
      const currentSession = data?.session || null;
      setSession(currentSession);
      setAdminChecked(!currentSession);
      setAuthLoading(false);
    }).catch(error => {
      if (!active) return;
      setAuthError(error.message || 'Could not check the current sign-in session.');
      setAuthLoading(false);
      setAdminChecked(true);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') {
        setRecoveryMode(true);
      }
      setSession(prev => {
        const prevUid = prev?.user?.id || '';
        const nextUid = nextSession?.user?.id || '';
        if (prevUid !== nextUid) {
          setAdminChecked(!nextSession);
          setIsAdmin(false);
        }
        return nextSession;
      });
      setAuthError('');
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  const sessionUserId = session?.user?.id || '';

  useEffect(() => {
    if (!sessionUserId || !supabase) return undefined;
    let active = true;

    async function checkAdminAccess() {
      setAdminChecked(false);
      const { data, error } = await supabase
        .from('admin_users')
        .select('user_id')
        .eq('user_id', sessionUserId)
        .maybeSingle();
      if (!active) return;
      setAdminChecked(true);
      if (error) {
        setAuthError(`Could not verify admin access: ${error.message}`);
        return;
      }
      if (!data) {
        setAuthError('यह अकाउंट एडमिन के रूप में स्वीकृत नहीं है। This account is not an authorized administrator.');
        const { error: signOutError } = await supabase.auth.signOut();
        if (signOutError && active) setAuthError(`Unauthorized account; sign-out also failed: ${signOutError.message}`);
        return;
      }
      setAuthError('');
      setIsAdmin(true);
    }

    checkAdminAccess().catch(error => {
      if (active) {
        setAdminChecked(true);
        setAuthError(error.message || 'Could not verify administrator access.');
      }
    });
    return () => { active = false; };
  }, [sessionUserId]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!isAdmin || !supabase) return undefined;
    let active = true;

    async function loadDashboardData() {
      setDataLoading(true);
      const queries = [
        ['bookings', supabase.from('bookings').select('*').order('created_at', { ascending: false }).limit(1000)],
        ['pooja services', supabase.from('pooja_services').select('*').order('sort_order', { ascending: true })],
        ['products', supabase.from('products').select('*').order('sort_order', { ascending: true })],
        ['digital library', supabase.from('library_contents').select('*').order('created_at', { ascending: false }).limit(500)],
        ['site settings', supabase.from('site_settings').select('setting_key, value')],
        ['important instructions', supabase.from('important_instructions').select('*').order('created_at', { ascending: false })],
        ['reviews', supabase.from('reviews').select('*').order('created_at', { ascending: false }).limit(500)],
        ['Supabase connection', supabase.from('site_content').select('content_key').limit(1)]
      ];
      const results = await Promise.all(queries.map(([, query]) => query));
      if (!active) return;

      const errors = [];
      const read = (index, label) => {
        const result = results[index];
        if (result.error) {
          errors.push(`${label}: ${result.error.message}`);
          return null;
        }
        return result.data;
      };

      const bookingRows = read(0, 'Bookings');
      const serviceRows = read(1, 'Pooja services');
      const productRows = read(2, 'Products');
      const libraryRows = read(3, 'Digital library');
      const settingRows = read(4, 'Site settings');
      const instructionRows = read(5, 'Important instructions');
      const reviewRows = read(6, 'Reviews');
      const connectionRows = read(7, 'Supabase connection');

      if (bookingRows) {
        knownBookingStatesRef.current = new Map(
          bookingRows.map(item => [item.id, `${item.payment_status || 'unpaid'}|${item.customer?.upiTxnRef || ''}`])
        );
        setBookings(bookingRows);
        setHasMoreBookings(bookingRows.length === 1000);
        setLastSyncAt(new Date().toISOString());
      }
      if (serviceRows) setDatabaseServices(serviceRows);
      if (productRows) setDatabaseProducts(productRows);
      if (libraryRows) setLibraryEntries(libraryRows);
      if (settingRows) setSettings(Object.fromEntries(settingRows.map(row => [row.setting_key, row.value])));
      if (instructionRows) setInstructions(instructionRows);
      if (reviewRows) setReviews(reviewRows);
      setConnected(Boolean(connectionRows));
      setDataErrors(errors);
      if (errors.length) {
        setToast({
          type: 'error',
          title: 'कुछ सेक्शन लोड नहीं हुए / Some sections need attention',
          message: errors[0]
        });
      }
      setDataLoading(false);
    }

    loadDashboardData().catch(error => {
      if (!active) return;
      setDataLoading(false);
      setConnected(false);
      const message = error.message || 'Could not load dashboard data.';
      setDataErrors([message]);
      setToast({ type: 'error', title: 'Dashboard load failed', message });
    });

    return () => { active = false; };
  }, [isAdmin]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onBeforeInstall = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const onAppInstalled = () => {
      setInstallPrompt(null);
      setIsStandalone(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const announceNewBooking = useCallback((booking, reason = 'new') => {
    const customerName = booking?.customer?.name || 'Devotee';
    const orderCode = booking?.order_code || '';
    const amountText = `₹${Number(booking?.total || 0).toLocaleString('en-IN')}`;
    const utrText = booking?.customer?.upiTxnRef ? ` · UTR: ${booking.customer.upiTxnRef}` : '';
    const title = reason === 'utr'
      ? `💳 UPI UTR प्राप्त हुआ (${orderCode})`
      : `🔔 नई बुकिंग / अनुरोध (${orderCode})`;
    const bodyText = `${customerName} · ${amountText}${utrText}`;

    if (soundAlertsEnabled) {
      playAlertChime(12);
    }
    try {
      navigator.vibrate?.([300, 150, 300, 150, 300]);
    } catch {
      // Ignore unsupported vibrate
    }
    setToast({
      type: 'success',
      title,
      message: bodyText
    });
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      const showViaSw = navigator.serviceWorker?.ready
        ?.then(reg => reg.showNotification(title, {
          body: `${bodyText} — Confirm karne ke liye Admin kholein.`,
          icon: '/icon-192.png',
          badge: '/icon-192.png',
          tag: orderCode || 'mrr-admin-booking',
          renotify: true
        }))
        .catch(() => null);
      if (!showViaSw) {
        try {
          new Notification(title, { body: bodyText, icon: '/icon-192.png' });
        } catch {
          // Ignore Android browsers that disallow direct Notification constructor
        }
      }
    }
  }, [playAlertChime, soundAlertsEnabled]);

  const refreshBookingsOnly = useCallback(async ({ silent = true } = {}) => {
    if (!isAdmin || !supabase) return;
    if (!silent) setSyncingBookings(true);
    try {
      const { data, error } = await supabase
        .from('bookings')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1000);
      if (error) throw error;
      if (Array.isArray(data)) {
        const knownMap = knownBookingStatesRef.current;
        if (knownMap.size > 0) {
          const incomingNew = data.find(row => !knownMap.has(row.id));
          if (incomingNew) {
            announceNewBooking(incomingNew, 'new');
          } else {
            const updatedUtr = data.find(row => {
              const prevState = knownMap.get(row.id);
              const nextState = `${row.payment_status || 'unpaid'}|${row.customer?.upiTxnRef || ''}`;
              return prevState && prevState !== nextState && (row.payment_status === 'pending_verification' || Boolean(row.customer?.upiTxnRef));
            });
            if (updatedUtr) {
              announceNewBooking(updatedUtr, 'utr');
            }
          }
        }
        knownBookingStatesRef.current = new Map(
          data.map(row => [row.id, `${row.payment_status || 'unpaid'}|${row.customer?.upiTxnRef || ''}`])
        );
        setBookings(data);
        setHasMoreBookings(data.length === 1000);
        setLastSyncAt(new Date().toISOString());
      }
    } catch {
      // Silent background sync error ignored so UI stays responsive
    } finally {
      if (!silent) setSyncingBookings(false);
    }
  }, [announceNewBooking, isAdmin]);

  useEffect(() => {
    if (!isAdmin || !supabase) return undefined;
    const pollTimer = window.setInterval(() => {
      refreshBookingsOnly({ silent: true });
    }, 12000);

    const channel = supabase
      .channel('admin-live-bookings')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => {
        refreshBookingsOnly({ silent: true });
      })
      .subscribe();

    return () => {
      window.clearInterval(pollTimer);
      supabase.removeChannel(channel);
    };
  }, [isAdmin, refreshBookingsOnly]);

  const handleInstallAdminApp = async () => {
    if (!installPrompt) return;
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        setInstallPrompt(null);
      }
    } catch {
      // Ignore user dismissed install prompt
    }
  };

  const handleEnableNotifications = async () => {
    if (typeof Notification === 'undefined') return;
    try {
      const result = await Notification.requestPermission();
      setNotificationPermission(result);
      if (result === 'granted') {
        setToast({
          type: 'success',
          title: 'Phone/Browser Alerts Enabled',
          message: 'जब भी Admin खुला रहेगा, नई बुकिंग/UTR आने पर तुरंत अलर्ट मिलेगा।'
        });
      }
    } catch {
      // Ignore notification permission failure
    }
  };

  const showError = (title, error) => {
    const message = error?.message || String(error);
    setToast({ type: 'error', title, message });
  };

  const executeAction = async (label, action, successTitle, successMessage = '') => {
    setSavingAction(label);
    try {
      const result = await action();
      setToast({ type: 'success', title: successTitle, message: successMessage });
      return result === undefined ? true : result;
    } catch (error) {
      showError(`${label} विफल / Could not ${label.toLowerCase()}`, error);
      return false;
    } finally {
      setSavingAction('');
    }
  };

  const requestConfirmation = (details) => setConfirmation(details);

  const confirmPendingAction = async () => {
    if (!confirmation) return;
    const pending = confirmation;
    setConfirmation(null);
    await executeAction(pending.actionLabel || 'Update', pending.action, pending.successTitle || 'Updated', pending.successMessage || '');
  };

  const handleSignIn = async (event) => {
    event.preventDefault();
    if (!supabase) return;
    setSavingAction('Sign in');
    setAuthError('');
    setResetSent('');
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) setAuthError(error.message);
      else setPassword('');
    } catch (error) {
      setAuthError(error.message || 'Could not sign in. Please try again.');
    } finally {
      setSavingAction('');
    }
  };

  const handleResetPassword = async (event) => {
    event.preventDefault();
    if (!supabase) return;
    setSavingAction('Reset password');
    setAuthError('');
    setResetSent('');
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/admin`
      });
      if (error) setAuthError(error.message);
      else setResetSent('Password reset link sent to your email. Open the link to set a new admin password.');
    } catch (error) {
      setAuthError(error.message || 'Could not send reset email.');
    } finally {
      setSavingAction('');
    }
  };

  const handleUpdatePassword = async (newPassword) => {
    if (!supabase) return;
    setSavingAction('Update password');
    setAuthError('');
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) setAuthError(error.message);
      else {
        setRecoveryMode(false);
        setToast({ type: 'success', title: 'Password updated', message: 'Your admin password has been changed.' });
      }
    } catch (error) {
      setAuthError(error.message || 'Could not update password.');
    } finally {
      setSavingAction('');
    }
  };

  const loadMoreBookings = async () => {
    if (!supabase) return;
    await executeAction('Load bookings', async () => {
      const { data, error } = await supabase
        .from('bookings')
        .select('*')
        .order('created_at', { ascending: false })
        .range(bookings.length, bookings.length + 999);
      if (error) throw error;
      setBookings(current => [...current, ...(data || [])]);
      setHasMoreBookings((data || []).length === 1000);
    }, 'More bookings loaded');
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    setSavingAction('Sign out');
    try {
      const { error } = await supabase.auth.signOut();
      if (error) showError('Sign out failed', error);
      else {
        setToast({ type: 'success', title: 'Signed out securely' });
        setIsAdmin(false);
      }
    } catch (error) {
      showError('Sign out failed', error);
    } finally {
      setSavingAction('');
    }
  };

  const sendRatingInviteEmail = async (booking, { silentToast = false } = {}) => {
    try {
      const { data, error } = await supabase.functions.invoke('send-completion-review-email', {
        body: { bookingId: booking.id, origin: window.location.origin }
      });
      if (error) throw error;
      if (data?.sent) {
        const sentAt = new Date().toISOString();
        setBookings(current => current.map(item => (
          item.id === booking.id ? { ...item, review_email_sent_at: sentAt } : item
        )));
        setToast({
          type: 'success',
          title: 'Rating link email sent',
          message: `Sent review link to ${data.to}`
        });
        return data;
      }
      if (!silentToast) {
        const mailtoUrl = data?.to && data?.reviewUrl
          ? `mailto:${data.to}?subject=${encodeURIComponent(data.subject || 'Rate your experience')}&body=${encodeURIComponent(data.textBody || data.reviewUrl)}`
          : '';
        if (mailtoUrl && data?.reason === 'RESEND_API_KEY_NOT_CONFIGURED') {
          window.open(mailtoUrl, '_blank', 'noopener,noreferrer');
        }
        setToast({
          type: 'success',
          title: 'Rating link ready',
          message: data?.reason === 'RESEND_API_KEY_NOT_CONFIGURED'
            ? 'Direct link ready (Email app / Copy / WhatsApp below). Add RESEND_API_KEY secret in Supabase for automatic background email.'
            : (data?.detail || data?.reason || 'Use Copy or WhatsApp Rating Link on the booking card.')
        });
      }
      return data;
    } catch (err) {
      if (!silentToast) {
        showError('Could not send rating email', err);
      }
      return null;
    }
  };

  const sendPaymentBillEmail = async (booking, { forceResend = false, silentToast = false } = {}) => {
    try {
      const { data, error } = await supabase.functions.invoke('send-payment-bill-email', {
        body: { bookingId: booking.id, forceResend }
      });
      if (error) throw error;
      if (data?.sent) {
        if (!silentToast) {
          setToast({
            type: 'success',
            title: data.alreadySent ? 'Payment bill already emailed' : 'Payment bill emailed',
            message: `Bill ${data.billNumber || ''} sent to ${data.to || booking.customer?.email || 'devotee'}`
          });
        }
        return data;
      }
      if (!silentToast) {
        const mailtoUrl = data?.to && data?.subject && data?.textBody
          ? `mailto:${data.to}?subject=${encodeURIComponent(data.subject)}&body=${encodeURIComponent(data.textBody)}`
          : '';
        if (mailtoUrl && data?.reason === 'RESEND_API_KEY_NOT_CONFIGURED') {
          window.open(mailtoUrl, '_blank', 'noopener,noreferrer');
        }
        setToast({
          type: 'success',
          title: 'Payment bill saved',
          message: data?.reason === 'RESEND_API_KEY_NOT_CONFIGURED'
            ? `Bill ${data.billNumber || ''} saved in payment_bills (add RESEND_API_KEY in Supabase for automatic background email).`
            : (data?.reason === 'CUSTOMER_EMAIL_MISSING'
              ? `Bill ${data.billNumber || ''} saved in payment_bills (customer email missing).`
              : (data?.detail || data?.reason || 'Bill saved in payment_bills.'))
        });
      }
      return data;
    } catch (err) {
      if (!silentToast) {
        showError('Could not process payment bill email', err);
      }
      return null;
    }
  };

  const updateBookingStatus = async (booking, nextStatus) => {
    const performUpdate = async () => {
      const { error } = await supabase
        .from('bookings')
        .update({ status: nextStatus })
        .eq('id', booking.id);
      if (error) throw error;
      const updatedBooking = { ...booking, status: nextStatus };
      setBookings(current => current.map(item => item.id === booking.id ? updatedBooking : item));

      if (nextStatus === 'completed') {
        const mailResult = await sendRatingInviteEmail(updatedBooking, { silentToast: true });
        if (mailResult?.sent) {
          setToast({
            type: 'success',
            title: 'Completed & rating email sent',
            message: `Rating link emailed to ${mailResult.to}`
          });
          return { skipDefaultToast: true };
        }
        setToast({
          type: 'success',
          title: 'Service marked completed',
          message: mailResult?.reviewUrl
            ? 'Rating link generated! Use Email / Copy / WhatsApp on this card (or add RESEND_API_KEY in Supabase for auto email).'
            : 'Service completed.'
        });
        return { skipDefaultToast: true };
      }
      return undefined;
    };
    if (nextStatus === 'cancelled') {
      requestConfirmation({
        title: 'बुकिंग रद्द करें? / Cancel booking?',
        message: `Booking ${booking.order_code} को रद्द किया जाएगा। ग्राहक को WhatsApp से अपडेट भेजने का विकल्प मिलेगा।`,
        danger: true,
        confirmLabel: 'हाँ, रद्द करें / Cancel booking',
        actionLabel: 'Cancel booking',
        successTitle: 'Booking cancelled',
        action: performUpdate
      });
      return;
    }
    setSavingAction('Update booking');
    try {
      const res = await performUpdate();
      if (!res?.skipDefaultToast) {
        setToast({ type: 'success', title: 'Booking status updated', message: '' });
      }
    } catch (error) {
      showError('Update booking failed', error);
    } finally {
      setSavingAction('');
    }
  };

  const updateBookingPaymentStatus = async (booking, nextPaymentStatus) => {
    setSavingAction('Update payment');
    try {
      const breakdown = getBookingPaymentBreakdown(booking);
      const nextPaidAt = nextPaymentStatus === 'paid'
        ? (booking.paid_at || new Date().toISOString())
        : booking.paid_at;
      const nextPaidAmount = nextPaymentStatus === 'paid'
        ? (Number(booking.paid_amount) > 0 ? Number(booking.paid_amount) : breakdown.payableNow)
        : booking.paid_amount;
      const nextStatus = nextPaymentStatus === 'paid' && booking.status === 'new'
        ? 'confirmed'
        : booking.status;
      const updatePayload = nextPaymentStatus === 'paid'
        ? {
            payment_status: nextPaymentStatus,
            paid_at: nextPaidAt,
            paid_amount: nextPaidAmount,
            status: nextStatus
          }
        : { payment_status: nextPaymentStatus };

      const { error } = await supabase
        .from('bookings')
        .update(updatePayload)
        .eq('id', booking.id);
      if (error) throw error;
      const updatedBooking = { ...booking, ...updatePayload };
      setBookings(current => current.map(item => item.id === booking.id ? updatedBooking : item));

      if (nextPaymentStatus === 'paid') {
        const billResult = await sendPaymentBillEmail(updatedBooking, { silentToast: true });
        if (billResult?.sent) {
          setToast({
            type: 'success',
            title: 'Paid & payment bill emailed',
            message: `Bill ${billResult.billNumber || ''} sent to ${billResult.to || updatedBooking.customer?.email || 'devotee'}`
          });
          return;
        }
        setToast({
          type: 'success',
          title: 'Payment marked Paid',
          message: billResult?.billNumber
            ? `Bill ${billResult.billNumber} saved in payment_bills. Use Email Bill / Mail app on this card (or add RESEND_API_KEY in Supabase for auto email).`
            : 'Payment status updated to Paid.'
        });
        return;
      }

      setToast({ type: 'success', title: 'Payment status updated', message: '' });
    } catch (error) {
      showError('Update payment failed', error);
    } finally {
      setSavingAction('');
    }
  };

  const handleManualSendBillEmail = async (booking) => {
    setSavingAction('Send bill email');
    try {
      await sendPaymentBillEmail(booking, { forceResend: true });
    } finally {
      setSavingAction('');
    }
  };

  const uploadKundaliReport = async (booking, file) => {
    if (!supabase || !booking?.id || !file) return;
    const allowedTypes = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);
    const ext = String(file.name || '').split('.').pop()?.toLowerCase() || '';
    const allowedExt = new Set(['pdf', 'jpg', 'jpeg', 'png', 'webp']);
    if (!allowedTypes.has(file.type) && !allowedExt.has(ext)) {
      showError('Invalid file format', new Error('केवल PDF, JPG, PNG या WEBP फ़ाइल ही अपलोड करें।'));
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      showError('File too large', new Error('फ़ाइल का आकार 25 MB से कम होना चाहिए।'));
      return;
    }

    const safeName = (file.name || `kundali-report.${ext || 'pdf'}`)
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .replace(/-+/g, '-')
      .slice(-80);
    const storagePath = `${booking.order_code}/${Date.now()}-${safeName}`;
    const previousPath = booking.customer?.kundaliReportPath || '';

    setSavingAction('Upload Kundali report');
    try {
      const { error: uploadError } = await supabase.storage
        .from('kundali-reports')
        .upload(storagePath, file, {
          upsert: true,
          contentType: file.type || (ext === 'pdf' ? 'application/pdf' : undefined)
        });
      if (uploadError) throw uploadError;

      const nextCustomer = {
        ...(booking.customer || {}),
        kundaliReportPath: storagePath,
        kundaliReportName: file.name || safeName,
        kundaliReportUploadedAt: new Date().toISOString()
      };
      const { error: updateError } = await supabase
        .from('bookings')
        .update({ customer: nextCustomer })
        .eq('id', booking.id);
      if (updateError) {
        await supabase.storage.from('kundali-reports').remove([storagePath]);
        throw updateError;
      }

      if (previousPath && previousPath !== storagePath) {
        await supabase.storage.from('kundali-reports').remove([previousPath]);
      }

      setBookings(current => current.map(item => (
        item.id === booking.id ? { ...item, customer: nextCustomer } : item
      )));
      setToast({
        type: 'success',
        title: 'Kundali report uploaded',
        message: `${file.name || safeName} अब यजमान के My Bookings / Kundali पेज पर डाउनलोड के लिए उपलब्ध है।`
      });
    } catch (error) {
      showError('Kundali upload failed', error);
    } finally {
      setSavingAction('');
    }
  };

  const removeKundaliReport = (booking) => requestConfirmation({
    title: 'कुंडली रिपोर्ट हटाएँ? / Remove Kundali report?',
    message: `${booking.order_code} से अपलोड की गई कुंडली रिपोर्ट स्थायी रूप से हटाई जाएगी।`,
    danger: true,
    confirmLabel: 'हटाएँ / Remove',
    actionLabel: 'Remove Kundali report',
    successTitle: 'Kundali report removed',
    action: async () => {
      const currentCustomer = { ...(booking.customer || {}) };
      const existingPath = currentCustomer.kundaliReportPath;
      delete currentCustomer.kundaliReportPath;
      delete currentCustomer.kundaliReportName;
      delete currentCustomer.kundaliReportUploadedAt;

      const { error: updateError } = await supabase
        .from('bookings')
        .update({ customer: currentCustomer })
        .eq('id', booking.id);
      if (updateError) throw updateError;

      if (existingPath) {
        await supabase.storage.from('kundali-reports').remove([existingPath]);
      }
      setBookings(current => current.map(item => (
        item.id === booking.id ? { ...item, customer: currentCustomer } : item
      )));
    }
  });

  const previewKundaliReport = async (booking) => {
    setSavingAction('Preview Kundali report');
    try {
      await downloadKundaliReport({
        orderCode: booking.order_code,
        phone: booking.customer?.phone || ''
      });
    } catch (error) {
      showError('Report download failed', error);
    } finally {
      setSavingAction('');
    }
  };

  const deleteService = (record) => requestConfirmation({
    title: 'पूजा सेवा हटाएँ? / Delete Pooja service?',
    message: `“${record.name}” को डेटाबेस से स्थायी रूप से हटाया जाएगा।`,
    danger: true,
    confirmLabel: 'हटाएँ / Delete',
    actionLabel: 'Delete Pooja',
    successTitle: 'Pooja deleted',
    action: async () => {
      const { error } = await supabase.from('pooja_services').delete().eq('id', record.id);
      if (error) throw error;
      setDatabaseServices(current => current.filter(item => item.id !== record.id));
      await refreshContent();
    }
  });

  const deleteProduct = (record) => requestConfirmation({
    title: 'उत्पाद हटाएँ? / Delete product?',
    message: `“${record.name}” को स्टोर से स्थायी रूप से हटाया जाएगा।`,
    danger: true,
    confirmLabel: 'हटाएँ / Delete',
    actionLabel: 'Delete product',
    successTitle: 'Product deleted',
    action: async () => {
      const { error } = await supabase.from('products').delete().eq('id', record.id);
      if (error) throw error;
      setDatabaseProducts(current => current.filter(item => item.id !== record.id));
      await refreshContent();
    }
  });

  const deleteServiceCatalogItem = (service) => requestConfirmation({
    title: 'मुख्य सेवा हटाएँ? / Delete main service?',
    message: `“${service.titleHindi || service.titleEng}” को होमपेज से हटाया जाएगा।`,
    danger: true,
    confirmLabel: 'हटाएँ / Delete',
    actionLabel: 'Delete service',
    successTitle: 'Service removed',
    action: async () => {
      const next = (content.services || []).filter(item => item.id !== service.id);
      await saveCollection('services', next);
    }
  });

  const saveService = async (record) => executeAction('Save Pooja', async () => {
    const { data, error } = await supabase.from('pooja_services').upsert(record, { onConflict: 'id' }).select('*').single();
    if (error) throw error;
    setDatabaseServices(current => [...current.filter(item => item.id !== data.id), data].sort((a, b) => a.sort_order - b.sort_order));
    await refreshContent();
  }, 'पूजा सेवाएँ सेव हो गईं / Pooja saved', 'Public website catalog has been refreshed.');

  const saveServiceCatalog = async (services) => executeAction('Save service', async () => {
    await saveCollection('services', services);
  }, 'मुख्य सेवा सेव हुई / Service saved', 'The public homepage service card is updated.');

  const saveProduct = async (record) => executeAction('Save product', async () => {
    const { data, error } = await supabase.from('products').upsert(record, { onConflict: 'id' }).select('*').single();
    if (error) throw error;
    setDatabaseProducts(current => [...current.filter(item => item.id !== data.id), data].sort((a, b) => a.sort_order - b.sort_order));
    await refreshContent();
  }, 'सामग्री सेव हो गई / Product saved', 'Price and stock are updated on the public store.');

  const restockProduct = async (product) => executeAction('Restock product', async () => {
    const stockQuantity = product.stock_quantity === null ? 10 : product.stock_quantity + 5;
    const { data, error } = await supabase.from('products').upsert({
      ...product,
      stock_quantity: stockQuantity,
      is_active: true,
      payload: {
        ...(product.payload || {}),
        stockQuantity,
        inStock: true,
        isActive: true
      },
      updated_at: new Date().toISOString()
    }, { onConflict: 'id' }).select('*').single();
    if (error) throw error;
    setDatabaseProducts(current => [...current.filter(item => item.id !== data.id), data].sort((a, b) => a.sort_order - b.sort_order));
    await refreshContent();
  }, 'स्टॉक बढ़ाया गया / Restocked', `${product.name} stock has been increased.`);

  const saveLibraryEntry = async (record) => executeAction('Save library text', async () => {
    const { data, error } = await supabase.from('library_contents').upsert(record, { onConflict: 'id' }).select('*').single();
    if (error) throw error;
    setLibraryEntries(current => [data, ...current.filter(item => item.id !== data.id)]);
    return data;
  }, 'पाठ प्रकाशित / Library text saved');

  const deleteLibraryEntry = (entry) => requestConfirmation({
    title: 'पाठ हटाएँ? / Delete text?',
    message: `“${entry.title}” को डिजिटल लाइब्रेरी से स्थायी रूप से हटाया जाएगा।`,
    danger: true,
    confirmLabel: 'हटाएँ / Delete',
    actionLabel: 'Delete library text',
    action: async () => {
      const { error } = await supabase.from('library_contents').delete().eq('id', entry.id);
      if (error) throw error;
      setLibraryEntries(current => current.filter(item => item.id !== entry.id));
    }
  });

  const togglePopular = async (entry, nextValue) => executeAction('Update popularity', async () => {
    const { error } = await supabase.from('library_contents').update({ is_popular: nextValue }).eq('id', entry.id);
    if (error) throw error;
    setLibraryEntries(current => current.map(item => item.id === entry.id ? { ...item, is_popular: nextValue } : item));
  }, nextValue ? 'Popular पाठ चुना गया' : 'Popular mark हटाया');

  const setDailyShlok = async (entry, nextValue) => executeAction('Update daily Shlok', async () => {
    if (nextValue) {
      const { error } = await supabase.rpc('admin_set_daily_shlok', { p_content_id: entry.id });
      if (error) throw error;
      setLibraryEntries(current => current.map(item => ({ ...item, is_daily_shlok: item.id === entry.id })));
    } else {
      const { error } = await supabase.from('library_contents').update({ is_daily_shlok: false }).eq('id', entry.id);
      if (error) throw error;
      setLibraryEntries(current => current.map(item => item.id === entry.id ? { ...item, is_daily_shlok: false } : item));
    }
  }, nextValue ? 'आज का श्लोक सेट हुआ / Daily Shlok set' : 'Daily Shlok हटाया');

  const saveSetting = async (key, value) => executeAction('Save site setting', async () => {
    const { data, error } = await supabase
      .from('site_settings')
      .upsert({ setting_key: key, value, updated_at: new Date().toISOString() }, { onConflict: 'setting_key' })
      .select('setting_key, value')
      .single();
    if (error) throw error;
    setSettings(current => ({ ...current, [data.setting_key]: data.value }));
    await refreshSiteUpdates();
  }, 'वेबसाइट सेटिंग सेव हुई / Site setting saved');

  const saveInstruction = async (instruction) => executeAction('Save notice', async () => {
    const payload = {
      ...instruction,
      updated_at: new Date().toISOString()
    };
    const { data, error } = await supabase.from('important_instructions').upsert(payload).select('*').single();
    if (error) throw error;
    setInstructions(current => [data, ...current.filter(item => item.id !== data.id)]);
    await refreshSiteUpdates();
  }, 'सूचना सेव हुई / Notice saved');

  const toggleReviewApproval = async (review, nextApproved) => executeAction('Update review', async () => {
    const { error } = await supabase.from('reviews').update({ is_approved: nextApproved }).eq('id', review.id);
    if (error) throw error;
    setReviews(current => current.map(item => item.id === review.id ? { ...item, is_approved: nextApproved } : item));
  }, nextApproved ? 'समीक्षा प्रकाशित / Review approved' : 'समीक्षा छुपाई गई / Review hidden');

  const deleteReview = (review) => requestConfirmation({
    title: 'समीक्षा हटाएँ? / Delete review?',
    message: `${review.reviewer_name} की समीक्षा स्थायी रूप से हटाई जाएगी।`,
    danger: true,
    confirmLabel: 'हटाएँ / Delete',
    actionLabel: 'Delete review',
    successTitle: 'Review deleted',
    action: async () => {
      const { error } = await supabase.from('reviews').delete().eq('id', review.id);
      if (error) throw error;
      setReviews(current => current.filter(item => item.id !== review.id));
    }
  });

  const deleteInstruction = (instruction) => requestConfirmation({
    title: 'सूचना हटाएँ? / Delete notice?',
    message: `“${instruction.title}” को स्थायी रूप से हटाया जाएगा।`,
    danger: true,
    confirmLabel: 'हटाएँ / Delete',
    actionLabel: 'Delete notice',
    action: async () => {
      const { error } = await supabase.from('important_instructions').delete().eq('id', instruction.id);
      if (error) throw error;
      setInstructions(current => current.filter(item => item.id !== instruction.id));
      await refreshSiteUpdates();
    }
  });

  const updateInstruction = async (instruction, changes) => executeAction('Update notice', async () => {
    const { data, error } = await supabase
      .from('important_instructions')
      .update({ ...changes, updated_at: new Date().toISOString() })
      .eq('id', instruction.id)
      .select('*')
      .single();
    if (error) throw error;
    setInstructions(current => current.map(item => item.id === data.id ? data : item));
    await refreshSiteUpdates();
  }, 'सूचना अपडेट हुई / Notice updated');

  const searchResults = useMemo(() => {
    const query = globalSearch.trim().toLowerCase();
    if (query.length < 2) return [];
    const results = [
      ...bookings
        .filter(item => [item.order_code, item.customer?.name, item.customer?.phone].some(value => String(value || '').toLowerCase().includes(query)))
        .map(item => ({ id: item.id, title: item.customer?.name || item.order_code, detail: `${item.order_code} · Booking`, view: 'bookings' })),
      ...serviceRecords
        .filter(item => [item.name, item.payload?.nameHindi, item.category].some(value => String(value || '').toLowerCase().includes(query)))
        .map(item => ({ id: item.id, title: item.name, detail: 'Pooja service', view: 'poojas' })),
      ...(content.services || [])
        .filter(item => [item.titleHindi, item.titleEng, item.subTitle].some(value => String(value || '').toLowerCase().includes(query)))
        .map(item => ({ id: item.id, title: item.titleHindi || item.titleEng, detail: 'Main service', view: 'services' })),
      ...productRecords
        .filter(item => [item.name, item.category, item.payload?.nameHindi].some(value => String(value || '').toLowerCase().includes(query)))
        .map(item => ({ id: item.id, title: item.name, detail: 'Store product', view: 'store' })),
      ...libraryEntries
        .filter(item => [item.title, item.slug, item.deity, item.category].some(value => String(value || '').toLowerCase().includes(query)))
        .map(item => ({ id: item.id, title: item.title, detail: 'Digital library', view: 'library' })),
      ...reviews
        .filter(item => [item.reviewer_name, item.city, item.puja_name, item.comment].some(value => String(value || '').toLowerCase().includes(query)))
        .map(item => ({ id: item.id, title: item.reviewer_name, detail: `${item.rating}★ · Review`, view: 'reviews' }))
    ];
    return results.slice(0, 7);
  }, [bookings, content.services, globalSearch, libraryEntries, productRecords, reviews, serviceRecords]);

  if (!isConfigured || !supabase) {
    return <AdminLogin configured={false} email={email} setEmail={setEmail} password={password} setPassword={setPassword} onSubmit={handleSignIn} onResetPassword={handleResetPassword} resetSent={resetSent} busy={false} error={authError} />;
  }
  if (authLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#FFF8EC] text-[#7A1E2D]">
        <div className="flex items-center gap-3 text-sm font-semibold"><Spinner /> सुरक्षित व्यवस्थापक सत्र जाँचा जा रहा है…</div>
      </main>
    );
  }
  if (!session) {
    return <AdminLogin configured email={email} setEmail={setEmail} password={password} setPassword={setPassword} onSubmit={handleSignIn} onResetPassword={handleResetPassword} resetSent={resetSent} busy={savingAction === 'Sign in' || savingAction === 'Reset password'} error={authError} />;
  }
  if (!adminChecked) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#FFF8EC] text-[#7A1E2D]">
        <div className="flex items-center gap-3 text-sm font-semibold"><Spinner /> व्यवस्थापक अधिकार जाँचे जा रहे हैं…</div>
      </main>
    );
  }
  if (!isAdmin) {
    return <AdminLogin configured email={email} setEmail={setEmail} password={password} setPassword={setPassword} onSubmit={handleSignIn} onResetPassword={handleResetPassword} resetSent={resetSent} busy={savingAction === 'Sign in' || savingAction === 'Reset password'} error={authError} />;
  }
  if (recoveryMode) {
    return <AdminRecoveryForm onUpdatePassword={handleUpdatePassword} busy={savingAction === 'Update password'} error={authError} />;
  }

  const activeSection = NAV_ITEMS.find(item => item.id === activeView) || NAV_ITEMS[0];
  const ActiveIcon = activeSection.icon;
  const liveMeta = {
    installPrompt,
    onInstallApp: handleInstallAdminApp,
    isStandalone,
    notificationPermission,
    onEnableNotifications: handleEnableNotifications,
    soundAlertsEnabled,
    bellRinging,
    onToggleSoundAlerts: () => {
      setSoundAlertsEnabled(prev => {
        const next = !prev;
        try {
          window.localStorage.setItem('mrr-admin-sound-alerts', String(next));
        } catch {
          // Ignore storage error
        }
        if (next) playAlertChime(12);
        else stopAlertChime();
        return next;
      });
    },
    onTestAlertSound: () => playAlertChime(12),
    onStopAlertSound: stopAlertChime,
    lastSyncAt,
    syncingBookings,
    onRefreshBookings: () => refreshBookingsOnly({ silent: false })
  };

  const visiblePanel = {
    overview: <OverviewPanel bookings={bookings} products={productRecords} libraryEntries={libraryEntries} services={serviceRecords} onNavigate={setActiveView} onConfirmBooking={booking => updateBookingStatus(booking, 'confirmed')} onMarkPaid={booking => updateBookingPaymentStatus(booking, 'paid')} onRestock={restockProduct} liveMeta={liveMeta} />,
    bookings: <BookingsPanel bookings={bookings} hasMoreBookings={hasMoreBookings} onLoadMoreBookings={loadMoreBookings} search={globalSearch} saving={savingAction} onStatusChange={updateBookingStatus} onPaymentStatusChange={updateBookingPaymentStatus} onSendRatingEmail={booking => executeAction('Send rating email', () => sendRatingInviteEmail(booking), 'Rating link processed')} onSendBillEmail={handleManualSendBillEmail} onUploadKundaliReport={uploadKundaliReport} onRemoveKundaliReport={removeKundaliReport} onPreviewKundaliReport={previewKundaliReport} />,
    poojas: <PoojaServicesPanel records={serviceRecords} search={globalSearch} saving={savingAction.includes('Save Pooja') || savingAction.includes('Delete Pooja')} onSave={saveService} onDelete={deleteService} />,
    services: <ServiceCatalogPanel records={content.services || []} search={globalSearch} saving={savingAction.includes('Save service') || savingAction.includes('Delete service')} onSave={saveServiceCatalog} onDelete={deleteServiceCatalogItem} />,
    library: <LibraryPanel entries={libraryEntries} search={globalSearch} saving={savingAction.includes('library') || savingAction.includes('Shlok') || savingAction.includes('popularity')} onSave={saveLibraryEntry} onDelete={deleteLibraryEntry} onTogglePopular={togglePopular} onSetDailyShlok={setDailyShlok} />,
    store: (
      <div className="space-y-4">
        {!STORE_AND_GEMSTONES_ENABLED && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
            <strong>Live Site Notice:</strong> Store &amp; Gemstones public website par abhi temporary hidden hain (payment gateway verification ke liye). Sabhi {productRecords.length} products Supabase me safe hain — future me wapas ON karne ke liye <code className="font-mono font-bold">src/config/features.js</code> me <code className="font-mono font-bold">STORE_AND_GEMSTONES_ENABLED = true</code> karein.
          </div>
        )}
        <ProductsPanel records={productRecords} search={globalSearch} saving={savingAction.includes('product')} onSave={saveProduct} onDelete={deleteProduct} />
      </div>
    ),
    reviews: <ReviewsPanel reviews={reviews} search={globalSearch} saving={savingAction.includes('review')} onToggleApprove={toggleReviewApproval} onDelete={deleteReview} />,
    updates: <SiteUpdatesPanel settings={settings} instructions={instructions} saving={savingAction.includes('setting') || savingAction.includes('notice')} onSaveSetting={saveSetting} onSaveInstruction={saveInstruction} onDeleteInstruction={deleteInstruction} onUpdateInstruction={updateInstruction} />
  }[activeView];

  return (
    <div className="min-h-screen bg-[#FFF8EC] text-[#3D1F2C]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-[#E4D4B8] bg-[#F2E2C7] lg:block">
        <SideNavigation activeView={activeView} onNavigate={setActiveView} onSignOut={handleSignOut} />
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button type="button" className="absolute inset-0 bg-black/70" onClick={() => setMobileNavOpen(false)} aria-label="Close navigation drawer" />
          <aside className="absolute inset-y-0 left-0 w-[min(19rem,88vw)] border-r border-[#E4D4B8] bg-[#F2E2C7] shadow-2xl">
            <SideNavigation activeView={activeView} onNavigate={setActiveView} onSignOut={handleSignOut} mobile onClose={() => setMobileNavOpen(false)} />
          </aside>
        </div>
      )}

      <div className="min-h-screen lg:pl-72">
        <header className="sticky top-0 z-20 border-b border-[#E4D4B8] bg-[#FFF8EC]/95 backdrop-blur-xl">
          <div className="flex min-h-[4.5rem] flex-wrap items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <button type="button" onClick={() => setMobileNavOpen(true)} className="rounded-xl border border-[#E4D4B8] p-2.5 text-[#7A1E2D] hover:bg-[#F5E9D1] lg:hidden" aria-label="Open navigation">
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs text-[#765D64]">
                <span>व्यवस्थापन / Admin</span><ChevronRight className="h-3 w-3" />
                <span className="truncate text-[#7A1E2D]">{activeSection.label}</span>
              </div>
              <h1 className="mt-1 flex items-center gap-2 text-base font-bold sm:text-lg">
                <ActiveIcon className="hidden h-5 w-5 text-[#F57C00] sm:block" />
                {activeSection.label} <span className="hidden text-xs font-medium text-[#765D64] sm:inline">/ {activeSection.hindi}</span>
              </h1>
            </div>
            <div className="relative order-3 w-full sm:order-none sm:w-auto sm:flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#765D64]" />
              <input
                type="search"
                value={globalSearch}
                onChange={event => setGlobalSearch(event.target.value)}
                placeholder="सब खोजें / Search everything"
                aria-label="Search across admin records"
                className="h-10 w-full rounded-xl border border-[#E4D4B8] bg-[#FFFCF5] pl-9 pr-3 text-sm text-[#3D1F2C] outline-none placeholder:text-[#90777D] focus:border-[#F57C00] focus:ring-2 focus:ring-[#F57C00]/20"
              />
              {globalSearch.trim().length >= 2 && (
                <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-[#E4D4B8] bg-[#FFFCF5] shadow-2xl">
                  {searchResults.length ? searchResults.map(result => (
                    <button
                      type="button"
                      key={`${result.view}-${result.id}`}
                      onClick={() => { setActiveView(result.view); setGlobalSearch(result.title); }}
                      className="block w-full border-b border-[#E4D4B8] px-4 py-3 text-left last:border-0 hover:bg-[#F5E9D1]"
                    >
                      <span className="block truncate text-sm font-semibold text-[#3D1F2C]">{result.title}</span>
                      <span className="mt-1 block text-[11px] text-[#765D64]">{result.detail}</span>
                    </button>
                  )) : <p className="px-4 py-3 text-xs text-[#765D64]">कोई रिकॉर्ड नहीं मिला / No matching records</p>}
                </div>
              )}
            </div>
            <div className="inline-flex h-9 items-center gap-2 rounded-full border border-[#E4D4B8] bg-[#F5E9D1] px-3 text-[11px] font-bold text-[#7A1E2D]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#F57C00]" aria-hidden="true" />
              <span>Acharya Ankit Mishra</span>
              <span className="hidden text-[10px] font-medium text-[#765D64] xl:inline">· Admin</span>
            </div>
            <div className={`inline-flex h-9 items-center gap-2 rounded-full border px-3 text-[11px] font-bold ${connected ? 'border-[#22C55E]/30 bg-[#22C55E]/10 text-[#166534]' : 'border-[#EF4444]/30 bg-[#EF4444]/10 text-[#B42318]'}`}>
              <span className={`h-2 w-2 rounded-full ${connected ? 'bg-[#22C55E]' : 'bg-[#EF4444]'}`} />
              <span className="hidden sm:inline">{connected ? 'Supabase Connected' : 'Supabase not connected'}</span>
              <span className="sm:hidden">{connected ? 'Connected' : 'Offline'}</span>
            </div>
            <button
              type="button"
              onClick={() => refreshBookingsOnly({ silent: false })}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E4D4B8] px-2.5 text-xs font-bold text-[#7A1E2D] transition hover:border-[#F57C00] hover:bg-[#F5E9D1]"
              title="Refresh live bookings"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingBookings ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Live Sync</span>
            </button>
            <a href="/" target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E4D4B8] px-3 text-xs font-bold text-[#7A1E2D] transition hover:border-[#F57C00] hover:bg-[#F5E9D1]">
              <span className="hidden sm:inline">Live Site</span><ArrowUpRight className="h-4 w-4" />
            </a>
            <button type="button" onClick={handleSignOut} className="hidden h-9 items-center gap-2 rounded-xl border border-[#E4D4B8] px-3 text-xs font-semibold text-[#6D5960] hover:border-[#EF4444]/40 hover:text-[#B42318] sm:inline-flex">
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-[1600px] px-4 pb-28 pt-5 sm:px-6 sm:pt-7 lg:px-8 lg:pb-10">
          {dataErrors.length > 0 && (
            <section role="alert" className="mb-5 flex flex-col gap-3 rounded-2xl border border-[#EF4444]/35 bg-[#FCE8E6] p-4 sm:flex-row sm:items-start">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#EF4444]" />
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-bold text-[#B42318]">कुछ डेटाबेस सेक्शन तैयार नहीं हैं / Database setup needs attention</h2>
                <ul className="mt-2 list-inside list-disc space-y-1 text-xs leading-5 text-[#8B3A3A]">
                  {dataErrors.slice(0, 5).map(error => <li key={error}>{error}</li>)}
                </ul>
                <p className="mt-2 text-[11px] text-[#6D5960]">Supabase SQL Editor में admin dashboard migration चलाएँ; records हटाने की जरूरत नहीं है.</p>
              </div>
              <button type="button" onClick={() => window.location.reload()} className="shrink-0 rounded-xl border border-[#EF4444]/30 px-3 py-2 text-xs font-bold text-[#B42318] hover:bg-[#EF4444]/10">
                फिर से जाँचें / Retry
              </button>
            </section>
          )}

          {dataLoading && (
            <div className="mb-5 flex items-center gap-3 rounded-2xl border border-[#E4D4B8] bg-[#FFFCF5] px-4 py-3 text-xs text-[#6D5960]" role="status">
              <Spinner className="h-4 w-4" /> Supabase से dashboard data लोड हो रहा है…
            </div>
          )}

          {visiblePanel}
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[#E4D4B8] bg-[#FFFCF5]/95 px-1 pb-[env(safe-area-inset-bottom)] pt-1 backdrop-blur-xl lg:hidden" aria-label="Mobile admin tabs">
        {NAV_ITEMS.slice(0, 4).map(({ id, label, icon: Icon }) => (
          <button
            type="button"
            key={id}
            onClick={() => setActiveView(id)}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[9px] font-bold ${activeView === id ? 'text-[#7A1E2D]' : 'text-[#765D64]'}`}
          >
            <Icon className={`h-5 w-5 ${activeView === id ? 'text-[#F57C00]' : ''}`} />
            <span className="max-w-full truncate">{label}</span>
          </button>
        ))}
        <button type="button" onClick={() => setMobileNavOpen(true)} className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[9px] font-bold text-[#765D64]">
          <Menu className="h-5 w-5" /><span>More / अन्य</span>
        </button>
      </nav>

      <Toast toast={toast} onClose={() => setToast(null)} />
      <ConfirmationDialog
        confirmation={confirmation}
        busy={Boolean(savingAction)}
        onCancel={() => setConfirmation(null)}
        onConfirm={confirmPendingAction}
      />
    </div>
  );
}
