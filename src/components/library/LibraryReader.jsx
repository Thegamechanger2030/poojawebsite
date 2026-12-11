import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bookmark, BookmarkCheck, Minus, Plus } from 'lucide-react';
import { fetchLibraryContentBySlug, fetchRelatedLibraryContents } from '../../lib/library';
import { copyLibraryText, createLibraryShareText, readLibraryBookmarks, writeLibraryBookmarks } from '../../lib/libraryStorage';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { LibraryCard, LibraryError, LibrarySkeletons } from './LibraryCards';
import LibraryRatingsBox from './LibraryRatingsBox';
import { CATEGORY_LABELS } from './libraryLabels';

const LANGUAGES = [
  { id: 'hi', label: 'Hindi' },
  { id: 'sa', label: 'Sanskrit' },
  { id: 'en', label: 'English' }
];

function getReaderText(content, language) {
  return content?.content_by_language?.[language] || content?.content_by_language?.hi || '';
}

export default function LibraryReader({ slug, onOpenContent, onBackToLibrary, onBookPuja }) {
  const { user } = useAuth();
  const [content, setContent] = useState(null);
  const [relatedItems, setRelatedItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [relatedError, setRelatedError] = useState('');
  const [offlineNotice, setOfflineNotice] = useState('');
  const [language, setLanguage] = useState('hi');
  const [fontSize, setFontSize] = useState(19);
  const [bookmarked, setBookmarked] = useState(false);
  const [screenOn, setScreenOn] = useState(false);
  const [wakeLockError, setWakeLockError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const wakeLockRef = useRef(null);

  useEffect(() => {
    let active = true;

    fetchLibraryContentBySlug(slug)
      .then(async item => {
        if (!item) {
          if (active) setError('This library item could not be found.');
          return;
        }

        if (active) {
          setContent(item);
          setLanguage(item.languages?.includes('hi') ? 'hi' : (item.languages?.[0] || 'en'));
          try {
            const bookmarks = readLibraryBookmarks();
            setBookmarked(bookmarks.some(bookmark => bookmark.slug === item.slug));
          } catch (bookmarkReadError) {
            setActionMessage(bookmarkReadError.message);
          }
        }

        try {
          const items = await fetchRelatedLibraryContents({
            slug: item.slug,
            deity: item.deity,
            category: item.category
          });
          if (active) setRelatedItems(items);
        } catch (relatedFetchError) {
          if (active) setRelatedError(relatedFetchError.message);
        }
      })
      .catch(error => {
        if (!active) return;
        try {
          const savedItem = readLibraryBookmarks().find(bookmark => bookmark.slug === slug);
          if (savedItem?.content_by_language) {
            setContent(savedItem);
            setLanguage(savedItem.languages?.includes('hi') ? 'hi' : (savedItem.languages?.[0] || 'en'));
            setBookmarked(true);
            setOfflineNotice('You are viewing the saved offline copy of this item.');
          } else {
            setError(error.message);
          }
        } catch (storageError) {
          setError(`${error.message} ${storageError.message}`);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => () => {
    if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(error => {
        console.error('Could not release screen wake lock:', error);
      });
    }
  }, []);

  const text = getReaderText(content, language);
  const shareUrl = `${window.location.origin}/library/${slug}`;
  const shouldShowBooking = ['puja_vidhi', 'stotra', 'mantra'].includes(content?.category);
  const canKeepScreenOn = Boolean(navigator.wakeLock?.request);

  const handleBookmark = async () => {
    if (!content) return;
    try {
      const currentBookmarks = readLibraryBookmarks();
      const nextBookmarked = !bookmarked;
      const nextBookmarks = bookmarked
        ? currentBookmarks.filter(item => item.slug !== content.slug)
        : [content, ...currentBookmarks.filter(item => item.slug !== content.slug)];
      writeLibraryBookmarks(nextBookmarks);
      setBookmarked(nextBookmarked);

      if (user && supabase) {
        if (nextBookmarked) {
          await supabase.from('user_library_bookmarks').upsert({
            user_id: user.id,
            content_slug: content.slug,
            title: content.title,
            category: content.category
          }, { onConflict: 'user_id,content_slug' });
        } else {
          await supabase.from('user_library_bookmarks')
            .delete()
            .eq('user_id', user.id)
            .eq('content_slug', content.slug);
        }
      }

      setActionMessage(nextBookmarked ? (user ? 'Saved to your account & device.' : 'Saved on this device for offline reading.') : 'Removed from saved library items.');
    } catch (error) {
      setActionMessage(error.message);
    }
  };

  const handleCopy = async () => {
    try {
      await copyLibraryText(`${content.title}\n\n${text}\n\n${content.meaning_hindi || ''}`);
      setActionMessage('Text copied.');
    } catch (error) {
      setActionMessage(error.message);
    }
  };

  const handleWakeLock = async () => {
    setWakeLockError('');
    if (!canKeepScreenOn) {
      setWakeLockError('Keep Screen On is not supported by this browser.');
      return;
    }

    try {
      if (wakeLockRef.current) {
        await wakeLockRef.current.release();
        wakeLockRef.current = null;
        setScreenOn(false);
      } else {
        const sentinel = await navigator.wakeLock.request('screen');
        wakeLockRef.current = sentinel;
        sentinel.addEventListener('release', () => {
          wakeLockRef.current = null;
          setScreenOn(false);
        }, { once: true });
        setScreenOn(true);
      }
    } catch (error) {
      setWakeLockError(`Could not change the screen setting: ${error.message}`);
    }
  };

  const handleShare = () => {
    const shareText = createLibraryShareText(content.title, text, shareUrl);
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer');
  };

  if (loading) {
    return (
      <div className="min-h-[65vh] bg-[#f7f1e8] px-4 py-8 sm:px-6 sm:py-12">
        <div className="mx-auto max-w-4xl"><LibrarySkeletons count={2} /></div>
      </div>
    );
  }

  if (error || !content) {
    return (
      <div className="min-h-[65vh] bg-[#f7f1e8] px-4 py-10 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <button type="button" onClick={onBackToLibrary} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-[#80543c] hover:text-[#a83200]">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to library
          </button>
          <LibraryError message={error || 'This library item could not be found.'} />
        </div>
      </div>
    );
  }

  return (
    <article className="min-h-[65vh] bg-[#f7f1e8] px-4 pb-16 pt-7 text-[#382820] sm:px-6 sm:pt-10">
      <div className="mx-auto max-w-4xl">
        <button type="button" onClick={onBackToLibrary} className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#80543c] hover:text-[#a83200]">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Library
        </button>

        <header className="border-b border-[#e4d7c6] pb-6">
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-[#f1e1c8] px-3 py-1 text-xs font-semibold text-[#70472e]">{CATEGORY_LABELS[content.category] || content.category}</span>
            <span className="rounded-full border border-[#dfd0bc] px-3 py-1 text-xs font-semibold text-[#70594b]">{content.deity}</span>
          </div>
          <h1 className="library-devanagari mt-4 font-serif text-3xl font-semibold leading-tight text-[#482923] sm:text-4xl">{content.title}</h1>
          {content.summary && <p className="mt-3 max-w-3xl text-sm leading-6 text-[#70594b] sm:text-base">{content.summary}</p>}
        </header>

        {offlineNotice && <p role="status" className="mt-4 rounded-xl bg-[#edf4e9] px-4 py-3 text-sm text-[#365638]">{offlineNotice}</p>}

        <section aria-label="Reading tools" className="sticky top-[5.25rem] z-20 -mx-4 mt-5 border-y border-[#e4d7c6] bg-[#f7f1e8]/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:rounded-2xl sm:border sm:px-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1" role="group" aria-label="Choose reading language">
              {LANGUAGES.map(item => {
                const available = content.languages?.includes(item.id) && Boolean(content.content_by_language?.[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!available}
                    aria-pressed={language === item.id}
                    onClick={() => setLanguage(item.id)}
                    className={`rounded-full px-3 py-2 text-xs font-semibold transition ${
                      language === item.id
                        ? 'bg-[#a83200] text-white'
                        : 'text-[#70594b] hover:bg-[#efe2cf] disabled:cursor-not-allowed disabled:opacity-40'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
            <span className="mx-1 hidden h-6 border-l border-[#dfd0bc] sm:block" aria-hidden="true" />
            <div className="flex items-center gap-1" role="group" aria-label="Adjust text size">
              <button type="button" onClick={() => setFontSize(size => Math.max(16, size - 1))} disabled={fontSize <= 16} className="rounded-lg p-2 text-[#70594b] hover:bg-[#efe2cf] disabled:opacity-40" aria-label="Decrease font size">
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="min-w-10 text-center text-xs text-[#80695a]">{fontSize}px</span>
              <button type="button" onClick={() => setFontSize(size => Math.min(28, size + 1))} disabled={fontSize >= 28} className="rounded-lg p-2 text-[#70594b] hover:bg-[#efe2cf] disabled:opacity-40" aria-label="Increase font size">
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <button type="button" onClick={handleWakeLock} aria-pressed={screenOn} className={`rounded-full border px-3 py-2 text-xs font-semibold ${screenOn ? 'border-[#a83200] bg-[#a83200] text-white' : 'border-[#dfd0bc] text-[#70594b] hover:bg-[#efe2cf]'}`}>
              {screenOn ? 'Screen On' : 'Keep Screen On'}
            </button>
            <button type="button" onClick={handleBookmark} aria-pressed={bookmarked} className="inline-flex items-center gap-1.5 rounded-full border border-[#dfd0bc] px-3 py-2 text-xs font-semibold text-[#70594b] hover:bg-[#efe2cf]">
              {bookmarked ? <BookmarkCheck className="h-4 w-4" aria-hidden="true" /> : <Bookmark className="h-4 w-4" aria-hidden="true" />}
              {bookmarked ? 'Saved offline' : 'Save offline'}
            </button>
            <button type="button" onClick={handleShare} className="rounded-full bg-[#287447] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1d6038]">WhatsApp</button>
            <button type="button" onClick={handleCopy} className="rounded-full border border-[#dfd0bc] px-3 py-2 text-xs font-semibold text-[#70594b] hover:bg-[#efe2cf]">Copy text</button>
          </div>
        </section>

        {(actionMessage || wakeLockError) && (
          <p role="status" className="mt-3 text-sm text-[#674b3c]">{wakeLockError || actionMessage}</p>
        )}

        {content.audio_url && (
          <div className="mt-6 rounded-2xl border border-[#e4d7c6] bg-white/70 p-4">
            <audio controls preload="none" src={content.audio_url} className="w-full">
              Your browser does not support audio playback.
            </audio>
          </div>
        )}

        <section aria-labelledby="original-text-title" className="mt-7 rounded-3xl border border-[#e6d9c8] bg-[#fffaf2] p-5 shadow-sm sm:p-8">
          <h2 id="original-text-title" className="text-xs font-bold uppercase tracking-[0.15em] text-[#9b542b]">Original text</h2>
          <div
            lang={language}
            style={{ fontSize: `${fontSize}px` }}
            className="library-devanagari mt-4 whitespace-pre-line font-serif leading-[2.05] text-[#482923]"
          >
            {text}
          </div>
        </section>

        <section aria-label="Meaning and guidance" className="mt-6 space-y-3">
          {content.meaning_hindi && (
            <details open className="rounded-2xl border border-[#e4d7c6] bg-white/70 p-4 sm:p-5">
              <summary className="cursor-pointer font-semibold text-[#57392b]">हिंदी भावार्थ</summary>
              <p className="mt-3 text-sm leading-7 text-[#66534a]">{content.meaning_hindi}</p>
            </details>
          )}
          {content.meaning_english && (
            <details className="rounded-2xl border border-[#e4d7c6] bg-white/70 p-4 sm:p-5">
              <summary className="cursor-pointer font-semibold text-[#57392b]">English meaning</summary>
              <p className="mt-3 text-sm leading-7 text-[#66534a]">{content.meaning_english}</p>
            </details>
          )}
          {content.sanskrit_explanation && (
            <details className="rounded-2xl border border-[#e4d7c6] bg-white/70 p-4 sm:p-5">
              <summary className="cursor-pointer font-semibold text-[#57392b]">Sanskrit explanation</summary>
              <p className="mt-3 text-sm leading-7 text-[#66534a]">{content.sanskrit_explanation}</p>
            </details>
          )}
          {content.importance && (
            <details className="rounded-2xl border border-[#e4d7c6] bg-white/70 p-4 sm:p-5">
              <summary className="cursor-pointer font-semibold text-[#57392b]">Religious importance · Mahatva</summary>
              <p className="mt-3 text-sm leading-7 text-[#66534a]">{content.importance}</p>
            </details>
          )}
          {content.shubh_samay && (
            <details className="rounded-2xl border border-[#e4d7c6] bg-white/70 p-4 sm:p-5">
              <summary className="cursor-pointer font-semibold text-[#57392b]">When to perform · Shubh samay</summary>
              <p className="mt-3 text-sm leading-7 text-[#66534a]">{content.shubh_samay}</p>
            </details>
          )}
          {content.puja_vidhi_steps?.length > 0 && (
            <details className="rounded-2xl border border-[#e4d7c6] bg-white/70 p-4 sm:p-5">
              <summary className="cursor-pointer font-semibold text-[#57392b]">How to perform · Puja vidhi</summary>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-7 text-[#66534a]">
                {content.puja_vidhi_steps.map((step, index) => <li key={`${index}-${step}`}>{step}</li>)}
              </ol>
            </details>
          )}
          {content.benefits && (
            <details className="rounded-2xl border border-[#e4d7c6] bg-white/70 p-4 sm:p-5">
              <summary className="cursor-pointer font-semibold text-[#57392b]">Traditional beliefs and benefits · Labh</summary>
              <p className="mt-3 text-sm leading-7 text-[#66534a]">{content.benefits}</p>
            </details>
          )}
        </section>

        {shouldShowBooking && (
          <section className="mt-8 rounded-3xl border border-[#e3d2b8] bg-[#f2e4cd] p-5 sm:flex sm:items-center sm:justify-between sm:gap-6 sm:p-6">
            <p className="max-w-2xl text-sm leading-6 text-[#5b4030]">
              Would you like an experienced Vedic pandit to perform this puja?
            </p>
            <button
              type="button"
              onClick={() => onBookPuja(content.related_puja_slug || content.slug)}
              className="mt-4 rounded-full bg-[#a83200] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#812800] sm:mt-0"
            >
              Book This Puja
            </button>
          </section>
        )}

        <LibraryRatingsBox
          librarySlug={content.slug}
          libraryTitle={content.title}
        />

        {relatedError && <div className="mt-8"><LibraryError message={relatedError} /></div>}
        {relatedItems.length > 0 && (
          <section aria-labelledby="related-library-title" className="mt-10">
            <h2 id="related-library-title" className="mb-4 font-serif text-xl font-semibold text-[#482923]">Related content</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {relatedItems.map(item => <LibraryCard key={item.id} item={item} onOpen={onOpenContent} />)}
            </div>
          </section>
        )}
      </div>
    </article>
  );
}
