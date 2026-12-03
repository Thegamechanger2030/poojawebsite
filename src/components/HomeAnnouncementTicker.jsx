import React, { useState } from 'react';
import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY } from '../config/contact';

const ANNOUNCEMENTS = [
  '卐 ॥ जय गौ माता • जय गोपाल • जय महामायी ॥ 卐',
  '📿 दैनिक पञ्चाङ्ग व शुभ मुहूर्त की जानकारी • बरेली',
  '🔥 विशेष वैदिक पूजा एवं अनुष्ठान के लिए बुकिंग',
  '🔮 वैदिक कुण्डली परामर्श के लिए अनुरोध भेजें',
  '💎 राशि रत्न मार्गदर्शन • उपलब्धता व प्रमाणन विवरण पूछें',
  `📞 सहायता व पूजा बुकिंग: ${CONTACT_PHONE_DISPLAY} | ${CONTACT_EMAIL}`
];

function AnnouncementGroup() {
  return (
    <span className="home-announcement-group">
      {ANNOUNCEMENTS.map((announcement, index) => (
        <React.Fragment key={announcement}>
          <span>{announcement}</span>
          {index < ANNOUNCEMENTS.length - 1 && (
            <span className="home-announcement-divider" aria-hidden="true">✦</span>
          )}
        </React.Fragment>
      ))}
    </span>
  );
}

export default function HomeAnnouncementTicker() {
  const [isPaused, setIsPaused] = useState(false);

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
        <AnnouncementGroup />
        <AnnouncementGroup />
      </div>
      <span className="sr-only">{ANNOUNCEMENTS.join(' ✦ ')}</span>
    </div>
  );
}
