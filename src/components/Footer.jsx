import React from 'react';
import { Phone, Mail, MapPin, Heart, MessageCircle } from 'lucide-react';
import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY, CONTACT_PHONE_LINK, WHATSAPP_NUMBER } from '../config/contact';
import { STORE_AND_GEMSTONES_ENABLED } from '../config/features';

const currentYear = new Date().getFullYear();

const POPULAR_PUJA_LINKS = [
  { id: 'griha-pravesh', label: 'Griha Pravesh & Vastu Shanti' },
  { id: 'rudrabhishek', label: 'Maha Rudrabhishek' },
  { id: 'maha-mrityunjaya', label: 'Maha Mrityunjaya Jaap' },
  { id: 'navgraha-shanti', label: 'Navgraha Shanti Pujan' },
  { id: 'satyanarayan-katha', label: 'Shree Satyanarayan Vrat Katha' }
];

export default function Footer({ onNavigate, onNavigateToSection, onSelectPujaById }) {

  return (
    <footer id="contact-section" className="scroll-mt-32 bg-[#8A3B08] text-amber-50 pt-16 pb-8 border-t-4 border-amber-400 font-sans relative">
      <div className="max-w-7xl mx-auto px-4 space-y-12">
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8">
          
          {/* Col 1 & 2: Brand Info */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <span
                aria-label="Shri mark"
                className="w-12 h-12 flex items-center justify-center rounded-xl border border-amber-400/50 bg-amber-400/10 text-lg font-black font-serif text-amber-300"
              >
                श्री
              </span>
              <div>
                <h3 className="text-xl font-bold font-serif text-amber-300">
                  माँ राजराजेश्वरी <span className="font-normal">पूजा</span>
                </h3>
                <p className="text-[11px] text-amber-200/80 font-hindi">
                  माँ राजराजेश्वरी ज्योतिष एवं राशि रत्न केंद्र
                </p>
              </div>
            </div>

            <p className="text-xs text-amber-50/90 leading-relaxed max-w-sm">
              {STORE_AND_GEMSTONES_ENABLED
                ? 'बरेली (उत्तर प्रदेश) में स्थित शास्त्र सम्मत वैदिक अनुष्ठान संस्थान। आचार्य अंकित मिश्रा जी के नेतृत्व में गृह प्रवेश, रुद्राभिषेक, बगलामुखी अनुष्ठान एवं लैब प्रमाणित राशि रत्न सेवा।'
                : 'बरेली (उत्तर प्रदेश) में स्थित शास्त्र सम्मत वैदिक अनुष्ठान संस्थान। आचार्य अंकित मिश्रा जी के नेतृत्व में गृह प्रवेश, रुद्राभिषेक, बगलामुखी अनुष्ठान एवं वैदिक कुंडली परामर्श सेवा।'}
            </p>

            <div className="p-3 bg-black/40 border border-amber-400/30 rounded-2xl space-y-1.5 text-xs text-amber-200">
              <div className="flex items-center gap-2 font-mono">
                <Phone className="w-4 h-4 text-amber-400 flex-shrink-0" />
                <a href={`tel:${CONTACT_PHONE_LINK}`} className="hover:underline">{CONTACT_PHONE_DISPLAY}</a>
              </div>
              <div className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-amber-400 flex-shrink-0" />
                <a href={`https://wa.me/${WHATSAPP_NUMBER}`} target="_blank" rel="noreferrer" className="hover:underline">
                  WhatsApp: {CONTACT_PHONE_DISPLAY}
                </a>
              </div>
              <div className="flex items-center gap-2 break-all">
                <Mail className="w-4 h-4 text-amber-400 flex-shrink-0" />
                <a href={`mailto:${CONTACT_EMAIL}`} className="hover:underline">{CONTACT_EMAIL}</a>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-amber-400 flex-shrink-0" />
                <a
                  href="https://maps.google.com/?q=Bareilly,Uttar+Pradesh,India"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:underline"
                >
                  माँ राजराजेश्वरी ज्योतिष एवं राशि रत्न केंद्र, बरेली (उ.प्र.)
                </a>
              </div>
            </div>
          </div>

          {/* Col 3: Quick Navigation */}
          <div className="space-y-3 text-xs">
            <h4 className="text-amber-300 font-serif font-bold text-sm">Quick Links</h4>
            <ul className="space-y-2">
              <li>
                <button onClick={() => onNavigate('home')} className="hover:text-amber-300 transition">Home Page</button>
              </li>
              <li>
                <button onClick={() => onNavigate('pujas')} className="hover:text-amber-300 transition">Book a Vedic Pandit</button>
              </li>
              {STORE_AND_GEMSTONES_ENABLED && (
                <li>
                  <button onClick={() => onNavigate('shop')} className="hover:text-amber-300 transition">Samagri &amp; Ratna Store</button>
                </li>
              )}
              <li>
                <button
                  onClick={() => {
                    if (onNavigateToSection) {
                      onNavigateToSection('home', 'kundali-section');
                    } else {
                      onNavigate('home');
                      window.setTimeout(() => {
                        document.getElementById('kundali-section')?.scrollIntoView({ behavior: 'smooth' });
                      }, 100);
                    }
                  }}
                  className="hover:text-amber-300 transition"
                >
                  Request a Kundali
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('my-bookings')} className="hover:text-amber-300 transition">My Bookings &amp; Tracking</button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('library')} className="hover:text-amber-300 transition">Digital Sanatan Library</button>
              </li>
            </ul>
          </div>

          {/* Col 4: Top Pujas */}
          <div className="space-y-3 text-xs">
            <h4 className="text-amber-300 font-serif font-bold text-sm">Popular Pujas</h4>
            <ul className="space-y-2 text-amber-50/90">
              {POPULAR_PUJA_LINKS.map(item => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => (onSelectPujaById ? onSelectPujaById(item.id) : onNavigate('pooja'))}
                    className="text-left hover:text-amber-300 transition"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 5: Trust Policies */}
          <div className="space-y-3 text-xs">
            <h4 className="text-amber-300 font-serif font-bold text-sm">Trust & Policies</h4>
            <ul className="space-y-2">
              <li>
                <button type="button" onClick={() => onNavigate('contact-us')} className="hover:text-amber-300 transition">Contact Us</button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('privacy-policy')} className="hover:text-amber-300 transition">Privacy Policy</button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('terms')} className="hover:text-amber-300 transition">Terms &amp; Conditions</button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('refund-policy')} className="hover:text-amber-300 transition">Refund &amp; Cancellation</button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('shipping-policy')} className="hover:text-amber-300 transition">
                  {STORE_AND_GEMSTONES_ENABLED ? 'Shipping Policy' : 'Service Delivery Policy'}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('astrology-disclaimer')} className="hover:text-amber-300 transition">Astrology Disclaimer</button>
              </li>
            </ul>

            {/* Payment badges */}
            <div className="pt-2 space-y-1">
              <span className="text-[10px] text-amber-200/60 uppercase font-semibold block">Supported Payments</span>
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-stone-950 flex-wrap">
                <span className="bg-amber-100 px-2 py-0.5 rounded">UPI / QR</span>
                <span className="bg-amber-100 px-2 py-0.5 rounded">GPay</span>
                <span className="bg-amber-100 px-2 py-0.5 rounded">Cards</span>
                <span className="bg-amber-100 px-2 py-0.5 rounded">Cash</span>
              </div>
            </div>
          </div>

        </div>

        {/* Footer Bottom */}
        <div className="pt-8 border-t border-amber-200/30 flex flex-col md:flex-row justify-between items-center text-xs text-amber-100/75 gap-4">
          <p>© {currentYear} Maa Rajrajeshwari Puja Platform. Brand Founder: आचार्य अंकित मिश्रा (बरेली).</p>
          <div className="flex items-center gap-1 text-amber-200/80">
            <span>Designed with Vedic Purity</span>
            <Heart className="w-3.5 h-3.5 fill-amber-400 text-amber-400 inline" />
            <span>for Devotees</span>
          </div>
        </div>

      </div>
    </footer>
  );
}
