import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, LoaderCircle, MessageSquarePlus, Quote, ShieldCheck, Star, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useSiteContent } from '../context/SiteContentContext';
import { STORE_AND_GEMSTONES_ENABLED } from '../config/features';

function formatReviewDate(isoDate) {
  if (!isoDate) return '';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return String(isoDate);
  return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(d);
}

export default function Reviews() {
  const { user, profile } = useAuth();
  const { content } = useSiteContent();
  const sectionRef = useRef(null);
  const [reviews, setReviews] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [pujaName, setPujaName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [verifiedLinkData, setVerifiedLinkData] = useState(null);
  const [linkNotice, setLinkNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;

    async function loadApprovedReviews() {
      const { data, error: queryError } = await supabase
        .from('reviews')
        .select('id, reviewer_name, city, puja_name, rating, comment, is_verified, created_at')
        .is('library_slug', null)
        .eq('is_approved', true)
        .order('created_at', { ascending: false })
        .limit(24);
      if (!active || queryError || !Array.isArray(data)) return;
      setReviews(data);
    }

    async function handleEmailRatingLink() {
      const params = new URLSearchParams(window.location.search);
      const rateCode = params.get('rate');
      const rateToken = params.get('token');
      if (!rateCode || !rateToken) return;

      sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const { data, error: rpcError } = await supabase.rpc('get_booking_for_review', {
        p_order_code: rateCode,
        p_token: rateToken
      });
      if (!active) return;
      if (rpcError || !data) {
        setLinkNotice(rpcError?.message || 'Rating link is invalid or expired.');
        return;
      }
      if (data.valid === false) {
        setLinkNotice(data.message || 'Rating link is invalid or expired.');
        return;
      }
      if (data.already_reviewed) {
        setLinkNotice(`बुकिंग ${data.order_code} की रेटिंग पहले ही दर्ज हो चुकी है। धन्यवाद!`);
        return;
      }
      setVerifiedLinkData({ bookingId: data.booking_id, orderCode: data.order_code, token: rateToken });
      setName(data.reviewer_name || '');
      setCity(data.city || '');
      setPujaName(data.puja_name || '');
      setError('');
      setSubmittedSuccess(false);
      setModalOpen(true);
    }

    loadApprovedReviews();
    handleEmailRatingLink();
    return () => { active = false; };
  }, []);

  const openModal = () => {
    setVerifiedLinkData(null);
    setName(current => current || profile?.full_name || user?.user_metadata?.full_name || '');
    setCity(current => current || profile?.city || '');
    setError('');
    setSubmittedSuccess(false);
    setModalOpen(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!supabase) {
      setError('Online reviews are currently unavailable.');
      return;
    }
    if (name.trim().length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (comment.trim().length < 10) {
      setError('Please write at least 10 characters about your experience.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const { error: rpcError } = await supabase.rpc('submit_review_v2', {
        p_reviewer_name: name.trim(),
        p_city: city.trim(),
        p_puja_name: pujaName.trim() || 'Vedic Pooja & Consultation',
        p_rating: rating,
        p_comment: comment.trim(),
        p_booking_id: verifiedLinkData?.bookingId || null,
        p_review_token: verifiedLinkData?.token || null,
        p_library_slug: null
      });
      if (rpcError) throw rpcError;
      setSubmittedSuccess(true);
      setComment('');
      setPujaName('');
      setRating(5);
      if (verifiedLinkData) {
        setVerifiedLinkData(null);
        window.history.replaceState(null, '', `${window.location.pathname}#reviews-section`);
      }
    } catch (err) {
      setError(err.message || 'Could not submit your review. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const avgRating = reviews.length
    ? (reviews.reduce((sum, item) => sum + Number(item.rating || 5), 0) / reviews.length).toFixed(1)
    : '5.0';

  const serviceOptions = [
    ...(content?.pujas || []).map(p => p.name),
    'Vedic Kundali Consultation',
    ...(STORE_AND_GEMSTONES_ENABLED ? ['Rashi Ratna & Samagri Store'] : [])
  ];

  return (
    <section ref={sectionRef} id="reviews-section" className="py-16 bg-gradient-to-b from-amber-50 to-orange-50/50">
      <div className="max-w-7xl mx-auto px-4 space-y-10">
        {linkNotice && (
          <p role="status" className="mx-auto max-w-2xl rounded-2xl border border-amber-300 bg-amber-100/80 px-4 py-3 text-center text-xs font-semibold text-amber-950">
            {linkNotice}
          </p>
        )}

        {/* Section Title */}
        <div className="flex flex-col items-center text-center space-y-3 max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-1.5 bg-amber-100 border border-amber-300 px-3 py-1 rounded-full text-xs font-bold text-amber-900 uppercase tracking-wide">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            <span>
              {reviews.length > 0
                ? `सत्यापित यजमान अनुभव · ${avgRating} ★ (${reviews.length})`
                : 'सत्यापित यजमान अनुभव एवं रेटिंग'}
            </span>
          </div>
          <h2 className="text-3xl md:text-4xl font-bold font-serif text-stone-900">
            यजमान समीक्षा एवं अनुभव (Customer Reviews)
          </h2>
          <p className="text-stone-600 text-sm">
            बरेली, दिल्ली-एनसीआर, लखनऊ एवं अन्य शहरों से आचार्य अंकित मिश्रा जी के मार्गदर्शन में पूजा कराने वाले भक्तों के अनुभव
          </p>
          <button
            type="button"
            onClick={openModal}
            className="btn-primary px-5 py-2.5 text-xs shadow-md"
          >
            <MessageSquarePlus className="h-4 w-4" />
            <span>अपना अनुभव / Rating लिखें (Rate Us)</span>
          </button>
        </div>

        {/* Reviews Grid / Honest Empty State */}
        {reviews.length === 0 ? (
          <div className="cream-card mx-auto max-w-2xl rounded-3xl border border-amber-200 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-[#A83200]">
              <Star className="h-6 w-6 text-amber-500" />
            </div>
            <h3 className="font-serif text-lg font-bold text-stone-900">
              अभी कोई प्रकाशित समीक्षा उपलब्ध नहीं है
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-stone-600">
              हम केवल वास्तविक यजमानों द्वारा पूजा या परामर्श के बाद भेजी गई और Admin द्वारा सत्यापित समीक्षाएं ही यहाँ दिखाते हैं। यदि आपने पूजा/सेवा ली है, तो ऊपर दिए बटन से अपनी रेटिंग भेज सकते हैं।
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {reviews.map((rev) => (
              <div key={rev.id} className="cream-card p-6 flex flex-col justify-between relative bg-white rounded-3xl border border-amber-200 shadow-sm">
                <Quote className="w-8 h-8 text-amber-300/40 absolute top-4 right-4" />

                <div className="space-y-3">
                  {/* Rating */}
                  <div className="flex items-center gap-1" aria-label={`${rev.rating} out of 5 rating`}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        aria-hidden="true"
                        className={`h-4 w-4 ${star <= Number(rev.rating || 5) ? 'fill-amber-400 text-amber-500' : 'text-stone-300'}`}
                      />
                    ))}
                  </div>

                  <p className="text-xs text-stone-700 italic leading-relaxed pt-1">
                    "{rev.comment}"
                  </p>
                </div>

                <div className="pt-4 mt-4 border-t border-amber-200/60 flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="w-10 h-10 shrink-0 rounded-full border-2 border-amber-400 shadow-sm bg-orange-100 text-[#A83200] flex items-center justify-center font-bold"
                  >
                    {(rev.reviewer_name || 'भ').slice(0, 1)}
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-xs text-stone-900 font-serif flex items-center gap-1">
                      <span className="truncate">{rev.reviewer_name}</span>
                      {rev.is_verified && (
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-emerald-600 inline" title="Verified Devotee" />
                      )}
                    </div>
                    {rev.puja_name && <span className="text-[10px] text-rose-900 font-semibold block truncate">{rev.puja_name}</span>}
                    <span className="text-[10px] text-stone-500 block truncate">
                      {[rev.city, formatReviewDate(rev.created_at)].filter(Boolean).join(' • ')}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Submit a devotee review"
            className="w-full max-w-md overflow-hidden rounded-3xl border-2 border-amber-400 bg-amber-50 text-stone-900 shadow-2xl"
          >
            <div className="flex items-center justify-between bg-rose-950 p-5 text-white">
              <div className="flex items-center gap-2">
                <Star className="h-5 w-5 fill-amber-300 text-amber-300" />
                <div>
                  <h3 className="font-serif text-lg font-bold text-amber-300">Share Your Experience</h3>
                  <p className="text-[10px] text-amber-100/80">यजमान समीक्षा व रेटिंग दें</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-amber-200 hover:text-white"
                aria-label="Close review modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {submittedSuccess ? (
              <div className="space-y-4 p-6 text-center text-xs">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                <h4 className="font-serif text-lg font-bold text-stone-900">धन्यवाद! आपकी समीक्षा प्राप्त हुई</h4>
                <p className="leading-relaxed text-stone-600">
                  आपकी रेटिंग सुरक्षित रूप से दर्ज कर ली गई है। एडमिन स्वीकृति (Admin Approval) के बाद यह वेबसाइट पर प्रकाशित होगी।
                </p>
                <button type="button" onClick={() => setModalOpen(false)} className="btn-primary w-full py-2.5 text-xs">
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 p-5 text-xs sm:p-6">
                {error && (
                  <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 font-medium text-rose-900">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </p>
                )}

                {verifiedLinkData && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-900">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
                    <span>Verified Booking Rating · {verifiedLinkData.orderCode}</span>
                  </div>
                )}

                <div>
                  <span className="block font-semibold text-stone-800 mb-1.5">Your Rating <span className="text-rose-700">*</span></span>
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        aria-label={`${star} star${star > 1 ? 's' : ''}`}
                        aria-pressed={rating === star}
                        className="rounded-lg p-1 transition hover:scale-110"
                      >
                        <Star className={`h-7 w-7 ${star <= rating ? 'fill-amber-400 text-amber-500' : 'text-stone-300'}`} />
                      </button>
                    ))}
                    <span className="ml-2 font-bold text-rose-950">{rating} / 5</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block font-semibold text-stone-800">
                    Your Name <span className="text-rose-700">*</span>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={e => setName(e.target.value)}
                      placeholder="e.g. Rajesh Sharma"
                      className="mt-1 w-full rounded-xl border border-amber-300 bg-white px-3 py-2.5 text-xs text-stone-900 outline-none focus:border-amber-600"
                    />
                  </label>
                  <label className="block font-semibold text-stone-800">
                    City / शहर
                    <input
                      type="text"
                      value={city}
                      onChange={e => setCity(e.target.value)}
                      placeholder="e.g. Bareilly, U.P."
                      className="mt-1 w-full rounded-xl border border-amber-300 bg-white px-3 py-2.5 text-xs text-stone-900 outline-none focus:border-amber-600"
                    />
                  </label>
                </div>

                <label className="block font-semibold text-stone-800">
                  Pooja / Service
                  <input
                    type="text"
                    list="review-service-list"
                    value={pujaName}
                    onChange={e => setPujaName(e.target.value)}
                    placeholder="e.g. Griha Pravesh, Rudrabhishek, Kundali"
                    className="mt-1 w-full rounded-xl border border-amber-300 bg-white px-3 py-2.5 text-xs text-stone-900 outline-none focus:border-amber-600"
                  />
                  <datalist id="review-service-list">
                    {serviceOptions.map(item => <option key={item} value={item} />)}
                  </datalist>
                </label>

                <label className="block font-semibold text-stone-800">
                  Your Review / अनुभव <span className="text-rose-700">*</span>
                  <textarea
                    required
                    rows="3"
                    minLength={10}
                    maxLength={1500}
                    value={comment}
                    onChange={e => setComment(e.target.value)}
                    placeholder="Share how the puja, pandit ji, or samagri service was…"
                    className="mt-1 w-full rounded-xl border border-amber-300 bg-white px-3 py-2.5 text-xs text-stone-900 outline-none focus:border-amber-600"
                  />
                </label>

                <button type="submit" disabled={submitting} className="btn-primary w-full justify-center py-2.5 text-xs">
                  {submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Star className="h-4 w-4" />}
                  <span>{submitting ? 'Submitting…' : 'Submit Review'}</span>
                </button>
              </form>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
