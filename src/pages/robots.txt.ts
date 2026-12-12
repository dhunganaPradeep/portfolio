export function GET() {
  return new Response("User-agent: *\nAllow: /\nSitemap: https://dhunganapradip.com.np/sitemap.xml\n", {
    headers: { "Content-Type": "text/plain; charset=utf-8" }
  });
}
