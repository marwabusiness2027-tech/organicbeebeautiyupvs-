// بعد vite build: يولّد صفحة HTML ثابتة لكل مسار (الرئيسية والأقسام والمنتجات...) بعنوان ووصف وcanonical وبيانات منتج
// ومحتوى نصي أساسي، ليراها جوجل دون تشغيل الجافاسكربت. React يستبدل هذا المحتوى فور تحميل الصفحة.
// لا يفشل البناء إذا تعذر الاتصال بـ Supabase: يكتفي بصفحات الأقسام الثابتة.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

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
const DIST = e.PRERENDER_DIST || 'dist';
const site = (e.VITE_SITE_URL || '').replace(/\/$/, '');
const BRAND = 'Organic Bee Beauty';
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const abs = (u) => (!u ? '' : /^https?:/.test(u) ? u : site + u);

async function rest(path) {
  if (!e.VITE_SUPABASE_URL || !e.VITE_SUPABASE_ANON_KEY) return [];
  try {
    const r = await fetch(`${e.VITE_SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: e.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${e.VITE_SUPABASE_ANON_KEY}` } });
    return r.ok ? await r.json() : [];
  } catch { console.warn('prerender: تعذر الاتصال بـ Supabase'); return []; }
}

const now = Date.now();
const priceOf = (p) => {
  if (p.price == null) return null;
  const on = p.sale_price != null && (!p.sale_starts_at || now >= Date.parse(p.sale_starts_at)) && (!p.sale_ends_at || now <= Date.parse(p.sale_ends_at));
  return on ? Number(p.sale_price) : Number(p.price);
};

const template = readFileSync(join(DIST, 'index.html'), 'utf8');

function page({ path, title, description, image, jsonLd, body }) {
  const full = title ? `${title} | ${BRAND}` : `${BRAND} | العناية الطبيعية بالشعر والبشرة والجسم`;
  let h = template
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(full)}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(description)}" />`);
  const extra = [
    site && `<link rel="canonical" href="${esc(site + path)}" />`,
    `<meta property="og:title" content="${esc(full)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:type" content="${jsonLd ? 'product' : 'website'}" />`,
    `<meta property="og:locale" content="ar_EG" />`,
    image && `<meta property="og:image" content="${esc(abs(image))}" />`,
    jsonLd && `<script id="jsonld" type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>`,
  ].filter(Boolean).join('\n    ');
  h = h.replace('</head>', `    ${extra}\n  </head>`);
  h = h.replace('<div id="root"></div>', `<div id="root"><main id="seo-fallback" style="max-width:48rem;margin:0 auto;padding:2rem 1rem;font-family:Tajawal,sans-serif">${body}</main></div>`);
  const dir = path === '/' ? DIST : join(DIST, ...path.split('/').filter(Boolean));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), h);
}

const nav = `<nav><a href="${site}/">الرئيسية</a> · <a href="${site}/products">كل المنتجات</a> · <a href="${site}/category/hair">العناية بالشعر</a> · <a href="${site}/category/skin">العناية بالبشرة</a> · <a href="${site}/category/body">العناية بالجسم</a></nav>`;
const [cats, prods, settings] = await Promise.all([
  rest('categories?select=slug,name_ar,name_en&order=sort_order'),
  rest('products?select=slug,name_ar,name_en,short_desc,description,size,price,sale_price,sale_starts_at,sale_ends_at,images,in_stock,category_id&is_active=eq.true&order=sort_order'),
  rest('site_settings?select=key,value&key=in.(about_text,hero_description,policy_privacy,policy_returns)'),
]);
const S = Object.fromEntries(settings.map((s) => [s.key, s.value]));
const catById = {};
const catsDb = await rest('categories?select=id,slug,name_ar');
for (const c of catsDb) catById[c.id] = c;
const liP = (p) => { const pr = priceOf(p); return `<li><a href="${site}/product/${encodeURIComponent(p.slug)}">${esc(p.name_ar)}</a>${pr != null ? ` — ${pr} جنيه` : ''}</li>`; };

let count = 0;
const out = (o) => { page(o); count += 1; };

out({ path: '/', title: '', description: S.hero_description || 'متجر Organic Bee Beauty: منتجات العناية بالشعر والبشرة والجسم بالجنيه المصري.',
  body: `<h1>${BRAND}</h1><p>${esc(S.hero_description || 'عناية طبيعية بالشعر والبشرة والجسم.')}</p>${nav}<ul>${prods.map(liP).join('')}</ul>` });
out({ path: '/products', title: 'كل المنتجات', description: 'تسوقي كل منتجات Organic Bee Beauty للعناية بالشعر والبشرة والجسم.',
  body: `<h1>كل المنتجات</h1>${nav}<ul>${prods.map(liP).join('')}</ul>` });
for (const c of cats) {
  const list = prods.filter((p) => catById[p.category_id]?.slug === c.slug);
  out({ path: `/category/${c.slug}`, title: c.name_ar, description: `${c.name_ar} من ${BRAND}: ${list.slice(0, 4).map((p) => p.name_ar).join('، ')}.`,
    body: `<h1>${esc(c.name_ar)}</h1>${nav}<ul>${list.map(liP).join('')}</ul>` });
}
for (const p of prods) {
  const pr = priceOf(p);
  const desc = p.short_desc || `${p.name_ar}${p.size ? ' ' + p.size : ''} من ${BRAND}`;
  const cat = catById[p.category_id];
  const jsonLd = pr == null ? null : {
    '@context': 'https://schema.org', '@type': 'Product', name: p.name_ar, sku: p.slug, image: (p.images || []).map(abs),
    description: p.short_desc || p.description || p.name_ar, brand: { '@type': 'Brand', name: BRAND },
    offers: { '@type': 'Offer', priceCurrency: 'EGP', price: pr, availability: p.in_stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', url: site + `/product/${encodeURIComponent(p.slug)}` },
  };
  out({ path: `/product/${encodeURIComponent(p.slug)}`, title: p.name_ar, description: desc, image: p.images?.[0], jsonLd,
    body: `<h1>${esc(p.name_ar)}</h1>${p.images?.[0] ? `<img src="${esc(abs(p.images[0]))}" alt="${esc(p.name_ar)}" width="300" />` : ''}<p>${esc(desc)}</p>${p.size ? `<p>الحجم: ${esc(p.size)}</p>` : ''}${pr != null ? `<p>السعر: ${pr} جنيه مصري</p>` : ''}${cat ? `<p><a href="${site}/category/${cat.slug}">${esc(cat.name_ar)}</a></p>` : ''}${nav}` });
}
for (const [path, title, key] of [['/about', 'من نحن', 'about_text'], ['/privacy', 'سياسة الخصوصية', 'policy_privacy'], ['/returns', 'الاستبدال والاسترجاع', 'policy_returns'], ['/contact', 'اتصلي بنا', null], ['/track', 'تتبع الطلب', null]]) {
  const text = key ? (S[key] || '') : '';
  out({ path, title, description: text ? text.replace(/\s+/g, ' ').slice(0, 150) : `${title} - ${BRAND}`, body: `<h1>${title}</h1>${text ? `<p>${esc(text).replace(/\n+/g, '</p><p>')}</p>` : ''}${nav}` });
}
// تأكد أن robots.txt يشير لخريطة الموقع
console.log(`prerender: ${count} صفحة في ${DIST}`);
