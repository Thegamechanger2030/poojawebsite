import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, LoaderCircle, MessageSquarePlus, Star } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';

function formatReviewDate(isoDate) {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return String(isoDate);
  return new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric' }).format(date);
}

export default function LibraryRatingsBox({ librarySlug, libraryTitle = 'Digital Sanatan Library' }) {
  const { user, profile } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!supabase || !librarySlug) return undefined;
    let active = true;

    async function loadLibraryReviews() {
      setLoading(true);
      const { data, error: queryError } = await supabase
        .from('reviews')
        .select('id, reviewer_name, city, rating, comment, created_at')
        .eq('library_slug', librarySlug)
        .eq('is_approved', true)
        .order('created_at', { ascending: false })
        .limit(12);
      if (!active) return;
      if (!queryError && Array.isArray(data)) {
        setReviews(data);
      }
      setLoading(false);
    }

    loadLibraryReviews();
    return () => { active = false; };
  }, [librarySlug]);

  const openForm = () => {
    setName(current => current || profile?.full_name || user?.user_metadata?.full_name || '');
    setCity(current => current || profile?.city || '');
    setError('');
    setSubmitted(false);
    setShowForm(current => !current);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!supabase) {
      setError('Ratings are currently unavailable.');
      return;
    }
    if (name.trim().length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (comment.trim().length < 10) {
      setError('Please write at least 10 characters about your reading experience.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const { error: rpcError } = await supabase.rpc('submit_review_v2', {
        p_reviewer_name: name.trim(),
        p_city: city.trim(),
        p_puja_name: libraryTitle,
        p_rating: rating,
        p_comment: comment.trim(),
        p_booking_id: null,
        p_review_token: null,
        p_library_slug: librarySlug
      });
      if (rpcError) throw rpcError;
      setSubmitted(true);
      setComment('');
      setRating(5);
    } catch (err) {
      setError(err.message || 'Could not submit your rating. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const avgRating = reviews.length
    ? (reviews.reduce((sum, item) => sum + Number(item.rating || 5), 0) / reviews.length).toFixed(1)
    : null;

  return (
    <section
      id="library-ratings-section"
      aria-labelledby="library-ratings-title"
      className="mt-10 rounded-3xl border border-[#e3d2b8] bg-[#fffaf2] p-5 shadow-sm sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e8dac5] pb-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#9b542b]">
            {avgRating ? `पाठक रेटिंग · ${avgRating} ★ (${reviews.length})` : 'पाठक रेटिंग एवं अनुभव'}
          </p>
          <h2 id="library-ratings-title" className="mt-1 font-serif text-xl font-semibold text-[#482923]">
            {librarySlug === '__library_section__' ? 'डिजिटल लाइब्रेरी समीक्षा व रेटिंग' : 'इस पाठ / स्तोत्र की रेटिंग दें'}
          </h2>
        </div>

        <button
          type="button"
          onClick={openForm}
          className="inline-flex items-center gap-2 rounded-full bg-[#8B261D] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#6F1D17]"
        >
          <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
          <span>{showForm ? 'बंद करें' : 'रेटिंग दें (Rate ★)'}</span>
        </button>
      </div>

      {showForm && (
        <div className="mt-5 rounded-2xl border border-[#e3d2b8] bg-white p-4 sm:p-5">
          {submitted ? (
            <div className="space-y-2 py-3 text-center text-xs text-emerald-950">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
              <p className="font-bold text-sm">धन्यवाद! आपकी रेटिंग प्राप्त हो गई है।</p>
              <p className="text-stone-600">एडमिन स्वीकृति (Admin Approval) के बाद यह यहाँ प्रदर्शित होगी।</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              {error && (
                <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 font-medium text-rose-900">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </p>
              )}

              <div>
                <span className="mb-1.5 block font-semibold text-[#482923]">Rating <span className="text-rose-700">*</span></span>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map(star => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`${star} star${star > 1 ? 's' : ''}`}
                      aria-pressed={rating === star}
                      className="rounded-lg p-1 transition hover:scale-110"
                    >
                      <Star className={`h-6 w-6 ${star <= rating ? 'fill-amber-400 text-amber-500' : 'text-stone-300'}`} />
                    </button>
                  ))}
                  <span className="ml-2 font-bold text-[#482923]">{rating} / 5</span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block font-semibold text-[#482923]">
                  आपका नाम <span className="text-rose-700">*</span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="उदा. राजेश शर्मा"
                    className="mt-1 w-full rounded-xl border border-[#dcc8ac] bg-[#fffdf9] px-3 py-2 text-xs text-stone-900 outline-none focus:border-[#8B261D]"
                  />
                </label>
                <label className="block font-semibold text-[#482923]">
                  शहर / City
                  <input
                    type="text"
                    value={city}
                    onChange={e => setCity(e.target.value)}
                    placeholder="उदा. बरेली"
                    className="mt-1 w-full rounded-xl border border-[#dcc8ac] bg-[#fffdf9] px-3 py-2 text-xs text-stone-900 outline-none focus:border-[#8B261D]"
                  />
                </label>
              </div>

              <label className="block font-semibold text-[#482923]">
                अनुभव लिखें <span className="text-rose-700">*</span>
                <textarea
                  required
                  rows="3"
                  minLength={10}
                  maxLength={1500}
                  value={comment}
                  onChange={e => setComment(e.target.value)}
                  placeholder="पाठ, अर्थ या पठन अनुभव के बारे में लिखें…"
                  className="mt-1 w-full rounded-xl border border-[#dcc8ac] bg-[#fffdf9] px-3 py-2 text-xs text-stone-900 outline-none focus:border-[#8B261D]"
                />
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-full bg-[#A83200] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#812800] disabled:opacity-60"
              >
                {submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Star className="h-4 w-4" />}
                <span>{submitting ? 'Submitting…' : 'Submit Rating'}</span>
              </button>
            </form>
          )}
        </div>
      )}

      <div className="mt-5">
        {loading ? (
          <p className="text-xs text-[#80695a]">Loading ratings…</p>
        ) : reviews.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#dcc8ac] bg-white/60 px-4 py-5 text-center text-xs text-[#70594b]">
            अभी कोई प्रकाशित पाठक रेटिंग नहीं है। ऊपर दिए <strong>रेटिंग दें (Rate ★)</strong> बटन से अपना वास्तविक अनुभव साझा करें।
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {reviews.map(rev => (
              <article key={rev.id} className="rounded-2xl border border-[#e7d8c4] bg-white p-4 text-xs shadow-sm">
                <div className="flex items-center gap-1" aria-label={`${rev.rating} out of 5 stars`}>
                  {[1, 2, 3, 4, 5].map(star => (
                    <Star
                      key={star}
                      aria-hidden="true"
                      className={`h-3.5 w-3.5 ${star <= Number(rev.rating || 5) ? 'fill-amber-400 text-amber-500' : 'text-stone-300'}`}
                    />
                  ))}
                </div>
                <p className="mt-2 italic leading-relaxed text-stone-700">"{rev.comment}"</p>
                <p className="mt-3 border-t border-[#efe4d3] pt-2 text-[11px] font-semibold text-[#5b4030]">
                  {rev.reviewer_name}
                  {[rev.city, formatReviewDate(rev.created_at)].filter(Boolean).length > 0 && (
                    <span className="font-normal text-[#80695a]">
                      {' · '}{[rev.city, formatReviewDate(rev.created_at)].filter(Boolean).join(' • ')}
                    </span>
                  )}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
