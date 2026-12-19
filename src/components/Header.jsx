import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useCatalog } from '../context/CatalogContext';

const links = [
  ['/', 'الرئيسية', true], ['/category/hair', 'منتجات الشعر'], ['/category/skin', 'منتجات البشرة'],
  ['/category/body', 'منتجات الجسم'], ['/products', 'جميع المنتجات', true], ['/products?sale=1', 'العروض'],
  ['/about', 'من نحن'], ['/contact', 'اتصل بنا'],
];

export default function Header() {
  const { count } = useCart();
  const { settings } = useCatalog();
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [q, setQ] = useState('');
  const nav = useNavigate();

  const submit = (e) => {
    e.preventDefault();
    nav(`/products?q=${encodeURIComponent(q.trim())}`);
    setSearching(false); setOpen(false);
  };
  const cls = ({ isActive }) => `text-sm font-semibold transition hover:text-gold-600 ${isActive ? 'text-gold-600' : 'text-wine'}`;

  return (
    <header className="sticky top-0 z-40 bg-ivory/95 shadow-sm backdrop-blur">
      {settings.announcement && <div className="bg-wine px-4 py-1.5 text-center text-xs text-ivory">{settings.announcement}</div>}
      <div className="container-x flex h-16 items-center gap-4">
        <button className="lg:hidden" onClick={() => setOpen(!open)} aria-label="القائمة" aria-expanded={open}>
          {open ? <X /> : <Menu />}
        </button>
        <Link to="/" className="flex items-center gap-2 text-lg font-extrabold text-wine" dir="ltr">
          <span aria-hidden>🐝</span> Organic Bee <span className="text-gold-600">Beauty</span>
        </Link>
        <nav className="mx-auto hidden items-center gap-5 lg:flex" aria-label="التنقل الرئيسي">
          {links.map(([to, label, end]) => to.includes('?')
            ? <Link key={to} to={to} className="text-sm font-semibold text-wine hover:text-gold-600">{label}</Link>
            : <NavLink key={to} to={to} end={end} className={cls}>{label}</NavLink>)}
        </nav>
        <div className="ms-auto flex items-center gap-1 lg:ms-0">
          <button className="rounded-full p-2 hover:bg-cream" onClick={() => setSearching(!searching)} aria-label="بحث"><Search className="h-5 w-5" /></button>
          <Link to="/track" className="rounded-full p-2 hover:bg-cream" aria-label="متابعة الطلب"><User className="h-5 w-5" /></Link>
          <Link to="/cart" className="relative rounded-full p-2 hover:bg-cream" aria-label={`سلة التسوق (${count})`}>
            <ShoppingBag className="h-5 w-5" />
            {count > 0 && <span className="absolute -end-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[11px] font-bold">{count}</span>}
          </Link>
        </div>
      </div>
      {searching && (
        <form onSubmit={submit} className="container-x pb-3">
          <input autoFocus className="input" placeholder="ابحثي باسم المنتج…" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
      )}
      {open && (
        <nav className="container-x grid gap-3 border-t border-wine/10 py-4 lg:hidden" aria-label="القائمة">
          {links.map(([to, label, end]) => to.includes('?')
            ? <Link key={to} to={to} onClick={() => setOpen(false)} className="text-sm font-semibold">{label}</Link>
            : <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)} className={cls}>{label}</NavLink>)}
        </nav>
      )}
    </header>
  );
}
