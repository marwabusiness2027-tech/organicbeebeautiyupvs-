import { Link } from 'react-router-dom';
import ProductImage from '../ProductImage';
import { useCart } from '../../context/CartContext';
import { effectivePrice, money } from '../../lib/format';
import { timeOf } from '../../lib/chat';

function ProductMini({ product: p, admin }) {
  const { add } = useCart();
  const price = effectivePrice(p);
  const to = `/product/${encodeURIComponent(p.slug)}`;
  const canAdd = !admin && price != null && p.in_stock && !(p.variants?.length > 0);
  return (
    <div className="flex w-full items-center gap-3 rounded-2xl bg-white p-2 shadow-soft">
      <ProductImage src={p.images?.[0]} alt={p.name_ar} className="h-16 w-16 shrink-0 rounded-xl bg-ivory" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">{p.name_ar}</p>
        <p className="text-xs text-wine/70">{price == null ? 'السعر يضاف لاحقًا' : money(price)}</p>
        {!admin && (
          <div className="mt-1 flex gap-2">
            <Link to={to} className="text-xs font-bold text-gold-600 underline">التفاصيل</Link>
            {canAdd && <button type="button" className="text-xs font-bold text-wine underline" onClick={() => add(p, null, 1)}>أضيفي للسلة</button>}
          </div>
        )}
      </div>
    </div>
  );
}

function Bubble({ m, viewer, urls, products }) {
  if (m.sender_type === 'system') {
    return <p className="mx-auto my-1 max-w-[92%] rounded-full bg-cream px-3 py-1 text-center text-xs text-wine/80">{m.body}</p>;
  }
  const mine = viewer === 'customer' ? m.sender_type === 'customer' : m.sender_type === 'agent';
  const label = m.sender_type === 'customer' ? (viewer === 'customer' ? 'أنتِ' : 'العميل') : m.sender_type === 'ai' ? 'المساعد الذكي' : 'موظف خدمة العملاء';
  const cards = (m.product_ids || []).map((id) => products.find((p) => p.id === id)).filter(Boolean);
  return (
    <div className={`flex max-w-[88%] flex-col gap-1 ${mine ? 'items-start self-start' : 'items-end self-end'}`}>
      <span className="px-1 text-[11px] text-wine/60">{label} · {timeOf(m.created_at)}</span>
      <div className={`whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm leading-7 ${mine ? 'bg-wine text-ivory' : 'bg-white text-wine-900 shadow-soft'}`}>
        {(m.attachments || []).length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {m.attachments.map((a) => urls[a.path]
              ? <a key={a.path} href={urls[a.path]} target="_blank" rel="noopener noreferrer"><img src={urls[a.path]} alt="صورة مرفقة" className="h-24 w-24 rounded-xl bg-white object-contain" /></a>
              : <span key={a.path} className="grid h-24 w-24 place-items-center rounded-xl bg-cream text-[11px] text-wine/60">جاري التحميل</span>)}
          </div>
        )}
        {m.body}
      </div>
      {cards.length > 0 && <div className="grid w-64 max-w-full gap-2">{cards.map((p) => <ProductMini key={p.id} product={p} admin={viewer === 'admin'} />)}</div>}
    </div>
  );
}

export default function ChatMessages({ messages, viewer, urls, products }) {
  return messages.map((m) => <Bubble key={m.id} m={m} viewer={viewer} urls={urls} products={products} />);
}
