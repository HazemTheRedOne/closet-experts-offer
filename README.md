# Closet Experts — End-of-Year landing page

Single static page: `index.html` + `assets/`. No build step. Upload both to any host (GoDaddy cPanel File Manager → `public_html/offer/`, or a subdomain).

## Before going live (edit the top of the `<script>` in index.html)
- `WHATSAPP_RIYADH` and `WHATSAPP_JEDDAH` — the two branch WhatsApp numbers, e.g. `9665XXXXXXXX`. WhatsApp buttons are currently removed from the page (Dec 2026); the picker code is still there for when the numbers are ready.
- `LEAD_ENDPOINT` — the Google Apps Script web-app URL that saves every quiz lead to a Google Sheet. Setup: `google-sheets/SETUP.md`. Empty = leads are NOT saved anywhere.

## Placeholders to replace
| What | Where in index.html |
| --- | --- |
| Partner logos (8) | `#logoTrack` → `<div class="logo-slot"><img src="assets/logos/x.png" alt="..."></div>` |
| 3D design GIF/video | "من الشاشة إلى الواقع" section, first `.media-frame` |
| Installation GIF/video | same section, second `.media-frame` |
| Factory photo/video | Emerald "مصنعنا الخاص" section |
| Offer end date / terms | Offer section small print + FAQ |
| Edited closet photos | `assets/img/` (keep the same file names to swap in place) |

For GIFs, prefer short MP4s: `<video src="assets/media/install.mp4" autoplay muted loop playsinline></video>`. They're about 10× smaller than GIFs.

## Tracking
`track()` pushes `quiz_start`, `quiz_step`, `lead_submit` and `whatsapp_click` to `dataLayer`, and fires Meta pixel events if those pixels are installed. UTM parameters and click IDs are attached to every lead. Each lead gets a `lead_score` (ساخن / دافئ / بارد) based on timing, home type, room count and city.

Icons: Phosphor Icons (Regular weight, plus Fill for WhatsApp), loaded from unpkg.

## SEO and launch checklist

- **Live address:** every `https://closetexperts.store/` in `index.html`, `robots.txt`, `sitemap.xml` and `llms.txt` must be replaced with the live address, ending in `/` (for example `https://offer.example.com/`). Example, run inside this folder:
  `grep -rl "https://closetexperts.store/" . | xargs sed -i '' 's|https://closetexperts.store/|https://offer.example.com/|g'`
- **FAQ:** the FAQ answers appear twice, in the visible FAQ and in the structured data (`application/ld+json` in the head). Change both together.
- **Warranty years:** if `WARRANTY_YEARS` changes, also update "15 سنة" in the meta description, structured data and `llms.txt`.
- **Do not upload `index-v1.html`** (old draft). It is marked noindex and blocked in robots.txt in case it slips through.
- After launch: add the site to Google Search Console, submit `sitemap.xml`, and test the link at https://search.google.com/test/rich-results and by pasting it into WhatsApp to check the preview.
- Files that must sit next to `index.html`: `robots.txt`, `sitemap.xml`, `llms.txt`, `site.webmanifest`, `favicon.ico`, `apple-touch-icon.png`, `assets/`.

## Security
- Outside scripts and styles (GSAP, Lenis, Phosphor icons) are pinned to exact versions with integrity hashes: if the CDN file were ever tampered with, the browser refuses to run it. If you upgrade a version, the hash must be updated too.
- A Content-Security-Policy in the `<head>` only allows code and data from the listed sites. **When you add GTM / GA4 / Meta Pixel it is already allowed; for any other tool (TikTok, Snap, Hotjar…) add its domains to that tag or it will be blocked.**
- The form has a hidden honeypot field, length limits and Saudi-phone validation; the Google Apps Script repeats these checks on the server, removes duplicates and blocks formula injection into the sheet.
- `.htaccess` adds security headers, HTTPS redirect and blocks `index-v1.html` / `google-sheets/` when the page moves to cPanel hosting.

## Preview vs launch
The page currently has `<meta name="robots" content="noindex, nofollow">` so the test link does not show up on Google. **At launch change it back to `index, follow, max-image-preview:large, max-snippet:-1`.**

## Meta Pixel
Pixel `3135372010144745` (head snippet + `META_PIXEL_ID`). Events: `PageView`, `ScrollDepth50` (custom), `QuizStart` (custom), `QuizContactStep` (custom), `Lead` (standard, with `eventID` = the sheet's `lead_id` for future Conversions API de-duplication, plus hashed phone/city advanced matching).
Domain verification tag `facebook-domain-verification` is in the head — do not remove it.

## Live
https://closetexperts.store — Cloudflare Pages project `closet-experts-offer`, deploys automatically from `main`.
