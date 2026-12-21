import { Link } from 'react-router-dom';
import { Droplets, Flower2, Gift, Sparkles } from 'lucide-react';
import Seo from '../components/Seo';
import ProductCard from '../components/ProductCard';
import ProductImage from '../components/ProductImage';
import InstagramIcon from '../components/InstagramIcon';
import FacebookIcon from '../components/FacebookIcon';
import { useCatalog } from '../context/CatalogContext';

const ICONS = { hair: Sparkles, skin: Flower2, body: Droplets, collections: Gift };
const EN = { hair: 'Hair Care', skin: 'Skin Care', body: 'Body Care', collections: 'Special Collections' };

export default function Home() {
  const { settings: s, categories, products } = useCatalog();
  const catName = Object.fromEntries(categories.map((c) => [c.id, c.name_ar]));
  const featured = products.filter((p) => p.is_featured);
  const top = (featured.length ? featured : [...products].sort((a, b) => b.sales_count - a.sales_count)).slice(0, 8);
  const hair = categories.find((c) => c.slug === 'hair');
  const collageImgs = (featured.length ? featured : products).filter((p) => p.images?.[0]).slice(0, 3);

  return (
    <>
      <Seo description={s.hero_description} />
      <section className="bg-gradient-to-bl from-cream via-ivory to-blush">
        {s.hero_image && (
          <div className="container-x pt-6">
            <img src={s.hero_image} alt="Organic Bee Beauty" width="2048" height="768" className="h-auto w-full rounded-3xl shadow-lg" />
          </div>
        )}
        <div className={`container-x grid items-center gap-8 ${s.hero_image ? 'justify-items-center py-10 text-center' : 'py-12 lg:grid-cols-2 lg:py-20'}`}>
          <div>
            <p className="mb-3 text-sm font-bold tracking-wide text-gold-600" dir="ltr">Natural • Elegant • Organic</p>
            <h1 className="mb-4 text-4xl font-extrabold leading-tight text-wine sm:text-5xl">{s.hero_title}</h1>
            <p className={`mb-7 max-w-xl leading-8 text-wine/80 ${s.hero_image ? 'mx-auto' : ''}`}>{s.hero_description}</p>
            <div className={`flex flex-wrap items-center gap-3 ${s.hero_image ? 'justify-center' : ''}`}>
              <Link to="/products" className="btn-gold px-8 py-3 text-base">{s.hero_button || 'تسوقي الآن'}</Link>
              {s.instagram_url && (
                <a href={s.instagram_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full border-2 border-wine px-6 py-3 text-base font-bold text-wine transition hover:bg-wine hover:text-ivory">
                  <InstagramIcon /> تابعينا على انستجرام
                </a>
              )}
              {s.facebook_url && (
                <a href={s.facebook_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full border-2 border-wine px-6 py-3 text-base font-bold text-wine transition hover:bg-wine hover:text-ivory">
                  <FacebookIcon /> تابعينا على فيسبوك
                </a>
              )}
            </div>
          </div>
          {!s.hero_image && (
            <div className="relative">
              <div className="grid grid-cols-3 gap-3">
                {collageImgs.map((p) => (
                  <Link key={p.id} to={`/product/${encodeURIComponent(p.slug)}`} className="card overflow-hidden bg-white p-2 first:mt-8 last:mt-8">
                    <ProductImage src={p.images[0]} alt={p.name_ar} className="aspect-[3/4] w-full" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="container-x py-14">
        <h2 className="section-title">تسوقي حسب القسم</h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {categories.map((c) => {
            const Icon = ICONS[c.slug] || Sparkles;
            return (
              <Link key={c.id} to={`/category/${c.slug}`} className="card group flex flex-col items-center gap-3 p-6 text-center transition hover:-translate-y-1 hover:bg-wine hover:text-ivory">
                <span className="grid h-14 w-14 place-items-center rounded-full bg-gold-100 text-wine transition group-hover:bg-gold"><Icon className="h-7 w-7" /></span>
                <span className="font-extrabold">{c.name_ar}</span>
                <span className="text-xs text-gold-600 group-hover:text-gold-100" dir="ltr">{c.name_en || EN[c.slug]}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="container-x pb-14">
        <h2 className="section-title">المنتجات الأكثر طلبًا</h2>
        {top.length === 0 ? <p className="text-sm text-wine/70">لا توجد منتجات معروضة حاليًا.</p> : (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {top.map((p) => <ProductCard key={p.id} product={p} categoryName={catName[p.category_id]} />)}
          </div>
        )}
        <div className="mt-8 text-center"><Link to="/products" className="btn-outline">عرض جميع المنتجات</Link></div>
      </section>

      {hair && (
        <section className="bg-cream/60 py-14">
          <div className="container-x grid items-center gap-8 lg:grid-cols-2">
            <ProductImage src="/images/products/14.webp" alt="مجموعة شامبوهات Organic Bee Beauty الثلاثة" className="mx-auto max-h-96 w-full rounded-3xl bg-white p-4" />
            <div>
              <h2 className="section-title">مجموعة منتجات الشعر</h2>
              <p className="mb-6 leading-8 text-wine/80">شامبو الأرجان والعسل، شامبو الشيا والعسل، وشامبو ضد القشرة. اختاري الأنسب لشعرك وأكملي الروتين بالبلسم وماسك الشعر.</p>
              <Link to="/category/hair" className="btn-primary">تسوقي منتجات الشعر</Link>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
