import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, Minus, Plus, X, ZoomIn } from 'lucide-react';
import Seo from '../components/Seo';
import ProductCard from '../components/ProductCard';
import ProductImage from '../components/ProductImage';
import { Empty } from '../components/States';
import { useCatalog } from '../context/CatalogContext';
import { useCart } from '../context/CartContext';
import { absUrl, effectivePrice, isOnSale, money } from '../lib/format';

function Lightbox({ src, alt, onClose }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/80 p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label="تكبير الصورة">
      <button className="absolute end-4 top-4 rounded-full bg-white p-2" onClick={onClose} aria-label="إغلاق"><X /></button>
      <img src={src} alt={alt} className="max-h-full max-w-full rounded-xl bg-white object-contain" onClick={(e) => e.stopPropagation()} />
    </div>
  );
}

export default function ProductDetail() {
  const { slug } = useParams();
  const { products, categories } = useCatalog();
  const { add } = useCart();
  const nav = useNavigate();
  const p = products.find((x) => x.slug === slug);
  const [idx, setIdx] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [variant, setVariant] = useState('');
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => { setIdx(0); setVariant(''); setQty(1); setAdded(false); setErr(''); }, [slug]);
  const related = useMemo(() => (p ? products.filter((x) => x.category_id === p.category_id && x.id !== p.id).slice(0, 4) : []), [products, p]);

  if (!p) return <Empty title="المنتج غير موجود أو غير متاح"><Link to="/products" className="underline">العودة لجميع المنتجات</Link></Empty>;

  const price = effectivePrice(p);
  const cat = categories.find((c) => c.id === p.category_id);
  const imgs = p.images?.length ? p.images : [null];
  const hasVariants = p.variants?.length > 0;
  const canBuy = price != null && p.in_stock;

  const submit = (goCart) => {
    if (hasVariants && !variant) { setErr('يرجى اختيار النوع أولًا'); return; }
    setErr(''); add(p, hasVariants ? variant : null, qty); setAdded(true);
    if (goCart) nav('/cart'); else setTimeout(() => setAdded(false), 2000);
  };

  const jsonLd = price == null ? null : {
    '@context': 'https://schema.org', '@type': 'Product', name: p.name_ar, sku: p.slug,
    image: (p.images || []).map(absUrl), description: p.short_desc || p.description || p.name_ar, brand: { '@type': 'Brand', name: 'Organic Bee Beauty' },
    offers: { '@type': 'Offer', priceCurrency: 'EGP', price, availability: p.in_stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', url: window.location.href },
  };

  return (
    <div className="container-x py-10">
      <Seo title={p.name_ar} description={p.short_desc || `${p.name_ar} من Organic Bee Beauty`} image={absUrl(p.images?.[0])} jsonLd={jsonLd} />
      <nav className="mb-6 text-sm text-wine/70" aria-label="مسار التصفح">
        <Link to="/">الرئيسية</Link> / {cat && <><Link to={`/category/${cat.slug}`}>{cat.name_ar}</Link> / </>}<span className="text-wine">{p.name_ar}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-2">
        <div>
          <div className="card relative overflow-hidden bg-white">
            <ProductImage src={imgs[idx]} alt={p.name_ar} className="aspect-square w-full cursor-zoom-in p-4" onClick={() => imgs[idx] && setZoom(true)} />
            {imgs[idx] && <button onClick={() => setZoom(true)} className="absolute end-3 top-3 rounded-full bg-white/90 p-2 shadow" aria-label="تكبير الصورة"><ZoomIn className="h-5 w-5" /></button>}
          </div>
          {imgs.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto">
              {imgs.map((im, i) => (
                <button key={i} onClick={() => setIdx(i)} className={`h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 bg-white ${i === idx ? 'border-gold' : 'border-transparent'}`} aria-label={`صورة ${i + 1}`}>
                  <ProductImage src={im} alt="" className="h-full w-full p-1" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          {p.name_en && <p className="mb-1 text-sm text-gold-600" dir="ltr">{p.name_en}</p>}
          <h1 className="mb-3 text-3xl font-extrabold">{p.name_ar}</h1>
          <div className="mb-4 flex items-baseline gap-3">
            {price == null ? <span className="text-lg text-wine/70">السعر يضاف لاحقًا</span> : (
              <>
                <span className="text-3xl font-extrabold text-wine">{money(price)}</span>
                {isOnSale(p) && <span className="text-wine/50 line-through">{money(p.price)}</span>}
              </>
            )}
          </div>
          {p.size && <p className="mb-2 text-sm"><b>الحجم / الوزن:</b> {p.size}</p>}
          {p.short_desc && <p className="mb-4 leading-8">{p.short_desc}</p>}

          {hasVariants && (
            <fieldset className="mb-4">
              <legend className="label">اختاري النوع</legend>
              <div className="flex flex-wrap gap-2">
                {p.variants.map((v) => (
                  <button key={v} type="button" onClick={() => { setVariant(v); setErr(''); }} aria-pressed={variant === v}
                    className={`rounded-full border px-5 py-2 text-sm font-semibold ${variant === v ? 'border-wine bg-wine text-ivory' : 'border-wine/30'}`}>{v}</button>
                ))}
              </div>
            </fieldset>
          )}
          {err && <p className="mb-3 text-sm text-red-700" role="alert">{err}</p>}

          {canBuy ? (
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center rounded-full border border-wine/30">
                <button className="p-3" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="تقليل الكمية"><Minus className="h-4 w-4" /></button>
                <span className="w-8 text-center font-bold" aria-live="polite">{qty}</span>
                <button className="p-3" onClick={() => setQty(Math.min(99, qty + 1))} aria-label="زيادة الكمية"><Plus className="h-4 w-4" /></button>
              </div>
              <button className="btn-primary px-8" onClick={() => submit(false)}>{added ? <><Check className="h-4 w-4" /> تمت الإضافة</> : 'أضيفي إلى السلة'}</button>
              <button className="btn-gold" onClick={() => submit(true)}>اشتري الآن</button>
            </div>
          ) : <p className="rounded-xl bg-cream p-4 text-sm">{price == null ? 'سيتوفر الشراء فور إضافة السعر.' : 'هذا المنتج غير متوفر حاليًا.'}</p>}

          <div className="mt-8 grid gap-5 border-t border-wine/10 pt-6">
            {p.description && <section><h2 className="mb-1 font-extrabold">الوصف</h2><p className="whitespace-pre-line text-sm leading-7">{p.description}</p></section>}
            {p.ingredients && <section><h2 className="mb-1 font-extrabold">المكونات</h2><p className="whitespace-pre-line text-sm leading-7">{p.ingredients}</p></section>}
            {p.usage && <section><h2 className="mb-1 font-extrabold">طريقة الاستخدام</h2><p className="whitespace-pre-line text-sm leading-7">{p.usage}</p></section>}
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="section-title">منتجات مشابهة</h2>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{related.map((r) => <ProductCard key={r.id} product={r} />)}</div>
        </section>
      )}
      {zoom && imgs[idx] && <Lightbox src={imgs[idx]} alt={p.name_ar} onClose={() => setZoom(false)} />}
    </div>
  );
}
