const pages = [
  "/", "/about/", "/work/", "/writing/", "/contact/",
  "/writing/computer-science-without-a-computer-lab/",
  "/writing/nepal-computer-science-curriculum/",
  "/writing/assessing-programming-fairly/",
  "/writing/debugging-api-integrations/",
  "/writing/api-contracts-are-product-design/"
];
export function GET() {
  const urls = pages.map((path) => `  <url><loc>https://dhunganapradip.com.np${path}</loc></url>`).join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
