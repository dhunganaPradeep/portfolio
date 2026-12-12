# Portfolio contact Worker

This replaces the former Go contact service. It runs on Cloudflare Workers and uses Cloudflare Email Service for delivery. No separate VM, container host, SMTP account or database is needed.

## What it does

- Accepts one JSON contact request at POST /api/contact.
- Allows requests only from the canonical website origins.
- Enforces a small request body and field limits.
- Uses a honeypot and a per-Worker-isolate submission limit.
- Validates the Turnstile token through Cloudflare Siteverify on the server.
- Requires the expected hostname and the contact action.
- Sends plain-text email through the Cloudflare EMAIL binding.
- Restricts the binding to the portfolio inbox and the configured sender address.

The in-memory rate limiter is best-effort per Worker isolate. For a public high-volume form, add a Cloudflare WAF rate-limiting rule for /api/contact as a separate edge control.

## Cloudflare prerequisites

1. Create a Turnstile widget that allows dhunganapradip.com.np and www.dhunganapradip.com.np. Use the Managed mode and the contact action.
2. In Cloudflare Email Service, onboard dhunganapradip.com.np as a sending domain and complete the DNS authentication records Cloudflare gives you.
3. Add dhungana.pradip188@gmail.com as a destination address in Email Routing and verify it through the confirmation email.
4. Confirm Email Sending is enabled for the account. The binding is restricted to that verified destination address.
5. Keep the sender address contact@dhunganapradip.com.np within the onboarded domain.

Cloudflare documents free sending to verified destination addresses on all plans, including when only Email Routing is configured. The sending domain still has to be onboarded. See https://developers.cloudflare.com/email-service/configuration/email-routing-addresses/ and https://developers.cloudflare.com/email-service/configuration/send-bindings/.

## Deploy from Arch Linux

From the repository root:

    wrangler login
    wrangler whoami
    wrangler secret put TURNSTILE_SECRET_KEY --config workers/contact/wrangler.toml
    wrangler deploy --config workers/contact/wrangler.toml

When prompted, paste the Turnstile secret key into the terminal. Do not put it in a frontend variable, source file, Git commit or chat.

Wrangler prints a Worker URL similar to:

    https://pradip-portfolio-contact.<your-workers-subdomain>.workers.dev

The contact endpoint is that URL followed by /api/contact. The health check is /healthz.

## GitHub Actions variables for the Astro build

In the portfolio repository, open Settings → Secrets and variables → Actions → Variables and add:

- PUBLIC_TURNSTILE_SITE_KEY: the public Turnstile site key.
- PUBLIC_CONTACT_API_URL: the full Worker endpoint ending in /api/contact.

These two values are safe as build variables. Do not create a PUBLIC_TURNSTILE_SECRET_KEY variable.

After setting the variables, run the workflow or push a commit to rebuild the static page with the contact widget and Worker URL.

## Local behaviour

The production Worker accepts requests only from the canonical website origins. A local Wrangler session can be used to inspect the Worker and its health route, but the production CORS allowlist intentionally rejects localhost contact-form submissions. Do not loosen the production origin allowlist to make a local browser test work.

The production Turnstile widget must be configured for the expected hostname. Never commit a .dev.vars file or a Turnstile secret.

## Runtime configuration

The non-secret values are in wrangler.toml:

- EXPECTED_HOSTNAME
- CONTACT_TO
- CONTACT_FROM

The only Worker secret is TURNSTILE_SECRET_KEY. The EMAIL binding is restricted in wrangler.toml so the Worker cannot send to arbitrary recipients or from arbitrary addresses.

The Worker sends plain-text messages. It does not store submissions, expose them in logs or return internal email errors to the visitor.
