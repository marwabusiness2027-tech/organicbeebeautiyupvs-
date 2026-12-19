import { useEffect } from 'react';
import { SITE_URL } from '../lib/format';

function setMeta(name, content, attr = 'name') {
  let el = document.head.querySelector(`meta[${attr}="${name}"]`);
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, name); document.head.appendChild(el); }
  el.setAttribute('content', content || '');
}

export default function Seo({ title, description, image, jsonLd, noindex }) {
  useEffect(() => {
    const full = title ? `${title} | Organic Bee Beauty` : 'Organic Bee Beauty | العناية الطبيعية بالشعر والبشرة والجسم';
    document.title = full;
    if (description) { setMeta('description', description); setMeta('og:description', description, 'property'); }
    setMeta('og:title', full, 'property');
    setMeta('og:type', jsonLd ? 'product' : 'website', 'property');
    if (image) setMeta('og:image', image, 'property');
    setMeta('robots', noindex ? 'noindex,nofollow' : 'index,follow');
    let link = document.head.querySelector('link[rel="canonical"]');
    if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.appendChild(link); }
    link.href = SITE_URL + window.location.pathname;
    let s = document.getElementById('jsonld');
    if (jsonLd) {
      if (!s) { s = document.createElement('script'); s.id = 'jsonld'; s.type = 'application/ld+json'; document.head.appendChild(s); }
      s.textContent = JSON.stringify(jsonLd);
    } else if (s) s.remove();
    return () => { document.getElementById('jsonld')?.remove(); };
  }, [title, description, image, jsonLd, noindex]);
  return null;
}
