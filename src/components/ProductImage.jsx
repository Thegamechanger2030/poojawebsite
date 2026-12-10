import PRODUCT_IMAGES from '../data/productImageOptions';

export default function ProductImage({ productId, label, className = '' }) {
  const images = PRODUCT_IMAGES[productId] ?? [];

  if (images.length > 0) {
    return (
      <div
        role="img"
        aria-label={`${label} photo`}
        className={`grid h-full w-full ${images.length > 1 ? 'grid-cols-2' : 'grid-cols-1'} gap-1 ${className}`}
      >
        {images.map(src => (
          <img
            key={src}
            src={src}
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            className="h-full min-h-0 w-full min-w-0 object-contain"
          />
        ))}
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={`${label} photo will be added`}
      className={`flex items-center justify-center bg-amber-50 px-1 text-center text-[10px] text-stone-500 ${className}`}
    >
      Photo pending
    </div>
  );
}
