# Pradip Dhungana | Engineering Site

A static, multipage engineering portfolio built with Astro and TypeScript. The site is organised around engineering work, systems thinking, teaching and a small set of researched field notes.

## Site architecture

- Astro static site published to GitHub Pages.
- CSS and small progressive-enhancement scripts. No frontend framework runtime.
- Cloudflare Turnstile on the contact form.
- A small Cloudflare Worker for server-side Turnstile verification and email delivery through Cloudflare Email Service.
- GitHub Actions for type-checking, auditing, static build and Pages deployment.

There is no Go service, database, container host or separately managed application server.

## Routes

- /: engineering overview and selected work
- /systems/: request lifecycle and systems troubleshooting notes
- /work/: project index
- /work/nexus402/: MCP gateway venture case file
- /work/netdiag/: Go network diagnostics case file
- /work/mediflow/: healthcare data platform case file
- /work/carbonpulse/: emissions intelligence MVP case file
- /work/pulsepath/: collaborative emergency response case file
- /teaching/: teaching practice and the Nepal classroom context
- /writing/: five researched articles
- /about/: background, experience and technical toolkit
- /contact/: Turnstile-protected contact form, once configured
- /404.html: custom not-found page

## Local development

Requires Node.js 24.

    npm install
    npm run dev
    npm run check
    npm run check:worker
    npm run build

## Contact form and Cloudflare

The Go contact API has been removed. The form is served by a Cloudflare Worker in workers/contact.

1. Create a Turnstile Managed widget and allow dhunganapradip.com.np and www.dhunganapradip.com.np.
2. Onboard dhunganapradip.com.np in Cloudflare Email Service as a sending domain. Apply the DNS authentication records Cloudflare provides.
3. Verify dhungana.pradip188@gmail.com as an Email Routing destination address.
4. Store the Turnstile secret in the Worker using Wrangler, then deploy it.

From the repository root:

    wrangler login
    wrangler whoami
    wrangler secret put TURNSTILE_SECRET_KEY --config workers/contact/wrangler.toml
    wrangler deploy --config workers/contact/wrangler.toml

The Worker URL is printed after deployment. The contact endpoint is the Worker URL plus /api/contact.

Set the following as GitHub Actions repository variables under Settings, Secrets and variables, Actions, Variables:

- PUBLIC_TURNSTILE_SITE_KEY: the Turnstile public site key.
- PUBLIC_CONTACT_API_URL: the full Cloudflare Worker endpoint ending in /api/contact.

The Worker secret is not a GitHub frontend variable. Do not prefix it with PUBLIC_ or commit it. The EMAIL binding is limited to the verified destination inbox and the sender address configured in workers/contact/wrangler.toml.

Cloudflare Email Service documents free sending to verified destination addresses on all plans, including when only Email Routing is configured. The sender domain must still be onboarded and authenticated. See https://developers.cloudflare.com/email-service/configuration/email-routing-addresses/ and https://developers.cloudflare.com/email-service/configuration/send-bindings/.

See workers/contact/README.md for the exact setup and local Worker instructions.

## Content and accuracy

Project pages distinguish product concepts, prototypes and collaborative work. MediFlow uses synthetic patient and operational data only. PulsePath is described as collaborative. NetDiag is a technical brief because a matching public source repository was not confirmed.

The About page uses the public GitHub profile image until a dedicated portrait is supplied. Contact channels are email, GitHub and LinkedIn only. No phone number or phone field is published.

## Deployment

GitHub Actions builds and deploys the Astro static artifact to GitHub Pages. The repository Pages source must be GitHub Actions, and the custom domain must remain configured in repository Pages settings. The Cloudflare Worker is deployed separately with Wrangler. No Go runtime or third-party application host is required.

GitHub Pages does not let this repository configure arbitrary HTTP response headers. The site includes a Content Security Policy meta policy and referrer policy; Cloudflare should provide edge security headers and HTTPS enforcement.
