import React from 'react';
import { AlertCircle, Info, OctagonAlert } from 'lucide-react';

const PRIORITY_STYLES = {
  normal: {
    icon: Info,
    label: 'सूचना',
    className: 'border-[#EADBC8] bg-[#FFFDF9] text-[#72584A]'
  },
  important: {
    icon: AlertCircle,
    label: 'महत्वपूर्ण',
    className: 'border-[#D97706]/40 bg-[#FFF7E8] text-[#7C3A10]'
  },
  urgent: {
    icon: OctagonAlert,
    label: 'अत्यावश्यक',
    className: 'border-[#8B261D]/40 bg-[#FFF1ED] text-[#8B261D]'
  }
};

export default function HomepageNotices({ instructions = [] }) {
  if (!instructions.length) return null;

  return (
    <section aria-label="महत्वपूर्ण सूचनाएँ" className="bg-[#FAF3E6] px-4 pb-6 sm:px-6">
      <div className="mx-auto max-w-7xl space-y-3">
        {instructions.map(instruction => {
          const style = PRIORITY_STYLES[instruction.priority] || PRIORITY_STYLES.normal;
          const Icon = style.icon;

          return (
            <article
              key={instruction.id}
              className={`rounded-2xl border p-4 shadow-sm ${style.className}`}
            >
              <div className="flex items-start gap-3">
                <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-serif text-sm font-bold">{instruction.title}</h2>
                    <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-bold">
                      {style.label}
                    </span>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-xs leading-5">{instruction.body}</p>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
