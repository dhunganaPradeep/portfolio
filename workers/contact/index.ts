interface Env {
  TURNSTILE_SECRET_KEY: string;
  EXPECTED_HOSTNAME: string;
  CONTACT_TO: string;
  CONTACT_FROM: string;
  EMAIL: {
    send(message: {
      to: string;
      from: string;
      subject: string;
      text: string;
      replyTo: { email: string; name: string };
    }): Promise<{ messageId: string }>;
  };
}

interface ContactPayload {
  name?: unknown;
  email?: unknown;
  subject?: unknown;
  message?: unknown;
  website?: unknown;
  turnstileToken?: unknown;
}

interface TurnstileResult {
  success: boolean;
  hostname?: string;
  action?: string;
  ["error-codes"]?: string[];
}

const ALLOWED_ORIGINS = new Set([
  "https://dhunganapradip.com.np",
  "https://www.dhunganapradip.com.np"
]);
const MAX_BODY_BYTES = 8192;
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 10 * 60 * 1000;
const attempts = new Map<string, { count: number; expiresAt: number }>();

function json(body: Record<string, unknown>, status: number, origin?: string): Response {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Vary": "Origin"
  });
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type");
    headers.set("Access-Control-Max-Age", "600");
  }
  return new Response(JSON.stringify(body), { status, headers });
}

async function readLimitedBody(request: Request): Promise<string> {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    total += part.value.byteLength;
    if (total > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new RangeError("body-too-large");
    }
    chunks.push(part.value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  for (const [key, entry] of attempts) {
    if (entry.expiresAt <= now) attempts.delete(key);
  }
  if (!ip) return true;
  if (attempts.size > 3000 && !attempts.has(ip)) return true;
  const current = attempts.get(ip);
  if (!current || current.expiresAt <= now) {
    attempts.set(ip, { count: 1, expiresAt: now + WINDOW_MS });
    return false;
  }
  if (current.count >= MAX_ATTEMPTS) return true;
  current.count += 1;
  return false;
}

function validEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\u0000/g, "").trim().slice(0, max);
}

async function verifyTurnstile(token: string, ip: string, env: Env): Promise<boolean> {
  const form = new URLSearchParams({
    secret: env.TURNSTILE_SECRET_KEY,
    response: token
  });
  if (ip) form.set("remoteip", ip);
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
    signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) return false;
  const result = await response.json() as TurnstileResult;
  const acceptedHosts = new Set([env.EXPECTED_HOSTNAME, "www." + env.EXPECTED_HOSTNAME]);
  return result.success === true
    && acceptedHosts.has(result.hostname ?? "")
    && result.action === "contact";
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") ?? "";

    if (url.pathname === "/healthz" && request.method === "GET") {
      return json({ ok: true }, 200);
    }
    if (url.pathname !== "/api/contact") {
      return json({ error: "Not found." }, 404, origin);
    }
    if (!ALLOWED_ORIGINS.has(origin)) {
      return json({ error: "Origin not allowed." }, 403);
    }
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "600",
          "Vary": "Origin"
        }
      });
    }
    if (request.method !== "POST") {
      return json({ error: "Method not allowed." }, 405, origin);
    }
    if (!request.headers.get("Content-Type")?.toLowerCase().includes("application/json")) {
      return json({ error: "Content-Type must be application/json." }, 415, origin);
    }
    const declaredLength = Number(request.headers.get("Content-Length") ?? "0");
    if (declaredLength > MAX_BODY_BYTES) {
      return json({ error: "Message is too large." }, 413, origin);
    }

    let payload: ContactPayload;
    try {
      const body = await readLimitedBody(request);
      const parsed: unknown = JSON.parse(body);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return json({ error: "Invalid request body." }, 400, origin);
      }
      payload = parsed as ContactPayload;
    } catch (error) {
      if (error instanceof RangeError) {
        return json({ error: "Message is too large." }, 413, origin);
      }
      return json({ error: "Invalid request body." }, 400, origin);
    }

    const name = cleanText(payload.name, 100);
    const email = cleanText(payload.email, 254);
    const subject = cleanText(payload.subject, 120).replace(/[\r\n]/g, " ");
    const message = cleanText(payload.message, 4000);
    const honeypot = cleanText(payload.website, 200);
    const token = cleanText(payload.turnstileToken, 2048);

    // Quietly accept honeypot submissions without forwarding them.
    if (honeypot) return json({ ok: true }, 200, origin);
    if (name.length < 2 || !validEmail(email) || subject.length < 3 || message.length < 20 || !token) {
      return json({ error: "Check the fields and complete the verification." }, 400, origin);
    }

    const ip = request.headers.get("CF-Connecting-IP") ?? "";
    if (isRateLimited(ip)) {
      return json({ error: "Too many attempts. Please wait before trying again." }, 429, origin);
    }

    try {
      if (!await verifyTurnstile(token, ip, env)) {
        return json({ error: "Verification failed or expired. Please complete the check again." }, 400, origin);
      }
    } catch {
      return json({ error: "Verification is temporarily unavailable. Please use the direct email link." }, 503, origin);
    }

    const text = [
      "New message from the portfolio contact form",
      "",
      "Name: " + name,
      "Email: " + email,
      "Subject: " + subject,
      "",
      "Message:",
      message
    ].join("\n");

    try {
      await env.EMAIL.send({
        to: env.CONTACT_TO,
        from: env.CONTACT_FROM,
        replyTo: { email, name },
        subject: "Portfolio contact: " + subject,
        text
      });
    } catch {
      return json({ error: "Email delivery is temporarily unavailable. Please use the direct email link." }, 502, origin);
    }

    return json({ ok: true }, 200, origin);
  }
};