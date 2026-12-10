# Maa Rajrajeshwari Puja Platform & Astrological Services
### (मां राजराजेश्वरी ज्योतिष एवं राशि रत्न केंद्र - आचार्य अंकित मिश्रा, बरेली)

Official website for **Maa Rajrajeshwari Puja Platform**, using the site's own devotional branding, content, and booking experience.

---

## 📍 Brand & Contact Details
- **Brand**: मां राजराजेश्वरी ज्योतिष एवं राशि रत्न केंद्र (Maa Rajrajeshwari Puja)
- **Acharya**: आचार्य अंकित मिश्रा (Acharya Ankit Mishra)
- **Location**: बरेली (उ.प्र.) [Bareilly, Uttar Pradesh]
- **Contact**: +91 9410202087, shremrr26@gmail.com
- **Services**: Kundali Vishleshan, Certified Rashi Ratna, Puja & Anushthan, Grah Dosh Nivaran, Yagyopaveet, Herbal Kumkum & Chandan, Gau Seva & Vishesh Sadhna (Baglamukhi, Navchandi, Mahamrityunjay).

---

## 🛠 Project Structure

```
maa-rajrajeshwari-puja/
├── index.html                # Entry HTML with page metadata
├── package.json              # NPM dependencies (React, Lucide icons, Canvas Confetti, Vite)
├── src/
│   ├── main.jsx              # Application entry point
│   ├── App.jsx               # Central layout & reactive state management
│   ├── style.css             # Royal Devotional theme CSS tokens (#8E1238 Burgundy, #D6A13C Gold, #FFF9F0 Cream)
│   ├── data/
│   │   ├── pujas.js          # Puja catalog and packages
│   │   ├── products.js       # Samagri kits, certified gemstones, Janeyu, Ashtagandha
│   │   ├── services.js       # 8 devotional services
│   │   └── reviews.js        # Verified customer reviews & festival dates
│   └── components/
│       ├── Header.jsx        # Sticky top bar with contact numbers & navigation
│       ├── Hero.jsx          # Devotional hero with 3 primary action buttons
│       ├── TrustStrip.jsx    # Verification counters (5000+ Pujas, 100+ Pandits)
│       ├── ServicesGrid.jsx  # Devotional services grid
│       ├── PujaCatalog.jsx   # Puja package booking grid
│       ├── Shop.jsx          # Samagri & Ratna e-commerce store
│       ├── KundaliCalculator.jsx # Free Kundali generator & Lagna chart preview
│       ├── PujaDetailModal.jsx   # Package selector & Samagri breakdown modal
│       ├── CartDrawer.jsx    # Unified cart & checkout with WhatsApp confirmation
│       ├── PartnerModal.jsx  # Pandit & Astrologer registration form
│       ├── FestivalCalendar.jsx # Upcoming festival dates & Vrat
│       ├── Reviews.jsx       # Customer testimonials
│       └── Footer.jsx        # Policies, Bareilly address & phone links
├── public/
│   └── product-images/
│       └── gemstones/        # Locally stored gemstone product photos
```

---

## 🚀 How to Run Locally

1. Open terminal in this directory:
   ```bash
   cd c:/Users/abhay/Downloads/Project_LOOP_source/maa-rajrajeshwari-puja
   ```
2. Install dependencies (if not installed):
   ```bash
   npm install
   ```
3. Start the dev server:
   ```bash
   npm run dev
   ```
4. Build production bundle:
   ```bash
   npm run build
   ```

## Hindu Panchang

The calendar calculates tithi at the selected Indian location's sunrise from
solar and lunar positions. Users can choose a city or allow browser location
access. Recurring tithi-based observances and selected major annual festivals
are highlighted using the Purnimanta month and their relevant tithi windows.
Regional calendar traditions can differ, so festival/vrat dates should be
confirmed locally before planning rituals.

Astronomical calculations use the `astronomy-engine` package, distributed under
the MIT License; its license and notice are included with the dependency.

## Admin dashboard and Supabase setup

The public site runs with bundled starter content until Supabase is configured.
The admin dashboard stores editable homepage service cards, puja packages,
products with photo galleries, and devotional library texts such as Shlok,
Stotra, Aarti and Mantra in Supabase; it also stores booking requests and lets
admins update their status.
Partner applications are stored privately with a `pending` status until an
administrator approves or rejects them. Optional verification documents use a
private Supabase Storage bucket and are accessible only to registered admins.

1. Create a Supabase project.
2. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_ANON_KEY` using the project's public URL and publishable
   (anon) key. Never put a service-role key in the website.
3. Run every SQL migration in `supabase/migrations/` in timestamp order in the
   Supabase SQL Editor. This includes
   `20261001000000_admin_content_and_bookings.sql` and
   `20261128000000_partner_registration.sql` and
   `20261128000001_partner_document_cleanup.sql` and
   `20261129000000_digital_hindu_library.sql`,
   `20261202000000_add_scanned_stotras.sql`, and
   `20261203000000_add_navagraha_gemstones.sql`,
   `20261209000000_repair_booking_submission_rpc.sql`,
   `20261209120000_harden_booking_preference_validation.sql`, and
   `20261209130000_admin_dashboard_modules.sql` (required for the admin
   service, product, site-update, and notice editors).
4. In Supabase Authentication, create the administrator's email/password user.
   Public sign-up is not needed. Add that user's UUID to `public.admin_users`
   from the SQL Editor:

   ```sql
   insert into public.admin_users (user_id)
   select id from auth.users where email = 'admin@example.com'
   on conflict (user_id) do nothing;
   ```

5. Restart the Vite development server or rebuild/redeploy the site. Open
   `https://your-site/#admin` and sign in. The admin page is not linked in
   public navigation; authentication and database row-level security protect
   access. Use each content collection's editor to save changes; use
   **Restore starter data** to publish that collection's original bundled
   content.

Row-level security restricts content changes and booking access to registered
admins. Visitors can read public site content and submit bookings, but cannot
read booking records. Until the project and admin are configured, booking
checkout clearly reports that online booking is unavailable rather than
claiming a request was saved.

The Digital Hindu Library is available at `/library`. Its migration adds
published library records and public-read/admin-write policies; the initial
published entries can be edited in the Supabase SQL Editor by an authorized
site administrator. For a fresh project, apply all migrations in timestamp
order. If the earlier site/admin migrations are already applied but the Library
reports that `public.library_contents` cannot be found, apply
`20261129000000_digital_hindu_library.sql` first, then
`20261202000000_add_scanned_stotras.sql` in the Supabase SQL Editor. The first
migration creates the table; the second inserts the additional stotras. Both
request a PostgREST schema refresh after running. Configure the production host
to serve the app entry point for `/library` and `/library/:slug` so direct
links and refreshes work.

The gemstone starter listings are bundled with the site, with gemstone photos
stored locally in `public/product-images/gemstones/`. If the `products`
collection has already been saved in `public.site_content`, also run
`20261203000000_add_navagraha_gemstones.sql` in the Supabase SQL Editor. It
updates the existing Pukhraj and Neelam listings to inquiry-only and appends
the other Navagraha and additional gemstone listings without replacing other
saved products.
