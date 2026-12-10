import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, ShoppingBag, ShieldCheck, Filter, MessageCircle, Gem } from 'lucide-react';
import ProductImage from './ProductImage';
import { WHATSAPP_NUMBER } from '../config/contact';

const isGemstoneCategory = (category = '') => (
  /gem|ratna/i.test(category)
);

export default function Shop({ products, onAddToCart, searchQuery, showGemstones = false }) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [galleryIndexes, setGalleryIndexes] = useState({});

  const visibleProducts = products.filter(product => product.isActive !== false).filter(product => (
    showGemstones
      ? isGemstoneCategory(product.category)
      : !isGemstoneCategory(product.category)
  ));
  const categories = ['All', ...new Set(visibleProducts.map(product => product.category))];

  const filteredProducts = visibleProducts.filter(prod => {
    const matchesCategory = selectedCategory === 'All' || prod.category === selectedCategory;
    const matchesSearch = !searchQuery || 
      (prod.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (prod.nameHindi || '').includes(searchQuery) ||
      prod.planetaryBody?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (prod.desc || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <section id={showGemstones ? 'gemstones-section' : 'shop-section'} className="py-16 bg-gradient-to-b from-amber-50 to-white">
      <div className="max-w-7xl mx-auto px-4 space-y-8">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-amber-200 pb-6">
          <div>
            <div className="inline-flex items-center gap-1.5 bg-amber-100 px-3 py-1 rounded-full text-xs font-bold text-amber-950 uppercase tracking-wide mb-2">
              {showGemstones
                ? <Gem className="w-3.5 h-3.5 text-rose-900" />
                : <ShoppingBag className="w-3.5 h-3.5 text-rose-900" />}
              <span>{showGemstones ? 'Gemstones' : 'Pooja Samagri Store'}</span>
            </div>
            <h2 className="text-3xl font-bold font-serif text-stone-900">
              {showGemstones ? 'रत्न संग्रह' : 'पूजा सामग्री दुकान'}
            </h2>
            <p className="text-stone-600 text-sm mt-1">
              {showGemstones
                ? 'Explore traditional Navagraha associations and additional gemstones. Contact us for availability and pricing; certification details are noted where applicable.'
                : 'Handcrafted Yagyopaveet, Pure Ashtagandha Chandan and occasion puja kits.'}
            </p>
          </div>

          {/* Category Filter */}
          {!showGemstones && <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
            <Filter className="w-4 h-4 text-amber-700 flex-shrink-0" />
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                  selectedCategory === cat 
                    ? 'bg-rose-950 text-white shadow-md' 
                    : 'bg-white text-stone-700 border border-amber-300 hover:bg-rose-50'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>}
        </div>

        {/* Product Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {filteredProducts.map((prod, index) => {
            const outOfStock = prod.inStock === false
              || (prod.stockQuantity !== null
                && prod.stockQuantity !== undefined
                && Number(prod.stockQuantity) <= 0);
            const contactOnly = prod.contactOnly || prod.price === null || prod.price === undefined;
            const imageUrl = prod.imageUrl || prod.image;
            const imageUrls = Array.isArray(prod.imageUrls) ? prod.imageUrls.filter(Boolean) : [];
            const gallery = imageUrls.length ? imageUrls : (imageUrl ? [imageUrl] : []);
            const galleryIndex = gallery.length ? (galleryIndexes[prod.id] || 0) % gallery.length : 0;

            return (
              <div
                key={prod.id}
                style={{ animationDelay: `${Math.min(index, 9) * 45}ms` }}
                className="shop-product-enter cream-card p-4 flex flex-col justify-between group relative transition-transform duration-300 hover:-translate-y-1 hover:shadow-xl"
              >
              <div>
                {/* Product Image */}
                <div className="relative h-44 rounded-xl overflow-hidden mb-4 bg-amber-100">
                  {gallery.length ? (
                    <>
                      <img key={gallery[galleryIndex]} src={gallery[galleryIndex]} alt={`${prod.name || 'Product'} photo ${galleryIndex + 1}`} loading="lazy" className="product-gallery-photo h-full w-full object-contain p-2 transition-transform duration-500 group-hover:scale-105" />
                      {gallery.length > 1 && (
                        <div className="absolute inset-x-2 bottom-2 flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => setGalleryIndexes(current => ({ ...current, [prod.id]: (galleryIndex - 1 + gallery.length) % gallery.length }))}
                            className="rounded-full bg-[#3D1F2C]/80 p-1.5 text-white shadow transition hover:bg-[#3D1F2C]"
                            aria-label={`Previous ${prod.name} photo`}
                          ><ChevronLeft className="h-4 w-4" /></button>
                          <span className="rounded-full bg-[#3D1F2C]/75 px-2 py-1 text-[9px] font-bold text-white">{galleryIndex + 1} / {gallery.length}</span>
                          <button
                            type="button"
                            onClick={() => setGalleryIndexes(current => ({ ...current, [prod.id]: (galleryIndex + 1) % gallery.length }))}
                            className="rounded-full bg-[#3D1F2C]/80 p-1.5 text-white shadow transition hover:bg-[#3D1F2C]"
                            aria-label={`Next ${prod.name} photo`}
                          ><ChevronRight className="h-4 w-4" /></button>
                        </div>
                      )}
                    </>
                  ) : (
                    <ProductImage productId={prod.id} label={prod.name} className="h-full w-full object-contain p-2 transition-transform duration-500 group-hover:scale-105" />
                  )}
                  {prod.tag && (
                    <span className="absolute top-2 left-2 bg-rose-900 text-amber-200 font-bold text-[10px] px-2 py-0.5 rounded border border-amber-400">
                      {prod.tag}
                    </span>
                  )}
                </div>
                {/* Content */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-semibold text-amber-700 uppercase tracking-wider">
                    {prod.category}
                  </span>
                  <h3 className="font-serif font-bold text-stone-900 text-base line-clamp-1 group-hover:text-rose-900 transition">
                    {prod.name}
                  </h3>
                  <p className="font-hindi text-rose-800 text-xs">
                    {prod.nameHindi}
                  </p>
                  <p className="text-xs text-stone-600 line-clamp-2 pt-1 leading-relaxed">
                    {prod.desc}
                  </p>
                </div>
              </div>

              {/* Price & Add to Cart */}
              <div className="pt-4 mt-4 border-t border-amber-100 flex items-center justify-between gap-2">
                <div>
                  {contactOnly ? (
                    <>
                      <div className="text-sm font-bold text-rose-950 font-serif">Price on request</div>
                      <span className="text-[10px] text-stone-600 font-semibold">{outOfStock ? 'Currently out of stock' : 'Contact for availability'}</span>
                    </>
                  ) : (
                    <>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-lg font-bold text-rose-950 font-serif">₹{Number(prod.price).toLocaleString()}</span>
                        {prod.originalPrice && (
                          <span className="text-xs text-stone-400 line-through">₹{prod.originalPrice.toLocaleString()}</span>
                        )}
                      </div>
                      <span className={`text-[10px] font-semibold flex items-center gap-1 ${outOfStock ? 'text-rose-700' : 'text-emerald-700'}`}>
                        <ShieldCheck className="w-3 h-3" />
                        {outOfStock ? 'Out of Stock' : 'In Stock (Free Delivery)'}
                      </span>
                    </>
                  )}
                </div>

                {contactOnly ? (
                  <a
                    href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Namaste, I am interested in ${prod.name} (${prod.nameHindi}). Please share the current price, availability, and product details.`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-primary text-xs py-2 px-3 flex items-center gap-1 shadow"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Inquire</span>
                  </a>
                ) : (
                  <button
                    onClick={() => onAddToCart(prod)}
                    disabled={outOfStock}
                    className="btn-primary text-xs py-2 px-3 flex items-center gap-1 shadow"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{outOfStock ? 'Unavailable' : 'Add'}</span>
                  </button>
                )}
              </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
