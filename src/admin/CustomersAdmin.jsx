import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { fmtDate, money, waLink } from '../lib/format';
import { ErrorBox, Loading } from '../components/States';

const digits = (p) => String(p || '').replace(/\D/g, '').slice(-10);

export default function CustomersAdmin() {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');

  useEffect(() => {
    (async () => {
      const [c, o, k] = await Promise.all([
        supabase.from('customers').select('*').order('created_at', { ascending: false }).limit(1000),
        supabase.from('orders').select('phone,total,status'),
        supabase.from('chat_conversations').select('customer_phone'),
      ]);
      const e = c.error || o.error || k.error;
      if (e) return setErr(e.message);
      const stats = {}; const chats = {};
      for (const x of o.data) { const d = digits(x.phone); stats[d] ||= { n: 0, total: 0 }; stats[d].n += 1; if (x.status !== 'cancelled') stats[d].total += Number(x.total); }
      for (const x of k.data) { const d = digits(x.customer_phone); chats[d] = (chats[d] || 0) + 1; }
      setRows(c.data.map((r) => ({ ...r, orders: stats[digits(r.phone)]?.n || 0, spent: stats[digits(r.phone)]?.total || 0, chats: chats[digits(r.phone)] || 0 })));
    })();
  }, []);

  if (err) return <ErrorBox message={err} />;
  if (!rows) return <Loading />;
  const list = rows.filter((r) => !q || r.name.includes(q) || r.phone.includes(q));
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3"><h1 className="me-auto text-2xl font-extrabold">العملاء</h1><input className="input w-56" placeholder="بحث بالاسم أو الهاتف" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-cream"><tr>{['العميل', 'الهاتف', 'المحافظة', 'الطلبات', 'المشتريات', 'المحادثات', 'تاريخ التسجيل'].map((h) => <th key={h} className="p-3 text-start">{h}</th>)}</tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-wine/60">لا يوجد عملاء</td></tr>}
            {list.map((r) => {
              const wa = waLink(r.phone.replace(/^\+/, ''));
              return (
                <tr key={r.id} className="border-t border-wine/10">
                  <td className="p-3 font-semibold">{r.name}</td>
                  <td className="p-3" dir="ltr">{wa ? <a href={wa} target="_blank" rel="noopener noreferrer" className="underline">{r.phone}</a> : r.phone}</td>
                  <td className="p-3">{r.governorate || '—'}</td><td className="p-3">{r.orders}</td><td className="p-3">{r.spent ? money(r.spent) : '—'}</td><td className="p-3">{r.chats}</td><td className="p-3">{fmtDate(r.created_at)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
