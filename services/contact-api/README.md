# Portfolio contact API

A separate Go service for the static portfolio contact form. The service validates every submission, verifies Cloudflare Turnstile server-side and sends email through an SMTP connection upgraded with STARTTLS. It does not store message content.

## Required runtime environment

- `TURNSTILE_SECRET_KEY`: Cloudflare Turnstile secret. Server-side only.
- `TURNSTILE_EXPECTED_HOSTNAME`: expected hostname in the Turnstile result. Defaults to `dhunganapradip.com.np`.
- `SMTP_HOST`: outbound SMTP hostname.
- `SMTP_FROM`: bare sender email address, without a display name.
- `CONTACT_TO`: destination email address. Defaults to `dhungana.pradip188@gmail.com`.
- `ALLOWED_ORIGIN`: exact website origin, without a trailing slash or path. Defaults to `https://dhunganapradip.com.np`.

Optional:

- `SMTP_PORT`: SMTP port offering STARTTLS. Defaults to `587`.
- `SMTP_USERNAME` and `SMTP_PASSWORD`: set when the provider requires SMTP authentication.
- `TRUST_PROXY`: defaults to `false`. Set to `true` only when the service is reachable exclusively through a trusted reverse proxy that overwrites `CF-Connecting-IP` or `X-Forwarded-For`.
- `LISTEN_ADDR`: defaults to `:8080`.

The service exits at startup if required configuration is missing or invalid. Sender and recipient must be bare email addresses. `ALLOWED_ORIGIN` must be a single HTTPS origin (HTTP is accepted only for localhost development).

## Static-site build variables

Set these as GitHub Actions repository variables:

- `PUBLIC_TURNSTILE_SITE_KEY`: Turnstile site key, which is public.
- `PUBLIC_CONTACT_API_URL`: absolute HTTPS URL for this service's `/api/contact` endpoint.

The frontend never receives `TURNSTILE_SECRET_KEY` or SMTP credentials. The form remains disabled until both public variables are configured. Add the production hostname to the Turnstile widget configuration in Cloudflare.

## Run and test locally

Requires Go 1.24 or newer.

```sh
go test ./...
go vet ./...
go run .
```

The local service needs the server environment variables listed above. For local browser testing, set `ALLOWED_ORIGIN=http://localhost:4321` and use a matching local Turnstile hostname configuration.

## Container

Build a small non-root container from this directory:

```sh
docker build -t portfolio-contact-api .
```

The image listens on port 8080 and receives secrets through runtime environment variables.

## Endpoints

- `GET /healthz`: process health. Startup validation must pass before the process binds the port.
- `POST /api/contact`: validates origin, request size, JSON structure, fields and email; rejects the honeypot; applies per-IP rate limiting; verifies the Turnstile token, hostname and action; then sends mail over STARTTLS.

The API accepts up to 5 messages per source IP in a rolling 10-minute window. Its in-memory limiter is bounded and suitable for one instance only. Multiple replicas require a shared limiter. If `TRUST_PROXY=true`, do not expose the service directly to the public internet. The trusted proxy must overwrite forwarding headers. Otherwise, leave it false.

Deploy behind HTTPS. Store secret values in the hosting provider's secret manager, not in Git or frontend build variables. Configure SPF, DKIM and DMARC for the sending domain. The service logs delivery failures without logging submitted message contents.
