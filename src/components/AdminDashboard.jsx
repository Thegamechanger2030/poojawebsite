import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, ClipboardList, LogOut, Save, ShieldCheck, UserPlus, ExternalLink } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useSiteContent } from '../context/SiteContentContext';

const COLLECTIONS = [
  { key: 'pujas', label: 'Puja catalog' },
  { key: 'pujaCategories', label: 'Puja categories' },
  { key: 'festivals', label: 'Festivals & vrats' },
  { key: 'products', label: 'Shop products' },
  { key: 'services', label: 'Services' },
  { key: 'reviews', label: 'Customer reviews' }
];

const BOOKING_STATUSES = ['new', 'confirmed', 'completed', 'cancelled'];

export default function AdminDashboard() {
  const { content, defaults, isConfigured, loadError, saveCollection } = useSiteContent();
  const [session, setSession] = useState(null);
  const [adminChecked, setAdminChecked] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedCollection, setSelectedCollection] = useState(COLLECTIONS[0].key);
  const [drafts, setDrafts] = useState({});
  const [bookings, setBookings] = useState([]);
  const [partners, setPartners] = useState([]);
  const [activeView, setActiveView] = useState('content');
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setErrorMessage(error.message);
      setSession(data?.session || null);
      setAdminChecked(!data?.session);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setAdminChecked(!nextSession);
      setIsAdmin(false);
      setErrorMessage('');
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase || !session) return;
    let active = true;

    async function verifyAdmin() {
      const { data, error } = await supabase
        .from('admin_users')
        .select('user_id')
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (!active) return;
      setAdminChecked(true);
      if (error) {
        setErrorMessage(`Could not verify admin access: ${error.message}`);
        return;
      }
      if (!data) {
        await supabase.auth.signOut();
        setSession(null);
        setErrorMessage('This account is not registered as a site administrator.');
        return;
      }
      setIsAdmin(true);
    }

    verifyAdmin();
    return () => {
      active = false;
    };
  }, [session]);

  useEffect(() => {
    if (!isAdmin || activeView !== 'bookings' || !supabase) return;
    let active = true;

    async function loadBookings() {
      setBusy(true);
      const { data, error } = await supabase
        .from('bookings')
        .select('id, order_code, items, total, customer, booking_date, status')
        .order('created_at', { ascending: false });
      if (!active) return;
      setBusy(false);
      if (error) setErrorMessage(`Could not load bookings: ${error.message}`);
      else setBookings(data);
    }

    loadBookings();
    return () => {
      active = false;
    };
  }, [isAdmin, activeView]);

  useEffect(() => {
    if (!isAdmin || activeView !== 'partners' || !supabase) return;
    let active = true;

    async function loadPartners() {
      setBusy(true);
      setErrorMessage('');
      const { data, error } = await supabase
        .from('partner_applications')
        .select('id, role, full_name, phone, email, city, experience, specialization, address, document_path, document_name, document_size, status, review_notes, reviewed_at, created_at')
        .order('created_at', { ascending: false });
      if (!active) return;
      setBusy(false);
      if (error) setErrorMessage(`Could not load partner applications: ${error.message}`);
      else setPartners(data || []);
    }

    loadPartners();
    return () => {
      active = false;
    };
  }, [isAdmin, activeView]);

  const handleSignIn = async (event) => {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setErrorMessage('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setErrorMessage(error.message);
    else setPassword('');
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setErrorMessage(`Could not sign out: ${error.message}`);
  };

  const handleSaveContent = async (value) => {
    setBusy(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      await saveCollection(selectedCollection, value);
      setDrafts(current => ({ ...current, [selectedCollection]: JSON.stringify(value, null, 2) }));
      setSuccessMessage('Changes saved and published to the website.');
    } catch (error) {
      setErrorMessage(`Could not save this collection: ${error.message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleEditorSave = async () => {
    let parsed;
    try {
      parsed = JSON.parse(drafts[selectedCollection] ?? JSON.stringify(content[selectedCollection], null, 2));
    } catch (error) {
      setErrorMessage(`Invalid JSON: ${error.message}`);
      return;
    }
    if (!Array.isArray(parsed)) {
      setErrorMessage('A collection must be a JSON array.');
      return;
    }
    await handleSaveContent(parsed);
  };

  const handleRestoreDefaults = async () => {
    const collectionLabel = COLLECTIONS.find(collection => collection.key === selectedCollection)?.label || selectedCollection;
    const confirmed = window.confirm(
      `Restore starter data for ${collectionLabel}? This will replace the saved content for this collection on the website.`
    );
    if (!confirmed) return;
    await handleSaveContent(defaults[selectedCollection]);
  };

  const updateBookingStatus = async (bookingId, status) => {
    setBusy(true);
    setErrorMessage('');
    const { error } = await supabase
      .from('bookings')
      .update({ status })
      .eq('id', bookingId);
    setBusy(false);
    if (error) {
      setErrorMessage(`Could not update booking: ${error.message}`);
      return;
    }
    setBookings(current => current.map(booking => (
      booking.id === bookingId ? { ...booking, status } : booking
    )));
    setSuccessMessage('Booking status updated.');
  };

  const reviewPartner = async (partnerId, status) => {
    if (!supabase) return;
    setBusy(true);
    setErrorMessage('');
    setSuccessMessage('');
    const { data, error } = await supabase.rpc('review_partner_application', {
      p_partner_id: partnerId,
      p_status: status,
      p_review_notes: status === 'approved'
        ? 'Approved after manual credential review.'
        : 'Rejected after manual credential review.'
    });
    setBusy(false);
    if (error) {
      setErrorMessage(`Could not update partner application: ${error.message}`);
      return;
    }
    if (!data) {
      setErrorMessage('Partner review was not confirmed by the server.');
      return;
    }
    setPartners(current => current.map(partner => (
      partner.id === partnerId
        ? { ...partner, status, reviewed_at: new Date().toISOString() }
        : partner
    )));
    setSuccessMessage(`Partner application ${status}.`);
  };

  const openPartnerDocument = async (documentPath) => {
    if (!supabase || !documentPath) return;
    const { data, error } = await supabase.storage
      .from('partner-documents')
      .createSignedUrl(documentPath, 300);
    if (error) {
      setErrorMessage(`Could not open partner document: ${error.message}`);
      return;
    }
    if (data?.signedUrl) window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  };

  if (!isConfigured) {
    return (
      <section className="mx-auto my-10 max-w-3xl rounded-3xl border border-amber-300 bg-white p-6 shadow-lg sm:p-10">
        <div className="flex items-start gap-4">
          <AlertCircle className="mt-1 h-7 w-7 shrink-0 text-amber-700" />
          <div>
            <h1 className="font-serif text-2xl font-bold text-rose-950">Admin dashboard unavailable</h1>
            <p className="mt-3 text-sm leading-6 text-stone-700">
              Admin access is temporarily unavailable. Please try again later.
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (!session) {
    return (
      <section className="mx-auto my-10 max-w-md rounded-3xl border border-amber-300 bg-white p-6 shadow-lg sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <span className="rounded-2xl bg-rose-950 p-3 text-amber-300"><ShieldCheck className="h-6 w-6" /></span>
          <div>
            <h1 className="font-serif text-2xl font-bold text-rose-950">Admin sign in</h1>
            <p className="text-sm text-stone-600">Authorized administrators only</p>
          </div>
        </div>
        {(errorMessage || loadError) && (
          <StatusMessage type="error">{errorMessage || loadError}</StatusMessage>
        )}
        <form onSubmit={handleSignIn} className="space-y-4">
          <label className="block text-sm font-semibold text-stone-800">
            Email
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={event => setEmail(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-amber-300 bg-amber-50/50 px-3 py-2.5 text-stone-900"
            />
          </label>
          <label className="block text-sm font-semibold text-stone-800">
            Password
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={event => setPassword(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-amber-300 bg-amber-50/50 px-3 py-2.5 text-stone-900"
            />
          </label>
          <button disabled={busy} className="w-full rounded-xl bg-rose-950 px-4 py-3 font-bold text-amber-200 disabled:opacity-60">
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </section>
    );
  }

  if (!adminChecked || !isAdmin) {
    return (
      <section className="mx-auto my-10 max-w-3xl rounded-3xl border border-amber-300 bg-white p-8 text-center shadow-lg">
        <ShieldCheck className="mx-auto h-8 w-8 text-amber-700" />
        <p className="mt-3 font-semibold text-stone-800">Verifying administrator access…</p>
        {errorMessage && <div className="mt-4"><StatusMessage type="error">{errorMessage}</StatusMessage></div>}
      </section>
    );
  }

  return (
    <section className="mx-auto my-8 max-w-7xl px-4 sm:px-6">
      <div className="rounded-3xl border border-amber-300 bg-white p-5 shadow-lg sm:p-8">
        <div className="flex flex-col justify-between gap-4 border-b border-amber-200 pb-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-amber-800">Maa Rajrajeshwari Pooja</p>
            <h1 className="mt-1 font-serif text-3xl font-bold text-rose-950">Admin dashboard</h1>
            <p className="mt-1 text-sm text-stone-600">{session.user.email}</p>
          </div>
          <button onClick={handleSignOut} className="inline-flex items-center gap-2 self-start rounded-xl border border-amber-300 px-4 py-2 text-sm font-semibold text-rose-950 hover:bg-amber-50">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>

        {(loadError || errorMessage) && <div className="mt-4"><StatusMessage type="error">{errorMessage || loadError}</StatusMessage></div>}
        {successMessage && <div className="mt-4"><StatusMessage type="success">{successMessage}</StatusMessage></div>}

        <div className="mt-6 flex flex-wrap gap-2">
          <button onClick={() => setActiveView('content')} className={tabClass(activeView === 'content')}>
            <Save className="h-4 w-4" /> Site content
          </button>
          <button onClick={() => setActiveView('bookings')} className={tabClass(activeView === 'bookings')}>
            <ClipboardList className="h-4 w-4" /> Booking requests
          </button>
          <button onClick={() => setActiveView('partners')} className={tabClass(activeView === 'partners')}>
            <UserPlus className="h-4 w-4" /> Partner applications
          </button>
        </div>

        {activeView === 'content' ? (
          <div className="mt-6 grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
            <nav aria-label="Content collections" className="flex gap-2 overflow-x-auto lg:flex-col">
              {COLLECTIONS.map(collection => (
                <button
                  key={collection.key}
                  onClick={() => setSelectedCollection(collection.key)}
                  className={`shrink-0 rounded-xl px-3 py-2 text-left text-sm font-semibold lg:w-full ${selectedCollection === collection.key ? 'bg-rose-950 text-amber-200' : 'bg-amber-50 text-stone-700 hover:bg-amber-100'}`}
                >
                  {collection.label}
                </button>
              ))}
            </nav>
            <div className="min-w-0">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-xl font-bold text-stone-900">
                    {COLLECTIONS.find(collection => collection.key === selectedCollection)?.label}
                  </h2>
                  <p className="mt-1 text-xs text-stone-600">Edit the JSON records below. Keep each record's fields and data types valid for the website.</p>
                </div>
                <button onClick={handleRestoreDefaults} disabled={busy} className="rounded-xl border border-amber-400 px-3 py-2 text-xs font-bold text-rose-950 hover:bg-amber-50 disabled:opacity-60">
                  Restore starter data
                </button>
              </div>
              <label className="sr-only" htmlFor="content-json">JSON content editor</label>
              <textarea
                id="content-json"
                spellCheck="false"
                value={drafts[selectedCollection] ?? JSON.stringify(content[selectedCollection], null, 2)}
                onChange={event => setDrafts(current => ({ ...current, [selectedCollection]: event.target.value }))}
                className="mt-4 min-h-[420px] w-full rounded-2xl border border-stone-300 bg-stone-950 p-4 font-mono text-xs leading-5 text-amber-100 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-300"
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-stone-500">Changes publish as soon as they are saved.</span>
                <button onClick={handleEditorSave} disabled={busy} className="rounded-xl bg-rose-950 px-5 py-2.5 text-sm font-bold text-amber-200 hover:bg-rose-900 disabled:opacity-60">
                  {busy ? 'Saving…' : 'Save and publish'}
                </button>
              </div>
            </div>
          </div>
        ) : activeView === 'bookings' ? (
          <div className="mt-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-stone-900">Booking requests</h2>
                <p className="text-sm text-stone-600">Private customer details are visible only to registered admins.</p>
              </div>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-rose-950">{bookings.length} total</span>
            </div>
            {busy && bookings.length === 0 ? (
              <p className="rounded-xl bg-amber-50 p-5 text-sm text-stone-700">Loading booking requests…</p>
            ) : bookings.length === 0 ? (
              <p className="rounded-xl bg-amber-50 p-5 text-sm text-stone-700">No booking requests yet.</p>
            ) : (
              <div className="space-y-4">
                {bookings.map(booking => (
                  <article key={booking.id} className="rounded-2xl border border-amber-200 p-4 sm:p-5">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div>
                        <p className="font-mono text-xs font-bold text-rose-900">{booking.order_code}</p>
                        <h3 className="mt-1 text-lg font-bold text-stone-900">{booking.customer?.name || 'Customer'}</h3>
                        <p className="text-sm text-stone-700">{booking.customer?.phone}</p>
                        <p className="mt-1 text-xs text-stone-500">{new Date(booking.created_at || booking.booking_date).toLocaleString()}</p>
                      </div>
                      <label className="text-xs font-semibold text-stone-600">
                        Status
                        <select
                          value={booking.status}
                          onChange={event => updateBookingStatus(booking.id, event.target.value)}
                          disabled={busy}
                          className="mt-1 block rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm text-stone-900"
                        >
                          {BOOKING_STATUSES.map(status => <option key={status} value={status}>{status}</option>)}
                        </select>
                      </label>
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl bg-amber-50 p-3 text-sm">
                        <p className="mb-1 font-bold text-rose-950">Items</p>
                        {(booking.items || []).map((item, index) => (
                          <p key={`${item.id || item.name}-${index}`} className="text-stone-700">
                            {item.name}{item.packageName ? ` — ${item.packageName}` : ''} × {item.quantity || 1}
                          </p>
                        ))}
                      </div>
                      <div className="rounded-xl bg-amber-50 p-3 text-sm">
                        <p className="font-bold text-rose-950">₹{Number(booking.total).toLocaleString()}</p>
                        <p className="mt-1 text-stone-700">{booking.customer?.date} · {booking.customer?.timeSlot}</p>
                        <p className="mt-1 text-stone-700">{booking.customer?.address || booking.customer?.city}</p>
                        <p className="mt-1 text-xs text-stone-500">Mode: {booking.customer?.pujaMode} · Payment: {booking.customer?.paymentMode}</p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="mt-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-stone-900">Partner applications</h2>
                <p className="text-sm text-stone-600">Applications remain pending until an administrator reviews credentials.</p>
              </div>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-rose-950">{partners.length} total</span>
            </div>
            {busy && partners.length === 0 ? (
              <p className="rounded-xl bg-amber-50 p-5 text-sm text-stone-700">Loading partner applications…</p>
            ) : partners.length === 0 ? (
              <p className="rounded-xl bg-amber-50 p-5 text-sm text-stone-700">No partner applications yet.</p>
            ) : (
              <div className="space-y-4">
                {partners.map(partner => (
                  <article key={partner.id} className="rounded-2xl border border-amber-200 p-4 sm:p-5">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-amber-800">{partner.role}</p>
                        <h3 className="mt-1 text-lg font-bold text-stone-900">{partner.full_name}</h3>
                        <p className="text-sm text-stone-700">{partner.phone} · {partner.email}</p>
                        <p className="mt-1 text-xs text-stone-500">{new Date(partner.created_at).toLocaleString()}</p>
                      </div>
                      <span className={`h-fit rounded-full px-3 py-1 text-xs font-bold ${
                        partner.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : partner.status === 'rejected'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-900'
                      }`}>
                        {partner.status === 'pending' ? 'Pending review' : partner.status}
                      </span>
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl bg-amber-50 p-3 text-sm text-stone-700">
                        <p><strong>City:</strong> {partner.city}</p>
                        <p className="mt-1"><strong>Experience:</strong> {partner.experience}</p>
                        <p className="mt-1"><strong>Specialization:</strong> {partner.specialization}</p>
                      </div>
                      <div className="rounded-xl bg-amber-50 p-3 text-sm text-stone-700">
                        <p><strong>Address:</strong> {partner.address}</p>
                        {partner.document_path && (
                          <button
                            type="button"
                            onClick={() => openPartnerDocument(partner.document_path)}
                            className="mt-2 inline-flex items-center gap-1 font-bold text-rose-900 hover:underline"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            View supporting document
                          </button>
                        )}
                      </div>
                    </div>
                    {partner.status === 'pending' && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => reviewPartner(partner.id, 'approved')}
                          className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
                        >
                          Approve application
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => reviewPartner(partner.id, 'rejected')}
                          className="rounded-xl border border-rose-300 px-4 py-2 text-xs font-bold text-rose-800 disabled:opacity-60"
                        >
                          Reject application
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function StatusMessage({ type, children }) {
  const success = type === 'success';
  return (
    <p role="status" className={`flex items-start gap-2 rounded-xl px-3 py-2 text-sm ${success ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'}`}>
      {success ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
      <span>{children}</span>
    </p>
  );
}

function tabClass(active) {
  return `inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold ${active ? 'bg-rose-950 text-amber-200' : 'bg-amber-50 text-stone-700 hover:bg-amber-100'}`;
}
