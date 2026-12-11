import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Gem,
  Flower2,
  Home,
  Image,
  Phone,
  ShoppingBag,
  Sun,
  User,
  UsersRound,
  Video
} from 'lucide-react';
import HomeAnnouncementTicker from './HomeAnnouncementTicker';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { label: 'Home', tab: 'home', icon: Home },
  { label: 'Pooja', tab: 'pooja', target: 'pooja-section-root', icon: Flower2 },
  { label: 'E-Pooja', tab: 'epooja', icon: Video },
  { label: 'Gemstones', tab: 'gemstones', icon: Gem },
  { label: 'Library', tab: 'library', icon: BookOpen },
  { label: 'Panchang', tab: 'panchang', target: 'panchang-section', icon: CalendarDays },
  { label: 'Gallery', tab: 'home', target: 'gallery-section', icon: Image },
  { label: 'Shop', tab: 'shop', target: 'shop-section', icon: ShoppingBag },
  { label: 'Kundali', tab: 'home', target: 'kundali-section', icon: Sun },
  { label: 'Contact', tab: 'home', target: 'contact-section', icon: Phone }
];

function SwastikMark() {
  return (
    <span
      aria-hidden="true"
      className="bhakti-swastik"
    >
      卐
    </span>
  );
}

export default function Header({
  setActiveTab,
  onNavigateToSection,
  cartCount,
  onOpenCart,
  onOpenPartnerModal,
  onOpenAuth,
  activeTab,
  tickerText
}) {
  const { user, partnerRecord, signOut } = useAuth();
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef(null);
  const [selectedNavigation, setSelectedNavigation] = useState(() => (
    /^\/library(?:\/|$)/.test(window.location.pathname) ? 'Library' : 'Home'
  ));

  useEffect(() => {
    if (!accountMenuOpen) return undefined;
    const handleOutsideClick = (event) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target)) {
        setAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setAccountMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [accountMenuOpen]);

  React.useEffect(() => {
    const syncLibraryNavigation = () => {
      if (/^\/library(?:\/|$)/.test(window.location.pathname)) {
        setSelectedNavigation('Library');
      } else {
        setSelectedNavigation(current => current === 'Library' ? 'Home' : current);
      }
    };
    window.addEventListener('popstate', syncLibraryNavigation);
    return () => window.removeEventListener('popstate', syncLibraryNavigation);
  }, []);

  const handleNavClick = (event, tabId, elementId, label) => {
    event?.preventDefault();
    setSelectedNavigation(label);
    if (elementId) {
      onNavigateToSection(tabId, elementId);
    } else {
      setActiveTab(tabId);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const activeNavigation = {
    library: 'Library',
    pooja: 'Pooja',
    pujas: 'Pooja',
    epooja: 'E-Pooja',
    gemstones: 'Gemstones',
    panchang: 'Panchang',
    shop: 'Shop',
    'my-bookings': 'My Bookings',
    partner: 'Partner Portal'
  }[activeTab] || (['Home', 'Gallery', 'Kundali', 'Contact'].includes(selectedNavigation) ? selectedNavigation : 'Home');
  const isActive = (label) => activeNavigation === label;
  const desktopLinkClass = (label) => `relative inline-flex items-center rounded-full px-2.5 py-1.5 text-xs font-semibold transition-all duration-300 hover:-translate-y-0.5 hover:text-[#a83200] hover:shadow-sm ${
    isActive(label)
      ? 'scale-[1.03] bg-gradient-to-r from-[#d84d08] to-[#b83305] text-white shadow-md'
      : 'text-[#482923] hover:bg-[#fff0d8]'
  }`;
  const mobileLinkClass = (label) => `inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-bold transition-colors ${
    isActive(label)
      ? 'border-[#d14115] bg-[#d14115] text-white shadow-sm'
      : 'border-[#c7ad7f] bg-[#fff9ed] text-[#54251f] hover:bg-[#f7ead5]'
  }`;

  return (
    <header data-site-header className="sticky top-0 z-50 border-b border-amber-300/70 bg-[#f7eedf]/95 backdrop-blur-xl">
      <HomeAnnouncementTicker tickerText={tickerText} />
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <button
          type="button"
          className="group flex min-w-0 items-center gap-3 text-left"
          onClick={(event) => handleNavClick(event, 'home', null, 'Home')}
          aria-label="Maa Rajrajeshwari Pooja home"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-amber-500/70 bg-gradient-to-br from-amber-50 to-yellow-100 font-serif text-lg font-black text-[#7b1e1b] shadow-sm transition duration-300 group-hover:-rotate-3 group-hover:scale-105 sm:h-12 sm:w-12">
            श्री
          </span>
          <span className="min-w-0">
            <span className="block truncate font-serif text-base font-bold leading-tight text-[#741b1b] sm:text-xl">
              Maa Rajrajeshwari Pooja
            </span>
            <span className="mt-0.5 block text-[10px] font-semibold tracking-[0.16em] text-amber-800 sm:text-[11px]">
              भक्ति · सेवा · श्रद्धा
            </span>
          </span>
        </button>

        <nav aria-label="Main navigation" className="hidden items-center gap-0.5 rounded-full border border-amber-300/80 bg-[#f5ead8]/95 p-1 shadow-sm xl:flex">
          {NAV_ITEMS.map(({ label, tab, target }) => (
            target ? (
              <a
                key={label}
                href={`#${target}`}
                aria-current={isActive(label) ? 'location' : undefined}
                onClick={(event) => handleNavClick(event, tab, target, label)}
                className={desktopLinkClass(label)}
              >
                {label}
              </a>
            ) : (
              <button
                key={label}
                type="button"
                aria-current={isActive(label) ? 'page' : undefined}
                onClick={(event) => handleNavClick(event, tab, null, label)}
                className={desktopLinkClass(label)}
              >
                {label}
              </button>
            )
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div ref={accountMenuRef} className="relative">
            {user ? (
              <button
                type="button"
                onClick={() => setAccountMenuOpen(open => !open)}
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-[#fff9ed] px-3 py-1.5 text-xs font-bold text-[#741b1b] transition hover:bg-amber-100"
                aria-expanded={accountMenuOpen}
                aria-label="Account menu"
              >
                <User className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline max-w-[7rem] truncate">
                  {user.user_metadata?.full_name || 'Account'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-[#fff9ed] px-3 py-1.5 text-xs font-bold text-[#741b1b] transition hover:bg-amber-100"
              >
                <User className="h-4 w-4" aria-hidden="true" />
                <span>Sign In</span>
              </button>
            )}
            {user && accountMenuOpen && (
              <div className="absolute right-0 top-full z-50 mt-2 w-48 overflow-hidden rounded-2xl border border-amber-300 bg-[#fffaf0] py-1.5 text-xs shadow-xl">
                <button
                  type="button"
                  onClick={() => { setAccountMenuOpen(false); setActiveTab('my-bookings'); }}
                  className="block w-full px-4 py-2 text-left font-semibold text-[#482923] hover:bg-amber-100"
                >
                  My Bookings & Profile
                </button>
                <button
                  type="button"
                  onClick={() => { setAccountMenuOpen(false); setActiveTab('partner'); }}
                  className="block w-full px-4 py-2 text-left font-semibold text-[#482923] hover:bg-amber-100"
                >
                  {partnerRecord?.status === 'approved' ? 'Partner Dashboard' : 'Partner Portal'}
                </button>
                <button
                  type="button"
                  onClick={() => { setAccountMenuOpen(false); Promise.resolve(signOut()).catch(() => {}); }}
                  className="block w-full border-t border-amber-200 px-4 py-2 text-left font-semibold text-rose-800 hover:bg-rose-50"
                >
                  Sign Out
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onOpenCart}
            className="relative rounded-full p-2.5 text-[#741b1b] transition-all duration-300 hover:bg-amber-100 hover:shadow-sm"
            aria-label={`View cart${cartCount > 0 ? `, ${cartCount} items` : ''}`}
          >
            <ShoppingBag className="h-5 w-5" />
            {cartCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-[#fffaf0] bg-amber-400 px-1 text-[10px] font-extrabold text-amber-950">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>

      <div
        className="bhakti-marquee py-2"
        role="region"
        aria-label="भक्ति संदेश"
      >
        <div className="bhakti-marquee__track">
          <span className="bhakti-marquee__message">
            <SwastikMark />
            <span>॥ जय गौ माता</span>
            <span className="text-amber-600">•</span>
            <span>जय गोपाल</span>
            <span className="text-amber-600">•</span>
            <span>जय महामायी ॥</span>
            <SwastikMark />
          </span>
        </div>
        <span className="sr-only">॥ जय गौ माता • जय गोपाल • जय महामायी ॥</span>
      </div>

      <nav
        aria-label="Mobile main navigation"
        className="mobile-main-nav-scroll flex gap-2 overflow-x-auto px-4 py-2.5 xl:hidden"
      >
        {NAV_ITEMS.map(({ label, tab, target, icon: Icon }) => target ? (
          <a
            key={label}
            href={`#${target}`}
            aria-current={isActive(label) ? 'location' : undefined}
            onClick={(event) => handleNavClick(event, tab, target, label)}
            className={mobileLinkClass(label)}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </a>
        ) : (
          <button
            key={label}
            type="button"
            aria-current={isActive(label) ? 'page' : undefined}
            onClick={(event) => handleNavClick(event, tab, null, label)}
            className={mobileLinkClass(label)}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={onOpenPartnerModal}
          className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border border-[#c7ad7f] bg-[#fff9ed] px-3.5 py-2 text-xs font-bold text-[#54251f] transition-colors hover:bg-[#f7ead5]"
        >
          <UsersRound className="h-4 w-4" aria-hidden="true" />
          Pandit / Astrologer Partner
        </button>
      </nav>
    </header>
  );
}
