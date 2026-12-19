import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarDays, Compass, Flower2, Gem } from 'lucide-react';
import { STORE_AND_GEMSTONES_ENABLED } from '../config/features';
import { useSiteContent } from '../context/SiteContentContext';
import { normalizeKundaliPricing } from '../utils/kundaliPricing';

const ALL_SLIDES = [
  {
    id: 'puja',
    badge: 'विशेष अनुष्ठान एवं ई-पूजा',
    eyebrow: 'VEDIC RITUALS & PUJA BOOKING',
    title: 'शास्त्रोक्त विधि से घर बैठे संपन्न कराएं विशेष पूजा व महाअनुष्ठान',
    description: 'माँ राजराजेश्वरी पूजा, रुद्राभिषेक, नवग्रह शांति एवं संकल्प पूजा—विधि, उपलब्ध विकल्प और बुकिंग के लिए संपर्क करें।',
    icon: Flower2,
    background: 'bg-[#1A120E]',
    highlights: ['पूजा एवं अनुष्ठान', 'ऑनलाइन ई-पूजा विकल्प'],
    primary: { label: 'अभी पूजा बुक करें', action: 'pooja' },
    secondary: { label: 'पूजा पैकेज देखें', action: 'pooja-packages' }
  },
  {
    id: 'panchang',
    badge: 'दैनिक पञ्चाङ्ग व शुभ मुहूर्त',
    eyebrow: 'DAILY PANCHANG & MUHURAT',
    title: 'आज का पञ्चाङ्ग: तिथि, नक्षत्र और शुभ मुहूर्त की जानकारी',
    description: 'गृह प्रवेश, व्यापार आरंभ और व्रत-त्योहार से पहले बरेली के आज के पञ्चाङ्ग विवरण देखें।',
    icon: CalendarDays,
    background: 'bg-[#271310]',
    highlights: ['बरेली का दैनिक विवरण', 'तिथि एवं नक्षत्र'],
    primary: { label: 'आज का पञ्चाङ्ग देखें', action: 'panchang' },
    secondary: { label: 'पूजा बुक करें', action: 'pooja' }
  },
  {
    id: 'kundali',
    badge: 'वैदिक कुण्डली एवं ज्योतिष परामर्श',
    eyebrow: 'VEDIC KUNDALI & ASTROLOGY',
    title: 'जन्म कुण्डली विश्लेषण और वैदिक परामर्श हेतु अनुरोध भेजें',
    description: 'करियर, विवाह और जीवन संबंधी प्रश्नों के लिए जन्म विवरण के आधार पर व्यक्तिगत कुण्डली परामर्श का अनुरोध करें।',
    icon: Compass,
    background: 'bg-[#221812]',
    highlights: ['व्यक्तिगत परामर्श अनुरोध', 'कुण्डली पैकेज ₹2,100 से'],
    primary: { label: 'कुण्डली परामर्श लें', action: 'kundali' },
    secondary: { label: 'कुण्डली पैकेज देखें', action: 'kundali-packages' }
  },
  {
    id: 'gemstones',
    badge: 'रत्न मार्गदर्शन व पूजा सामग्री',
    eyebrow: 'GEMSTONE GUIDANCE & PUJA SAMAGRI',
    title: 'रत्न मार्गदर्शन और पूजा सामग्री का संग्रह देखें',
    description: 'पुखराज, नीलम, माणिक, मोती और पन्ना—उपलब्धता, मूल्य तथा प्रमाणन विवरण पूछताछ पर प्राप्त करें।',
    icon: Gem,
    background: 'bg-[#1A120E]',
    highlights: ['रत्न परामर्श', 'पूजा सामग्री उपलब्ध'],
    primary: { label: 'रत्न संग्रह देखें', action: 'gemstones' },
    secondary: { label: 'पूजा सामग्री देखें', action: 'shop' }
  }
];

const SLIDES = STORE_AND_GEMSTONES_ENABLED
  ? ALL_SLIDES
  : ALL_SLIDES.filter(slide => slide.id !== 'gemstones');

function TempleMandala() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 420"
      fill="none"
      className="pointer-events-none absolute -right-20 top-1/2 h-[22rem] w-[22rem] -translate-y-1/2 text-[#D97706]/20 sm:-right-12 sm:h-[29rem] sm:w-[29rem] lg:right-4 lg:h-[34rem] lg:w-[34rem]"
    >
      <path d="M46 398V178c0-75 60-136 134-136s134 61 134 136v220M75 398V181c0-59 47-107 105-107s105 48 105 107v217" stroke="currentColor" strokeWidth="2" />
      <circle cx="180" cy="188" r="118" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="180" cy="188" r="94" stroke="currentColor" strokeWidth="1" />
      <circle cx="180" cy="188" r="68" stroke="currentColor" strokeWidth="1" />
      <path d="M180 80c17 25 17 48 0 70-17-22-17-45 0-70ZM180 226c17 25 17 48 0 70-17-22-17-45 0-70ZM72 188c25-17 48-17 70 0-22 17-45 17-70 0ZM218 188c25-17 48-17 70 0-22 17-45 17-70 0ZM104 112c30 7 47 24 54 54-30-7-47-24-54-54ZM202 210c30 7 47 24 54 54-30-7-47-24-54-54ZM256 112c-7 30-24 47-54 54 7-30 24-47 54-54ZM158 210c-7 30-24 47-54 54 7-30 24-47 54-54Z" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="180" cy="188" r="10" fill="currentColor" />
      <path d="M25 398h310M58 372h244" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export default function HomeHeroCarousel({
  onNavigate,
  onNavigateToPoojaPackages,
  onNavigateToKundali,
  onNavigateToKundaliPackages
}) {
  const { siteSettings } = useSiteContent();
  const kundaliPricing = normalizeKundaliPricing(siteSettings?.kundali_pricing);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef(null);
  const rawSlide = SLIDES[activeIndex];
  const slide = rawSlide.id === 'kundali'
    ? {
        ...rawSlide,
        highlights: ['व्यक्तिगत परामर्श अनुरोध', `कुण्डली पैकेज ₹${kundaliPricing.basicPrice.toLocaleString('en-IN')} से`]
      }
    : rawSlide;
  const SlideIcon = slide.icon;

  useEffect(() => {
    if (isPaused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const timer = window.setTimeout(() => {
      setActiveIndex(index => (index + 1) % SLIDES.length);
    }, 3500);

    return () => window.clearTimeout(timer);
  }, [activeIndex, isPaused]);

  const goToSlide = (index) => {
    setActiveIndex((index + SLIDES.length) % SLIDES.length);
  };

  const handleAction = (action) => {
    if (action === 'pooja-packages') {
      onNavigateToPoojaPackages();
    } else if (action === 'kundali') {
      onNavigateToKundali();
    } else if (action === 'kundali-packages') {
      onNavigateToKundaliPackages();
    } else {
      onNavigate(action);
    }
  };

  const handleTouchStart = (event) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
    setIsPaused(true);
  };

  const handleTouchEnd = (event) => {
    const endX = event.changedTouches[0]?.clientX;
    if (touchStartX.current !== null && endX !== undefined) {
      const swipeDistance = touchStartX.current - endX;
      if (Math.abs(swipeDistance) > 48) {
        goToSlide(activeIndex + (swipeDistance > 0 ? 1 : -1));
      }
    }
    touchStartX.current = null;
    setIsPaused(false);
  };

  return (
    <section
      className={`home-carousel touch-pan-y relative isolate overflow-hidden ${slide.background} text-[#FFFDF9]`}
      aria-label="Featured spiritual services"
      aria-roledescription="carousel"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsPaused(false);
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => {
        touchStartX.current = null;
        setIsPaused(false);
      }}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_78%_48%,rgba(217,119,6,0.2),transparent_42%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(100deg,rgba(26,18,14,0.12),transparent_70%)]" />
      <TempleMandala />

      <div
        key={slide.id}
        className="home-carousel-slide relative z-10 mx-auto flex min-h-[31rem] max-w-7xl items-center px-5 pb-8 pt-10 sm:min-h-[32rem] sm:px-12 sm:py-14 lg:min-h-[34rem] lg:px-20"
        role="group"
        aria-roledescription="slide"
        aria-label={`${activeIndex + 1} of ${SLIDES.length}`}
      >
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#E6C79C]/50 bg-[#FFFDF9]/10 px-3.5 py-1.5 text-xs font-bold text-[#F3D9A5] shadow-sm backdrop-blur-sm">
            <SlideIcon className="h-4 w-4 text-[#D97706]" aria-hidden="true" />
            <span>{slide.badge}</span>
          </div>

          <p className="mt-5 text-[10px] font-bold tracking-[0.24em] text-[#E6C79C]/80 sm:text-xs">
            {slide.eyebrow}
          </p>
          <h1 className="mt-3 max-w-3xl font-serif text-3xl font-bold leading-tight text-[#FFF4DE] sm:text-4xl lg:text-5xl">
            {slide.title}
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-[#F5E9D7]/90 sm:text-base sm:leading-8">
            {slide.description}
          </p>

          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[11px] font-semibold text-[#EADBC8] sm:text-xs">
            {slide.highlights.map(highlight => (
              <span key={highlight} className="inline-flex items-center gap-2">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#D97706]" />
                {highlight}
              </span>
            ))}
          </div>

          <div className="mt-7 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => handleAction(slide.primary.action)}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#b91c1c] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-black/20 transition hover:-translate-y-0.5 hover:bg-[#991b1b] hover:shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E6C79C]"
            >
              {slide.primary.label}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => handleAction(slide.secondary.action)}
              className="inline-flex min-h-12 items-center justify-center rounded-full border border-[#E6C79C]/70 bg-[#FFFDF9]/10 px-5 py-3 text-sm font-bold text-[#FFF4DE] backdrop-blur-sm transition hover:border-[#E6C79C] hover:bg-[#FFFDF9]/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E6C79C]"
            >
              {slide.secondary.label}
            </button>
          </div>
        </div>
      </div>

      <button
        type="button"
        aria-label="Previous slide"
        onClick={() => goToSlide(activeIndex - 1)}
        className="absolute left-4 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[#E6C79C]/40 bg-[#FFFDF9]/10 text-[#FFF4DE] backdrop-blur-sm transition hover:border-[#E6C79C] hover:bg-[#FFFDF9]/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E6C79C] md:flex"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Next slide"
        onClick={() => goToSlide(activeIndex + 1)}
        className="absolute right-4 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[#E6C79C]/40 bg-[#FFFDF9]/10 text-[#FFF4DE] backdrop-blur-sm transition hover:border-[#E6C79C] hover:bg-[#FFFDF9]/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E6C79C] md:flex"
      >
        <ArrowRight className="h-5 w-5" aria-hidden="true" />
      </button>

      <div className="relative z-20 flex items-center justify-center gap-2 pb-5" aria-label="Choose a slide">
        {SLIDES.map((item, index) => (
          <button
            key={item.id}
            type="button"
            aria-label={`Go to slide ${index + 1}: ${item.badge}`}
            aria-current={index === activeIndex ? 'true' : undefined}
            onClick={() => goToSlide(index)}
            className={`h-2.5 rounded-full transition-all duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E6C79C] ${
              index === activeIndex
                ? 'w-8 bg-gradient-to-r from-[#D97706] to-[#b91c1c]'
                : 'w-2.5 bg-[#E6C79C]/45 hover:bg-[#E6C79C]/80'
            }`}
          />
        ))}
      </div>
    </section>
  );
}
