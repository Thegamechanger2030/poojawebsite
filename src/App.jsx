import React, { lazy, Suspense, useState } from 'react';
import { Home, MessageCircle } from 'lucide-react';
import Header from './components/Header';
import HomepageNotices from './components/HomepageNotices';
import HomeHeroCarousel from './components/HomeHeroCarousel';
import HomeQuickAccess from './components/HomeQuickAccess';
import './components/HomeExperience.css';
import SampleHero from './components/SampleHero';
import ServicesGrid from './components/ServicesGrid';
import PoojaSection from './components/PoojaSection';
import Shop from './components/Shop';
import Footer from './components/Footer';
import { WHATSAPP_NUMBER } from './config/contact';
import {
  DONATION_SERVICES_ENABLED,
  DONATION_SERVICE_IDS,
  STORE_AND_GEMSTONES_ENABLED,
  STORE_RELATED_SERVICE_IDS,
} from './config/features';
import { applyPageSeo } from './utils/seo';

const PoojaDetailView = lazy(() => import('./components/PoojaDetailView'));
const CartDrawer = lazy(() => import('./components/CartDrawer'));
const HinduPanchangCalendar = lazy(() => import('./components/HinduPanchangCalendar'));
const AdminDashboard = lazy(() => import('./components/AdminDashboard'));
const LibraryPage = lazy(() => import('./components/library/LibraryPage'));
const LibraryReader = lazy(() => import('./components/library/LibraryReader'));
const AccountModal = lazy(() => import('./components/AccountModal'));
const MyBookingsPage = lazy(() => import('./components/MyBookingsPage'));
const PolicyPage = lazy(() => import('./components/PolicyPage'));
const Reviews = lazy(() => import('./components/Reviews'));

const ROUTE_TO_TAB = {
  '/': 'home',
  '/pooja': 'pooja',
  '/pujas': 'pooja',
  '/epooja': 'epooja',
  ...(STORE_AND_GEMSTONES_ENABLED ? { '/gemstones': 'gemstones', '/shop': 'shop' } : {}),
  '/panchang': 'panchang',
  '/admin': 'admin',
  '/my-bookings': 'my-bookings',
  '/privacy-policy': 'privacy-policy',
  '/terms': 'terms',
  '/refund-policy': 'refund-policy',
  '/shipping-policy': 'shipping-policy',
  '/astrology-disclaimer': 'astrology-disclaimer',
  '/contact-us': 'contact-us'
};

const TAB_TO_PATH = {
  home: '/',
  pooja: '/pooja',
  pujas: '/pooja',
  epooja: '/epooja',
  gemstones: '/gemstones',
  panchang: '/panchang',
  shop: '/shop',
  admin: '/admin',
  'my-bookings': '/my-bookings',
  'privacy-policy': '/privacy-policy',
  terms: '/terms',
  'refund-policy': '/refund-policy',
  'shipping-policy': '/shipping-policy',
  'astrology-disclaimer': '/astrology-disclaimer',
  'contact-us': '/contact-us'
};

const POLICY_TABS = new Set([
  'privacy-policy',
  'terms',
  'refund-policy',
  'shipping-policy',
  'astrology-disclaimer',
  'contact-us'
]);

import { DEFAULT_LOCATION } from './data/panchang';
import { useSiteContent } from './context/SiteContentContext';

const CART_STORAGE_KEY = 'maa-rajrajeshwari-cart';

function readStoredCart() {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return STORE_AND_GEMSTONES_ENABLED
      ? parsed
      : parsed.filter(item => item?.type !== 'product');
  } catch {
    return [];
  }
}

function getLibrarySlug() {
  const match = window.location.pathname.match(/^\/library\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : null;
}

function getInitialTab() {
  if (window.location.hash === '#admin') return 'admin';
  const normalizedPath = window.location.pathname.length > 1
    ? window.location.pathname.replace(/\/+$/, '')
    : window.location.pathname;
  if (/^\/library(?:\/|$)/.test(normalizedPath)) return 'library';
  return ROUTE_TO_TAB[normalizedPath] || 'not-found';
}

export default function App() {
  const { content, createBooking, siteSettings, homepageInstructions } = useSiteContent();
  const [activeTab, setActiveTabState] = useState(getInitialTab);
  const isHomePage = activeTab === 'home' && window.location.pathname === '/';
  const [librarySlug, setLibrarySlug] = useState(getLibrarySlug);
  const navigateToLibrary = (slug = null) => {
    const nextPath = slug ? `/library/${encodeURIComponent(slug)}` : '/library';
    if (window.location.pathname !== nextPath) window.history.pushState(null, '', nextPath);
    setLibrarySlug(slug);
    setActiveTabState('library');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const setActiveTab = (tab, { scrollToTop = true } = {}) => {
    if (tab === 'library') {
      navigateToLibrary();
      return;
    }

    const targetPath = TAB_TO_PATH[tab] || '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
      setLibrarySlug(null);
    } else if (/^\/library(?:\/|$)/.test(window.location.pathname)) {
      window.history.pushState(null, '', '/');
      setLibrarySlug(null);
    }

    setActiveTabState(tab);
    if (tab !== 'admin' && window.location.hash === '#admin') {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
    if (scrollToTop && tab !== 'admin') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };
  const [selectedCity, setSelectedCity] = useState('Bareilly (बरेली)');
  const [panchangLocation, setPanchangLocation] = useState(DEFAULT_LOCATION);
  const [searchQuery, setSearchQuery] = useState('');

  // Cart State (persisted in localStorage)
  const [cartItems, setCartItems] = useState(readStoredCart);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);

  // Modals
  const [selectedPujaDetail, setSelectedPujaDetail] = useState(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Toast message
  const [toastMessage, setToastMessage] = useState(null);

  React.useEffect(() => {
    const syncLocation = () => {
      setLibrarySlug(getLibrarySlug());
      setActiveTabState(getInitialTab());
    };
    window.addEventListener('hashchange', syncLocation);
    window.addEventListener('popstate', syncLocation);
    return () => {
      window.removeEventListener('hashchange', syncLocation);
      window.removeEventListener('popstate', syncLocation);
    };
  }, []);

  React.useEffect(() => {
    applyPageSeo(activeTab, librarySlug);
  }, [activeTab, librarySlug]);

  React.useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore storage quota errors
    }
  }, [cartItems]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Add Product to Cart (merge quantities if already in cart and enforce stock limit)
  const handleAddToCartProduct = (product) => {
    const maxStock = product.stockQuantity !== null && product.stockQuantity !== undefined
      ? Number(product.stockQuantity)
      : null;
    if (maxStock !== null && maxStock <= 0) {
      showToast(`"${product.name}" is currently out of stock.`);
      return;
    }

    const existing = cartItems.find(item => item.type === 'product' && item.id === product.id);
    if (existing && maxStock !== null && (existing.quantity || 1) >= maxStock) {
      showToast(`Only ${maxStock} unit(s) of "${product.name}" available in stock.`);
      return;
    }

    setCartItems(current => {
      const existingIndex = current.findIndex(item => item.type === 'product' && item.id === product.id);
      if (existingIndex >= 0) {
        return current.map((item, idx) => idx === existingIndex ? { ...item, quantity: (item.quantity || 1) + 1, stockQuantity: maxStock } : item);
      }
      return [...current, {
        id: product.id,
        name: product.name,
        price: product.price,
        type: 'product',
        quantity: 1,
        stockQuantity: maxStock
      }];
    });
    showToast(`Added "${product.name}" to cart!`);
  };

  // Add Puja Package to Cart (merge if same puja & package)
  const handleBookPujaPackage = (puja, selectedPackage) => {
    const itemId = `${puja.id}-${selectedPackage.name}`;
    setCartItems(current => {
      const existingIndex = current.findIndex(item => item.type === 'puja' && item.id === itemId);
      if (existingIndex >= 0) {
        return current.map((item, idx) => idx === existingIndex ? { ...item, quantity: (item.quantity || 1) + 1 } : item);
      }
      return [...current, {
        id: itemId,
        name: `${puja.name}`,
        packageName: selectedPackage.name,
        price: selectedPackage.price,
        type: 'puja',
        quantity: 1
      }];
    });
    setSelectedPujaDetail(null);
    setCartDrawerOpen(true);
    showToast(`Added ${puja.name} (${selectedPackage.name}) to booking cart!`);
  };

  const handleUpdateCartQuantity = (index, delta) => {
    setCartItems(current => current.flatMap((item, idx) => {
      if (idx !== index) return [item];
      const nextQty = (item.quantity || 1) + delta;
      if (delta > 0 && item.stockQuantity !== null && item.stockQuantity !== undefined && nextQty > item.stockQuantity) {
        return [item];
      }
      return nextQty <= 0 ? [] : [{ ...item, quantity: nextQty }];
    }));
  };

  const handleRemoveCartItem = (index) => {
    const updated = cartItems.filter((_, i) => i !== index);
    setCartItems(updated);
  };

  const handleClearCart = () => {
    setCartItems([]);
  };

  // Quick helper to book specific Puja by ID
  const handleBookPujaById = (pujaId) => {
    const found = content.pujas.find(p => p.id === pujaId || p.slug === pujaId);
    if (found) {
      setSelectedPujaDetail(found);
    } else {
      setActiveTab('pooja');
    }
  };

  const navigateToSection = (tab, sectionId) => {
    setActiveTab(tab, { scrollToTop: false });
    let attempts = 0;
    const scrollToTarget = () => {
      const target = document.getElementById(sectionId);
      if (target) {
        const headerHeight = document.querySelector('[data-site-header]')?.getBoundingClientRect().height ?? 0;
        const top = Math.max(0, window.scrollY + target.getBoundingClientRect().top - headerHeight - 12);
        window.scrollTo({ top, behavior: 'smooth' });
        return;
      }

      attempts += 1;
      if (attempts < 300) {
        window.requestAnimationFrame(scrollToTarget);
      } else {
        console.error(`Service navigation target "${sectionId}" was not found.`);
      }
    };

    window.requestAnimationFrame(scrollToTarget);
  };

  const visibleServices = content.services.filter((service) => {
    if (!STORE_AND_GEMSTONES_ENABLED && STORE_RELATED_SERVICE_IDS.has(service.id)) {
      return false;
    }
    if (!DONATION_SERVICES_ENABLED && DONATION_SERVICE_IDS.has(service.id)) {
      return false;
    }
    return true;
  });

  const handleSelectService = (serviceId) => {
    const service = visibleServices.find(item => item.id === serviceId);
    const defaultDestination = serviceId === 'kundali-analysis'
      ? 'kundali'
      : (STORE_AND_GEMSTONES_ENABLED && serviceId === 'ratna-analysis')
        ? 'gemstones'
        : (STORE_AND_GEMSTONES_ENABLED && ['herbal-kumkum', 'yagyopaveet'].includes(serviceId))
          ? 'shop'
          : 'pooja';
    const destination = service?.target || defaultDestination;
    if (destination === 'kundali') {
      navigateToSection('home', 'kundali-section');
    } else if (STORE_AND_GEMSTONES_ENABLED && destination === 'gemstones') {
      navigateToSection('gemstones', 'gemstones-section');
    } else if (STORE_AND_GEMSTONES_ENABLED && destination === 'shop') {
      navigateToSection('shop', 'shop-section');
    } else {
      navigateToSection('pooja', 'pooja-section-root');
    }
  };

  if (activeTab === 'admin') {
    return (
      <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-[#12100E] text-[#E6C79C]">Admin dashboard लोड हो रहा है…</div>}>
        <AdminDashboard />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F5EBDD] font-sans text-stone-900 selection:bg-[#D94E1F] selection:text-white">
      
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-4 z-50 bg-[#D94E1F] text-amber-200 px-4 py-2.5 rounded-2xl shadow-2xl border border-amber-400 text-xs font-semibold flex items-center gap-2 animate-bounce">
          <span>🪷</span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Bar */}
      <Header 
        setActiveTab={setActiveTab}
        onNavigateToSection={navigateToSection}
        cartCount={cartItems.reduce((sum, item) => sum + (item.quantity || 1), 0)}
        onOpenCart={() => setCartDrawerOpen(true)}
        onOpenAuth={() => setAuthModalOpen(true)}
        tickerText={siteSettings.announcement_ticker}
        selectedCity={selectedCity}
        setSelectedCity={setSelectedCity}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        activeTab={activeTab}
      />

      {/* Main Content Areas */}
      <main className="flex-1">
        
        {/* Homepage */}
        {activeTab === 'home' && (
          <>
            {isHomePage && <HomeHeroCarousel
              onNavigate={setActiveTab}
              onNavigateToPoojaPackages={() => navigateToSection('home', 'pooja-catalog')}
              onNavigateToKundali={() => navigateToSection('home', 'kundali-section')}
              onNavigateToKundaliPackages={() => navigateToSection('home', 'kundali-packages-title')}
            />}
            {isHomePage && <HomeQuickAccess
              onNavigate={(tab) => {
                if (tab === 'pooja') {
                  navigateToSection('pooja', 'pooja-section-root');
                } else if (tab === 'panchang') {
                  navigateToSection('panchang', 'panchang-section');
                } else {
                  setActiveTab(tab);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              onNavigateToKundali={() => navigateToSection('home', 'kundali-section')}
              dailyPanchang={siteSettings.daily_panchang}
            />}
            {isHomePage && <HomepageNotices instructions={homepageInstructions} />}
            <SampleHero 
              onNavigate={setActiveTab} 
              onOpenBookingModal={() => setActiveTab('pooja')} 
            />
            <ServicesGrid services={visibleServices} onSelectService={handleSelectService} />
            <PoojaSection 
              pujas={content.pujas}
              categories={content.pujaCategories}
              festivals={content.festivals}
              onSelectPuja={(puja) => setSelectedPujaDetail(puja)}
              onBookPuja={(puja) => setSelectedPujaDetail(puja)}
              onNavigatePanchang={() => setActiveTab('panchang')}
              initialSearchQuery={searchQuery}
              previewLimit={6}
              onViewAll={() => setActiveTab('pooja')}
            />
            {STORE_AND_GEMSTONES_ENABLED && (
              <Shop 
                products={content.products}
                onAddToCart={handleAddToCartProduct} 
                searchQuery={searchQuery}
                previewLimit={8}
                onViewAll={() => setActiveTab('shop')}
              />
            )}
            <Suspense fallback={<div className="min-h-[200px]" aria-label="Loading reviews" />}>
              <Reviews />
            </Suspense>
            <Suspense fallback={<div className="min-h-[240px]" aria-label="Loading panchang" />}>
              <HinduPanchangCalendar
                location={panchangLocation}
                onLocationChange={setPanchangLocation}
                onBookPujaById={handleBookPujaById}
                onNavigatePooja={() => setActiveTab('pooja')}
              />
            </Suspense>
          </>
        )}

        {/* POOJA & VEDIC RITUALS TAB (/pooja) */}
        {(activeTab === 'pooja' || activeTab === 'pujas') && (
          <div className="py-4">
            <PoojaSection 
              pujas={content.pujas}
              categories={content.pujaCategories}
              festivals={content.festivals}
              onSelectPuja={(puja) => setSelectedPujaDetail(puja)}
              onBookPuja={(puja) => setSelectedPujaDetail(puja)}
              onNavigatePanchang={() => setActiveTab('panchang')}
              initialSearchQuery={searchQuery}
            />
          </div>
        )}

        {activeTab === 'epooja' && (
          <div className="py-4">
            <PoojaSection
              pujas={content.pujas}
              categories={content.pujaCategories}
              festivals={content.festivals}
              onSelectPuja={(puja) => setSelectedPujaDetail(puja)}
              onBookPuja={(puja) => setSelectedPujaDetail(puja)}
              onNavigatePanchang={() => setActiveTab('panchang')}
              initialSearchQuery=""
              isEpooja
            />
          </div>
        )}

        {STORE_AND_GEMSTONES_ENABLED && activeTab === 'gemstones' && (
          <div className="py-8">
            <Shop
              key="gemstones"
              products={content.products}
              onAddToCart={handleAddToCartProduct}
              searchQuery=""
              showGemstones
            />
          </div>
        )}

        {/* HINDU PANCHANG CALENDAR TAB */}
        {activeTab === 'panchang' && (
          <div className="py-4">
            <Suspense fallback={<div className="min-h-[240px]" aria-label="Loading panchang" />}>
              <HinduPanchangCalendar
                location={panchangLocation}
                onLocationChange={setPanchangLocation}
                onBookPujaById={handleBookPujaById}
                onNavigatePooja={() => setActiveTab('pooja')}
              />
            </Suspense>
          </div>
        )}

        {/* SHOP TAB */}
        {STORE_AND_GEMSTONES_ENABLED && activeTab === 'shop' && (
          <div className="py-8">
            <Shop 
              key="shop"
              products={content.products}
              onAddToCart={handleAddToCartProduct} 
              searchQuery={searchQuery}
            />
          </div>
        )}

        {activeTab === 'admin' && (
          <Suspense fallback={<div className="min-h-[240px]" aria-label="Loading admin dashboard" />}>
            <AdminDashboard />
          </Suspense>
        )}

        {activeTab === 'library' && (
          <Suspense fallback={<div className="min-h-[65vh] bg-[#f7f1e8]" aria-label="Loading digital library" />}>
            {librarySlug ? (
              <LibraryReader
                key={librarySlug}
                slug={librarySlug}
                onOpenContent={navigateToLibrary}
                onBackToLibrary={() => navigateToLibrary()}
                onBookPuja={handleBookPujaById}
              />
            ) : (
              <LibraryPage onOpenContent={navigateToLibrary} />
            )}
          </Suspense>
        )}

        {activeTab === 'my-bookings' && (
          <Suspense fallback={<div className="min-h-[60vh] bg-[#F5EBDD]" aria-label="Loading bookings" />}>
            <MyBookingsPage
              onOpenAuth={() => setAuthModalOpen(true)}
              onNavigatePooja={() => setActiveTab('pooja')}
            />
          </Suspense>
        )}

        {POLICY_TABS.has(activeTab) && (
          <Suspense fallback={<div className="min-h-[60vh] bg-[#F5EBDD]" aria-label="Loading policy" />}>
            <PolicyPage
              activePolicyKey={activeTab}
              onNavigatePolicy={(nextPolicyTab) => setActiveTab(nextPolicyTab)}
              onBackHome={() => setActiveTab('home')}
            />
          </Suspense>
        )}

        {activeTab === 'not-found' && (
          <section className="mx-auto max-w-xl px-4 py-16 text-center">
            <div className="rounded-3xl border-2 border-amber-300 bg-[#FFFDF9] p-8 shadow-lg">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-950 font-serif text-2xl font-black text-amber-300">
                श्री
              </span>
              <h1 className="mt-4 font-serif text-2xl font-bold text-[#741b1b]">
                यह पृष्ठ उपलब्ध नहीं है (404)
              </h1>
              <p className="mt-2 text-sm text-stone-600">
                आप जिस लिंक को खोलना चाहते हैं वह मौजूद नहीं है। कृपया मुख्य पृष्ठ पर वापस जाएँ।
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('home')}
                className="btn-primary mt-6 px-6 py-2.5 text-xs"
              >
                <Home className="h-4 w-4" aria-hidden="true" />
                होम पेज पर जाएँ / Return Home
              </button>
            </div>
          </section>
        )}

      </main>

      {/* Footer */}
      <Footer onNavigate={setActiveTab} onNavigateToSection={navigateToSection} onSelectPujaById={handleBookPujaById} />

      {/* Rich Pooja Details Modal & Cart Drawer */}
      {selectedPujaDetail && (
        <Suspense fallback={<div className="fixed inset-0 z-50 bg-black/20" aria-label="Loading puja details" />}>
          <PoojaDetailView
            key={selectedPujaDetail.id}
            puja={selectedPujaDetail}
            pujas={content.pujas}
            onClose={() => setSelectedPujaDetail(null)}
            onBookPackage={handleBookPujaPackage}
            onSelectRelatedPuja={(related) => setSelectedPujaDetail(related)}
            isEpooja={activeTab === 'epooja'}
          />
        </Suspense>
      )}

      {cartDrawerOpen && (
        <Suspense fallback={<div className="fixed inset-0 z-50 bg-black/20" aria-label="Loading cart" />}>
          <CartDrawer
            isOpen={cartDrawerOpen}
            onClose={() => setCartDrawerOpen(false)}
            cartItems={cartItems}
            onRemoveItem={handleRemoveCartItem}
            onUpdateQuantity={handleUpdateCartQuantity}
            onClearCart={handleClearCart}
            onCreateBooking={createBooking}
            onOpenAuth={() => setAuthModalOpen(true)}
            onNavigateBookings={() => setActiveTab('my-bookings')}
            upiPayment={siteSettings.upi_payment}
            initialPujaMode={activeTab === 'epooja' ? 'online' : 'in-person'}
          />
        </Suspense>
      )}

      <Suspense fallback={null}>
        <AccountModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          redirectPath="/my-bookings"
        />
      </Suspense>

      <a
        href={`https://wa.me/${WHATSAPP_NUMBER}`}
        target="_blank"
        rel="noreferrer"
        title="Chat with Pandit ji"
        className="group fixed bottom-5 right-5 z-40 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#25d366] text-white shadow-lg transition hover:scale-105 hover:bg-[#1fb95a] hover:shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#128c4a]"
        aria-label="Chat with Pandit ji on WhatsApp"
      >
        <span className="relative flex h-7 w-7 items-center justify-center" aria-hidden="true">
          <MessageCircle className="absolute inset-0 h-7 w-7" />
          <span className="absolute inset-0 flex items-center justify-center pt-0.5">
            <span className="text-[11px] font-bold">☎</span>
          </span>
        </span>
        <span className="pointer-events-none absolute right-full mr-3 whitespace-nowrap rounded-lg bg-[#281713] px-3 py-2 text-xs font-semibold text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          Chat with Pandit ji
        </span>
      </a>

    </div>
  );
}
