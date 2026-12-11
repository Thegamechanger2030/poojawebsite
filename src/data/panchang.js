import * as Astronomy from 'astronomy-engine';

const INDIA_TIME_OFFSET_MINUTES = 330;
const TITHI_NAMES = [
  'प्रतिपदा',
  'द्वितीया',
  'तृतीया',
  'चतुर्थी',
  'पंचमी',
  'षष्ठी',
  'सप्तमी',
  'अष्टमी',
  'नवमी',
  'दशमी',
  'एकादशी',
  'द्वादशी',
  'त्रयोदशी',
  'चतुर्दशी',
  'पूर्णिमा'
];
const RASHI_NAMES = [
  'मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या',
  'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुम्भ', 'मीन'
];
const NAKSHATRA_NAMES = [
  'अश्विनी', 'भरणी', 'कृत्तिका', 'रोहिणी', 'मृगशिरा', 'आर्द्रा',
  'पुनर्वसु', 'पुष्य', 'आश्लेषा', 'मघा', 'पूर्वा फाल्गुनी',
  'उत्तरा फाल्गुनी', 'हस्त', 'चित्रा', 'स्वाती', 'विशाखा',
  'अनुराधा', 'ज्येष्ठा', 'मूल', 'पूर्वाषाढ़ा', 'उत्तराषाढ़ा',
  'श्रवण', 'धनिष्ठा', 'शतभिषा', 'पूर्वा भाद्रपदा',
  'उत्तरा भाद्रपदा', 'रेवती'
];
const YOGA_NAMES = [
  'विष्कुम्भ', 'प्रीति', 'आयुष्मान', 'सौभाग्य', 'शोभन', 'अतिगण्ड',
  'सुकर्मा', 'धृति', 'शूल', 'गण्ड', 'वृद्धि', 'ध्रुव', 'व्याघात',
  'हर्षण', 'वज्र', 'सिद्धि', 'व्यतीपात', 'वरीयान', 'परिघ', 'शिव',
  'सिद्ध', 'साध्य', 'शुभ', 'शुक्ल', 'ब्रह्म', 'इन्द्र', 'वैधृति'
];
const MOVABLE_KARANAS = [
  'बव', 'बालव', 'कौलव', 'तैतिल', 'गर', 'वणिज', 'विष्टि'
];
const FIXED_KARANAS = ['शकुनि', 'चतुष्पद', 'नाग'];
const NAKSHATRA_SPAN = 360 / 27;
const YOGA_SPAN = 360 / 27;
const RITU_BY_RASHI = [
  'वसंत', 'ग्रीष्म', 'ग्रीष्म', 'वर्षा', 'वर्षा', 'शरद',
  'शरद', 'हेमंत', 'हेमंत', 'शिशिर', 'शिशिर', 'वसंत'
];
const PANCHANG_MONTH_CACHE = new Map();
const MAX_CACHED_PANCHANG_MONTHS = 8;
const PURNIMANTA_MONTHS = [
  { name: 'चैत्र', fullMoonLongitude: 186.67 },
  { name: 'वैशाख', fullMoonLongitude: 206.67 },
  { name: 'ज्येष्ठ', fullMoonLongitude: 233.33 },
  { name: 'आषाढ़', fullMoonLongitude: 266.67 },
  { name: 'श्रावण', fullMoonLongitude: 286.67 },
  { name: 'भाद्रपद', fullMoonLongitude: 326.67 },
  { name: 'आश्विन', fullMoonLongitude: 6.67 },
  { name: 'कार्तिक', fullMoonLongitude: 33.33 },
  { name: 'मार्गशीर्ष', fullMoonLongitude: 60 },
  { name: 'पौष', fullMoonLongitude: 100 },
  { name: 'माघ', fullMoonLongitude: 126.67 },
  { name: 'फाल्गुन', fullMoonLongitude: 166.67 }
];

export const DEFAULT_LOCATION = {
  id: 'bareilly',
  name: 'बरेली, उत्तर प्रदेश',
  latitude: 28.367,
  longitude: 79.43
};

export const INDIAN_CITIES = [
  DEFAULT_LOCATION,
  { id: 'ahmedabad', name: 'अहमदाबाद, गुजरात', latitude: 23.0225, longitude: 72.5714 },
  { id: 'aizawl', name: 'आइजोल, मिजोरम', latitude: 23.7271, longitude: 92.7176 },
  { id: 'ajmer', name: 'अजमेर, राजस्थान', latitude: 26.4499, longitude: 74.6399 },
  { id: 'amaravati', name: 'अमरावती, आंध्र प्रदेश', latitude: 16.5062, longitude: 80.648 },
  { id: 'amritsar', name: 'अमृतसर, पंजाब', latitude: 31.634, longitude: 74.8723 },
  { id: 'bangalore', name: 'बेंगलुरु, कर्नाटक', latitude: 12.9716, longitude: 77.5946 },
  { id: 'bhopal', name: 'भोपाल, मध्य प्रदेश', latitude: 23.2599, longitude: 77.4126 },
  { id: 'bhubaneswar', name: 'भुवनेश्वर, ओडिशा', latitude: 20.2961, longitude: 85.8245 },
  { id: 'chandigarh', name: 'चंडीगढ़', latitude: 30.7333, longitude: 76.7794 },
  { id: 'chennai', name: 'चेन्नई, तमिलनाडु', latitude: 13.0827, longitude: 80.2707 },
  { id: 'dehradun', name: 'देहरादून, उत्तराखंड', latitude: 30.3165, longitude: 78.0322 },
  { id: 'delhi', name: 'दिल्ली', latitude: 28.6139, longitude: 77.209 },
  { id: 'gangtok', name: 'गंगटोक, सिक्किम', latitude: 27.3389, longitude: 88.6065 },
  { id: 'guwahati', name: 'गुवाहाटी, असम', latitude: 26.1445, longitude: 91.7362 },
  { id: 'hyderabad', name: 'हैदराबाद, तेलंगाना', latitude: 17.385, longitude: 78.4867 },
  { id: 'imphal', name: 'इम्फाल, मणिपुर', latitude: 24.817, longitude: 93.9368 },
  { id: 'itanagar', name: 'ईटानगर, अरुणाचल प्रदेश', latitude: 27.0844, longitude: 93.6053 },
  { id: 'jaipur', name: 'जयपुर, राजस्थान', latitude: 26.9124, longitude: 75.7873 },
  { id: 'jammu', name: 'जम्मू', latitude: 32.7266, longitude: 74.857 },
  { id: 'kohima', name: 'कोहिमा, नागालैंड', latitude: 25.6751, longitude: 94.1086 },
  { id: 'kolkata', name: 'कोलकाता, पश्चिम बंगाल', latitude: 22.5726, longitude: 88.3639 },
  { id: 'lucknow', name: 'लखनऊ, उत्तर प्रदेश', latitude: 26.8467, longitude: 80.9462 },
  { id: 'mumbai', name: 'मुंबई, महाराष्ट्र', latitude: 19.076, longitude: 72.8777 },
  { id: 'panaji', name: 'पणजी, गोवा', latitude: 15.4909, longitude: 73.8278 },
  { id: 'patna', name: 'पटना, बिहार', latitude: 25.5941, longitude: 85.1376 },
  { id: 'raipur', name: 'रायपुर, छत्तीसगढ़', latitude: 21.2514, longitude: 81.6296 },
  { id: 'ranchi', name: 'रांची, झारखंड', latitude: 23.3441, longitude: 85.3096 },
  { id: 'shimla', name: 'शिमला, हिमाचल प्रदेश', latitude: 31.1048, longitude: 77.1734 },
  { id: 'srinagar', name: 'श्रीनगर, जम्मू और कश्मीर', latitude: 34.0837, longitude: 74.7973 },
  { id: 'thiruvananthapuram', name: 'तिरुवनंतपुरम, केरल', latitude: 8.5241, longitude: 76.9366 },
  { id: 'udaipur', name: 'उदयपुर, राजस्थान', latitude: 24.5854, longitude: 73.7125 },
  { id: 'varanasi', name: 'वाराणसी, उत्तर प्रदेश', latitude: 25.3176, longitude: 82.9739 }
];

function getPhaseAngle(date) {
  return Astronomy.PairLongitude(Astronomy.Body.Moon, Astronomy.Body.Sun, date);
}

function normalizeAngle(angle) {
  return ((angle % 360) + 360) % 360;
}

function getLahiriAyanamsa(date) {
  const year = date.getUTCFullYear();
  const yearStart = Date.UTC(year, 0, 1);
  const elapsedYear = (date.getTime() - yearStart) / (365.2422 * 24 * 60 * 60 * 1000);
  return 23.85675 + (year - 2000 + elapsedYear) * 0.01396875;
}

function getSiderealLongitudes(date) {
  const ayanamsa = getLahiriAyanamsa(date);
  return {
    sun: normalizeAngle(Astronomy.SunPosition(date).elon - ayanamsa),
    moon: normalizeAngle(Astronomy.EclipticGeoMoon(date).lon - ayanamsa)
  };
}

function getTithiIndex(date) {
  return Math.floor(normalizeAngle(getPhaseAngle(date)) / 12);
}

function getNakshatraIndex(longitude) {
  return Math.floor(normalizeAngle(longitude) / NAKSHATRA_SPAN);
}

function getYogaIndex(date) {
  const { sun, moon } = getSiderealLongitudes(date);
  return Math.floor(normalizeAngle(sun + moon) / YOGA_SPAN);
}

function getKaranaIndex(date) {
  return Math.floor(normalizeAngle(getPhaseAngle(date)) / 6);
}

function getTithiName(tithiIndex) {
  const tithiNumber = (tithiIndex % 15) + 1;
  if (tithiNumber === 15 && tithiIndex >= 15) {
    return 'अमावस्या';
  }
  return TITHI_NAMES[tithiNumber - 1];
}

function angularDistance(first, second) {
  return Math.abs(((first - second + 540) % 360) - 180);
}

function getPurnimantaMonth(date) {
  const fullMoon = Astronomy.SearchMoonPhase(180, date, 31);
  if (!fullMoon) {
    return null;
  }

  const { moon: siderealLongitude } = getSiderealLongitudes(fullMoon.date);
  const nearestMonth = PURNIMANTA_MONTHS.reduce((nearest, month) => {
    const distance = angularDistance(siderealLongitude, month.fullMoonLongitude);
    return distance < nearest.distance ? { name: month.name, distance } : nearest;
  }, { name: null, distance: Infinity });

  return nearestMonth.distance <= 15 ? nearestMonth.name : null;
}

function getSunrise(date, location) {
  const observer = new Astronomy.Observer(location.latitude, location.longitude, 0);

  return Astronomy.SearchRiseSet(
    Astronomy.Body.Sun,
    observer,
    1,
    getIndiaTime(date, 0, 0),
    1
  );
}

function getIndiaTime(date, dayOffset, hour, minute = 0) {
  return new Date(Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate() + dayOffset,
    hour,
    minute
  ) - INDIA_TIME_OFFSET_MINUTES * 60_000);
}

function getIndiaDateKey(date) {
  const localDate = new Date(date.getTime() + INDIA_TIME_OFFSET_MINUTES * 60_000);
  return `${localDate.getUTCFullYear()}-${localDate.getUTCMonth()}-${localDate.getUTCDate()}`;
}

function getSamvatYears(date, lunarMonth, tithiIndex) {
  const month = date.getUTCMonth();
  const beforeNewYear = month < 2
    || (month === 2 && (lunarMonth !== 'चैत्र' || tithiIndex >= 15));
  const samvatBaseYear = date.getUTCFullYear() - Number(beforeNewYear);
  return {
    vikram: samvatBaseYear + 57,
    shaka: samvatBaseYear - 78,
    kali: samvatBaseYear + 3101
  };
}

function getObservances({
  date,
  lunarMonth,
  sunriseTithi,
  noonTithi,
  sunsetTithi,
  moonriseTithi,
  midnightTithi
}) {
  const observances = [];
  const add = (name, tithiIndex, type = 'व्रत') => {
    observances.push({
      name,
      type,
      paksha: tithiIndex < 15 ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष',
      tithi: getTithiName(tithiIndex)
    });
  };

  if (lunarMonth === 'चैत्र' && sunriseTithi === 0) {
    add('चैत्र नवरात्रि', sunriseTithi, 'पर्व');
  }
  if (lunarMonth === 'चैत्र' && noonTithi === 8) {
    add('राम नवमी', noonTithi, 'पर्व');
  }
  if (lunarMonth === 'वैशाख' && noonTithi === 2) {
    add('अक्षय तृतीया', noonTithi, 'पर्व');
  }
  if (lunarMonth === 'वैशाख' && sunriseTithi === 14) {
    add('बुद्ध पूर्णिमा', sunriseTithi, 'पर्व');
  }
  if (lunarMonth === 'ज्येष्ठ' && sunriseTithi === 10) {
    add('निर्जला एकादशी', sunriseTithi, 'पर्व');
  }
  if (lunarMonth === 'ज्येष्ठ' && sunriseTithi === 29) {
    add('वट सावित्री व्रत', sunriseTithi, 'व्रत');
  }
  if (lunarMonth === 'आषाढ़' && sunriseTithi === 14) {
    add('गुरु पूर्णिमा', sunriseTithi, 'पर्व');
  }
  if (lunarMonth === 'श्रावण' && noonTithi === 4) {
    add('नाग पंचमी', noonTithi, 'पर्व');
  }
  if (lunarMonth === 'श्रावण' && sunriseTithi === 14) {
    add('रक्षाबंधन', sunriseTithi, 'पर्व');
  }
  if (lunarMonth === 'भाद्रपद' && midnightTithi === 22) {
    add('श्रीकृष्ण जन्माष्टमी', midnightTithi, 'पर्व');
  }
  if (lunarMonth === 'भाद्रपद' && noonTithi === 3) {
    add('गणेश चतुर्थी', noonTithi, 'पर्व');
  }
  if (lunarMonth === 'भाद्रपद' && sunriseTithi === 13) {
    add('अनंत चतुर्दशी', sunriseTithi, 'पर्व');
  }
  if (lunarMonth === 'आश्विन' && sunriseTithi === 0) {
    add('शारदीय नवरात्रि', sunriseTithi, 'पर्व');
  }
  if (lunarMonth === 'आश्विन' && noonTithi === 9) {
    add('विजयादशमी', noonTithi, 'पर्व');
  }
  if (lunarMonth === 'कार्तिक' && sunsetTithi === 27) {
    add('धनतेरस', sunsetTithi, 'पर्व');
  }
  if (lunarMonth === 'कार्तिक' && sunsetTithi === 28) {
    add('नरक चतुर्दशी', sunsetTithi, 'पर्व');
  }
  if (lunarMonth === 'कार्तिक' && sunsetTithi === 29) {
    add('दीपावली', sunsetTithi, 'पर्व');
  }
  if (lunarMonth === 'कार्तिक' && sunriseTithi === 0) {
    add('गोवर्धन पूजा', sunriseTithi, 'पर्व');
  }
  if (lunarMonth === 'कार्तिक' && sunriseTithi === 1) {
    add('भाई दूज', sunriseTithi, 'पर्व');
  }
  if (lunarMonth === 'कार्तिक' && sunriseTithi === 14) {
    add('कार्तिक पूर्णिमा', sunriseTithi, 'पर्व');
  }
  if (lunarMonth === 'मार्गशीर्ष' && sunriseTithi === 10) {
    add('गीता जयंती', sunriseTithi, 'पर्व');
  }
  if (lunarMonth === 'माघ' && noonTithi === 4) {
    add('वसंत पंचमी', noonTithi, 'पर्व');
  }
  if (lunarMonth === 'माघ' && sunriseTithi === 14) {
    add('माघ पूर्णिमा', sunriseTithi, 'पर्व');
  }
  if (lunarMonth === 'फाल्गुन' && midnightTithi === 28) {
    add('महाशिवरात्रि', midnightTithi, 'पर्व');
  }
  if (lunarMonth === 'फाल्गुन' && sunsetTithi === 14) {
    add('होली', sunsetTithi, 'पर्व');
  }

  if ([10, 25].includes(sunriseTithi)) {
    add('एकादशी व्रत', sunriseTithi);
  }
  if (noonTithi === 3) {
    add('विनायकी चतुर्थी', noonTithi);
  }
  if (moonriseTithi === 18) {
    add(date.getUTCDay() === 2 ? 'अंगारकी संकष्टी चतुर्थी' : 'संकष्टी चतुर्थी', moonriseTithi);
  }
  if (sunsetTithi !== null && sunsetTithi % 15 === 12) {
    add('प्रदोष व्रत', sunsetTithi);
  }
  if (sunriseTithi === 14) {
    add('पूर्णिमा व्रत', sunriseTithi);
  }
  if (sunriseTithi === 29) {
    add('अमावस्या व्रत', sunriseTithi);
    if (date.getUTCDay() === 1) {
      add('सोमवती अमावस्या', sunriseTithi);
    } else if (date.getUTCDay() === 6) {
      add('शनि अमावस्या', sunriseTithi);
    }
  }
  if (midnightTithi === 28) {
    add('मासिक शिवरात्रि', midnightTithi);
  }

  return observances;
}

export function getPanchangForDate(date, location) {
  const sunrise = getSunrise(date, location);
  if (!sunrise) {
    return {
      date,
      sunrise: null,
      sunset: null,
      moonrise: null,
      moonset: null,
      nextSunrise: null,
      tithiIndex: null,
      tithi: null,
      paksha: null,
      tithiIntervals: getTithiIntervalsForDate(date),
      illumination: null,
      lunarMonth: null,
      moonRashi: null,
      sunRashi: null,
      moonNakshatra: null,
      sunNakshatra: null,
      yoga: null,
      karana: null,
      ritu: null,
      ayana: null,
      samvatYears: null,
      observances: []
    };
  }

  const observer = new Astronomy.Observer(location.latitude, location.longitude, 0);
  const localMidnight = getIndiaTime(date, 0, 0);
  const nextLocalMidnight = getIndiaTime(date, 1, 0);
  const sunset = Astronomy.SearchRiseSet(
    Astronomy.Body.Sun,
    observer,
    -1,
    sunrise,
    1
  );
  const eveningMoonrise = sunset
    ? Astronomy.SearchRiseSet(Astronomy.Body.Moon, observer, 1, sunset, 1)
    : null;
  const moonrise = Astronomy.SearchRiseSet(
    Astronomy.Body.Moon,
    observer,
    1,
    localMidnight,
    1
  );
  const moonset = Astronomy.SearchRiseSet(
    Astronomy.Body.Moon,
    observer,
    -1,
    localMidnight,
    1
  );
  const nextSunrise = Astronomy.SearchRiseSet(
    Astronomy.Body.Sun,
    observer,
    1,
    nextLocalMidnight,
    1
  );
  const tithiIndex = getTithiIndex(sunrise.date);
  const lunarMonth = getPurnimantaMonth(sunrise.date);
  const noonTithi = getTithiIndex(getIndiaTime(date, 0, 12));
  const sunsetTithi = sunset ? getTithiIndex(sunset.date) : null;
  const moonriseTithi = eveningMoonrise ? getTithiIndex(eveningMoonrise.date) : null;
  const midnightTithi = getTithiIndex(getIndiaTime(date, 1, 0));
  const illumination = Astronomy.Illumination(Astronomy.Body.Moon, sunrise.date);
  const sidereal = getSiderealLongitudes(sunrise.date);
  const sunRashiIndex = Math.floor(sidereal.sun / 30);
  const samvatYears = getSamvatYears(date, lunarMonth, tithiIndex);
  const observances = getObservances({
    date,
    lunarMonth,
    sunriseTithi: tithiIndex,
    noonTithi,
    sunsetTithi,
    moonriseTithi,
    midnightTithi
  });

  return {
    date,
    sunrise: sunrise.date,
    sunset: sunset?.date ?? null,
    moonrise: moonrise && getIndiaDateKey(moonrise.date) === getIndiaDateKey(date)
      ? moonrise.date
      : null,
    moonset: moonset && getIndiaDateKey(moonset.date) === getIndiaDateKey(date)
      ? moonset.date
      : null,
    nextSunrise: nextSunrise?.date ?? null,
    dayDurationMinutes: sunset
      ? Math.round((sunset.date.getTime() - sunrise.date.getTime()) / 60_000)
      : null,
    nightDurationMinutes: sunset && nextSunrise
      ? Math.round((nextSunrise.date.getTime() - sunset.date.getTime()) / 60_000)
      : null,
    tithiIndex,
    tithi: getTithiName(tithiIndex),
    paksha: tithiIndex < 15 ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष',
    tithiIntervals: getTithiIntervalsForDate(date),
    illumination: illumination.phase_fraction,
    lunarMonth,
    moonRashi: RASHI_NAMES[Math.floor(sidereal.moon / 30)],
    sunRashi: RASHI_NAMES[sunRashiIndex],
    moonNakshatra: NAKSHATRA_NAMES[getNakshatraIndex(sidereal.moon)],
    sunNakshatra: NAKSHATRA_NAMES[getNakshatraIndex(sidereal.sun)],
    yoga: YOGA_NAMES[getYogaIndex(sunrise.date)],
    karana: (() => {
      const index = getKaranaIndex(sunrise.date);
      if (index === 0) return 'किंस्तुघ्न';
      if (index >= 57) return FIXED_KARANAS[index - 57];
      return MOVABLE_KARANAS[(index - 1) % MOVABLE_KARANAS.length];
    })(),
    ritu: RITU_BY_RASHI[sunRashiIndex],
    ayana: sunRashiIndex >= 9 || sunRashiIndex <= 2 ? 'उत्तरायण' : 'दक्षिणायन',
    samvatYears,
    observances
  };
}

export function getPanchangForMonth(year, month, location) {
  const cacheKey = `${year}:${month}:${location.latitude}:${location.longitude}`;
  const cachedMonth = PANCHANG_MONTH_CACHE.get(cacheKey);
  if (cachedMonth) {
    PANCHANG_MONTH_CACHE.delete(cacheKey);
    PANCHANG_MONTH_CACHE.set(cacheKey, cachedMonth);
    return cachedMonth;
  }

  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const panchangMonth = Array.from({ length: daysInMonth }, (_, index) => (
    getPanchangForDate(
      new Date(Date.UTC(year, month, index + 1, 12)),
      location
    )
  ));
  PANCHANG_MONTH_CACHE.set(cacheKey, panchangMonth);
  if (PANCHANG_MONTH_CACHE.size > MAX_CACHED_PANCHANG_MONTHS) {
    PANCHANG_MONTH_CACHE.delete(PANCHANG_MONTH_CACHE.keys().next().value);
  }
  return panchangMonth;
}

function getIntervalBoundary(reference, getIndex, direction, currentIndex = getIndex(reference)) {
  const referenceTime = reference.getTime();
  const stepMilliseconds = 30 * 60_000;
  let outsideTime = null;

  for (let elapsed = stepMilliseconds; elapsed <= 36 * 60 * 60_000; elapsed += stepMilliseconds) {
    const time = referenceTime + (direction * elapsed);
    if (getIndex(new Date(time)) !== currentIndex) {
      outsideTime = time;
      break;
    }
  }

  if (outsideTime === null) {
    return null;
  }

  let lowerBound = Math.min(referenceTime, outsideTime);
  let upperBound = Math.max(referenceTime, outsideTime);
  while (upperBound - lowerBound > 1_000) {
    const midpoint = Math.floor((lowerBound + upperBound) / 2);
    const sameInterval = getIndex(new Date(midpoint)) === currentIndex;
    if (direction < 0) {
      if (sameInterval) upperBound = midpoint;
      else lowerBound = midpoint;
    } else if (sameInterval) {
      lowerBound = midpoint;
    } else {
      upperBound = midpoint;
    }
  }

  return new Date(upperBound);
}

export function getTithiIntervalsForDate(date) {
  const dayStart = getIndiaTime(date, 0, 0);
  const dayEnd = getIndiaTime(date, 1, 0);
  let reference = new Date(dayStart.getTime() + 1_000);
  let tithiIndex = getTithiIndex(reference);
  const intervals = [];

  while (reference < dayEnd && intervals.length < 3) {
    const start = getIntervalBoundary(reference, getTithiIndex, -1, tithiIndex);
    const end = getIntervalBoundary(reference, getTithiIndex, 1, tithiIndex);
    if (!end || end <= reference) {
      break;
    }

    intervals.push({
      tithiIndex,
      tithi: getTithiName(tithiIndex),
      paksha: tithiIndex < 15 ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष',
      start: start ?? dayStart,
      end
    });

    if (end >= dayEnd) {
      break;
    }

    reference = new Date(end.getTime() + 1_000);
    tithiIndex = getTithiIndex(reference);
  }

  return intervals;
}

export function getNextEkadashi(date) {
  const dayStart = getIndiaTime(date, 0, 0);
  let reference = new Date(dayStart.getTime() + 1_000);
  let tithiIndex = getTithiIndex(reference);
  let tithiEnd = getIntervalBoundary(reference, getTithiIndex, 1, tithiIndex);

  if ([10, 25].includes(tithiIndex)) {
    return {
      tithiIndex,
      paksha: tithiIndex < 15 ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष',
      start: getIntervalBoundary(reference, getTithiIndex, -1, tithiIndex),
      end: tithiEnd
    };
  }

  for (let count = 0; count < 30 && tithiEnd; count += 1) {
    const nextIndex = (tithiIndex + 1) % 30;
    const start = tithiEnd;
    reference = new Date(start.getTime() + 1_000);
    tithiIndex = nextIndex;
    tithiEnd = getIntervalBoundary(reference, getTithiIndex, 1, tithiIndex);

    if ([10, 25].includes(tithiIndex)) {
      return {
        tithiIndex,
        paksha: tithiIndex < 15 ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष',
        start,
        end: tithiEnd
      };
    }
  }

  return null;
}

export function getPanchangTimings(panchang) {
  if (!panchang?.sunrise) {
    return null;
  }

  const sunrise = panchang.sunrise;
  const moonNakshatraIndex = getNakshatraIndex(getSiderealLongitudes(sunrise).moon);
  const yogaIndex = getYogaIndex(sunrise);
  const karanaIndex = getKaranaIndex(sunrise);
  const getRange = (getIndex, currentIndex) => ({
    start: getIntervalBoundary(sunrise, getIndex, -1, currentIndex),
    end: getIntervalBoundary(sunrise, getIndex, 1, currentIndex)
  });

  return {
    tithi: getRange(getTithiIndex, panchang.tithiIndex),
    nakshatra: getRange(
      time => getNakshatraIndex(getSiderealLongitudes(time).moon),
      moonNakshatraIndex
    ),
    yoga: getRange(getYogaIndex, yogaIndex),
    karana: getRange(getKaranaIndex, karanaIndex)
  };
}

export function getTithiEnd(sunrise, tithiIndex) {
  if (!sunrise || tithiIndex === null) {
    return null;
  }

  return getIntervalBoundary(sunrise, getTithiIndex, 1, tithiIndex);
}

const RASHI_ENGLISH = [
  'Aries (Mesha)', 'Taurus (Vrishabha)', 'Gemini (Mithuna)', 'Cancer (Karka)',
  'Leo (Simha)', 'Virgo (Kanya)', 'Libra (Tula)', 'Scorpio (Vrishchika)',
  'Sagittarius (Dhanu)', 'Capricorn (Makara)', 'Aquarius (Kumbha)', 'Pisces (Meena)'
];

export function getBasicKundaliPreview(dobString, tobString = '12:00') {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dobString || ''))) return null;
  const timePart = /^\d{2}:\d{2}/.test(String(tobString || '')) ? String(tobString).slice(0, 5) : '12:00';
  const birthDate = new Date(`${dobString}T${timePart}:00+05:30`);
  if (Number.isNaN(birthDate.getTime())) return null;

  const { sun, moon } = getSiderealLongitudes(birthDate);
  const moonRashiIdx = Math.floor(moon / 30) % 12;
  const sunRashiIdx = Math.floor(sun / 30) % 12;
  const nakshatraIdx = getNakshatraIndex(moon) % 27;
  const nakshatraOffset = moon - (nakshatraIdx * NAKSHATRA_SPAN);
  const pada = Math.min(4, Math.max(1, Math.floor((nakshatraOffset / NAKSHATRA_SPAN) * 4) + 1));
  const tithiIdx = getTithiIndex(birthDate);
  const yogaIdx = getYogaIndex(birthDate) % 27;

  return {
    moonRashiHindi: RASHI_NAMES[moonRashiIdx],
    moonRashiEnglish: RASHI_ENGLISH[moonRashiIdx],
    sunRashiHindi: RASHI_NAMES[sunRashiIdx],
    sunRashiEnglish: RASHI_ENGLISH[sunRashiIdx],
    nakshatra: NAKSHATRA_NAMES[nakshatraIdx],
    pada,
    paksha: tithiIdx < 15 ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष',
    tithi: getTithiName(tithiIdx),
    yoga: YOGA_NAMES[yogaIdx]
  };
}
