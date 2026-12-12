# Portfolio contact Worker

This Worker runs on Cloudflare. It verifies Turnstile server-side, then sends the message through Brevo's transactional email API. The destination is your Gmail inbox. No Go host, VM, container, SMTP server or database is required.

## Services and responsibilities

- **Cloudflare:** DNS, HTTPS, Turnstile and the Worker runtime.
- **Brevo:** transactional email delivery.
- **Gmail:** receives the contact messages.
- **GitHub Actions:** injects the public widget key and Worker URL into the static Astro build.

The Worker checks the website Origin, request size, fields, honeypot, rate limit, Turnstile token, hostname and action. It never accepts a sender address supplied by the browser as the actual From address. It uses your verified Brevo sender and puts the visitor's email in Reply-To.

The in-memory rate limiter is best-effort per Worker isolate. For stronger edge enforcement, add a Cloudflare WAF rate-limiting rule for POST /api/contact.

## 1. Configure Brevo

1. Sign in to Brevo and open **Settings → Senders, Domains & Dedicated IPs**.
2. Add and verify a sender address on your domain, such as contact@dhunganapradip.com.np. The sender used in wrangler.toml must be verified in Brevo.
3. Authenticate dhunganapradip.com.np in Brevo. Add the SPF/DKIM records Brevo gives you to Cloudflare DNS exactly as provided. Add the recommended DMARC record if you do not already have one.
4. Create a transactional API key in Brevo. Do not use a marketing API key or put this key in the website.
5. Keep your Gmail address as the destination inbox. You do not need Gmail SMTP or a Google app password.

DNS records for mail authentication should be DNS-only, not proxied by Cloudflare. Do not replace existing SPF records blindly; merge the provider's include into the single SPF record for the domain.

## 2. Configure Turnstile

1. In Cloudflare, open Turnstile and create a Managed widget.
2. Add both dhunganapradip.com.np and www.dhunganapradip.com.np as allowed hostnames.
3. Keep the widget action as contact.
4. Copy the site key for the website and the secret key for the Worker.

## 3. Deploy from Arch Linux

From the repository root:

    wrangler login
    wrangler whoami
    wrangler secret put TURNSTILE_SECRET_KEY --config workers/contact/wrangler.toml
    wrangler secret put BREVO_API_KEY --config workers/contact/wrangler.toml
    wrangler deploy --config workers/contact/wrangler.toml

Wrangler prompts for each secret. Paste the Turnstile secret and Brevo transactional API key into the terminal. Do not put either in GitHub Actions variables, frontend source, wrangler.toml or chat.

Wrangler prints a URL similar to:

    https://pradip-portfolio-contact.<your-workers-subdomain>.workers.dev

The contact endpoint is that URL followed by /api/contact. The health endpoint is /healthz.

## 4. Configure GitHub Actions

In the portfolio repository, open **Settings → Secrets and variables → Actions → Variables** and add:

- PUBLIC_TURNSTILE_SITE_KEY: the public Turnstile site key.
- PUBLIC_CONTACT_API_URL: the full Worker URL ending in /api/contact.

These are public build-time values. Never create a PUBLIC_TURNSTILE_SECRET_KEY or PUBLIC_BREVO_API_KEY variable.

After setting them, run the Pages workflow or push a commit to rebuild the site with the live widget and contact endpoint.

## 5. Values you may need to change

The non-secret values are in wrangler.toml:

- CONTACT_TO: your Gmail inbox.
- CONTACT_FROM: a sender address verified in Brevo.
- CONTACT_FROM_NAME: the display name shown to recipients.
- EXPECTED_HOSTNAME: your canonical website hostname.

If you use a different verified Brevo sender, change CONTACT_FROM before deploying. The Worker sends plain-text email and does not store submissions or log message contents.

## Local development

Use wrangler dev to inspect the Worker and its health route. Production CORS intentionally accepts only the canonical website origins. Do not weaken that allowlist to test from an arbitrary local origin. Never commit a .dev.vars file.
