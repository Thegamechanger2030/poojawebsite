import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, BookOpenText, Flower2, Flame, Heart, Music2, ScrollText, Search, Sun, X } from 'lucide-react';
import { copyLibraryText, createLibraryShareText, readLibraryBookmarks } from '../../lib/libraryStorage';
import { fetchDailyShloks, fetchLibraryContents, fetchLibraryRatingStats, PAGE_SIZE } from '../../lib/library';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { LibraryCard, LibraryError, LibrarySkeletons } from './LibraryCards';
import LibraryRatingsBox from './LibraryRatingsBox';
import { CATEGORY_LABELS } from './libraryLabels';

const DAILY_CYCLE_DAY = Math.floor(Date.now() / 86400000);
const DEITIES = ['All', 'Maa Rajrajeshwari', 'Shiv', 'Hanuman', 'Ganesh', 'Durga', 'Vishnu'];
const LANGUAGES = [
  { id: 'hi', label: 'हिंदी' },
  { id: 'sa', label: 'संस्कृत' },
  { id: 'en', label: 'English' }
];
const HERO_SHLOKAS = [
  { verse: 'सा विद्या या विमुक्तये', meaning: 'सच्ची विद्या वही है जो मुक्ति और प्रकाश दे' },
  { verse: 'न हि ज्ञानेन सदृशं पवित्रमिह विद्यते', meaning: 'इस संसार में ज्ञान के समान पवित्र कुछ भी नहीं है' },
  { verse: 'विद्या ददाति विनयं, विनयाद् याति पात्रताम्', meaning: 'विद्या से विनम्रता और योग्यता आती है' }
];
const CATEGORIES = [
  { id: 'aarti', label: 'Aarti', detail: 'Sacred Aartis', icon: Flame },
  { id: 'stotra', label: 'Stotra', detail: 'Devotional Stotras', icon: ScrollText },
  { id: 'mantra', label: 'Mantra', detail: 'Sacred Mantras', mark: 'ॐ' },
  { id: 'shlok', label: 'Shlok', detail: 'Wisdom in Shlokas', icon: BookOpenText },
  { id: 'chaupai', label: 'Chaupai', detail: 'Devotional Chaupais', icon: Music2 },
  { id: 'puja_vidhi', label: 'Puja Vidhi', detail: 'Ritual guides', icon: Flower2 }
];
const DEITY_ICONS = {
  All: Flower2,
  'Maa Rajrajeshwari': Flower2,
  Shiv: Flame,
  Hanuman: Sun,
  Ganesh: BookOpenText,
  Durga: Flower2,
  Vishnu: Sun
};

export default function LibraryPage({ onOpenContent }) {
  const { user } = useAuth();
  const resultsRef = useRef(null);
  const [heroShlokaIndex, setHeroShlokaIndex] = useState(0);
  const [search, setSearch] = useState('');
  const [deferredSearch, setDeferredSearch] = useState('');
  const [language, setLanguage] = useState('hi');
  const [deity, setDeity] = useState('');
  const [category, setCategory] = useState('');
  const [popularItems, setPopularItems] = useState([]);
  const [popularError, setPopularError] = useState('');
  const [popularLoading, setPopularLoading] = useState(true);
  const [dailyShloks, setDailyShloks] = useState([]);
  const [dailyError, setDailyError] = useState('');
  const [dailyLoading, setDailyLoading] = useState(true);
  const [bookmarkState] = useState(() => {
    try {
      return { items: readLibraryBookmarks(), error: '' };
    } catch (error) {
      return { items: [], error: error.message };
    }
  });
  const [cloudBookmarks, setCloudBookmarks] = useState([]);
  const [recentState, setRecentState] = useState({
    key: '',
    items: [],
    count: 0,
    page: 0,
    loading: true,
    loadingMore: false,
    error: ''
  });
  const [actionMessage, setActionMessage] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [ratingStats, setRatingStats] = useState({});

  useEffect(() => {
    let active = true;
    fetchLibraryRatingStats()
      .then(stats => { if (active) setRatingStats(stats); })
      .catch(() => {});
    return () => { active = false; };
  }, [refreshKey]);
  useEffect(() => {
    const timer = window.setInterval(() => {
      setHeroShlokaIndex(index => (index + 1) % HERO_SHLOKAS.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!user || !supabase) return undefined;
    let active = true;
    supabase
      .from('user_library_bookmarks')
      .select('content_slug, title, category, created_at')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!active || error || !data) return;
        setCloudBookmarks(data.map(row => ({
          slug: row.content_slug,
          title: row.title,
          category: row.category,
          deity: 'Saved in account',
          languages: ['hi'],
          summary: ''
        })));
      });
    return () => { active = false; };
  }, [user]);

  const filterKey = JSON.stringify({ category, deity, language, search: deferredSearch });
  const currentRecent = recentState.key === filterKey
    ? recentState
    : { items: [], count: 0, page: 0, loading: true, loadingMore: false, error: '' };
  const { items: localBookmarks, error: bookmarkError } = bookmarkState;
  const bookmarks = React.useMemo(() => {
    if (!user || !cloudBookmarks.length) return localBookmarks;
    const seen = new Map(localBookmarks.map(item => [item.slug, item]));
    for (const item of cloudBookmarks) {
      if (!seen.has(item.slug)) seen.set(item.slug, item);
    }
    return [...seen.values()];
  }, [cloudBookmarks, localBookmarks, user]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDeferredSearch(search), 220);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    fetchDailyShloks()
      .then(items => {
        if (active) {
          setDailyShloks(items);
          setDailyError('');
        }
      })
      .catch(error => {
        if (active) setDailyError(error.message);
      })
      .finally(() => {
        if (active) setDailyLoading(false);
      });

    fetchLibraryContents({ popularOnly: true, pageSize: 4 })
      .then(({ items }) => {
        if (active) {
          setPopularItems(items);
          setPopularError('');
        }
      })
      .catch(error => {
        if (active) setPopularError(error.message);
      })
      .finally(() => {
        if (active) setPopularLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshKey]);

  useEffect(() => {
    let active = true;

    fetchLibraryContents({
      category,
      deity,
      language,
      search: deferredSearch,
      page: 0
    })
      .then(({ items, count }) => {
        if (active) {
          setRecentState({
            key: filterKey,
            items,
            count,
            page: 0,
            loading: false,
            loadingMore: false,
            error: ''
          });
        }
      })
      .catch(error => {
        if (active) {
          setRecentState({
            key: filterKey,
            items: [],
            count: 0,
            page: 0,
            loading: false,
            loadingMore: false,
            error: error.message
          });
        }
      })

    return () => {
      active = false;
    };
  }, [category, deity, language, deferredSearch, filterKey, refreshKey]);

  const loadMore = async () => {
    const nextPage = currentRecent.page + 1;
    setRecentState(current => current.key === filterKey
      ? { ...current, loadingMore: true, error: '' }
      : current);
    try {
      const { items } = await fetchLibraryContents({
        category,
        deity,
        language,
        search: deferredSearch,
        page: nextPage
      });
      setRecentState(current => current.key === filterKey
        ? { ...current, items: [...current.items, ...items], page: nextPage, loadingMore: false }
        : current);
    } catch (error) {
      setRecentState(current => current.key === filterKey
        ? { ...current, loadingMore: false, error: error.message }
        : current);
    }
  };

  const dailyShlok = dailyShloks.length
    ? dailyShloks[DAILY_CYCLE_DAY % dailyShloks.length]
    : null;
  const dailyText = dailyShlok?.content_by_language?.hi || '';
  const resultTitle = category
    ? `${CATEGORY_LABELS[category]} collection`
    : deity
      ? `${deity} content`
      : search
        ? 'Search results'
        : 'Recently added';
  const recentHasMore = currentRecent.items.length < currentRecent.count;
  const selectCategory = id => {
    const nextCategory = category === id ? '' : id;
    setCategory(nextCategory);

    if (nextCategory) {
      window.requestAnimationFrame(() => {
        resultsRef.current?.scrollIntoView({
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
          block: 'start'
        });
      });
    }
  };
  const retryContent = () => {
    setDailyLoading(true);
    setPopularLoading(true);
    setDailyError('');
    setPopularError('');
    setRecentState({
      key: filterKey,
      items: [],
      count: 0,
      page: 0,
      loading: true,
      loadingMore: false,
      error: ''
    });
    setRefreshKey(value => value + 1);
  };

  const handleCopyDaily = async () => {
    try {
      await copyLibraryText(dailyText);
      setActionMessage('Shloka copied.');
    } catch (error) {
      setActionMessage(error.message);
    }
  };

  const handleShareDaily = () => {
    if (!dailyShlok) return;
    const pageUrl = `${window.location.origin}/library/${dailyShlok.slug}`;
    const shareText = createLibraryShareText(dailyShlok.title, dailyText, pageUrl);
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer');
  };

  const clearFilters = () => {
    setSearch('');
    setCategory('');
    setDeity('');
  };

  return (
    <div className="min-h-[65vh] bg-[radial-gradient(ellipse_at_top,#FFFDF8_0%,#FAF3E6_52%,#F7EEDB_100%)] px-4 pb-16 pt-8 text-[#3E1F14] sm:px-6 sm:pt-12">
      <div className="mx-auto max-w-6xl">
        <section aria-labelledby="library-hero-title" className="premium-hero relative mb-8 grid min-w-0 overflow-hidden rounded-[2rem] border border-[#E6C79C] bg-[#FFFDF8]/90 shadow-[0_24px_70px_-42px_rgba(87,48,25,0.42)] lg:grid-cols-[1.08fr_0.92fr]">
          <div className="pointer-events-none absolute -left-24 -top-28 h-64 w-64 rounded-full bg-[#f4dfbb]/45 blur-3xl" aria-hidden="true" />
          <div className="relative z-10 flex min-w-0 flex-col justify-center p-6 pt-7 sm:p-9 lg:p-12">
            <div className="mb-6 flex w-fit max-w-full items-center gap-3 rounded-full border border-[#E6C79C] bg-white/90 py-2 pl-2 pr-4 shadow-[0_8px_24px_-18px_rgba(87,48,25,0.6)]">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#8B261D] font-serif text-xl font-bold text-[#FFF7E9] shadow-sm" aria-hidden="true">ॐ</span>
              <span key={heroShlokaIndex} className="library-hero-shloka min-w-0 text-left" aria-live="polite" aria-atomic="true">
                <span className="library-devanagari block break-words font-serif text-sm font-bold leading-5 text-[#3E1F14] sm:text-base">{HERO_SHLOKAS[heroShlokaIndex].verse}</span>
                <span className="library-devanagari mt-0.5 block text-xs leading-5 text-[#6B4E37]">{HERO_SHLOKAS[heroShlokaIndex].meaning}</span>
              </span>
            </div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C88A36]">Welcome to Maa Rajrajeshwari Pooja</p>
            <h1 id="library-hero-title" className="mt-2 max-w-xl font-serif text-[2.35rem] font-semibold leading-[1.12] tracking-tight text-[#3E1F14] sm:text-5xl">
              Digital <span className="text-[#8B261D]">Sanatan</span> Library
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-7 text-[#70594b] sm:text-base">
              दैनिक पाठ और चिंतन के लिए आरती, स्तोत्र, मंत्र और सनातन ज्ञान का एक शांत एवं प्रमाणिक संग्रह।
            </p>

            <form
              className="mt-6"
              onSubmit={event => {
                event.preventDefault();
                setDeferredSearch(search);
              }}
            >
              <label htmlFor="library-search" className="sr-only">Search titles, deities, or keywords</label>
              <div className="flex min-w-0 items-center gap-2 rounded-full border-[1.5px] border-[#C88A36] bg-white p-1.5 shadow-[0_12px_30px_-20px_rgba(87,48,25,0.62)] transition focus-within:ring-2 focus-within:ring-[#E6C79C]/60 sm:gap-3 sm:p-2">
                <Search className="ml-2 h-5 w-5 shrink-0 text-[#8B261D] sm:ml-3" aria-hidden="true" />
                <input
                  id="library-search"
                  type="search"
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                  placeholder="शीर्षक, देवी-देवता या विषय खोजें..."
                  className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm outline-none placeholder:text-[#9b8a7b] sm:px-2 sm:text-base"
                />
                {search && (
                  <button type="button" onClick={() => setSearch('')} className="rounded-full p-1 text-[#806554] hover:bg-[#f5ead8]" aria-label="Clear search">
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
                <button type="submit" className="shrink-0 rounded-full bg-[#8B261D] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#6F1D17] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B261D] sm:px-5 sm:text-sm">खोजें</button>
              </div>
              <p className="mt-2 text-xs text-[#6B4E37]">शीर्षक, विषय या कीवर्ड से खोजें।</p>
            </form>
          </div>

          <div className="relative flex min-w-0 min-h-[360px] flex-col items-center justify-center gap-3 overflow-hidden bg-[radial-gradient(ellipse_at_55%_45%,rgba(246,219,166,0.58),rgba(255,250,242,0)_70%)] px-6 py-7 sm:min-h-[480px] sm:px-10 lg:min-h-[500px] lg:px-8 lg:py-10">
            <div className="relative aspect-[1080/1379] w-full max-w-[18rem] overflow-hidden rounded-[160px_160px_20px_20px] border-[5px] border-[#E6C79C] bg-gradient-to-br from-[#FFF8E9] via-[#C88A36] to-[#8B261D] p-1 shadow-[0_24px_50px_-25px_rgba(112,53,21,0.55)] sm:max-w-[20rem] lg:max-w-[18rem]">
              <img
                src="/gyan-sanatani.jpeg"
                alt="A traditional guru teaching Sanatani knowledge to students beside a river"
                fetchPriority="high"
                decoding="async"
                className="h-full w-full rounded-[156px_156px_17px_17px] object-cover"
              />
            </div>
            <div className="flex items-center gap-2.5 rounded-2xl border border-[#ead9bd] bg-[#fffaf2]/95 px-3 py-2.5 shadow-lg">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f5e6ca] font-serif text-lg font-bold text-[#9a4c26]" aria-hidden="true">ॐ</span>
              <span>
                <span className="block text-xs font-bold text-[#573329]">सनातन ज्ञान</span>
                <span className="mt-0.5 block text-[10px] text-[#80695a]">Guru-shishya parampara · Read and reflect</span>
              </span>
            </div>
          </div>
        </section>

        <div className="mb-5 flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-[#6B4E37]">भाषा</span>
          <div className="inline-flex max-w-full rounded-full border border-[#E6C79C] bg-white/70 p-1 shadow-sm" role="group" aria-label="Content language">
            {LANGUAGES.map(item => (
              <button
                key={item.id}
                type="button"
                aria-pressed={language === item.id}
                onClick={() => setLanguage(item.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition sm:px-4 ${
                  language === item.id
                    ? 'bg-[#8B261D] text-white shadow-sm'
                    : 'text-[#6B4E37] hover:bg-[#FAF3E6]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <section aria-label="Filter by deity" className="mb-9">
          <div className="library-filter-scroll flex gap-2 overflow-x-auto pb-2">
            {DEITIES.map(item => {
              const value = item === 'All' ? '' : item;
              const active = deity === value;
              const Icon = DEITY_ICONS[item];
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDeity(value)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition ${
                    active
                      ? 'border-[#C88A36] bg-[#F3E4C9] text-[#642c1a]'
                      : 'border-[#E6C79C] bg-white/70 text-[#6B4E37] hover:bg-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 text-[#9C6333]" aria-hidden="true" />
                  {item}
                </button>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="library-categories-title" className="mb-10">
          <div className="mb-3 flex items-end justify-between gap-3">
            <h2 id="library-categories-title" className="font-serif text-xl font-semibold text-[#482923]">Browse by category</h2>
            {(category || deity || search) && (
              <button type="button" onClick={clearFilters} className="text-xs font-semibold text-[#9b4b1f] hover:underline">Clear filters</button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {CATEGORIES.map(({ id, label, detail, icon: Icon, mark }, index) => (
              <button
                key={id}
                type="button"
                aria-pressed={category === id}
                onClick={() => selectCategory(id)}
                style={{ animationDelay: `${index * 55}ms` }}
                className={`library-category-card group relative flex min-h-36 min-w-0 flex-col items-start justify-between rounded-2xl border p-4 text-left shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B261D] sm:min-h-40 sm:p-5 ${
                  category === id
                    ? 'border-[#C88A36] bg-[#FFF8E9] text-[#642c1a]'
                    : 'border-[#E6C79C] bg-white/80 text-[#3E1F14] hover:border-[#C88A36]'
                }`}
              >
                <span className="flex w-full items-start justify-between gap-2">
                  <span className="library-category-card__icon !h-12 !w-12 !rounded-full bg-gradient-to-br from-[#FFF2D9] to-[#F2D8AD]" aria-hidden="true">
                    {mark ? <span className="library-category-card__om">{mark}</span> : <Icon className="h-5 w-5" />}
                  </span>
                  <ArrowUpRight className="h-5 w-5 shrink-0 text-[#8B261D] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                </span>
                <span className="mt-4 min-w-0">
                  <span className="block text-base font-bold">{label}</span>
                  <span className="mt-1 block text-xs leading-5 text-[#6B4E37]">{detail}</span>
                </span>
              </button>
            ))}
          </div>
        </section>

        {dailyShlok && (
          <section aria-labelledby="daily-shlok-title" className="library-daily-card mb-10 rounded-3xl border border-[#e4d4bc] bg-[#fffaf2] p-5 shadow-sm sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="library-daily-om" aria-hidden="true">ॐ</span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#a45a2e]">A moment of reflection</p>
                  <h2 id="daily-shlok-title" className="mt-1 font-serif text-xl font-semibold text-[#482923]">Daily Shloka</h2>
                </div>
              </div>
              <span className="rounded-full bg-[#f3e5ce] px-3 py-1 text-xs font-semibold text-[#76503b]">{dailyShlok.deity}</span>
            </div>
            <button
              type="button"
              onClick={() => onOpenContent(dailyShlok.slug)}
              aria-label={`Read full shloka: ${dailyShlok.title}`}
              className="library-daily-verse library-devanagari mt-4 whitespace-pre-line text-left font-serif text-lg leading-8 text-[#573329] sm:text-xl"
            >
              {dailyText}
            </button>
            {dailyShlok.meaning_hindi && <p className="mt-3 max-w-3xl text-sm leading-6 text-[#70594b]">{dailyShlok.meaning_hindi}</p>}
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" onClick={handleCopyDaily} className="rounded-full border border-[#d9c6ac] px-4 py-2 text-xs font-semibold text-[#694332] hover:bg-[#f7eddc]">Copy</button>
              <button type="button" onClick={handleShareDaily} className="rounded-full bg-[#287447] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1d6038]">Share on WhatsApp</button>
              <button type="button" onClick={() => onOpenContent(dailyShlok.slug)} className="rounded-full px-4 py-2 text-xs font-semibold text-[#a2471e] hover:bg-[#f7eddc]">Read full shloka</button>
            </div>
          </section>
        )}
        {dailyLoading && (
          <div className="mb-10 animate-pulse rounded-3xl border border-[#e4d4bc] bg-[#fffaf2] p-6" aria-label="Loading daily shloka">
            <div className="h-4 w-28 rounded bg-[#eadfce]" />
            <div className="mt-4 h-6 w-2/3 rounded bg-[#f0e7da]" />
            <div className="mt-4 h-3 w-full max-w-xl rounded bg-[#f0e7da]" />
          </div>
        )}
        {dailyError && <div className="mb-8"><LibraryError message={dailyError} onRetry={retryContent} /></div>}
        {actionMessage && <p role="status" className="mb-4 text-sm text-[#674b3c]">{actionMessage}</p>}

        {bookmarkError && <div className="mb-8"><LibraryError message={bookmarkError} /></div>}
        {bookmarks.length > 0 && (
          <section aria-labelledby="saved-library-title" className="mb-10">
            <div className="mb-3 flex items-center gap-2">
              <Heart className="h-4 w-4 text-[#a83200]" aria-hidden="true" />
              <h2 id="saved-library-title" className="font-serif text-xl font-semibold text-[#482923]">Saved for later</h2>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {bookmarks.map(item => (
                <div key={item.slug} className="min-w-[16rem] max-w-xs flex-1">
                  <LibraryCard item={item} onOpen={onOpenContent} />
                </div>
              ))}
            </div>
          </section>
        )}

        <section aria-labelledby="popular-library-title" className="mb-10">
          <div className="mb-4 flex items-end justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#9b542b]">Reader favourites</p>
              <h2 id="popular-library-title" className="mt-1 font-serif text-xl font-semibold text-[#482923]">Popular content</h2>
            </div>
          </div>
          {popularError ? (
            <LibraryError message={popularError} onRetry={retryContent} />
          ) : popularLoading ? (
            <LibrarySkeletons count={3} />
          ) : popularItems.length ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {popularItems.map(item => <LibraryCard key={item.id} item={item} ratingStat={ratingStats[item.slug]} onOpen={onOpenContent} />)}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-[#d9c9b4] px-4 py-6 text-sm text-[#80695a]">Popular content will appear here as the library grows.</p>
          )}
        </section>

        <section ref={resultsRef} id="library-recent" aria-labelledby="recent-library-title" className="scroll-mt-24">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#9b542b]">Explore the collection</p>
              <h2 id="recent-library-title" className="mt-1 font-serif text-xl font-semibold text-[#482923]">{resultTitle}</h2>
            </div>
            {!currentRecent.loading && !currentRecent.error && (
              <span className="text-xs text-[#80695a]">{currentRecent.count} {currentRecent.count === 1 ? 'item' : 'items'}</span>
            )}
          </div>

          {currentRecent.loading ? (
            <LibrarySkeletons />
          ) : currentRecent.error ? (
            <LibraryError message={currentRecent.error} onRetry={retryContent} />
          ) : currentRecent.items.length ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {currentRecent.items.map((item, index) => (
                  <div key={item.id} className="library-result-item" style={{ animationDelay: `${Math.min(index * 55, 330)}ms` }}>
                    <LibraryCard item={item} ratingStat={ratingStats[item.slug]} onOpen={onOpenContent} />
                  </div>
                ))}
              </div>
              {recentHasMore && (
                <div className="mt-6 text-center">
                  <button
                    type="button"
                    onClick={loadMore}
                    disabled={currentRecent.loadingMore}
                    className="rounded-full border border-[#c9a981] bg-white px-5 py-2.5 text-sm font-semibold text-[#654532] transition hover:bg-[#f5ead8] disabled:cursor-wait disabled:opacity-60"
                  >
                    {currentRecent.loadingMore ? 'Loading…' : `Load more (${PAGE_SIZE})`}
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#d9c9b4] bg-white/50 px-5 py-10 text-center">
              <p className="font-medium text-[#654c3e]">No library content matches these filters yet.</p>
              <button type="button" onClick={clearFilters} className="mt-3 text-sm font-semibold text-[#9b4b1f] hover:underline">Clear filters</button>
            </div>
          )}
        </section>

        <LibraryRatingsBox
          librarySlug="__library_section__"
          libraryTitle="Digital Sanatan Library"
        />
      </div>
    </div>
  );
}
