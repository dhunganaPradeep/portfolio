# Pradip Dhungana — Personal Engineering Site

A fast, static, multipage portfolio built with Astro and TypeScript. The content is organised around software work, systems thinking, teaching and research-informed writing.

## Stack

- Astro 7 + TypeScript for static generation
- Plain CSS and small progressive-enhancement scripts
- Go contact API in `services/contact-api`
- Cloudflare Turnstile with server-side token verification
- GitHub Actions for Astro checks, Go tests and GitHub Pages deployment

The public site has no database and does not store contact messages. The Go service sends validated submissions through SMTP.

## Routes

- `/` — engineering overview and selected work
- `/about/` — background, experience and interactive engineering principles
- `/work/` — Nexus402, NetDiag, MediFlow, CarbonPulse and PulsePath
- `/writing/` — five essays on Nepal's computer science teaching context and API engineering
- `/contact/` — Turnstile-protected contact form
- Custom 404 page with a route-tracing interaction

## Local development

Requires Node.js 24 and Go 1.24.

```sh
npm install
npm run dev
npm run check
npm run build
```

Run the contact service separately:

```sh
cd services/contact-api
go test ./...
go run .
```

See [services/contact-api/README.md](services/contact-api/README.md) for the server configuration.

## Contact form configuration

Set these GitHub repository Actions variables for the static build:

- `PUBLIC_TURNSTILE_SITE_KEY`
- `PUBLIC_CONTACT_API_URL`

Deploy the Go service behind HTTPS. Set its server-side environment variables in the hosting provider's secret manager:

- `TURNSTILE_SECRET_KEY`
- `TURNSTILE_EXPECTED_HOSTNAME`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`
- `SMTP_USERNAME`, `SMTP_PASSWORD` when required
- `ALLOWED_ORIGIN`
- `CONTACT_TO`

Never expose the Turnstile secret or SMTP credentials as frontend variables. The form remains disabled until both public build variables are configured. The server verifies the Turnstile token, expected hostname and action before sending mail.

## Content and privacy

- Project descriptions are grounded in the available project repositories and supplied context.
- The education essays link to official Nepal curriculum and sector-plan documents, and UNESCO research.
- The About page uses the public GitHub profile portrait. It can be replaced with a dedicated higher-resolution portrait later.
- Contact channels are email, GitHub and LinkedIn only.
- No phone number or phone field is included.

## Deployment

GitHub Actions builds and deploys the static `dist/` artifact to GitHub Pages. The repository's Pages source must be set to GitHub Actions and the custom domain must be configured in repository Pages settings. Deploy the Go contact API separately. GitHub Pages does not let this repository set arbitrary HTTP response headers. The page includes a CSP and referrer meta policy, but production HSTS, X-Frame-Options, X-Content-Type-Options and Permissions-Policy should be added at the Cloudflare edge or another reverse proxy. Configure that edge only after the custom domain is correctly verified and proxied.

## Quality checks

```sh
npm run check
npm run build
cd services/contact-api && go test ./... && go vet ./...
```
