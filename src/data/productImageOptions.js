const PRODUCT_IMAGES = {
  'prod-dhoopbatti': ['/product-images/puja-samagri/organic-hawan-dhoop-sticks.jpeg'],
  'prod-herbal-kumkum': [
    '/product-images/puja-samagri/herbal-kumkum-red-powder.jpeg',
    '/product-images/puja-samagri/herbal-kumkum-orange-powder.jpeg'
  ],
  'prod-yagyopaveet': ['/product-images/puja-samagri/yagyopaveet-cotton-thread.jpeg'],
  'prod-yellow-sapphire': ['/product-images/gemstones/yellow-sapphire-pukhraj.jpeg'],
  'prod-blue-sapphire': ['/product-images/gemstones/blue-sapphire-neelam.jpeg'],
  'prod-navagraha-moon-moti': ['/product-images/gemstones/pearl-moti.jpeg'],
  'prod-navagraha-mars-moonga': ['/product-images/gemstones/red-coral-moonga.jpeg'],
  'prod-navagraha-mercury-panna': ['/product-images/gemstones/emerald-panna.jpeg'],
  'prod-navagraha-venus-heera': ['/product-images/gemstones/diamond-heera.jpeg'],
  'prod-navagraha-sun-manik': ['/product-images/gemstones/ruby-manik.jpeg'],
  'prod-navagraha-rahu-gomed': ['/product-images/gemstones/hessonite-gomed.jpeg'],
  'prod-navagraha-ketu-lehsunia': ['/product-images/gemstones/cat-eye-lehsunia.jpeg'],
  'prod-additional-firoza': [
    '/product-images/gemstones/firoza-turquoise-pendant-1.jpeg',
    '/product-images/gemstones/firoza-turquoise-pendant-2.jpeg'
  ],
  'prod-additional-jamunia': ['/product-images/gemstones/amethyst-jamunia.jpeg']
};

export const PRODUCT_IMAGE_OPTIONS = [...new Set(Object.values(PRODUCT_IMAGES).flat())];

export default PRODUCT_IMAGES;
