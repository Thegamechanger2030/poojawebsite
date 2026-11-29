import React from 'react';

export default function PujaPhoto({ src, alt, className = '' }) {
  return (
    <div className={`z-0 overflow-hidden bg-stone-950 ${className}`}>
      <img
        src={src}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-xl"
      />
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        className="relative z-0 h-full w-full object-contain object-center"
      />
    </div>
  );
}
