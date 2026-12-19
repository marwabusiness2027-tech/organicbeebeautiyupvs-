import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Loading, ErrorBox } from '../components/States';
import { money } from '../lib/format';

export default function Dashboard() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    (async () => {
      const [o, p, s] = await Promise.all([
        supabase.from('orders').select('status,total'),
        supabase.from('products').select('id,name_ar,is_active,inventory(quantity,low_stock_threshold)').eq('is_active', true),
        supabase.from('site_settings').select('key,value').eq('key', 'whatsapp_number'),
      ]);
      const e = o.error || p.error || s.error;
      if (e) return setErr(e.message);
      const inv = (x) => (Array.isArray(x.inventory) ? x.inventory[0] : x.inventory);
      setD({
        newOrders: o.data.filter((x) => x.status === 'new').length,
        orders: o.data.length,
        revenue: o.data.filter((x) => x.status !== 'cancelled').reduce((a, x) => a + Number(x.total), 0),
        low: p.data.filter((x) => { const i = inv(x); return i && i.quantity != null && i.quantity <= i.low_stock_threshold; }),
        noWa: !s.data[0]?.value,
      });
    })();
  }, []);
  if (err) return <ErrorBox message={err} />;
  if (!d) return <Loading />;
  const card = (t, v) => <div className="card p-5"><p className="text-sm text-wine/70">{t}</p><p className="text-2xl font-extrabold">{v}</p></div>;
  return (
    <div className="grid gap-6">
      <h1 className="text-2xl font-extrabold">نظرة عامة</h1>
      {d.noWa && <p className="rounded-xl bg-gold-100 p-3 text-sm">لم يتم ضبط رقم واتساب بعد، زر واتساب لن يظهر للعملاء. <Link className="underline" to="/admin/settings">اضبطيه من الإعدادات</Link></p>}
      <div className="grid gap-4 sm:grid-cols-3">{card('طلبات جديدة', d.newOrders)}{card('إجمالي الطلبات', d.orders)}{card('إجمالي المبيعات (بدون الملغي)', money(d.revenue))}</div>
      <section className="card p-5">
        <h2 className="mb-3 font-extrabold">تنبيهات انخفاض المخزون</h2>
        {d.low.length === 0 ? <p className="text-sm text-wine/70">لا توجد منتجات منخفضة المخزون.</p> : (
          <ul className="grid gap-1 text-sm">{d.low.map((p) => { const i = Array.isArray(p.inventory) ? p.inventory[0] : p.inventory; return <li key={p.id} className="flex justify-between"><span>{p.name_ar}</span><b className="text-red-700">المتبقي: {i.quantity}</b></li>; })}</ul>
        )}
      </section>
    </div>
  );
}
