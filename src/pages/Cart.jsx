import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Minus, Plus, Trash2 } from 'lucide-react';
import Seo from '../components/Seo';
import ProductImage from '../components/ProductImage';
import { Empty } from '../components/States';
import { useCart } from '../context/CartContext';
import { money } from '../lib/format';

export function Summary({ withCoupon = true }) {
  const { subtotal, discount, shipping, shippingNote, total, coupon, applyCoupon, clearCoupon } = useCart();
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const apply = async () => {
    if (!code.trim()) return;
    setBusy(true); setMsg('');
    try { await applyCoupon(code); setCode(''); } catch (e) { setMsg(e.message); } finally { setBusy(false); }
  };

  return (
    <aside className="card h-fit p-5">
      <h2 className="mb-4 text-lg font-extrabold">ملخص الطلب</h2>
      {withCoupon && (
        <div className="mb-4">
          {coupon ? (
            <p className="flex items-center justify-between rounded-xl bg-gold-100 px-3 py-2 text-sm">
              <span>كود الخصم <b dir="ltr">{coupon.code}</b> مُطبّق</span>
              <button className="underline" onClick={clearCoupon}>إزالة</button>
            </p>
          ) : (
            <>
              <div className="flex gap-2">
                <input className="input" dir="ltr" placeholder="كود الخصم" value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && apply()} aria-label="كود الخصم" />
                <button className="btn-outline" onClick={apply} disabled={busy}>تطبيق</button>
              </div>
              {msg && <p className="mt-1 text-xs text-red-700" role="alert">{msg}</p>}
            </>
          )}
        </div>
      )}
      <dl className="grid gap-2 text-sm">
        <div className="flex justify-between"><dt>المجموع الفرعي</dt><dd>{money(subtotal)}</dd></div>
        {discount > 0 && <div className="flex justify-between text-green-700"><dt>الخصم</dt><dd>- {money(discount)}</dd></div>}
        <div className="flex justify-between"><dt>الشحن</dt><dd>{shipping == null ? shippingNote : shipping === 0 ? 'مجاني' : money(shipping)}</dd></div>
        <div className="mt-2 flex justify-between border-t border-wine/10 pt-3 text-lg font-extrabold"><dt>الإجمالي</dt><dd>{money(total)}</dd></div>
      </dl>
    </aside>
  );
}

export default function Cart() {
  const { lines, setQty, remove } = useCart();
  return (
    <div className="container-x py-10">
      <Seo title="سلة التسوق" noindex />
      <h1 className="section-title">سلة التسوق</h1>
      {lines.length === 0 ? (
        <Empty title="سلتك فارغة"><Link to="/products" className="btn-primary mt-2">ابدئي التسوق</Link></Empty>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
          <ul className="grid gap-3">
            {lines.map((l) => (
              <li key={l.key} className="card flex gap-4 p-3">
                <Link to={`/product/${encodeURIComponent(l.product.slug)}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-ivory">
                  <ProductImage src={l.product.images?.[0]} alt={l.product.name_ar} className="h-full w-full p-1" />
                </Link>
                <div className="flex flex-1 flex-col gap-2">
                  <div className="flex justify-between gap-2">
                    <div>
                      <p className="font-bold">{l.product.name_ar}</p>
                      {l.variant && <p className="text-xs text-wine/70">النوع: {l.variant}</p>}
                      <p className="text-sm text-wine/70">{money(l.price)}</p>
                    </div>
                    <button onClick={() => remove(l.key)} className="h-fit rounded-full p-2 text-red-700 hover:bg-red-50" aria-label={`حذف ${l.product.name_ar}`}><Trash2 className="h-4 w-4" /></button>
                  </div>
                  <div className="mt-auto flex items-center justify-between">
                    <div className="flex items-center rounded-full border border-wine/30">
                      <button className="p-2" onClick={() => setQty(l.key, l.qty - 1)} aria-label="تقليل"><Minus className="h-4 w-4" /></button>
                      <span className="w-8 text-center font-bold">{l.qty}</span>
                      <button className="p-2" onClick={() => setQty(l.key, l.qty + 1)} aria-label="زيادة"><Plus className="h-4 w-4" /></button>
                    </div>
                    <span className="font-extrabold">{money(l.total)}</span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <div className="grid h-fit gap-3">
            <Summary />
            <Link to="/checkout" className="btn-gold py-3 text-base">إتمام الطلب</Link>
          </div>
        </div>
      )}
    </div>
  );
}
