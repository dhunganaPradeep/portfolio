# Portfolio contact API

Separate Go service for the static portfolio form.

Required server environment: TURNSTILE_SECRET_KEY, TURNSTILE_EXPECTED_HOSTNAME (defaults to dhunganapradip.com.np), SMTP_HOST, SMTP_FROM. The SMTP server must support STARTTLS. Optional: SMTP_USERNAME, SMTP_PASSWORD, SMTP_PORT (587), TRUST_PROXY (default false), ALLOWED_ORIGIN (exact origin; defaults to https://dhunganapradip.com.np), CONTACT_TO, LISTEN_ADDR.

Static build variables: PUBLIC_TURNSTILE_SITE_KEY and PUBLIC_CONTACT_API_URL. Only the Turnstile site key is public. Never expose TURNSTILE_SECRET_KEY or SMTP credentials in browser code or PUBLIC_ variables.

Build a small non-root container with `docker build -t portfolio-contact-api .` from this directory. The image listens on port 8080 and expects secrets through runtime environment variables. Run locally with `go run .`. GET /healthz is process health. POST /api/contact validates request size, fields, email, exact origin, honeypot, per-IP rate limit and Turnstile server-side before SMTP delivery. Messages are not persisted.

Deploy behind HTTPS on a Go-capable host. Store secrets in its secret manager and allow the production hostname in the Turnstile widget. The in-memory limiter is single-instance only; multi-replica deployments need a shared limiter and an upstream WAF. Set TRUST_PROXY=true only when the service is reachable exclusively through a trusted reverse proxy that overwrites client-IP forwarding headers. Otherwise leave it false; blindly trusting client-supplied forwarding headers defeats IP-based rate limiting. Configure SPF, DKIM and DMARC. Health status does not test SMTP delivery.
