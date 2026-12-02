create table if not exists public.library_contents (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  title text not null,
  category text not null
    check (category in ('aarti', 'stotra', 'mantra', 'shlok', 'chaupai', 'puja_vidhi')),
  deity text not null,
  languages text[] not null default '{hi}'
    check (
      cardinality(languages) > 0
      and languages <@ array['hi', 'sa', 'en']::text[]
    ),
  summary text not null default '',
  keywords text[] not null default '{}',
  content_by_language jsonb not null default '{}'::jsonb
    check (jsonb_typeof(content_by_language) = 'object'),
  meaning_hindi text,
  meaning_english text,
  sanskrit_explanation text,
  importance text,
  shubh_samay text,
  puja_vidhi_steps jsonb not null default '[]'::jsonb
    check (jsonb_typeof(puja_vidhi_steps) = 'array'),
  benefits text,
  audio_url text,
  cover_image_url text,
  related_puja_slug text,
  is_popular boolean not null default false,
  is_daily_shlok boolean not null default false
    check (not is_daily_shlok or category = 'shlok'),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search_vector tsvector not null default ''::tsvector
);

create or replace function public.set_library_search_vector()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.search_vector := to_tsvector(
    'simple'::regconfig,
    coalesce(new.title, '') || ' '
    || coalesce(new.deity, '') || ' '
    || coalesce(new.category, '') || ' '
    || coalesce(new.summary, '') || ' '
    || coalesce(array_to_string(new.keywords, ' '), '')
  );
  return new;
end;
$$;

drop trigger if exists library_contents_search_vector_update on public.library_contents;
create trigger library_contents_search_vector_update
  before insert or update of title, deity, category, summary, keywords
  on public.library_contents
  for each row execute function public.set_library_search_vector();

create unique index if not exists library_contents_slug_idx
  on public.library_contents (slug);

create index if not exists library_contents_category_idx
  on public.library_contents (category, created_at desc)
  where is_published;

create index if not exists library_contents_deity_idx
  on public.library_contents (deity, created_at desc)
  where is_published;

create index if not exists library_contents_search_idx
  on public.library_contents using gin (search_vector)
  where is_published;

alter table public.library_contents enable row level security;

drop policy if exists "Public read published library" on public.library_contents;
create policy "Public read published library"
  on public.library_contents for select to anon, authenticated
  using (is_published);

drop policy if exists "Admins manage library" on public.library_contents;
create policy "Admins manage library"
  on public.library_contents for all to authenticated
  using ((select public.is_site_admin()))
  with check ((select public.is_site_admin()));

grant select on public.library_contents to anon, authenticated;
grant insert, update, delete on public.library_contents to authenticated;

insert into public.library_contents (
  slug, title, category, deity, languages, summary, keywords,
  content_by_language, meaning_hindi, meaning_english,
  sanskrit_explanation, importance, shubh_samay, benefits,
  related_puja_slug, is_popular, is_daily_shlok, is_published
) values (
  'vakratunda-mahakaya',
  'वक्रतुण्ड महाकाय',
  'shlok',
  'Ganesh',
  array['hi', 'sa', 'en'],
  'कार्य आरंभ से पहले श्री गणेश का स्मरण करने वाला प्रचलित श्लोक।',
  array['गणेश', 'विघ्न', 'प्रार्थना', 'beginning', 'obstacle'],
  $json${"hi":"वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ।\nनिर्विघ्नं कुरु मे देव सर्वकार्येषु सर्वदा॥","sa":"वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ।\nनिर्विघ्नं कुरु मे देव सर्वकार्येषु सर्वदा॥","en":"Vakratunda Mahakaya Suryakoti Samaprabha |\nNirvighnam Kuru Me Deva Sarva-Karyeshu Sarvada ||"}$json$::jsonb,
  'हे वक्रतुण्ड और विशाल स्वरूप वाले, करोड़ों सूर्यों के समान तेजस्वी प्रभु, मेरे सभी कार्य सदा विघ्नरहित करें।',
  'O curved-trunked, mighty, radiant Lord, remove obstacles from all my undertakings, always.',
  'यह गणपति से विघ्नों को दूर करने और कार्यों में मंगल की प्रार्थना है।',
  'शुभ कार्य आरंभ करते समय गणेश-स्मरण की परंपरा में इसका पाठ किया जाता है।',
  'प्रातःकाल या किसी शुभ कार्य के आरंभ में शांत मन से पाठ करें।',
  'परंपरा में इसे एकाग्रता और मंगलकामना के साथ जोड़ा जाता है; फल श्रद्धा और आचरण पर निर्भर माने जाते हैं।',
  null,
  true, true, true
),
(
  'karagre-vasate-lakshmi',
  'कराग्रे वसते लक्ष्मी',
  'shlok',
  'Vishnu',
  array['hi', 'sa', 'en'],
  'प्रातःकाल हाथों के दर्शन के समय पढ़ा जाने वाला पारंपरिक श्लोक।',
  array['प्रातः स्मरण', 'लक्ष्मी', 'सरस्वती', 'गोविन्द', 'morning prayer'],
  $json${"hi":"कराग्रे वसते लक्ष्मीः करमध्ये सरस्वती।\nकरमूले तु गोविन्दः प्रभाते करदर्शनम्॥","sa":"कराग्रे वसते लक्ष्मीः करमध्ये सरस्वती।\nकरमूले तु गोविन्दः प्रभाते करदर्शनम्॥","en":"Karagre Vasate Lakshmih Karamadhye Saraswati |\nKaramule Tu Govindah Prabhate Karadarshanam ||"}$json$::jsonb,
  'हाथों के अग्रभाग में लक्ष्मी, मध्य में सरस्वती और मूल में गोविन्द का स्मरण कर प्रातः अपने हाथों के दर्शन किए जाते हैं।',
  'At the fingertips is Lakshmi, at the center Saraswati, and at the base Govinda; in the morning, one looks at the hands.',
  'यह श्लोक कर्म में समृद्धि, ज्ञान और ईश्वर-स्मरण का भाव रखता है।',
  'दिन के आरंभ में अपने कर्मों को शुभ और सजग बनाने की प्रार्थना।',
  'प्रातः उठकर हाथों को देखकर श्रद्धापूर्वक पढ़ें।',
  'यह स्मरण दिनभर के कर्मों में जिम्मेदारी और सद्बुद्धि का संकल्प दिलाता है।',
  null,
  true, true, true
),
(
  'jai-ambe-gauri-aarti',
  'जय अम्बे गौरी',
  'aarti',
  'Durga',
  array['hi', 'sa', 'en'],
  'माँ दुर्गा की आरती का पारंपरिक मुखड़ा।',
  array['अम्बे', 'गौरी', 'आरती', 'देवी', 'दुर्गा'],
  $json${"hi":"जय अम्बे गौरी, मैया जय श्यामा गौरी॥","sa":"जय अम्बे गौरी, मैया जय श्यामा गौरी॥","en":"Jai Ambe Gauri, Maiya Jai Shyama Gauri"}$json$::jsonb,
  'माँ अम्बे गौरी की जय हो; यह आरती में देवी के प्रति श्रद्धा और वंदना का भाव व्यक्त करता है।',
  'Victory to Mother Ambe Gauri; this refrain expresses devotion and reverence to the Goddess.',
  null,
  'आरती देवी के प्रति भक्ति और कृतज्ञता अर्पित करने का अवसर है।',
  'देवी-पूजा के बाद आरती के समय।',
  'भक्तिभाव और कृतज्ञता व्यक्त करने के लिए गाया जाता है।',
  'durga-pooja',
  true, false, true
),
(
  'om-namah-shivaya',
  'ॐ नमः शिवाय',
  'mantra',
  'Shiv',
  array['hi', 'sa', 'en'],
  'भगवान शिव को नमन करने वाला पंचाक्षरी मंत्र।',
  array['शिव', 'पंचाक्षर', 'जप', 'ध्यान', 'meditation'],
  $json${"hi":"ॐ नमः शिवाय॥","sa":"ॐ नमः शिवाय॥","en":"Om Namah Shivaya"}$json$::jsonb,
  'मैं भगवान शिव को नमन करता/करती हूँ।',
  'I bow to Lord Shiva.',
  '“नमः शिवाय” पाँच अक्षरों वाला शिव-मंत्र है; प्रणव “ॐ” के साथ इसका जप किया जाता है।',
  'शैव परंपरा में यह शिव-स्मरण और आत्मचिंतन का प्रमुख मंत्र है।',
  'प्रातः, संध्या या ध्यान के समय शांत चित्त से जप करें।',
  'परंपरा में यह मन को शिव-चिंतन और आत्मसंयम की ओर उन्मुख करता है।',
  'rudrabhishek',
  true, false, true
),
(
  'mahamrityunjaya-mantra',
  'महामृत्युंजय मंत्र',
  'mantra',
  'Shiv',
  array['hi', 'sa', 'en'],
  'ऋग्वेद में वर्णित भगवान त्र्यम्बक से कल्याण की प्रार्थना।',
  array['त्र्यम्बक', 'ऋग्वेद', 'शिव', 'आरोग्य', 'प्रार्थना'],
  $json${"hi":"ॐ त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम्।\nउर्वारुकमिव बन्धनान्मृत्योर्मुक्षीय मामृतात्॥","sa":"ॐ त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम्।\nउर्वारुकमिव बन्धनान्मृत्योर्मुक्षीय मामृतात्॥","en":"Om Tryambakam Yajamahe Sugandhim Pushtivardhanam |\nUrvarukamiva Bandhanan Mrityor Mukshiya Maamritat ||"}$json$::jsonb,
  'हम त्रिनेत्रधारी शिव की उपासना करते हैं, जो पोषण करते हैं। जैसे पका फल डंठल से सहज मुक्त होता है, वैसे ही हमें मृत्यु के बंधन से मुक्त करें, अमृतत्व से नहीं।',
  'We worship the three-eyed One who nourishes all; may we be released from the bondage of death, as a ripe fruit from its stem, and not from immortality.',
  'मंत्र ऋग्वेद 7.59.12 में आता है और त्र्यम्बक से मुक्ति एवं अमृतत्व की प्रार्थना करता है।',
  'शिव-उपासना और कल्याण की प्रार्थना में इसका पाठ किया जाता है।',
  'शांत मन से, अपनी परंपरा के अनुसार जप करें।',
  'यह प्रार्थना साहस, कल्याण और आध्यात्मिक मुक्ति की कामना व्यक्त करती है; इसे चिकित्सकीय उपचार का विकल्प न मानें।',
  'maha-mrityunjaya',
  true, false, true
),
(
  'sarva-mangala-mangalye',
  'सर्वमङ्गलमाङ्गल्ये',
  'stotra',
  'Durga',
  array['hi', 'sa', 'en'],
  'देवी की स्तुति में बोला जाने वाला प्रसिद्ध मंगल-श्लोक।',
  array['देवी', 'दुर्गा', 'नारायणी', 'स्तुति', 'मंगल'],
  $json${"hi":"सर्वमङ्गलमाङ्गल्ये शिवे सर्वार्थसाधिके।\nशरण्ये त्र्यम्बके गौरी नारायणि नमोऽस्तु ते॥","sa":"सर्वमङ्गलमाङ्गल्ये शिवे सर्वार्थसाधिके।\nशरण्ये त्र्यम्बके गौरी नारायणि नमोऽस्तु ते॥","en":"Sarva Mangala Mangalye Shive Sarvartha Sadhike |\nSharanye Tryambake Gauri Narayani Namostute ||"}$json$::jsonb,
  'हे सब मंगलों में मंगलमयी, कल्याणकारी और सभी पुरुषार्थ सिद्ध करने वाली गौरी नारायणी, आपको नमस्कार है।',
  'Salutations to you, Narayani: auspicious among all that is auspicious, gracious, and the refuge of all.',
  'यह देवी-माहात्म्य परंपरा में देवी नारायणी की स्तुति का श्लोक है।',
  'देवी-उपासना में मंगलकामना और शरणागति व्यक्त करने के लिए इसका पाठ किया जाता है।',
  'पूजा, आरती या देवी-स्मरण के समय पाठ करें।',
  'यह श्लोक भक्तिभाव, आश्रय और मंगल की कामना व्यक्त करता है।',
  'durga-pooja',
  true, false, true
),
(
  'sankat-kate-mite-sab-peera',
  'संकट कटै मिटै सब पीरा',
  'chaupai',
  'Hanuman',
  array['hi', 'sa', 'en'],
  'हनुमान चालीसा की प्रसिद्ध चौपाई; विश्वास और स्मरण का संदेश।',
  array['हनुमान', 'हनुमान चालीसा', 'संकट', 'भक्ति'],
  $json${"hi":"संकट कटै मिटै सब पीरा।\nजो सुमिरै हनुमत बलबीरा॥","sa":"संकट कटै मिटै सब पीरा।\nजो सुमिरै हनुमत बलबीरा॥","en":"Sankat Kate Mite Sab Peera |\nJo Sumire Hanumat Balbeera ||"}$json$::jsonb,
  'भाव यह है कि जो भक्त बलवान हनुमान का स्मरण करता है, उसे संकटों में धैर्य और सहारा मिलता है।',
  'The verse expresses that remembering Hanuman gives devotees courage and support through difficulty.',
  null,
  'यह चौपाई हनुमान-भक्ति और संकट में धैर्य रखने की भावना व्यक्त करती है।',
  'हनुमान चालीसा पाठ के क्रम में या हनुमान-स्मरण के समय।',
  'भक्ति-परंपरा में इसे साहस और धैर्य की प्रेरणा के रूप में पढ़ा जाता है।',
  null,
  true, false, true
),
(
  'maa-rajrajeshwari-puja-vidhi',
  'माँ राजराजेश्वरी की सरल पूजा-विधि',
  'puja_vidhi',
  'Maa Rajrajeshwari',
  array['hi', 'en'],
  'घर पर श्रद्धापूर्वक की जाने वाली सरल, सम्मानपूर्ण पूजा के चरण।',
  array['राजराजेश्वरी', 'पूजा', 'विधि', 'देवी', 'घर पर पूजा'],
  $json${"hi":"माँ राजराजेश्वरी का ध्यान कर स्वच्छता और श्रद्धा से सरल पूजा करें।","en":"Worship Maa Rajrajeshwari with cleanliness, reverence, and a simple prayer."}$json$::jsonb,
  'पूजा में भाव, स्वच्छता और श्रद्धा को प्रधान रखें। अपनी कुल-परंपरा या आचार्य के निर्देशों के अनुसार विधि में आवश्यक परिवर्तन करें।',
  'Keep reverence, cleanliness, and devotion at the heart of worship. Follow your family tradition or the guidance of your priest where practices differ.',
  null,
  'देवी-पूजा का उद्देश्य श्रद्धा, कृतज्ञता और कल्याण की प्रार्थना है।',
  'प्रातः या संध्या के शांत समय में, अपनी परंपरा के अनुसार।',
  'भक्ति और आत्मचिंतन को प्रोत्साहित करने वाली सरल पूजा।',
  'mata-ki-chowki',
  true, false, true
)
on conflict (slug) do nothing;

update public.library_contents
set puja_vidhi_steps = '[
  "पूजा-स्थान को स्वच्छ करें और दीपक सुरक्षित स्थान पर रखें।",
  "माँ राजराजेश्वरी का ध्यान करके जल और पुष्प अर्पित करें।",
  "अपनी परंपरा के अनुसार मंत्र या स्तुति का शांतिपूर्वक पाठ करें।",
  "नैवेद्य अर्पित कर आरती करें और परिवार के कल्याण की प्रार्थना करें।",
  "पूजा के बाद प्रसाद बाँटें और दीपक को सुरक्षित रूप से बुझाएँ।"
]'::jsonb
where slug = 'maa-rajrajeshwari-puja-vidhi'
  and puja_vidhi_steps = '[]'::jsonb;

notify pgrst, 'reload schema';
