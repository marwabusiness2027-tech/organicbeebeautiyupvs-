// يولّد public/sitemap.xml. لا يفشل البناء إذا تعذر الاتصال بـ Supabase (يكتفي بالصفحات الثابتة).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

function env() {
  const out = { ...process.env };
  for (const f of ['.env.local', '.env']) {
    if (!existsSync(f)) continue;
    for (const line of readFileSync(f, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && out[m[1]] === undefined) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
  return out;
}
const e = env();
const site = (e.VITE_SITE_URL || '').replace(/\/$/, '');
const pages = ['/', '/products', '/category/hair', '/category/skin', '/category/body', '/category/collections', '/about', '/contact', '/privacy', '/returns', '/track'];
let slugs = [];
try {
  if (e.VITE_SUPABASE_URL && e.VITE_SUPABASE_ANON_KEY) {
    const res = await fetch(`${e.VITE_SUPABASE_URL}/rest/v1/products?select=slug&is_active=eq.true`, {
      headers: { apikey: e.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${e.VITE_SUPABASE_ANON_KEY}` },
    });
    if (res.ok) slugs = (await res.json()).map((p) => p.slug);
  }
} catch { console.warn('sitemap: تعذر جلب المنتجات، سيتم توليد الصفحات الثابتة فقط'); }
if (!site) console.warn('sitemap: عيّني VITE_SITE_URL للحصول على روابط مطلقة صحيحة');
const urls = [...pages, ...slugs.map((s) => `/product/${encodeURIComponent(s)}`)];
const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${site}${u}</loc></url>`).join('\n')}\n</urlset>\n`;
writeFileSync('public/sitemap.xml', xml);
if (site) writeFileSync('public/robots.txt', readFileSync('public/robots.txt', 'utf8').replace(/Sitemap: .*/, `Sitemap: ${site}/sitemap.xml`));
console.log(`sitemap: ${urls.length} رابط`);
