update public.site_content as saved
set value = (
  select coalesce(
    jsonb_agg(
      case item ->> 'id'
        when 'prod-yellow-sapphire' then
          (item - 'price' - 'originalPrice') || jsonb_build_object(
            'name', 'Jupiter — Certified Natural Yellow Sapphire (Pukhraj) 5.25 Ratti',
            'nameHindi', 'गुरु (बृहस्पति) — पीला पुखराज (५.२५ रत्ती)',
            'tag', 'Price on request',
            'planetaryBody', 'Jupiter (Guru)',
            'contactOnly', true
          )
        when 'prod-blue-sapphire' then
          (item - 'price' - 'originalPrice') || jsonb_build_object(
            'name', 'Saturn — Certified Natural Blue Sapphire (Neelam) 4.5 Ratti',
            'nameHindi', 'शनि — नीला नीलम (४.५ रत्ती)',
            'tag', 'Price on request',
            'planetaryBody', 'Saturn (Shani)',
            'contactOnly', true
          )
        else item
      end
      order by ordinal
    ),
    '[]'::jsonb
  )
  from jsonb_array_elements(saved.value) with ordinality as products(item, ordinal)
),
updated_at = now()
where saved.content_key = 'products'
  and jsonb_typeof(saved.value) = 'array';

with new_products as (
  select value
  from jsonb_array_elements(
    $json$[
      {
        "id": "prod-navagraha-sun-manik",
        "name": "Sun — Ruby (Manik)",
        "nameHindi": "सूर्य — माणिक (माणिक्य)",
        "category": "Navagraha Rashi Ratna",
        "tag": "Price on request",
        "desc": "Traditional Navagraha association: Sun (Surya) with Ruby (Manik). Contact us for availability, pricing, and product details.",
        "planetaryBody": "Sun (Surya)",
        "contactOnly": true,
        "inStock": true
      },
      {
        "id": "prod-navagraha-moon-moti",
        "name": "Moon — Pearl (Moti)",
        "nameHindi": "चन्द्र — मोती (मुक्ता)",
        "category": "Navagraha Rashi Ratna",
        "tag": "Price on request",
        "desc": "Traditional Navagraha association: Moon (Chandra) with Pearl (Moti). Contact us for availability, pricing, and product details.",
        "planetaryBody": "Moon (Chandra)",
        "contactOnly": true,
        "inStock": true
      },
      {
        "id": "prod-navagraha-mars-moonga",
        "name": "Mars — Red Coral (Moonga)",
        "nameHindi": "मंगल — मूंगा (प्रवाल)",
        "category": "Navagraha Rashi Ratna",
        "tag": "Price on request",
        "desc": "Traditional Navagraha association: Mars (Mangal) with Red Coral (Moonga). Contact us for availability, pricing, and product details.",
        "planetaryBody": "Mars (Mangal)",
        "contactOnly": true,
        "inStock": true
      },
      {
        "id": "prod-navagraha-mercury-panna",
        "name": "Mercury — Emerald (Panna)",
        "nameHindi": "बुध — पन्ना (मरकत)",
        "category": "Navagraha Rashi Ratna",
        "tag": "Price on request",
        "desc": "Traditional Navagraha association: Mercury (Budh) with Emerald (Panna). Contact us for availability, pricing, and product details.",
        "planetaryBody": "Mercury (Budh)",
        "contactOnly": true,
        "inStock": true
      },
      {
        "id": "prod-navagraha-venus-heera",
        "name": "Venus — Diamond (Heera)",
        "nameHindi": "शुक्र — हीरा (वज्र)",
        "category": "Navagraha Rashi Ratna",
        "tag": "Price on request",
        "desc": "Traditional Navagraha association: Venus (Shukra) with Diamond (Heera). Contact us for availability, pricing, and product details.",
        "planetaryBody": "Venus (Shukra)",
        "contactOnly": true,
        "inStock": true
      },
      {
        "id": "prod-navagraha-rahu-gomed",
        "name": "Rahu — Hessonite Garnet (Gomed)",
        "nameHindi": "राहु — गोमेद (गोमेदक)",
        "category": "Navagraha Rashi Ratna",
        "tag": "Price on request",
        "desc": "Traditional Navagraha association: Rahu with Hessonite Garnet (Gomed). Contact us for availability, pricing, and product details.",
        "planetaryBody": "Rahu (North Node)",
        "contactOnly": true,
        "inStock": true
      },
      {
        "id": "prod-navagraha-ketu-lehsunia",
        "name": "Ketu — Cat's Eye Chrysoberyl (Lehsunia)",
        "nameHindi": "केतु — लहसुनिया (वैदूर्य)",
        "category": "Navagraha Rashi Ratna",
        "tag": "Price on request",
        "desc": "Traditional Navagraha association: Ketu with Cat's Eye Chrysoberyl (Lehsunia). Contact us for availability, pricing, and product details.",
        "planetaryBody": "Ketu (South Node)",
        "contactOnly": true,
        "inStock": true
      },
      {
        "id": "prod-additional-firoza",
        "name": "Firoza (Turquoise) Pendant",
        "nameHindi": "फ़िरोज़ा पेंडेंट",
        "category": "Additional Gemstones",
        "tag": "Price on request",
        "desc": "Turquoise pendant shown in two views. Contact us for availability, pricing, and product details.",
        "contactOnly": true,
        "inStock": true
      },
      {
        "id": "prod-additional-jamunia",
        "name": "Jamunia (Amethyst)",
        "nameHindi": "जामुनिया (अमेथिस्ट)",
        "category": "Additional Gemstones",
        "tag": "Price on request",
        "desc": "Purple Amethyst gemstone. Contact us for availability, pricing, and product details.",
        "contactOnly": true,
        "inStock": true
      }
    ]$json$::jsonb
  ) as products(value)
)
update public.site_content as saved
set value = saved.value || coalesce(
  (
    select jsonb_agg(new_products.value)
    from new_products
    where not exists (
      select 1
      from jsonb_array_elements(saved.value) as existing(item)
      where existing.item ->> 'id' = new_products.value ->> 'id'
    )
  ),
  '[]'::jsonb
),
updated_at = now()
where saved.content_key = 'products'
  and jsonb_typeof(saved.value) = 'array';
