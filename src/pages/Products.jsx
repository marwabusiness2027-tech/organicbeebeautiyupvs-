import { useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import Seo from '../components/Seo';
import ProductCard from '../components/ProductCard';
import ProductImage from '../components/ProductImage';
import { Empty } from '../components/States';
import { useCatalog } from '../context/CatalogContext';
import { effectivePrice, isOnSale } from '../lib/format';

const BANNERS = {
  hair: { src: '/images/products/14.webp', alt: 'مجموعة الشامبوهات الثلاثة', text: 'مجموعة الشامبوهات الثلاثة: الأرجان والعسل، الشيا والعسل، وضد القشرة.' },
  skin: { src: '/images/products/15.webp', alt: 'مجموعة السيرومات الثلاثة', text: 'مجموعة السيرومات الثلاثة: الهيالورونيك والريتينول والنياسيناميد.' },
};

const SORTS = {
  default: 'الترتيب الافتراضي', newest: 'الأحدث', best: 'الأكثر مبيعًا',
  'price-asc': 'السعر: من الأقل للأعلى', 'price-desc': 'السعر: من الأعلى للأقل',
};

export default function Products() {
  const { slug } = useParams();
  const [sp, setSp] = useSearchParams();
  const { products, categories } = useCatalog();
  const q = sp.get('q') || '';
  const sort = sp.get('sort') || 'default';
  const onlyNew = sp.get('new') === '1';
  const onlySale = sp.get('sale') === '1';
  const cat = slug ? categories.find((c) => c.slug === slug) : null;
  const catName = Object.fromEntries(categories.map((c) => [c.id, c.name_ar]));

  const set = (k, v) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }); };

  const list = useMemo(() => {
    let l = products.filter((p) => (!cat || p.category_id === cat.id)
      && (!q || `${p.name_ar} ${p.name_en || ''}`.toLowerCase().includes(q.toLowerCase()))
      && (!onlyNew || p.is_new) && (!onlySale || isOnSale(p)));
    const price = (p) => effectivePrice(p) ?? Infinity;
    if (sort === 'price-asc') l = [...l].sort((a, b) => price(a) - price(b));
    if (sort === 'price-desc') l = [...l].sort((a, b) => (effectivePrice(b) ?? -1) - (effectivePrice(a) ?? -1));
    if (sort === 'best') l = [...l].sort((a, b) => b.sales_count - a.sales_count);
    if (sort === 'newest') l = [...l].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    return l;
  }, [products, cat, q, sort, onlyNew, onlySale]);

  if (slug && !cat) return <Empty title="القسم غير موجود"><Link to="/products" className="underline">عرض جميع المنتجات</Link></Empty>;
  const title = cat ? cat.name_ar : onlySale ? 'العروض' : 'جميع المنتجات';

  return (
    <div className="container-x py-10">
      <Seo title={title} description={`تسوقي ${title} من Organic Bee Beauty بالجنيه المصري.`} />
      <h1 className="section-title">{title}</h1>
      {BANNERS[cat?.slug] && (
        <div className="card mb-6 flex flex-col items-center gap-4 p-4 sm:flex-row">
          <ProductImage src={BANNERS[cat.slug].src} alt={BANNERS[cat.slug].alt} className="h-44 w-full sm:w-64" />
          <p className="text-sm leading-7">{BANNERS[cat.slug].text}</p>
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-wine/50" />
          <input className="input ps-9" placeholder="ابحثي باسم المنتج" value={q} onChange={(e) => set('q', e.target.value)} aria-label="بحث" />
        </div>
        <select className="input w-auto" value={sort} onChange={(e) => set('sort', e.target.value === 'default' ? '' : e.target.value)} aria-label="الترتيب">
          {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyNew} onChange={(e) => set('new', e.target.checked ? '1' : '')} /> المنتجات الجديدة</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlySale} onChange={(e) => set('sale', e.target.checked ? '1' : '')} /> العروض فقط</label>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        <Link to="/products" className={`rounded-full px-4 py-1.5 text-sm font-semibold ${!cat ? 'bg-wine text-ivory' : 'bg-cream'}`}>الكل</Link>
        {categories.map((c) => (
          <Link key={c.id} to={`/category/${c.slug}`} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${cat?.id === c.id ? 'bg-wine text-ivory' : 'bg-cream'}`}>{c.name_ar}</Link>
        ))}
      </div>

      {list.length === 0 ? (
        <Empty title={cat?.slug === 'collections' && !q ? 'المجموعات قريبًا' : 'لا توجد منتجات مطابقة'}>
          {cat?.slug === 'collections' && !q ? 'سنضيف مجموعات العناية هنا قريبًا.' : 'جرّبي تغيير البحث أو الفلاتر.'}
        </Empty>
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {list.map((p) => <ProductCard key={p.id} product={p} categoryName={catName[p.category_id]} />)}
        </div>
      )}
    </div>
  );
}
