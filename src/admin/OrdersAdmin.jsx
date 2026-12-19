import { useCallback, useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { ErrorBox, Loading } from '../components/States';
import { STATUS, fmtDate, money, waLink } from '../lib/format';
import { Modal, Notice } from './ui';

const COLORS = { new: 'bg-blue-100', processing: 'bg-yellow-100', shipped: 'bg-purple-100', delivered: 'bg-green-100', cancelled: 'bg-red-100' };

export default function OrdersAdmin() {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }).limit(300);
    if (error) return setErr(error.message);
    setRows(data);
    setOpen((o) => (o ? data.find((x) => x.id === o.id) || null : null));
  }, []);
  useEffect(() => { load(); }, [load]);

  const changeStatus = async (o, s) => {
    setMsg('');
    if (s === 'cancelled' && !window.confirm('إلغاء الطلب سيُرجع الكميات للمخزون ولا يمكن التراجع. متابعة؟')) return;
    const { error } = await supabase.from('orders').update({ status: s }).eq('id', o.id);
    if (error) setMsg(error.message); else load();
  };

  if (err) return <ErrorBox message={err} onRetry={() => { setErr(''); load(); }} />;
  if (!rows) return <Loading />;
  const list = rows.filter((o) => (!status || o.status === status) && (!q || o.order_number.toLowerCase().includes(q.toLowerCase()) || o.phone.includes(q) || o.customer_name.includes(q)));

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="me-auto text-2xl font-extrabold">الطلبات</h1>
        <input className="input w-56" placeholder="رقم الطلب / الهاتف / الاسم" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">كل الحالات</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <Notice>{msg}</Notice>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-cream"><tr>{['الطلب', 'العميل', 'الإجمالي', 'الحالة', 'التاريخ'].map((h) => <th key={h} className="p-3 text-start">{h}</th>)}</tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-wine/60">لا توجد طلبات</td></tr>}
            {list.map((o) => (
              <tr key={o.id} className="cursor-pointer border-t border-wine/10 hover:bg-cream/50" onClick={() => setOpen(o)}>
                <td className="p-3 font-bold" dir="ltr">{o.order_number}</td><td className="p-3">{o.customer_name}<span className="block text-xs text-wine/60" dir="ltr">{o.phone}</span></td>
                <td className="p-3">{money(o.total)}</td><td className="p-3"><span className={`rounded-full px-3 py-1 text-xs font-bold ${COLORS[o.status]}`}>{STATUS[o.status]}</span></td><td className="p-3">{fmtDate(o.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && (
        <Modal title={`طلب ${open.order_number}`} onClose={() => setOpen(null)}>
          <div className="grid gap-4 text-sm">
            <div className="grid gap-1">
              <p><b>العميل:</b> {open.customer_name} — <span dir="ltr">{open.phone}</span></p>
              <p><b>العنوان:</b> {open.governorate}{open.area ? ` - ${open.area}` : ''} - {open.address}</p>
              {open.notes && <p><b>ملاحظات:</b> {open.notes}</p>}
              <p><b>الدفع:</b> عند الاستلام {open.coupon_code && <>— كود: <span dir="ltr">{open.coupon_code}</span></>}</p>
            </div>
            <ul className="grid gap-1 border-y border-wine/10 py-3">
              {open.order_items.map((i) => <li key={i.id} className="flex justify-between"><span>{i.product_name}{i.variant ? ` (${i.variant})` : ''} × {i.quantity}</span><span>{money(i.line_total)}</span></li>)}
            </ul>
            <div className="grid gap-1">
              <p className="flex justify-between"><span>المجموع الفرعي</span><span>{money(open.subtotal)}</span></p>
              {Number(open.discount) > 0 && <p className="flex justify-between"><span>الخصم</span><span>- {money(open.discount)}</span></p>}
              <p className="flex justify-between"><span>الشحن</span><span>{money(open.shipping)}</span></p>
              <p className="flex justify-between text-base font-extrabold"><span>الإجمالي</span><span>{money(open.total)}</span></p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="label !mb-0" htmlFor="st">حالة الطلب</label>
              <select id="st" className="input w-auto" value={open.status} disabled={open.status === 'cancelled'} onChange={(e) => changeStatus(open, e.target.value)}>
                {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              {waLink(open.phone.replace(/^\+/, ''), `مرحبًا ${open.customer_name}، بخصوص طلبك رقم ${open.order_number}`) && (
                <a className="btn-outline" target="_blank" rel="noopener noreferrer" href={waLink(open.phone.replace(/^\+/, ''), `مرحبًا ${open.customer_name}، بخصوص طلبك رقم ${open.order_number}`)}><MessageCircle className="h-4 w-4" /> مراسلة العميل</a>
              )}
            </div>
            <Notice>{msg}</Notice>
          </div>
        </Modal>
      )}
    </div>
  );
}
