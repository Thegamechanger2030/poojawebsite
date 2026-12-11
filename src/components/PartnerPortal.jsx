import React, { useEffect, useState } from 'react';
import {
  AlertCircle, CalendarDays, Clock, LoaderCircle,
  LogOut, MapPin, MessageCircle, ShieldCheck, UserCheck
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { getBookingPaymentBreakdown } from '../utils/bookingPayment';

export default function PartnerPortal({ onOpenAuth, onOpenPartnerRegistration }) {
  const { user, authLoading, partnerRecord, signOut, isConfigured } = useAuth();
  const [assignedBookings, setAssignedBookings] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!supabase || !user || partnerRecord?.status !== 'approved') return undefined;
    let active = true;

    async function loadAssignedBookings() {
      setLoadingBookings(true);
      const { data, error: queryError } = await supabase
        .from('bookings')
        .select('id, order_code, items, total, customer, booking_date, status, payment_status, created_at')
        .eq('assigned_partner_id', partnerRecord.id)
        .order('booking_date', { ascending: true });
      if (!active) return;
      if (queryError) setError(queryError.message);
      else setAssignedBookings(data || []);
      setLoadingBookings(false);
    }

    loadAssignedBookings();
    return () => { active = false; };
  }, [user, partnerRecord]);

  if (authLoading) {
    return (
      <section className="mx-auto max-w-4xl px-4 py-16 text-center text-stone-700">
        <LoaderCircle className="mx-auto h-7 w-7 animate-spin text-[#D94E1F]" />
        <p className="mt-3 text-sm font-semibold">Checking partner access…</p>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-14">
        <div className="rounded-3xl border-2 border-amber-300 bg-[#FFFDF9] p-8 text-center shadow-lg">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-950 text-amber-300">
            <UserCheck className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-serif text-2xl font-bold text-[#3D1F2C]">Pandit & Partner Portal</h1>
          <p className="mt-2 text-sm leading-relaxed text-stone-600">
            पंडित जी, ज्योतिषी एवं सामग्री सप्लायर अपने रजिस्टर्ड ईमेल से लॉगिन करके आवेदन की स्थिति और असाइन की गई पूजा बुकिंग देख सकते हैं।
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onOpenAuth}
              disabled={!isConfigured}
              className="btn-primary px-6 py-3 text-xs"
            >
              Partner Sign In
            </button>
            <button
              type="button"
              onClick={onOpenPartnerRegistration}
              className="rounded-full border border-amber-400 bg-white px-5 py-3 text-xs font-bold text-rose-950 hover:bg-amber-50"
            >
              Apply as New Partner
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (!partnerRecord) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-14">
        <div className="rounded-3xl border border-amber-300 bg-[#FFFDF9] p-8 text-center shadow-sm">
          <h1 className="font-serif text-2xl font-bold text-[#3D1F2C]">No Partner Application Linked</h1>
          <p className="mt-2 text-sm text-stone-600">
            Signed in as <strong>{user.email || user.phone}</strong>. No partner registration was found for this verified email.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={onOpenPartnerRegistration} className="btn-primary px-6 py-2.5 text-xs">
              Apply as Pandit / Astrologer / Supplier
            </button>
            <button type="button" onClick={signOut} className="rounded-full border border-stone-300 bg-white px-5 py-2.5 text-xs font-bold text-stone-700">
              Sign Out
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (partnerRecord.status !== 'approved') {
    return (
      <section className="mx-auto max-w-2xl px-4 py-14">
        <div className="rounded-3xl border-2 border-amber-300 bg-[#FFFDF9] p-8 shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-amber-200 pb-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-800">{partnerRecord.role}</p>
              <h1 className="font-serif text-2xl font-bold text-[#3D1F2C]">{partnerRecord.full_name}</h1>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${partnerRecord.status === 'rejected' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-900'}`}>
              {partnerRecord.status}
            </span>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-stone-700">
            {partnerRecord.status === 'pending'
              ? 'आपका आवेदन समीक्षाधीन (Pending Review) है। आचार्य अंकित मिश्रा जी की टीम द्वारा सत्यापन पूरा होने के बाद आप यहाँ असाइन की गई बुकिंग देख सकेंगे।'
              : 'आपका पिछला आवेदन स्वीकृत नहीं हो सका।'}
          </p>
          {partnerRecord.review_notes && (
            <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-stone-700">
              <strong>Review Note:</strong> {partnerRecord.review_notes}
            </p>
          )}
          <div className="mt-6 flex justify-end">
            <button type="button" onClick={signOut} className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 px-4 py-2 text-xs font-bold text-stone-700">
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-4 rounded-3xl border border-amber-300 bg-[#FFFDF9] p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-serif text-xl font-bold text-[#3D1F2C]">{partnerRecord.full_name}</h1>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                Approved {partnerRecord.role}
              </span>
            </div>
            <p className="text-xs text-stone-600">{partnerRecord.city} · {partnerRecord.specialization}</p>
          </div>
        </div>
        <button type="button" onClick={signOut} className="inline-flex items-center gap-1.5 self-start rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-stone-700 hover:bg-rose-50">
          <LogOut className="h-3.5 w-3.5" /> Sign Out
        </button>
      </div>

      {error && (
        <p role="alert" className="flex items-center gap-2 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-xs font-medium text-rose-900">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <h2 className="font-serif text-lg font-bold text-[#3D1F2C]">Assigned Pooja Bookings ({assignedBookings.length})</h2>
          {loadingBookings ? (
            <div className="flex items-center justify-center rounded-3xl border border-amber-200 bg-[#FFFDF9] p-10 text-sm text-stone-600">
              <LoaderCircle className="mr-2 h-5 w-5 animate-spin text-[#D94E1F]" /> Loading assigned bookings…
            </div>
          ) : assignedBookings.length === 0 ? (
            <div className="rounded-3xl border border-amber-200 bg-[#FFFDF9] p-8 text-center text-xs text-stone-600">
              No bookings assigned to you yet. When Admin assigns a booking to you, it will appear here.
            </div>
          ) : (
            assignedBookings.map(booking => {
              const c = booking.customer || {};
              const items = Array.isArray(booking.items) ? booking.items : [];
              const breakdown = getBookingPaymentBreakdown(booking);
              const phoneDigits = String(c.phone || '').replace(/\D/g, '');
              const waPhone = phoneDigits.length === 10 ? `91${phoneDigits}` : phoneDigits;
              return (
                <article key={booking.id} className="rounded-3xl border border-amber-300/80 bg-[#FFFDF9] p-5 shadow-sm text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-100 pb-3">
                    <span className="font-mono font-extrabold text-rose-950">{booking.order_code}</span>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-bold uppercase text-amber-900">{booking.status}</span>
                  </div>
                  <div className="mt-3 space-y-1.5">
                    <p className="text-sm font-bold text-stone-900">{c.name} · {c.phone}</p>
                    {c.gotra && <p className="text-stone-600">Gotra: <strong>{c.gotra}</strong></p>}
                    <p className="flex items-center gap-1.5 text-stone-700">
                      <CalendarDays className="h-3.5 w-3.5 text-[#D94E1F]" /> {c.date}
                      <Clock className="ml-2 h-3.5 w-3.5 text-[#D94E1F]" /> {c.timeSlot}
                    </p>
                    <p className="flex items-start gap-1.5 text-stone-700">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                      <span>{c.pujaMode === 'online' ? `Online E-Pooja (${c.city})` : (c.address || c.city)}</span>
                    </p>
                    <div className="pt-1 font-semibold text-stone-900">
                      {items.map((item, idx) => (
                        <div key={idx}>• {item.name}{item.packageName ? ` (${item.packageName})` : ''} × {item.quantity || 1}</div>
                      ))}
                    </div>
                    {breakdown.hasPuja && breakdown.balanceOnPoojaDay > 0 && (
                      <p className="pt-1 text-[11px] font-semibold text-emerald-900">
                        Total: ₹{breakdown.total.toLocaleString('en-IN')} · Advance: ₹{breakdown.payableNow.toLocaleString('en-IN')} · Pooja Day Balance: ₹{breakdown.balanceOnPoojaDay.toLocaleString('en-IN')}
                      </p>
                    )}
                  </div>
                  {waPhone && (
                    <div className="mt-4 flex flex-wrap gap-2 border-t border-amber-100 pt-3">
                      <a
                        href={`https://wa.me/${waPhone}?text=${encodeURIComponent(`Namaste ${c.name || ''} ji, main Maa Rajrajeshwari Pooja se ${partnerRecord.full_name} bol raha hoon regarding booking ${booking.order_code}.`)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#287447] px-3.5 py-2 font-bold text-white hover:bg-[#1d6038]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Devotee
                      </a>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>

        <aside className="h-fit space-y-3 rounded-3xl border border-amber-300 bg-[#FFFDF9] p-5 shadow-sm text-xs lg:col-span-5">
          <h2 className="font-serif text-lg font-bold text-[#3D1F2C]">Partner Details (Read-Only)</h2>
          <dl className="space-y-2 text-stone-700">
            <div>
              <dt className="font-bold text-stone-900">Role</dt>
              <dd className="capitalize">{partnerRecord.role}</dd>
            </div>
            <div>
              <dt className="font-bold text-stone-900">Phone & Email</dt>
              <dd>{partnerRecord.phone} · {partnerRecord.email}</dd>
            </div>
            <div>
              <dt className="font-bold text-stone-900">City & Experience</dt>
              <dd>{partnerRecord.city} · {partnerRecord.experience}</dd>
            </div>
            <div>
              <dt className="font-bold text-stone-900">Specialization</dt>
              <dd>{partnerRecord.specialization}</dd>
            </div>
            <div>
              <dt className="font-bold text-stone-900">Address</dt>
              <dd>{partnerRecord.address}</dd>
            </div>
          </dl>
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-950">
            केवल अधिकृत एडमिन (Admin) ही वेबसाइट, बुकिंग स्थिति या पार्टनर विवरण में बदलाव कर सकते हैं। किसी बदलाव के लिए एडमिन टीम से संपर्क करें।
          </p>
        </aside>
      </div>
    </section>
  );
}
