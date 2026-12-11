import React from 'react';
import { ArrowUpRight, BookOpen, Star } from 'lucide-react';
import { CATEGORY_LABELS } from './libraryLabels';

export function LibraryCard({ item, onOpen, ratingStat }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(item.slug)}
      className="group flex h-full w-full items-start gap-3 rounded-2xl border border-[#e7d8c4] bg-white/80 p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#d6a13c] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a83200]"
      aria-label={`Read ${item.title}`}
    >
      {item.cover_image_url ? (
        <img
          src={item.cover_image_url}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-16 w-16 shrink-0 rounded-xl object-cover"
        />
      ) : (
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#f7ead7] text-[#8b3b20]">
          <BookOpen className="h-5 w-5" aria-hidden="true" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2">
          <span className="library-devanagari font-serif text-lg font-semibold leading-snug text-[#482923]">
            {item.title}
          </span>
          <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-[#a83200] opacity-0 transition group-hover:opacity-100" aria-hidden="true" />
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#855e4b]">
          <span>{CATEGORY_LABELS[item.category] || item.category}</span>
          <span aria-hidden="true">·</span>
          <span>{item.deity}</span>
          {ratingStat && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
              <Star className="h-3 w-3 fill-amber-400 text-amber-500" aria-hidden="true" />
              {ratingStat.avg} ({ratingStat.count})
            </span>
          )}
        </span>
        {item.summary && (
          <span className="mt-2 line-clamp-2 block text-sm leading-6 text-[#66534a]">
            {item.summary}
          </span>
        )}
      </span>
    </button>
  );
}

export function LibrarySkeletons({ count = 3 }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading library content">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="animate-pulse rounded-2xl border border-[#e7d8c4] bg-white/70 p-4">
          <div className="h-4 w-2/3 rounded bg-[#eadfce]" />
          <div className="mt-3 h-3 w-1/3 rounded bg-[#f0e7da]" />
          <div className="mt-5 h-3 w-full rounded bg-[#f0e7da]" />
          <div className="mt-2 h-3 w-4/5 rounded bg-[#f0e7da]" />
        </div>
      ))}
    </div>
  );
}

export function LibraryError({ message, onRetry }) {
  return (
    <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-900">
      <p>{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 rounded-full border border-red-300 px-4 py-2 font-semibold hover:bg-red-100"
        >
          Try again
        </button>
      )}
    </div>
  );
}
