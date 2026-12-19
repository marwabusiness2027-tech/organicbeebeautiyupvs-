import { useState } from 'react';
import { Check } from 'lucide-react';
import Seo from '../components/Seo';
import { supabase } from '../lib/supabase';
import { STATUS, STATUS_FLOW, fmtDate, money } from '../lib/format';

export default function Track() {
  const [no, setNo] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [order, setOrder] = useState(null);

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setOrder(null); setBusy(true);
    const { data, error } = await supabase.rpc('track_order', { p_order_number: no, p_phone: phone });
    setBusy(false);
    if (error) return setErr('حدث خطأ، حاولي مرة أخرى');
    if (!data) return setErr('لم نجد طلبًا بهذه البيانات. تأكدي من رقم الطلب ورقم الهاتف.');
    setOrder(data);
  };
  const step = order ? STATUS_FLOW.indexOf(order.status) : -1;

  return (
    <div className="container-x max-w-2xl py-10">
      <Seo title="متابعة الطلب" noindex />
      <h1 className="section-title">متابعة الطلب</h1>
      <form onSubmit={submit} className="card grid gap-4 p-6 sm:grid-cols-2">
        <div><label className="label" htmlFor="no">رقم الطلب</label><input id="no" className="input" dir="ltr" placeholder="OBB-001001" value={no} onChange={(e) => setNo(e.target.value)} required /></div>
        <div><label className="label" htmlFor="ph">رقم الهاتف المستخدم في الطلب</label><input id="ph" className="input" dir="ltr" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required /></div>
        <button className="btn-primary sm:col-span-2" disabled={busy}>{busy ? 'جاري البحث…' : 'تتبع الطلب'}</button>
      </form>
      {err && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{err}</p>}
      {order && (
        <div className="card mt-6 p-6">
          <p className="mb-1 font-extrabold">طلب <span dir="ltr">{order.order_number}</span></p>
          <p className="mb-5 text-sm text-wine/70">{fmtDate(order.created_at)}</p>
          {order.status === 'cancelled' ? <p className="mb-5 rounded-xl bg-red-50 p-3 text-red-800">هذا الطلب ملغي.</p> : (
            <ol className="mb-6 grid grid-cols-4 gap-2 text-center text-xs">
              {STATUS_FLOW.map((s, i) => (
                <li key={s} className="grid justify-items-center gap-1">
                  <span className={`grid h-9 w-9 place-items-center rounded-full ${i <= step ? 'bg-wine text-ivory' : 'bg-cream'}`}>{i <= step ? <Check className="h-4 w-4" /> : i + 1}</span>
                  <span className={i === step ? 'font-bold' : ''}>{STATUS[s]}</span>
                </li>
              ))}
            </ol>
          )}
          <ul className="grid gap-1 border-t border-wine/10 pt-4 text-sm">
            {order.items.map((i, k) => <li key={k} className="flex justify-between"><span>{i.name}{i.variant ? ` (${i.variant})` : ''} × {i.qty}</span><span>{money(i.unit_price * i.qty)}</span></li>)}
          </ul>
          <p className="mt-3 flex justify-between border-t border-wine/10 pt-3 font-extrabold"><span>الإجمالي</span><span>{money(order.total)}</span></p>
        </div>
      )}
    </div>
  );
}
