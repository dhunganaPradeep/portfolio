# Cloudflare contact form: Workers, D1 and Turnstile

The contact Worker validates submissions, verifies Turnstile server-side, rate-limits by a one-way hash of the client IP, and stores messages in D1. The Turnstile secret is a Worker secret and never reaches browser code. This service stores messages in the D1 console; it does not send email notifications.

## Provision the D1 database

From the repository root, authenticate and create the database:

    npx wrangler login
    npx wrangler whoami
    cd workers/contact
    npx wrangler d1 create pradip-portfolio-contact

Cloudflare returns a database UUID. Replace REPLACE_WITH_DATABASE_ID in wrangler.toml with that UUID, then commit the updated config. Apply the schema remotely:

    npx wrangler d1 migrations apply pradip-portfolio-contact --remote --config wrangler.toml

## Configure Turnstile

1. Cloudflare Dashboard → Turnstile → Add widget.
2. Select Managed.
3. Allow dhunganapradip.com.np and www.dhunganapradip.com.np.
4. Use the action name contact.
5. Copy the public site key and secret key.

Set the secret in the Worker (never in GitHub variables or frontend code):

    npx wrangler secret put TURNSTILE_SECRET_KEY --config wrangler.toml

Paste the secret when prompted.

## Deploy the Worker and apply D1 migrations

First update your local checkout so it includes the current `deploy:contact` script, then run this from the repository root:

    git pull origin master
    npm run deploy:contact

The script explicitly runs two operations in order: `wrangler d1 migrations apply ... --remote` and then `wrangler deploy`. If your terminal output shows only `wrangler deploy`, your local `package.json` is out of date; do not treat that as a completed migration.

This command first applies pending migrations to the remote `pradip-portfolio-contact` database, then deploys the Worker. It is safe to re-run: Wrangler applies only migrations that have not already been applied.

Equivalent commands from `workers/contact`:

    npx wrangler d1 migrations apply pradip-portfolio-contact --remote --config wrangler.toml
    npx wrangler deploy --config wrangler.toml

The D1 binding shown in deploy output confirms only that the Worker is connected to the database; it does not confirm that the `contact_messages` and `contact_rate_limits` tables have been created. The migration step is required before a form submission can be stored.

Wrangler prints a workers.dev URL. The health endpoint is /healthz; the form endpoint is /api/contact.

## Configure the static-site build

GitHub repository → Settings → Secrets and variables → Actions → Variables. Add:

- PUBLIC_TURNSTILE_SITE_KEY: the public Turnstile site key.
- PUBLIC_CONTACT_API_URL: the full Worker endpoint ending in /api/contact.

These values are public and are compiled into the static site. Do not create PUBLIC_TURNSTILE_SECRET_KEY. Re-run the Pages workflow after adding them.

## Verify stored messages

Submit a real test through the deployed form, then open Cloudflare Dashboard → Workers & Pages → D1 → pradip-portfolio-contact → Console:

    SELECT id, topic, name, email, organisation, message, created_at
    FROM contact_messages ORDER BY id DESC LIMIT 10;

The D1 contact_messages table contains form submissions. Protect dashboard access and delete messages when no longer needed. Rate-limit entries contain hashed IPs and timestamps, not raw IP addresses.

## Notes

- This repository integration cannot create resources inside your Cloudflare account. You must create the D1 database and Turnstile widget once, then add the returned database UUID and keys as described above.
- The Worker only accepts the canonical domain and its www alias. Keep ALLOWED_ORIGINS in index.ts and EXPECTED_HOSTNAME in wrangler.toml aligned with your production hostname.
- The API does not log form bodies or Turnstile tokens.
