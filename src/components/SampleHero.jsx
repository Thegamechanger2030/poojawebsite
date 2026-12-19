import React, { useState } from 'react';
import { BookOpen, ArrowRight, CheckCircle2, Crown, MapPin, Phone, ShieldCheck } from 'lucide-react';
import KundaliCalculator from './KundaliCalculator';
import TrustStrip from './TrustStrip';
import kalashArtwork from '../assets/kalash.jpg';
import { CONTACT_PHONE_DISPLAY, CONTACT_PHONE_LINK } from '../config/contact';
import { useSiteContent } from '../context/SiteContentContext';
import { getKundaliOptions } from '../utils/kundaliPricing';

export default function SampleHero({ onNavigate }) {
  const { siteSettings } = useSiteContent();
  const [selectedPackage, setSelectedPackage] = useState('');
  const kundaliOptions = getKundaliOptions(siteSettings?.kundali_pricing);
  const [instantOpt, basicOpt, detailedOpt] = kundaliOptions;

  const choosePackage = (packageName) => {
    setSelectedPackage(packageName);
    document.getElementById('kundali-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="space-y-10 md:space-y-14 pb-8">
      
      <section className="bg-[#FAF3E6] px-4 py-10 sm:px-6 sm:py-14">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-5 lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#E6C79C] bg-[#FFFDF9] px-3 py-1 text-xs font-bold text-[#8a4b11]">
              ॥ वैदिक कुण्डली एवं ज्योतिष परामर्श ॥
            </span>
            <h2 className="max-w-xl font-serif text-3xl font-bold leading-tight text-[#271310] sm:text-4xl">
              जन्म विवरण के आधार पर कुण्डली अनुरोध भेजें
            </h2>
            <p className="max-w-xl text-sm leading-7 text-[#654f42] sm:text-base">
              Instant बेसिक वैदिक झलक (₹{instantOpt.price.toLocaleString('en-IN')}) या Basic / Detailed Kundali पैकेज चुनें। भुगतान सत्यापन और अनुरोध के बाद कुंडली तैयार की जाएगी।
            </p>
            <div className="flex flex-wrap gap-2 text-xs font-semibold text-[#54251f]">
              <span className="rounded-full border border-[#EADBC8] bg-[#FFFDF9] px-3 py-1.5">Instant + 6h WA • ₹{instantOpt.price.toLocaleString('en-IN')}</span>
              <span className="rounded-full border border-[#EADBC8] bg-[#FFFDF9] px-3 py-1.5">Basic (7+ Days) • ₹{basicOpt.price.toLocaleString('en-IN')}</span>
              <span className="rounded-full border border-[#EADBC8] bg-[#FFFDF9] px-3 py-1.5">Detailed (7+ Days) • ₹{detailedOpt.price.toLocaleString('en-IN')}</span>
            </div>
            <TrustStrip />
          </div>

          <div className="flex justify-center lg:col-span-6 lg:justify-end">
            <KundaliCalculator
              compact
              selectedPackage={selectedPackage}
              onSelectPackage={setSelectedPackage}
            />
          </div>
        </div>
      </section>

      <section
        aria-labelledby="kundali-packages-title"
        className="kundali-packages mx-auto grid w-full max-w-7xl grid-cols-1 gap-4 px-4 sm:px-6 lg:grid-cols-2 lg:gap-5"
      >
        <h2 id="kundali-packages-title" className="sr-only">Kundali packages</h2>
        <article className="kundali-package-card">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#f78b16] to-[#d84b08] text-white shadow-md">
              <BookOpen aria-hidden="true" className="h-5 w-5" />
            </span>
            <h3 className="font-serif text-xl font-bold text-[#741b1b]">Basic Kundali</h3>
            <span className="ml-auto font-serif text-xl font-bold text-[#a52b1c]">₹ {basicOpt.price.toLocaleString('en-IN')}</span>
          </div>
          <ul className="mt-3 space-y-1.5 pl-1 text-sm text-[#4d382f]">
            {['जन्म कुंडली चार्ट', 'ग्रह एवं भाव स्थिति', 'दशा विवरण', 'सामान्य फलित एवं मार्गदर्शन', 'न्यूनतम 7 दिनों में WhatsApp/Email डिलीवरी'].map(item => (
              <li key={item} className="flex items-center gap-2">
                <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 fill-[#d94e1f] text-white" />
                {item}
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => choosePackage(`Basic Kundali (₹${basicOpt.price.toLocaleString('en-IN')})`)}
            className="kundali-package-button mt-4"
          >
            Basic Kundali बनवाएं <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </button>
        </article>

        <article className="kundali-package-card">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#f78b16] to-[#d84b08] text-white shadow-md">
              <Crown aria-hidden="true" className="h-5 w-5" />
            </span>
            <h3 className="font-serif text-xl font-bold text-[#741b1b]">Detailed Kundali</h3>
            <span className="ml-auto font-serif text-xl font-bold text-[#a52b1c]">₹ {detailedOpt.price.toLocaleString('en-IN')}</span>
          </div>
          <ul className="mt-3 space-y-1.5 pl-1 text-sm text-[#4d382f]">
            {['Basic Kundali की सभी सुविधाएं', 'विस्तृत जन्म कुंडली विश्लेषण', 'करियर, विवाह, वित्त एवं स्वास्थ्य विवरण', 'विशेष योग/दोष एवं उपाय', 'कम से कम 7 दिनों में हस्त-विश्लेषित WhatsApp डिलीवरी'].map(item => (
              <li key={item} className="flex items-center gap-2">
                <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 fill-[#d94e1f] text-white" />
                {item}
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => choosePackage(`Detailed Kundali (₹${detailedOpt.price.toLocaleString('en-IN')})`)}
            className="kundali-package-button mt-4"
          >
            Detailed Kundali बनवाएं <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </button>
        </article>
      </section>

      {/* ABOUT MAA RAJRAJESHWARI SECTION */}
      <section id="about-section" className="max-w-7xl mx-auto px-4 sm:px-6 pt-4">
        <div className="about-card-wrapper bg-white border border-amber-200/80 rounded-3xl p-6 sm:p-10 shadow-lg relative overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          
          {/* Gold Mandala Watermark Pattern */}
          <div className="absolute bottom-0 right-0 opacity-10 pointer-events-none transform translate-x-12 translate-y-12">
            <svg width="320" height="320" viewBox="0 0 100 100" fill="none" stroke="#D6A13C" strokeWidth="0.8">
              <circle cx="50" cy="50" r="45" />
              <circle cx="50" cy="50" r="35" />
              <circle cx="50" cy="50" r="25" />
              <path d="M50 5 L50 95 M5 50 L95 50 M18 18 L82 82 M18 82 L82 18" />
            </svg>
          </div>

          {/* Left Column: Photo of Divine Golden Kalash */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl overflow-hidden border-2 border-amber-300/80 shadow-md h-full min-h-[280px] bg-amber-50">
              <img
                src={kalashArtwork}
                alt="A sacred golden kalash"
                loading="lazy"
                decoding="async"
                className="w-full h-[320px] sm:h-[370px] object-cover object-center hover:scale-105 transition-transform duration-500"
              />
            </div>
          </div>

          {/* Right Column: About Text */}
          <div className="lg:col-span-7 space-y-4">
            <div className="about-tag font-bold text-amber-600 text-sm tracking-wider uppercase flex items-center gap-2">
              <span>— About</span>
            </div>

            <h2 className="about-heading font-serif text-3xl sm:text-4xl font-bold text-[#D94E1F]">
              Maa Rajrajeshwari
            </h2>

            <p className="text-stone-700 text-sm sm:text-base leading-relaxed">
              Maa Rajrajeshwari is the supreme form of Divine Mother, representing power, compassion, wisdom and abundance. Her blessings bring peace, prosperity and spiritual growth to her devotees. Through dedicated worship and pooja, we seek her divine grace for a better and brighter life.
            </p>

            <div className="rounded-2xl border border-amber-300/80 bg-[#FFF9ED] p-4 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#A83200]" aria-hidden="true" />
                <h3 className="font-serif text-base font-bold text-[#741b1b]">
                  आचार्य अंकित मिश्रा (संस्थापक एवं मुख्य वैदिक आचार्य)
                </h3>
              </div>
              <p className="text-xs leading-relaxed text-stone-700">
                माँ राजराजेश्वरी ज्योतिष केंद्र, बरेली (उ.प्र.) से शास्त्रसम्मत वैदिक पूजा-अनुष्ठान, ई-पूजा एवं पारंपरिक हस्त-विश्लेषित जन्म कुंडली मार्गदर्शन (गैर-AI व्यक्तिगत परामर्श) स्वयं आचार्य जी के निर्देशन में संपन्न किया जाता है।
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs font-semibold text-[#741b1b]">
                <a
                  href={`tel:${CONTACT_PHONE_LINK}`}
                  className="inline-flex items-center gap-1.5 hover:underline"
                >
                  <Phone className="h-3.5 w-3.5 text-[#D94E1F]" aria-hidden="true" />
                  {CONTACT_PHONE_DISPLAY}
                </a>
                <a
                  href="https://maps.google.com/?q=Bareilly,Uttar+Pradesh,India"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 hover:underline"
                >
                  <MapPin className="h-3.5 w-3.5 text-[#D94E1F]" aria-hidden="true" />
                  बरेली केंद्र (View Location)
                </a>
              </div>
            </div>

            <div className="pt-2">
              <button 
                onClick={() => onNavigate('pooja')}
                className="btn-sample-saffron text-sm px-6 py-2.5 rounded-full bg-[#D94E1F] hover:bg-[#A83200] text-white font-semibold inline-flex items-center gap-2 shadow-md transition-all duration-300 cursor-pointer"
              >
                <span>Learn More</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

        </div>
      </section>

    </div>
  );
}
