import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, ShoppingBag, ShieldCheck, Filter, MessageCircle, Gem, ExternalLink, Eye, X } from 'lucide-react';
import ProductImage from './ProductImage';
import { WHATSAPP_NUMBER } from '../config/contact';

const isGemstoneCategory = (category = '') => (
  /gem|ratna/i.test(category)
);

export default function Shop({ products, onAddToCart, searchQuery, showGemstones = false, previewLimit = null, onViewAll }) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [galleryIndexes, setGalleryIndexes] = useState({});
  const [selectedProduct, setSelectedProduct] = useState(null);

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

  const isFiltering = selectedCategory !== 'All' || String(searchQuery || '').trim().length > 0;
  const displayedProducts = (previewLimit && !isFiltering)
    ? filteredProducts.slice(0, previewLimit)
    : filteredProducts;
  const hasMorePreview = Boolean(previewLimit && !isFiltering && filteredProducts.length > previewLimit);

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
          {displayedProducts.map((prod, index) => {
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
                      <img key={gallery[galleryIndex]} src={gallery[galleryIndex]} alt={`${prod.name || 'Product'} photo ${galleryIndex + 1}`} loading="lazy" decoding="async" className="product-gallery-photo h-full w-full object-contain p-2 transition-transform duration-500 group-hover:scale-105" />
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
                    <button type="button" onClick={() => setSelectedProduct(prod)} className="text-left hover:underline">
                      {prod.name}
                    </button>
                  </h3>
                  <p className="font-hindi text-rose-800 text-xs">
                    {prod.nameHindi}
                  </p>
                  <p className="text-xs text-stone-600 line-clamp-2 pt-1 leading-relaxed">
                    {prod.desc}
                  </p>
                  {(prod.gemstoneWeight || prod.ratti || prod.labCertificateUrl || prod.desc) && (
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-[10px]">
                      {(prod.gemstoneWeight || prod.ratti) && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-900">
                          {prod.gemstoneWeight || prod.ratti}
                        </span>
                      )}
                      {prod.labCertificateUrl && (
                        <a
                          href={prod.labCertificateUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-emerald-800 underline hover:text-emerald-950"
                        >
                          Lab Certificate
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedProduct(prod)}
                        className="inline-flex items-center gap-1 font-semibold text-rose-900 hover:underline"
                      >
                        <Eye className="h-3 w-3" aria-hidden="true" />
                        Details
                      </button>
                    </div>
                  )}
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
        {hasMorePreview && onViewAll && (
          <div className="pt-2 text-center">
            <button
              type="button"
              onClick={onViewAll}
              className="inline-flex items-center gap-2 rounded-full border-2 border-[#D94E1F] bg-white px-7 py-3 text-xs font-bold text-[#741b1b] shadow-sm transition hover:bg-amber-100 sm:text-sm"
            >
              पूरा स्टोर देखें ({filteredProducts.length}) / View All Products →
            </button>
          </div>
        )}
      </div>

      {selectedProduct && (() => {
        const outOfStock = selectedProduct.inStock === false
          || (selectedProduct.stockQuantity !== null
            && selectedProduct.stockQuantity !== undefined
            && Number(selectedProduct.stockQuantity) <= 0);
        const contactOnly = selectedProduct.contactOnly || selectedProduct.price === null || selectedProduct.price === undefined;
        const imageUrl = selectedProduct.imageUrl || selectedProduct.image;
        const imageUrls = Array.isArray(selectedProduct.imageUrls) ? selectedProduct.imageUrls.filter(Boolean) : [];
        const gallery = imageUrls.length ? imageUrls : (imageUrl ? [imageUrl] : []);
        const galleryIndex = gallery.length ? (galleryIndexes[selectedProduct.id] || 0) % gallery.length : 0;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
            <section
              role="dialog"
              aria-modal="true"
              aria-label={selectedProduct.name}
              className="w-full max-w-lg overflow-hidden rounded-3xl border-2 border-amber-400 bg-amber-50 text-stone-900 shadow-2xl"
            >
              <div className="flex items-center justify-between bg-rose-950 p-4 text-white">
                <div className="min-w-0 pr-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">{selectedProduct.category}</span>
                  <h3 className="truncate font-serif text-base font-bold text-white">{selectedProduct.name}</h3>
                </div>
                <button type="button" onClick={() => setSelectedProduct(null)} className="rounded-lg p-1 text-amber-200 hover:text-white" aria-label="Close product details">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="space-y-4 p-5 text-xs">
                <div className="relative h-56 overflow-hidden rounded-2xl border border-amber-200 bg-amber-100">
                  {gallery.length ? (
                    <img src={gallery[galleryIndex]} alt={selectedProduct.name} decoding="async" className="h-full w-full object-contain p-3" />
                  ) : (
                    <ProductImage productId={selectedProduct.id} label={selectedProduct.name} className="h-full w-full object-contain p-3" />
                  )}
                </div>
                <div>
                  {selectedProduct.nameHindi && <p className="font-hindi text-sm font-semibold text-rose-900">{selectedProduct.nameHindi}</p>}
                  {selectedProduct.planetaryBody && <p className="mt-1 font-semibold text-amber-800">Planetary Association: {selectedProduct.planetaryBody}</p>}
                  <p className="mt-2 leading-relaxed text-stone-700">{selectedProduct.desc}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(selectedProduct.gemstoneWeight || selectedProduct.ratti) && (
                    <span className="rounded-full bg-amber-200/70 px-3 py-1 font-bold text-amber-950">
                      Weight: {selectedProduct.gemstoneWeight || selectedProduct.ratti}
                    </span>
                  )}
                  {selectedProduct.labCertificateUrl && (
                    <a
                      href={selectedProduct.labCertificateUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-emerald-400 bg-emerald-50 px-3 py-1 font-bold text-emerald-900 hover:bg-emerald-100"
                    >
                      View Lab Certificate <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
                <div className="flex items-center justify-between border-t border-amber-200 pt-4">
                  <div>
                    {contactOnly ? (
                      <p className="font-serif text-base font-bold text-rose-950">Price on request</p>
                    ) : (
                      <p className="font-serif text-xl font-bold text-rose-950">₹{Number(selectedProduct.price).toLocaleString('en-IN')}</p>
                    )}
                    <p className={`text-[11px] font-semibold ${outOfStock ? 'text-rose-700' : 'text-emerald-700'}`}>
                      {outOfStock ? 'Out of Stock' : selectedProduct.stockQuantity !== null && selectedProduct.stockQuantity !== undefined ? `${selectedProduct.stockQuantity} in stock` : 'In Stock (Free Delivery)'}
                    </p>
                  </div>
                  {contactOnly ? (
                    <a
                      href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Namaste, I am interested in ${selectedProduct.name} (${selectedProduct.nameHindi || ''}). Please share the current price, availability, and product details.`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-primary px-4 py-2.5 text-xs"
                    >
                      <MessageCircle className="h-4 w-4" /> Inquire on WhatsApp
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={() => { onAddToCart(selectedProduct); setSelectedProduct(null); }}
                      className="btn-primary px-5 py-2.5 text-xs"
                    >
                      <ShoppingBag className="h-4 w-4" /> {outOfStock ? 'Unavailable' : 'Add to Cart'}
                    </button>
                  )}
                </div>
              </div>
            </section>
          </div>
        );
      })()}
    </section>
  );
}
