import React, { lazy, Suspense, useState } from 'react';
import Header from './components/Header';
import SampleHero from './components/SampleHero';
import TrustStrip from './components/TrustStrip';
import ServicesGrid from './components/ServicesGrid';
import PoojaSection from './components/PoojaSection';
import Shop from './components/Shop';
import PartnerModal from './components/PartnerModal';
import Footer from './components/Footer';

const PoojaDetailView = lazy(() => import('./components/PoojaDetailView'));
const CartDrawer = lazy(() => import('./components/CartDrawer'));
const HinduPanchangCalendar = lazy(() => import('./components/HinduPanchangCalendar'));
const AdminDashboard = lazy(() => import('./components/AdminDashboard'));
const LibraryPage = lazy(() => import('./components/library/LibraryPage'));
const LibraryReader = lazy(() => import('./components/library/LibraryReader'));

import { DEFAULT_LOCATION } from './data/panchang';
import { useSiteContent } from './context/SiteContentContext';

function getLibrarySlug() {
  const match = window.location.pathname.match(/^\/library\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : null;
}

function getInitialTab() {
  if (window.location.hash === '#admin') return 'admin';
  return /^\/library(?:\/|$)/.test(window.location.pathname) ? 'library' : 'home';
}

export default function App() {
  const { content, createBooking } = useSiteContent();
  const [activeTab, setActiveTabState] = useState(getInitialTab);
  const [librarySlug, setLibrarySlug] = useState(getLibrarySlug);
  const navigateToLibrary = (slug = null) => {
    const nextPath = slug ? `/library/${encodeURIComponent(slug)}` : '/library';
    if (window.location.pathname !== nextPath) window.history.pushState(null, '', nextPath);
    setLibrarySlug(slug);
    setActiveTabState('library');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const setActiveTab = (tab) => {
    if (tab === 'library') {
      navigateToLibrary();
      return;
    }

    if (tab === 'admin' && window.location.pathname !== '/') {
      window.history.pushState(null, '', '/');
      setLibrarySlug(null);
    } else if (tab !== 'admin' && /^\/library(?:\/|$)/.test(window.location.pathname)) {
      window.history.pushState(null, '', '/');
      setLibrarySlug(null);
    }

    setActiveTabState(tab);
    if (tab === 'admin') {
      if (window.location.hash !== '#admin') window.location.hash = 'admin';
    } else if (window.location.hash === '#admin') {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
  };
  const [selectedCity, setSelectedCity] = useState('Bareilly (बरेली)');
  const [panchangLocation, setPanchangLocation] = useState(DEFAULT_LOCATION);
  const [searchQuery, setSearchQuery] = useState('');

  // Cart State
  const [cartItems, setCartItems] = useState([]);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);

  // Modals
  const [selectedPujaDetail, setSelectedPujaDetail] = useState(null);
  const [partnerModalOpen, setPartnerModalOpen] = useState(false);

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

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Add Product to Cart
  const handleAddToCartProduct = (product) => {
    const newItem = {
      id: product.id,
      name: product.name,
      price: product.price,
      type: 'product',
      quantity: 1
    };
    setCartItems([...cartItems, newItem]);
    showToast(`Added "${product.name}" to cart!`);
  };

  // Add Puja Package to Cart
  const handleBookPujaPackage = (puja, selectedPackage) => {
    const newItem = {
      id: `${puja.id}-${selectedPackage.name}`,
      name: `${puja.name}`,
      packageName: selectedPackage.name,
      price: selectedPackage.price,
      type: 'puja',
      quantity: 1
    };
    setCartItems([...cartItems, newItem]);
    setSelectedPujaDetail(null);
    setCartDrawerOpen(true);
    showToast(`Added ${puja.name} (${selectedPackage.name}) to booking cart!`);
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

  const handleSelectService = (serviceId) => {
    if (serviceId === 'kundali-analysis' || serviceId === 'ratna-analysis') {
      setActiveTab('home');
      const el = document.getElementById('kundali-section');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    } else if (serviceId === 'herbal-kumkum' || serviceId === 'yagyopaveet' || serviceId === 'ratna-analysis') {
      setActiveTab('shop');
      const el = document.getElementById('shop-section');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    } else {
      setActiveTab('pooja');
      const el = document.getElementById('pooja-section-root');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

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
        cartCount={cartItems.length}
        onOpenCart={() => setCartDrawerOpen(true)}
        onOpenPartnerModal={() => setPartnerModalOpen(true)}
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
            <SampleHero 
              onNavigate={setActiveTab} 
              onOpenBookingModal={() => setActiveTab('pooja')} 
            />
            <TrustStrip />
            <ServicesGrid services={content.services} onSelectService={handleSelectService} />
            <PoojaSection 
              pujas={content.pujas}
              categories={content.pujaCategories}
              festivals={content.festivals}
              onSelectPuja={(puja) => setSelectedPujaDetail(puja)}
              onBookPuja={(puja) => setSelectedPujaDetail(puja)}
              initialSearchQuery={searchQuery}
            />
            <Shop 
              products={content.products}
              onAddToCart={handleAddToCartProduct} 
              searchQuery={searchQuery}
            />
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
              initialSearchQuery={searchQuery}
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
        {activeTab === 'shop' && (
          <div className="py-8">
            <Shop 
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

      </main>

      {/* Footer */}
      <Footer onNavigate={setActiveTab} />

      {/* Rich Pooja Details Modal & Cart Drawer */}
      {selectedPujaDetail && (
        <Suspense fallback={<div className="fixed inset-0 z-50 bg-black/20" aria-label="Loading puja details" />}>
          <PoojaDetailView
            puja={selectedPujaDetail}
            pujas={content.pujas}
            onClose={() => setSelectedPujaDetail(null)}
            onBookPackage={handleBookPujaPackage}
            onSelectRelatedPuja={(related) => setSelectedPujaDetail(related)}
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
            onClearCart={handleClearCart}
            onCreateBooking={createBooking}
          />
        </Suspense>
      )}

      <PartnerModal 
        isOpen={partnerModalOpen}
        onClose={() => setPartnerModalOpen(false)}
      />

    </div>
  );
}
