import React from 'react';
import { Flower2, Gem, UsersRound, Video } from 'lucide-react';
import { STORE_AND_GEMSTONES_ENABLED } from '../config/features';

export default function TrustStrip() {
  const stats = [
    STORE_AND_GEMSTONES_ENABLED
      ? { icon: Gem, label: 'Gemstone Guidance Available' }
      : { icon: Flower2, label: 'Authentic Vedic Vidhi & Sankalp' },
    { icon: UsersRound, label: 'Experienced Vedic Pandits' },
    { icon: Video, label: 'Live E-Pooja & Video Sankalp' }
  ];

  return (
    <section aria-label="Service trust highlights" className="mt-5 border-t border-[#a76132]/20 pt-4 text-[#54251f]">
      <div className="grid grid-cols-3 gap-2 text-center sm:gap-4">
          {stats.map((item, index) => {
            const IconComponent = item.icon;
            return (
              <div key={index} className="flex flex-col items-center gap-1.5 px-1 py-2">
                <IconComponent className="h-5 w-5 text-[#a54c22] sm:h-6 sm:w-6" aria-hidden="true" />
                <span className="text-[10px] font-semibold leading-tight sm:text-xs">{item.label}</span>
              </div>
            );
          })}
      </div>
    </section>
  );
}

