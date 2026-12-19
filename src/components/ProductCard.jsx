import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import ProductImage from './ProductImage';
import { useCart } from '../context/CartContext';
import { effectivePrice, isOnSale, money } from '../lib/format';

export default function ProductCard({ product: p, categoryName }) {
  const { add } = useCart();
  const nav = useNavigate();
  const price = effectivePrice(p);
  const hasVariants = p.variants?.length > 0;
  const to = `/product/${encodeURIComponent(p.slug)}`;

  let action;
  if (price == null) action = <button className="btn-outline flex-1" disabled>السعر قريبًا</button>;
  else if (!p.in_stock) action = <button className="btn-outline flex-1" disabled>غير متوفر</button>;
  else if (hasVariants) action = <button className="btn-primary flex-1" onClick={() => nav(to)}>اختاري النوع</button>;
  else action = <button className="btn-primary flex-1" onClick={() => add(p, null, 1)}><ShoppingBag className="h-4 w-4" /> أضيفي للسلة</button>;

  return (
    <article className="card group flex flex-col overflow-hidden transition hover:-translate-y-1 hover:shadow-lg">
      <Link to={to} className="relative block bg-ivory" aria-label={p.name_ar}>
        <ProductImage src={p.images?.[0]} alt={p.name_ar} className="aspect-square w-full p-3 transition duration-300 group-hover:scale-105" />
        {isOnSale(p) && <span className="absolute start-3 top-3 rounded-full bg-gold px-2.5 py-0.5 text-xs font-bold">خصم</span>}
        {p.is_new && <span className="absolute end-3 top-3 rounded-full bg-wine px-2.5 py-0.5 text-xs font-bold text-ivory">جديد</span>}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        {categoryName && <span className="text-xs text-gold-600">{categoryName}</span>}
        <h3 className="font-bold leading-snug"><Link to={to}>{p.name_ar}</Link></h3>
        {p.short_desc && <p className="line-clamp-2 text-xs leading-6 text-wine/70">{p.short_desc}</p>}
        <div className="mt-auto flex items-baseline gap-2 pt-1">
          {price == null ? <span className="text-sm text-wine/60">السعر يضاف لاحقًا</span> : (
            <>
              <span className="text-lg font-extrabold text-wine">{money(price)}</span>
              {isOnSale(p) && <span className="text-xs text-wine/50 line-through">{money(p.price)}</span>}
            </>
          )}
        </div>
        <div className="flex gap-2 pt-1">
          {action}
          <Link to={to} className="btn-outline px-4">التفاصيل</Link>
        </div>
      </div>
    </article>
  );
}
