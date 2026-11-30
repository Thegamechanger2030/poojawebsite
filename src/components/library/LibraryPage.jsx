import React, { useEffect, useState } from 'react';
import { BookOpen, Flame, Heart, Languages, Music2, Search, Sparkles, X } from 'lucide-react';
import { copyLibraryText, createLibraryShareText, readLibraryBookmarks } from '../../lib/libraryStorage';
import { fetchDailyShloks, fetchLibraryContents, PAGE_SIZE } from '../../lib/library';
import { LibraryCard, LibraryError, LibrarySkeletons } from './LibraryCards';

const DAILY_CYCLE_DAY = Math.floor(Date.now() / 86400000);
const DEITIES = ['All', 'Maa Rajrajeshwari', 'Shiv', 'Hanuman', 'Ganesh', 'Durga', 'Vishnu'];
const LANGUAGES = [
  { id: 'hi', label: 'Hindi' },
  { id: 'sa', label: 'Sanskrit' },
  { id: 'en', label: 'English' }
];
const CATEGORIES = [
  { id: 'aarti', label: 'Aarti', icon: Flame },
  { id: 'stotra', label: 'Stotra', icon: BookOpen },
  { id: 'mantra', label: 'Mantra', icon: Sparkles },
  { id: 'shlok', label: 'Shlok', icon: Languages },
  { id: 'chaupai', label: 'Chaupai', icon: Music2 },
  { id: 'puja_vidhi', label: 'Puja Vidhi', icon: Heart }
];

export default function LibraryPage({ onOpenContent }) {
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
  const filterKey = JSON.stringify({ category, deity, language, search: deferredSearch });
  const currentRecent = recentState.key === filterKey
    ? recentState
    : { items: [], count: 0, page: 0, loading: true, loadingMore: false, error: '' };
  const { items: bookmarks, error: bookmarkError } = bookmarkState;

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
  const resultTitle = search || category || deity
    ? 'Library results'
    : 'Recently added';
  const recentHasMore = currentRecent.items.length < currentRecent.count;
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
      setActionMessage('Shlok copied.');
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
    <div className="min-h-[65vh] bg-[#f7f1e8] px-4 pb-16 pt-8 text-[#382820] sm:px-6 sm:pt-12">
      <div className="mx-auto max-w-6xl">
        <section aria-labelledby="library-hero-title" className="premium-hero relative mb-8 grid overflow-hidden rounded-[2rem] border border-[#ead9bd] bg-[#fffaf2] shadow-[0_24px_70px_-42px_rgba(87,48,25,0.42)] lg:grid-cols-[1.08fr_0.92fr]">
          <div className="pointer-events-none absolute -left-24 -top-28 h-64 w-64 rounded-full bg-[#f4dfbb]/45 blur-3xl" aria-hidden="true" />
          <div className="relative z-10 flex flex-col justify-start p-6 pt-8 sm:p-9 sm:pt-10 lg:p-12">
            <h1 id="library-hero-title" className="mt-0 max-w-xl font-serif text-[2.35rem] font-semibold leading-[1.12] tracking-tight text-[#482923] sm:text-5xl">
              Welcome to Maa Rajrajeshwari Pooja <span className="text-[#a4512e]">Digital Library</span>
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-7 text-[#70594b] sm:text-base">
              Aapke roz ke paath aur chintan ke liye aarti, stotra, mantra aur Sanatani gyan ka ek shaant, khojne-yogya sangrah.
            </p>

            <div className="mt-6">
              <label htmlFor="library-search" className="sr-only">Search title, deity or keywords</label>
              <div className="flex items-center gap-3 rounded-2xl border border-[#e4d6c3] bg-white px-4 py-3 shadow-[0_8px_24px_-18px_rgba(87,48,25,0.55)] transition focus-within:border-[#c9843b] focus-within:ring-2 focus-within:ring-[#eacb9e]/50">
                <Search className="h-5 w-5 shrink-0 text-[#9a6a4b]" aria-hidden="true" />
                <input
                  id="library-search"
                  type="search"
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                  placeholder="Search title, deity or keywords..."
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#9b8a7b] sm:text-base"
                />
                {search && (
                  <button type="button" onClick={() => setSearch('')} className="rounded-full p-1 text-[#806554] hover:bg-[#f5ead8]" aria-label="Clear search">
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
              <p className="mt-2 text-xs text-[#8b7565]">Search the collection by title, topic or keyword.</p>
            </div>
          </div>

          <div className="relative flex min-h-[420px] flex-col items-center justify-center gap-3 overflow-hidden bg-[radial-gradient(ellipse_at_55%_45%,rgba(246,219,166,0.58),rgba(255,250,242,0)_70%)] px-7 py-6 sm:min-h-[480px] sm:px-10 lg:min-h-[500px] lg:px-8 lg:py-10">
            <div className="relative aspect-[1080/1379] w-full max-w-[18rem] overflow-hidden rounded-[2rem] border-[5px] border-white bg-white shadow-[0_24px_50px_-25px_rgba(112,53,21,0.55)] sm:max-w-[20rem] lg:max-w-[18rem]">
              <img
                src="/gyan-sanatani.jpeg"
                alt="A traditional guru teaching Sanatani knowledge to students beside a river"
                fetchPriority="high"
                className="h-full w-full object-contain"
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

        <div className="mb-6 flex flex-wrap items-center gap-2" role="group" aria-label="Content language">
          <span className="mr-1 text-xs font-semibold text-[#786153]">Language</span>
          {LANGUAGES.map(item => (
            <button
              key={item.id}
              type="button"
              aria-pressed={language === item.id}
              onClick={() => setLanguage(item.id)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                language === item.id
                  ? 'border-[#a83200] bg-[#a83200] text-white'
                  : 'border-[#dfd0bc] bg-white/70 text-[#66483a] hover:border-[#c9843b]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <section aria-label="Filter by deity" className="mb-9">
          <div className="flex gap-2 overflow-x-auto pb-2">
            {DEITIES.map(item => {
              const value = item === 'All' ? '' : item;
              const active = deity === value;
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDeity(value)}
                  className={`shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition ${
                    active
                      ? 'border-[#d2a052] bg-[#f1dfbf] text-[#642c1a]'
                      : 'border-[#e3d5c2] bg-white/70 text-[#71584a] hover:bg-white'
                  }`}
                >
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
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {CATEGORIES.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={category === id}
                onClick={() => setCategory(current => current === id ? '' : id)}
                className={`flex min-h-24 flex-col items-start justify-between rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-sm ${
                  category === id
                    ? 'border-[#d2a052] bg-[#f3e4c9] text-[#642c1a]'
                    : 'border-[#e4d7c6] bg-white/75 text-[#60473b] hover:border-[#d2a052]'
                }`}
              >
                <Icon className="h-5 w-5 text-[#a75324]" aria-hidden="true" />
                <span className="mt-3 text-sm font-semibold">{label}</span>
              </button>
            ))}
          </div>
        </section>

        {dailyShlok && (
          <section aria-labelledby="daily-shlok-title" className="mb-10 rounded-3xl border border-[#e4d4bc] bg-[#fffaf2] p-5 shadow-sm sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#a45a2e]">A moment of reflection</p>
                <h2 id="daily-shlok-title" className="mt-1 font-serif text-xl font-semibold text-[#482923]">Daily Shlok</h2>
              </div>
              <span className="rounded-full bg-[#f3e5ce] px-3 py-1 text-xs font-semibold text-[#76503b]">{dailyShlok.deity}</span>
            </div>
            <button
              type="button"
              onClick={() => onOpenContent(dailyShlok.slug)}
              className="library-devanagari mt-4 whitespace-pre-line text-left font-serif text-lg leading-8 text-[#573329] sm:text-xl"
            >
              {dailyText}
            </button>
            {dailyShlok.meaning_hindi && <p className="mt-3 max-w-3xl text-sm leading-6 text-[#70594b]">{dailyShlok.meaning_hindi}</p>}
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" onClick={handleCopyDaily} className="rounded-full border border-[#d9c6ac] px-4 py-2 text-xs font-semibold text-[#694332] hover:bg-[#f7eddc]">Copy</button>
              <button type="button" onClick={handleShareDaily} className="rounded-full bg-[#287447] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1d6038]">Share on WhatsApp</button>
              <button type="button" onClick={() => onOpenContent(dailyShlok.slug)} className="rounded-full px-4 py-2 text-xs font-semibold text-[#a2471e] hover:bg-[#f7eddc]">Read shlok</button>
            </div>
          </section>
        )}
        {dailyLoading && (
          <div className="mb-10 animate-pulse rounded-3xl border border-[#e4d4bc] bg-[#fffaf2] p-6" aria-label="Loading daily shlok">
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
              {popularItems.map(item => <LibraryCard key={item.id} item={item} onOpen={onOpenContent} />)}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-[#d9c9b4] px-4 py-6 text-sm text-[#80695a]">Popular content will appear here as the library grows.</p>
          )}
        </section>

        <section id="library-recent" aria-labelledby="recent-library-title">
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
                {currentRecent.items.map(item => <LibraryCard key={item.id} item={item} onOpen={onOpenContent} />)}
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
      </div>
    </div>
  );
}
