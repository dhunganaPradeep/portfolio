# Pradip Dhungana | Personal engineering site

A compact, multipage personal site built with Astro and TypeScript. The site is centred on the person, selected work, teaching and a few researched notes rather than a service or agency pitch.

## Stack

- Astro static site, published through GitHub Pages.
- Plain CSS and small progressive-enhancement scripts.
- Cloudflare Turnstile and a Cloudflare Worker for the contact endpoint.
- Brevo transactional email API for delivery to the Gmail inbox.
- GitHub Actions for checks, dependency audit, build and Pages deployment.

There is no Go contact service, application server, database or separate container host.

## Routes

- /: personal introduction, selected work and current focus
- /work/: selected projects
- /work/nexus402/, /work/netdiag/, /work/mediflow/, /work/carbonpulse/, /work/pulsepath/: project case studies
- /systems/: systems notes and request lifecycle
- /teaching/: teaching practice and Nepal classroom context
- /writing/: five researched articles
- /about/: background, experience and technical toolkit
- /contact/: Turnstile-protected contact form
- /404.html: custom not-found page

## Local development

Requires Node.js 24.

    npm install
    npm run dev
    npm run check
    npm run check:worker
    npm run build

## Contact form

Cloudflare provides DNS, Turnstile and the Worker runtime. Brevo sends transactional email. Gmail receives it. The Go API and Cloudflare Email Service binding are not used.

Follow workers/contact/README.md. In short:

    wrangler login
    wrangler whoami
    wrangler secret put TURNSTILE_SECRET_KEY --config workers/contact/wrangler.toml
    wrangler secret put BREVO_API_KEY --config workers/contact/wrangler.toml
    wrangler deploy --config workers/contact/wrangler.toml

Then add PUBLIC_TURNSTILE_SITE_KEY and PUBLIC_CONTACT_API_URL as GitHub Actions repository variables. The Worker secrets must never be stored in public build variables.

## Content accuracy

The site distinguishes concepts, prototypes, engineering briefs and collaborative work. MediFlow uses synthetic data. PulsePath is described as collaborative. No phone number or phone field is published. The About page currently uses the public GitHub profile image until a dedicated portrait is supplied.

## Deployment

GitHub Actions builds and deploys the static Astro artifact to GitHub Pages. The repository Pages source must be GitHub Actions, and the custom domain must remain configured in repository Pages settings. The contact Worker is deployed separately using Wrangler.

GitHub Pages does not let this repository configure arbitrary HTTP response headers. The site includes a Content Security Policy meta policy and referrer policy; Cloudflare should provide edge security headers and HTTPS enforcement.
