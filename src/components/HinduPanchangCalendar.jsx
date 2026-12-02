import { useRef, useState } from 'react';
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Info,
  LocateFixed,
  Mail,
  MapPin,
  Moon,
  Sunrise,
  Sunset
} from 'lucide-react';
import { CONTACT_EMAIL } from '../config/contact';
import {
  getNextEkadashi,
  getPanchangForMonth,
  getPanchangTimings,
  INDIAN_CITIES
} from '../data/panchang';

const WEEKDAYS = ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'];
const MONTH_FORMAT = new Intl.DateTimeFormat('hi-IN', {
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Kolkata'
});
const SELECTED_DATE_FORMAT = new Intl.DateTimeFormat('en-IN', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Kolkata'
});
const HINDI_DATE_FORMAT = new Intl.DateTimeFormat('hi-IN', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Kolkata'
});
const SHORT_DATE_FORMAT = new Intl.DateTimeFormat('hi-IN', {
  day: 'numeric',
  month: 'short',
  timeZone: 'Asia/Kolkata'
});
const TIME_FORMAT = new Intl.DateTimeFormat('en-IN', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Kolkata'
});
const INDIA_DATE_FORMAT = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: 'Asia/Kolkata'
});

function makeDate(year, month, day) {
  return new Date(Date.UTC(year, month, day, 12));
}

function getTodayInIndia() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Kolkata'
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return makeDate(Number(values.year), Number(values.month) - 1, Number(values.day));
}

function sameDate(first, second) {
  return first.getUTCFullYear() === second.getUTCFullYear()
    && first.getUTCMonth() === second.getUTCMonth()
    && first.getUTCDate() === second.getUTCDate();
}

function getIndiaDayNumber(date) {
  const values = Object.fromEntries(
    INDIA_DATE_FORMAT.formatToParts(date).map(({ type, value }) => [type, value])
  );
  return Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day));
}

function formatBoundary(date, selectedDate) {
  if (!date) return 'उपलब्ध नहीं';
  const dayOffset = Math.round(
    (getIndiaDayNumber(date) - getIndiaDayNumber(selectedDate)) / 86_400_000
  );
  const dayLabel = dayOffset === 0
    ? 'आज'
    : dayOffset === -1
      ? 'पिछला दिन'
      : dayOffset === 1
        ? 'अगला दिन'
        : HINDI_DATE_FORMAT.format(date);
  return `${TIME_FORMAT.format(date)} · ${dayLabel}`;
}

function formatDuration(minutes) {
  if (!Number.isFinite(minutes)) return 'उपलब्ध नहीं';
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours} घंटे ${remainingMinutes} मिनट`;
}

function MoonPhase({ illumination, waxing }) {
  const fraction = Math.max(0, Math.min(1, illumination ?? 0));
  const terminatorRadius = Math.abs(1 - (2 * fraction)) * 45;
  const terminatorSweep = waxing
    ? (fraction <= 0.5 ? 1 : 0)
    : (fraction <= 0.5 ? 0 : 1);
  const outerSweep = waxing ? 0 : 1;
  const terminatorPath = `M50 5 A${terminatorRadius} 45 0 0 ${terminatorSweep} 50 95 A45 45 0 0 ${outerSweep} 50 5 Z`;

  return (
    <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
      <circle cx="50" cy="50" r="45" fill="#17120d" />
      <path d={terminatorPath} fill="#f5dfa0" />
    </svg>
  );
}

export default function HinduPanchangCalendar({
  location,
  onLocationChange,
  onNavigatePooja
}) {
  const [today] = useState(getTodayInIndia);
  const [visibleMonth, setVisibleMonth] = useState(
    () => makeDate(today.getUTCFullYear(), today.getUTCMonth(), 1)
  );
  const [selectedDate, setSelectedDate] = useState(
    () => today
  );
  const [locationError, setLocationError] = useState('');
  const [isLocating, setIsLocating] = useState(false);
  const [observancesOpen, setObservancesOpen] = useState(false);
  const panchangChartRef = useRef(null);

  const year = visibleMonth.getUTCFullYear();
  const month = visibleMonth.getUTCMonth();
  const firstWeekday = makeDate(year, month, 1).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const calendarCells = [
    ...Array(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1)
  ];
  const monthPanchang = getPanchangForMonth(year, month, location);
  const selectedPanchang = monthPanchang[selectedDate.getUTCDate() - 1];
  const panchangTimings = getPanchangTimings(selectedPanchang);
  const ekadashiOccursOnSelectedDate = selectedPanchang.tithiIntervals
    ?.some(({ tithiIndex }) => [10, 25].includes(tithiIndex));
  const nextEkadashi = ekadashiOccursOnSelectedDate
    ? null
    : getNextEkadashi(selectedDate);
  const panchangEmailBody = [
    'नमस्ते, मुझे पंचांग के बारे में एक सवाल पूछना है।',
    `तारीख़: ${SELECTED_DATE_FORMAT.format(selectedDate)}`,
    `स्थान: ${location.name}`,
    `तिथि: ${selectedPanchang.paksha || '—'} ${selectedPanchang.tithi || '—'}`,
    `दिन की तिथियाँ: ${selectedPanchang.tithiIntervals?.map(({ paksha, tithi }) => `${paksha} ${tithi}`).join(' → ') || '—'}`,
    `चंद्र नक्षत्र: ${selectedPanchang.moonNakshatra || '—'}`,
    '',
    'मेरा सवाल:'
  ].join('\n');
  const panchangEmailUrl = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    `पंचांग प्रश्न - ${HINDI_DATE_FORMAT.format(selectedDate)}`
  )}&body=${encodeURIComponent(panchangEmailBody)}`;
  const monthObservances = monthPanchang.flatMap((panchang, dayIndex) => (
    panchang.observances.map((observance) => ({
      date: makeDate(year, month, dayIndex + 1),
      observance
    }))
  ));

  const changeMonth = (offset) => {
    const nextMonth = makeDate(year, month + offset, 1);
    setVisibleMonth(nextMonth);
    setSelectedDate(nextMonth);
  };

  const selectDate = (date) => {
    setSelectedDate(date);
    panchangChartRef.current?.scrollIntoView({
      behavior: 'instant',
      block: 'start'
    });
  };

  const useMyLocation = () => {
    setLocationError('');
    if (!navigator.geolocation) {
      setLocationError('इस ब्राउज़र में लोकेशन की सुविधा उपलब्ध नहीं है।');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setIsLocating(false);
        if (
          coords.latitude < 6
          || coords.latitude > 37.5
          || coords.longitude < 68
          || coords.longitude > 97.5
        ) {
          setLocationError('यह पंचांग भारत के स्थानों के लिए है। कृपया भारत का शहर चुनें।');
          return;
        }

        onLocationChange({
          id: 'my-location',
          name: 'मेरी लोकेशन',
          latitude: coords.latitude,
          longitude: coords.longitude
        });
      },
      () => {
        setIsLocating(false);
        setLocationError('लोकेशन नहीं मिल सकी। अनुमति दें या सूची से शहर चुनें।');
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 }
    );
  };

  return (
    <section id="panchang-section" className="bg-[#f4ead7] py-10 sm:py-16">
      <div className="mx-auto max-w-7xl space-y-7 px-3 sm:px-6">
        <header className="space-y-3 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400 bg-[#fff8e9] px-4 py-1.5 text-xs font-bold text-[#743d0b]">
            <CalendarDays className="h-4 w-4" />
            <span>स्थान और सूर्योदय के अनुसार</span>
          </div>
          <h2 className="font-serif text-3xl font-extrabold text-[#321a0a] sm:text-5xl">
            हिंदू पंचांग
          </h2>
          <p className="mx-auto max-w-2xl text-sm leading-relaxed text-[#6e5842] sm:text-base">
            तारीख़ चुनें, तिथि देखें और व्रत-पर्व के दिन कैलेंडर में पहचानें।
          </p>
        </header>

        <div className="grid items-start gap-5 lg:grid-cols-12">
          <div className="overflow-hidden rounded-[1.75rem] border border-[#9d6d26] bg-[#2b1808] text-[#fff7e6] shadow-2xl lg:col-span-8">
            <div className="flex flex-col gap-4 border-b border-amber-200/15 bg-gradient-to-br from-[#3a210b] to-[#241305] p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold tracking-wide text-amber-200/75">चुनी हुई तारीख़</p>
                  <p className="mt-1 text-lg font-bold sm:text-xl">
                    {HINDI_DATE_FORMAT.format(selectedDate)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label htmlFor="panchang-city" className="sr-only">शहर चुनें</label>
                  <select
                    id="panchang-city"
                    value={location.id === 'my-location' ? 'my-location' : location.id}
                    onChange={(event) => {
                      const city = INDIAN_CITIES.find(({ id }) => id === event.target.value);
                      if (city) {
                        onLocationChange(city);
                        setLocationError('');
                      }
                    }}
                    className="max-w-[13rem] rounded-xl border border-amber-100/20 bg-[#41290f] px-3 py-2 text-xs font-semibold text-white outline-none focus:ring-2 focus:ring-amber-300 sm:text-sm"
                  >
                    {location.id === 'my-location' && (
                      <option value="my-location">मेरी लोकेशन</option>
                    )}
                    {INDIAN_CITIES.map((city) => (
                      <option key={city.id} value={city.id}>{city.name}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={useMyLocation}
                    disabled={isLocating}
                    aria-label="मेरी लोकेशन का उपयोग करें"
                    className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-amber-200/25 bg-amber-100/10 px-3 py-2 text-xs font-bold text-amber-100 transition hover:bg-amber-100/20 disabled:opacity-60"
                  >
                    <LocateFixed className="h-4 w-4" />
                    <span className="hidden sm:inline">{isLocating ? 'ढूँढ रहे हैं…' : 'मेरी लोकेशन'}</span>
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-amber-100/70">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span>{location.name} · भारत का समय (IST)</span>
              </div>
              {locationError && (
                <p role="alert" className="text-xs font-medium text-rose-200">{locationError}</p>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 px-3 py-4 sm:px-6">
              <button
                type="button"
                onClick={() => changeMonth(-1)}
                aria-label="पिछला महीना"
                className="rounded-xl p-2 text-amber-300 transition hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-amber-200"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <h3 className="text-lg font-bold text-amber-100 sm:text-2xl" aria-live="polite">
                {MONTH_FORMAT.format(visibleMonth)}
              </h3>
              <button
                type="button"
                onClick={() => changeMonth(1)}
                aria-label="अगला महीना"
                className="rounded-xl p-2 text-amber-300 transition hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-amber-200"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </div>

            <div className="px-2 pb-4 sm:px-5 sm:pb-6">
              <div className="mb-2 grid grid-cols-7">
                {WEEKDAYS.map((weekday) => (
                  <div key={weekday} className="py-2 text-center text-[10px] font-bold text-amber-100/65 sm:text-xs">
                    {weekday}
                  </div>
                ))}
              </div>
              <div
                className="grid grid-cols-7 gap-1 sm:gap-2"
                role="grid"
                aria-label={MONTH_FORMAT.format(visibleMonth)}
              >
                {calendarCells.map((day, index) => {
                  if (!day) {
                    return <div key={`empty-${index}`} aria-hidden="true" />;
                  }

                  const date = makeDate(year, month, day);
                  const panchang = monthPanchang[day - 1];
                  const isToday = sameDate(date, today);
                  const isSelected = sameDate(date, selectedDate);
                  const firstObservance = panchang.observances[0];
                  const tithiSequence = panchang.tithiIntervals?.map(({ tithi }) => tithi).join(' → ');
                  const tithiAccessibilityLabel = panchang.tithiIntervals
                    ?.map(({ paksha, tithi }) => `${paksha} ${tithi}`)
                    .join(', ');
                  return (
                    <button
                      key={day}
                      type="button"
                      role="gridcell"
                      aria-pressed={isSelected}
                      aria-label={`${HINDI_DATE_FORMAT.format(date)}, ${tithiAccessibilityLabel || `${panchang.paksha ?? ''} ${panchang.tithi ?? 'तिथि उपलब्ध नहीं'}`}`}
                      onClick={() => selectDate(date)}
                      className={`relative min-h-[4.25rem] overflow-hidden rounded-xl border p-1.5 text-left transition sm:min-h-[5.5rem] sm:p-2 ${
                        isSelected
                          ? 'border-amber-200 bg-[#e6b40b] text-[#261604] shadow-[0_0_0_2px_rgba(255,230,150,0.28)]'
                          : firstObservance
                            ? 'border-amber-400/70 bg-[#5b3512] text-[#fff8ea] hover:bg-[#704519]'
                          : 'border-amber-100/10 bg-[#39230f] text-[#fff8ea] hover:border-amber-300/60 hover:bg-[#4a2d11]'
                      }`}
                    >
                      <span className="pointer-events-none absolute bottom-1 right-1 h-9 w-9 opacity-65 sm:bottom-2 sm:right-2 sm:h-11 sm:w-11">
                        <MoonPhase
                          illumination={panchang.illumination}
                          waxing={panchang.tithiIndex < 15}
                        />
                      </span>
                      <span className="relative z-10 flex items-center justify-between gap-0.5">
                        <span className={`text-xs font-extrabold sm:text-sm ${isToday && !isSelected ? 'text-amber-300' : ''}`}>
                          {day}
                        </span>
                        {isToday && (
                          <span className={`h-1.5 w-1.5 rounded-full ${isSelected ? 'bg-[#39230f]' : 'bg-amber-300'}`} />
                        )}
                      </span>
                      <span className="relative z-10 mt-2 block max-h-5 overflow-hidden text-[8px] font-medium leading-tight sm:max-h-6 sm:text-[11px]">
                        {tithiSequence || panchang.tithi || '—'}
                      </span>
                      {firstObservance && (
                        <span className={`relative z-10 mt-1 block truncate text-[8px] font-bold leading-tight sm:text-[9px] ${isSelected ? 'text-[#5b3512]' : 'text-amber-200'}`}>
                          {firstObservance.name}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <aside
            ref={panchangChartRef}
            className="scroll-mt-24 overflow-hidden rounded-[1.75rem] border border-amber-300 bg-[#fffaf0] shadow-xl lg:col-span-4"
          >
            <div className="bg-gradient-to-br from-[#f3dfb2] to-[#f7ead0] p-5">
              <p className="text-xs font-bold tracking-wide text-[#785018]">इस दिन का पंचांग</p>
              <div className="mt-3 flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#3a210b] text-amber-200">
                  <Moon className="h-6 w-6" />
                </span>
                <div>
                  <p className="text-[10px] font-semibold text-[#795a32]">सूर्योदय की मुख्य तिथि</p>
                  <h3 className="font-serif text-xl font-extrabold text-[#321a0a]">
                    {selectedPanchang.tithi ?? 'सूर्योदय उपलब्ध नहीं'}
                  </h3>
                  <p className="mt-0.5 text-sm font-semibold text-[#795a32]">
                    {selectedPanchang.paksha ?? 'स्थान की जाँच करें'}
                  </p>
                  {selectedPanchang.lunarMonth && (
                    <p className="mt-0.5 text-xs text-[#795a32]">
                      मास: {selectedPanchang.lunarMonth} (पूर्णिमांत)
                    </p>
                  )}
                </div>
              </div>
              {selectedPanchang.illumination !== null && (
                <p className="mt-4 text-xs text-[#795a32]">
                  चंद्रमा का प्रकाशित भाग: {Math.round(selectedPanchang.illumination * 100)}%
                </p>
              )}
            </div>

            <div className="space-y-4 p-4 sm:p-5">
              {selectedPanchang.sunrise ? (
                <>
                  <div className="space-y-2" aria-label="दिन की तिथियों का क्रम">
                    <h4 className="px-1 text-xs font-bold text-[#785018]">
                      पूरे दिन की तिथियाँ · IST
                    </h4>
                    {selectedPanchang.tithiIntervals?.map((interval) => (
                      <div
                        key={`${interval.tithiIndex}-${interval.start.toISOString()}`}
                        className="rounded-xl border border-amber-200 bg-white/70 p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#321a0a]">
                            {interval.paksha} {interval.tithi}
                          </span>
                          {interval.tithiIndex === selectedPanchang.tithiIndex && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-bold text-[#785018]">
                              सूर्योदय पर
                            </span>
                          )}
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-2 text-[10px] text-[#785f43]">
                          <span>आरंभ: {formatBoundary(interval.start, selectedDate)}</span>
                          <span>समाप्ति: {formatBoundary(interval.end, selectedDate)}</span>
                        </div>
                      </div>
                    ))}
                    <p className="px-1 text-[10px] leading-relaxed text-[#74604a]">
                      एक तारीख़ में तिथि बदल सकती है; मुख्य तिथि सूर्योदय के समय के अनुसार है।
                    </p>
                  </div>

                  {nextEkadashi && (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3">
                      <p className="text-xs font-bold text-[#785018]">अगली एकादशी तिथि</p>
                      <p className="mt-1 text-sm font-bold text-[#321a0a]">
                        {nextEkadashi.paksha} · आरंभ {formatBoundary(nextEkadashi.start, selectedDate)}
                      </p>
                      <p className="mt-1 text-[10px] text-[#74604a]">
                        समाप्ति {formatBoundary(nextEkadashi.end, selectedDate)}
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { label: 'सूर्योदय', time: selectedPanchang.sunrise, Icon: Sunrise },
                      { label: 'सूर्यास्त', time: selectedPanchang.sunset, Icon: Sunset },
                      { label: 'चंद्रोदय', time: selectedPanchang.moonrise, Icon: Moon },
                      { label: 'चंद्रास्त', time: selectedPanchang.moonset, Icon: Moon }
                    ].map(({ label, time, Icon }) => (
                      <div key={label} className="rounded-xl bg-[#f7f0e2] p-3">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-[#5b4530]">
                          <Icon className="h-4 w-4 text-amber-700" /> {label}
                        </span>
                        <span className="mt-1 block text-sm font-bold text-[#321a0a]">
                          {time ? TIME_FORMAT.format(time) : 'उपलब्ध नहीं'}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-xl border border-amber-200 bg-white/70 p-3">
                      <span className="block text-[11px] font-semibold text-[#785f43]">दिन की अवधि</span>
                      <span className="mt-1 block text-xs font-bold text-[#321a0a]">
                        {formatDuration(selectedPanchang.dayDurationMinutes)}
                      </span>
                    </div>
                    <div className="rounded-xl border border-amber-200 bg-white/70 p-3">
                      <span className="block text-[11px] font-semibold text-[#785f43]">रात की अवधि</span>
                      <span className="mt-1 block text-xs font-bold text-[#321a0a]">
                        {formatDuration(selectedPanchang.nightDurationMinutes)}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h4 className="px-1 text-xs font-bold text-[#785018]">
                      पंचांग के अंग · सूर्योदय के समय
                    </h4>
                    {[
                      {
                        label: 'चंद्र नक्षत्र',
                        value: selectedPanchang.moonNakshatra,
                        timing: panchangTimings?.nakshatra
                      },
                      {
                        label: 'योग',
                        value: selectedPanchang.yoga,
                        timing: panchangTimings?.yoga
                      },
                      {
                        label: 'करण',
                        value: selectedPanchang.karana,
                        timing: panchangTimings?.karana
                      }
                    ].map(({ label, value, timing }) => (
                      <div key={label} className="rounded-xl border border-amber-200 bg-white/70 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#5b4530]">{label}</span>
                          <span className="text-right text-xs font-bold text-[#321a0a]">{value || 'उपलब्ध नहीं'}</span>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-2 text-[10px] text-[#785f43]">
                          <span>आरंभ: {formatBoundary(timing?.start, selectedDate)}</span>
                          <span>समाप्ति: {formatBoundary(timing?.end, selectedDate)}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {[
                      ['चंद्र राशि', selectedPanchang.moonRashi],
                      ['सूर्य राशि', selectedPanchang.sunRashi],
                      ['सूर्य नक्षत्र', selectedPanchang.sunNakshatra],
                      ['ऋतु', selectedPanchang.ritu],
                      ['अयन', selectedPanchang.ayana],
                      ['विक्रम संवत', selectedPanchang.samvatYears?.vikram],
                      ['शक संवत', selectedPanchang.samvatYears?.shaka],
                      ['कलि संवत', selectedPanchang.samvatYears?.kali]
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-xl bg-[#f7f0e2] p-3">
                        <span className="block text-[10px] font-semibold text-[#785f43]">{label}</span>
                        <span className="mt-1 block text-xs font-bold text-[#321a0a]">{value ?? '—'}</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-[#674d31]">
                  इस तारीख़ और स्थान के लिए सूर्योदय नहीं मिला। दूसरा भारतीय शहर चुनें।
                </p>
              )}
              <p className="px-1 text-xs leading-relaxed text-[#74604a]">
                {SELECTED_DATE_FORMAT.format(selectedDate)} · {location.name}
              </p>
              <a
                href={panchangEmailUrl}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#3a210b] px-4 py-3 text-sm font-bold text-amber-100 transition hover:bg-[#56320f] focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <Mail className="h-4 w-4" />
                पंचांग को लेकर ईमेल से पूछें
              </a>
              <p className="px-1 text-[10px] leading-relaxed text-[#74604a]">
                चुनी हुई तारीख़, स्थान और तिथि ईमेल में पहले से जुड़ेंगे।
              </p>
            </div>

            <div className="border-t border-amber-200 p-4 sm:p-5">
              <button
                type="button"
                aria-expanded={observancesOpen}
                aria-controls="panchang-observances"
                onClick={() => setObservancesOpen((open) => !open)}
                className="flex w-full items-center justify-between gap-3 rounded-xl p-2 text-left transition hover:bg-amber-50 focus:outline-none focus:ring-2 focus:ring-amber-400"
              >
                <span>
                  <span className="block font-serif text-lg font-extrabold text-[#321a0a]">
                    इस महीने के व्रत एवं पर्व
                  </span>
                  <span className="mt-1 block text-xs text-[#785f43]">
                    {MONTH_FORMAT.format(visibleMonth)} · {monthObservances.length} तिथियाँ
                  </span>
                </span>
                <ChevronDown
                  className={`h-5 w-5 shrink-0 text-[#785018] transition-transform ${observancesOpen ? 'rotate-180' : ''}`}
                />
              </button>
              <div
                id="panchang-observances"
                hidden={!observancesOpen}
                className="mt-3 space-y-2"
              >
                {monthObservances.length > 0 ? monthObservances.map(({ date, observance }) => (
                  <button
                    key={`${date.toISOString()}-${observance.name}`}
                    type="button"
                    onClick={() => selectDate(date)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition ${
                      sameDate(date, selectedDate)
                        ? 'border-amber-500 bg-amber-100'
                        : 'border-amber-100 bg-[#fffdf8] hover:border-amber-300 hover:bg-amber-50'
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold text-[#3b2411]">
                        {observance.name}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-[#785f43]">
                        {observance.paksha} · {observance.tithi}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-xs font-bold text-[#785018]">
                        {SHORT_DATE_FORMAT.format(date)}
                      </span>
                      <span className="rounded-full bg-[#f3dfb2] px-2 py-0.5 text-[9px] font-bold text-[#785018]">
                        {observance.type}
                      </span>
                    </span>
                  </button>
                )) : (
                  <p className="rounded-xl bg-[#f7f0e2] p-3 text-sm text-[#74604a]">
                    इस महीने के लिए कोई तिथि-आधारित व्रत नहीं मिला।
                  </p>
                )}
              </div>
            </div>
          </aside>
        </div>

        <div className="mx-auto flex max-w-6xl items-start gap-3 rounded-2xl border border-amber-400/80 bg-[#fff8e9] p-4 text-xs leading-relaxed text-[#624a31] sm:text-sm">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" />
          <p>
            तिथि, नक्षत्र, योग और करण चुने हुए भारतीय स्थान के सूर्योदय पर
            खगोलीय गणना से दिखाए जाते हैं; उनके आरंभ-अंत समय IST में हैं।
            व्रत-पर्व की क्षेत्रीय परंपराएँ अलग हो सकती हैं, इसलिए किसी विशेष
            अनुष्ठान की पुष्टि स्थानीय पंचांग से करें।
          </p>
        </div>

        {onNavigatePooja && (
          <div className="text-center">
            <button
              type="button"
              onClick={onNavigatePooja}
              className="text-sm font-semibold text-[#743d0b] underline underline-offset-4 hover:text-[#a83200]"
            >
              पूजा सेवाएँ देखें
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
