import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Compass, Flower2, Gem, MapPin, Sunrise } from 'lucide-react';
import { DEFAULT_LOCATION, getPanchangForDate } from '../data/panchang';
import { STORE_AND_GEMSTONES_ENABLED } from '../config/features';

const HINDI_DATE_FORMAT = new Intl.DateTimeFormat('hi-IN', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'Asia/Kolkata'
});
const INDIA_TIME_FORMAT = new Intl.DateTimeFormat('hi-IN', {
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
  timeZone: 'Asia/Kolkata'
});

const QUICK_LINKS = [
  { title: 'विशेष पूजा', subtitle: 'Pooja & Anushthan', icon: Flower2, tab: 'pooja' },
  { title: 'दैनिक पञ्चाङ्ग', subtitle: 'Daily Panchang', icon: CalendarDays, tab: 'panchang' },
  { title: 'वैदिक कुण्डली', subtitle: 'Kundali Consultation', icon: Compass, tab: 'kundali' },
  ...(STORE_AND_GEMSTONES_ENABLED ? [{ title: 'रत्न संग्रह', subtitle: 'Gemstone Guidance', icon: Gem, tab: 'gemstones' }] : [])
];

function getTodayInIndia() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Kolkata'
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return new Date(Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    12
  ));
}

function sameDate(first, second) {
  return first.getUTCFullYear() === second.getUTCFullYear()
    && first.getUTCMonth() === second.getUTCMonth()
    && first.getUTCDate() === second.getUTCDate();
}

export default function HomeQuickAccess({
  onNavigate,
  onNavigateToKundali,
  dailyPanchang
}) {
  const [today, setToday] = useState(getTodayInIndia);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const currentDate = getTodayInIndia();
      setToday(previousDate => sameDate(previousDate, currentDate) ? previousDate : currentDate);
    }, 60_000);

    return () => window.clearInterval(timer);
  }, []);

  const panchang = useMemo(
    () => getPanchangForDate(today, DEFAULT_LOCATION),
    [today]
  );
  const isManualPanchangForToday = dailyPanchang?.date === today.toISOString().slice(0, 10);
  const tithiLabel = isManualPanchangForToday
    ? dailyPanchang.tithi || 'उपलब्ध नहीं'
    : [panchang.paksha, panchang.tithi].filter(Boolean).join(' ') || 'उपलब्ध नहीं';
  const nakshatraLabel = isManualPanchangForToday
    ? dailyPanchang.nakshatra || panchang.moonNakshatra || 'उपलब्ध नहीं'
    : panchang.moonNakshatra || 'उपलब्ध नहीं';
  const sunriseLabel = panchang.sunrise
    ? INDIA_TIME_FORMAT.format(panchang.sunrise)
    : 'उपलब्ध नहीं';

  return (
    <>
      <section
        aria-label="Quick access to services"
        className="bg-[#FAF3E6] px-4 py-5 sm:px-6 sm:py-7"
      >
        <div className={`mx-auto grid max-w-7xl grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 ${STORE_AND_GEMSTONES_ENABLED ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
          {QUICK_LINKS.map(({ title, subtitle, icon: Icon, tab }) => (
            <button
              key={tab}
              type="button"
              onClick={() => tab === 'kundali' ? onNavigateToKundali() : onNavigate(tab)}
              className="group flex min-h-[5.5rem] items-center gap-3 rounded-2xl border border-[#EADBC8] bg-[#FFFDF9] p-3 text-left shadow-sm transition duration-200 hover:-translate-y-1 hover:border-[#D97706]/60 hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b91c1c] sm:gap-4 sm:p-4"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E6C79C] bg-[#FAF3E6] text-[#b91c1c] transition group-hover:border-[#D97706] group-hover:bg-[#fff1d2] sm:h-12 sm:w-12">
                <Icon className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block font-serif text-sm font-bold leading-tight text-[#271310] sm:text-base">{title}</span>
                <span className="mt-1 block text-[10px] font-medium leading-tight text-[#72584a] sm:text-xs">{subtitle}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section
        aria-label="Today's Panchang for Bareilly"
        className="bg-[#FAF3E6] px-4 pb-8 sm:px-6 sm:pb-10"
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-4 rounded-2xl border border-[#EADBC8] bg-[#FFFDF9] p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E6C79C] bg-[#FAF3E6] text-[#D97706]">
              <Sunrise className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h2 className="font-serif text-base font-bold text-[#271310] sm:text-lg">आज का पञ्चाङ्ग</h2>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#72584a] sm:text-xs">
                  <MapPin className="h-3 w-3 text-[#D97706]" aria-hidden="true" />
                  {DEFAULT_LOCATION.name}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#72584a]">
                {HINDI_DATE_FORMAT.format(today)} <span className="px-1 text-[#D97706]">•</span>
                तिथि: {tithiLabel} <span className="px-1 text-[#D97706]">•</span>
                नक्षत्र: {nakshatraLabel} <span className="px-1 text-[#D97706]">•</span>
                सूर्योदय: {sunriseLabel}
                {isManualPanchangForToday && dailyPanchang.rahukaal && (
                  <> <span className="px-1 text-[#D97706]">•</span> राहुकाल: {dailyPanchang.rahukaal}</>
                )}
                {isManualPanchangForToday && dailyPanchang.abhijitMuhurat && (
                  <> <span className="px-1 text-[#D97706]">•</span> अभिजित मुहूर्त: {dailyPanchang.abhijitMuhurat}</>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('panchang')}
            className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-full bg-[#b91c1c] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#991b1b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706]"
          >
            पूरा पञ्चाङ्ग देखें
          </button>
        </div>
      </section>
    </>
  );
}
