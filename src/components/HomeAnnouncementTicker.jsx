import React, { useState } from 'react';
import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY } from '../config/contact';
import { STORE_AND_GEMSTONES_ENABLED } from '../config/features';

const DEFAULT_ANNOUNCEMENTS = [
  '卐 ॥ जय गौ माता • जय गोपाल • जय महामायी ॥ 卐',
  '📿 दैनिक पञ्चाङ्ग व शुभ मुहूर्त की जानकारी • बरेली',
  '🔥 विशेष वैदिक पूजा एवं अनुष्ठान के लिए बुकिंग',
  '🔮 वैदिक कुण्डली परामर्श के लिए अनुरोध भेजें',
  ...(STORE_AND_GEMSTONES_ENABLED ? ['💎 राशि रत्न मार्गदर्शन • उपलब्धता व प्रमाणन विवरण पूछें'] : []),
  `📞 सहायता व पूजा बुकिंग: ${CONTACT_PHONE_DISPLAY} | ${CONTACT_EMAIL}`
];

function AnnouncementGroup({ announcements }) {
  return (
    <span className="home-announcement-group">
      {announcements.map((announcement, index) => (
        <React.Fragment key={announcement}>
          <span>{announcement}</span>
          {index < announcements.length - 1 && (
            <span className="home-announcement-divider" aria-hidden="true">॥</span>
          )}
        </React.Fragment>
      ))}
    </span>
  );
}

export default function HomeAnnouncementTicker({ tickerText }) {
  const [isPaused, setIsPaused] = useState(false);
  const announcements = [
    tickerText || DEFAULT_ANNOUNCEMENTS[0],
    ...DEFAULT_ANNOUNCEMENTS.slice(1)
  ];

  return (
    <div
      className="home-announcement-ticker"
      role="region"
      aria-label="Website announcements"
      aria-live="off"
      tabIndex={0}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
      onTouchCancel={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
    >
      <div
        className={`home-announcement-track${isPaused ? ' home-announcement-track--paused' : ''}`}
        aria-hidden="true"
      >
        <AnnouncementGroup announcements={announcements} />
        <AnnouncementGroup announcements={announcements} />
      </div>
      <span className="sr-only">{announcements.join(' ॥ ')}</span>
    </div>
  );
}
