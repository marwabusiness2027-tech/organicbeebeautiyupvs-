import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { ErrorBox, Loading } from '../components/States';
import { Notice, num } from './ui';

const inv = (p) => (Array.isArray(p.inventory) ? p.inventory[0] : p.inventory) || {};

export default function InventoryAdmin() {
  const [rows, setRows] = useState(null);
  const [edits, setEdits] = useState({});
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('products').select('id,name_ar,inventory(quantity,low_stock_threshold)').order('sort_order');
    if (error) return setErr(error.message);
    setRows(data); setEdits({});
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (p) => {
    const e = edits[p.id]; if (!e) return;
    setMsg('');
    const cur = inv(p);
    const { error } = await supabase.from('inventory').upsert({
      product_id: p.id,
      quantity: 'quantity' in e ? num(e.quantity) : cur.quantity ?? null,
      low_stock_threshold: 'low' in e ? num(e.low) ?? 5 : cur.low_stock_threshold ?? 5,
      updated_at: new Date().toISOString(),
    });
    if (error) setMsg(error.message); else { setMsg('تم الحفظ'); load(); }
  };

  if (err) return <ErrorBox message={err} onRetry={() => { setErr(''); load(); }} />;
  if (!rows) return <Loading />;
  const setE = (id, k, v) => setEdits({ ...edits, [id]: { ...edits[id], [k]: v } });

  return (
    <div className="grid gap-4">
      <h1 className="text-2xl font-extrabold">المخزون</h1>
      <p className="text-sm text-wine/70">الكمية الفارغة = غير محددة (لا يتم تتبعها). يُخصم المخزون عند تسجيل الطلب ويُعاد عند إلغائه.</p>
      <Notice type={msg === 'تم الحفظ' ? 'ok' : 'error'}>{msg}</Notice>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-cream"><tr>{['المنتج', 'الكمية', 'حد التنبيه', 'الحالة', ''].map((h) => <th key={h} className="p-3 text-start">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((p) => {
              const i = inv(p); const e = edits[p.id] || {};
              const qty = 'quantity' in e ? e.quantity : i.quantity ?? '';
              const low = 'low' in e ? e.low : i.low_stock_threshold ?? 5;
              const n = num(qty);
              const status = n == null ? 'غير محدد' : n === 0 ? 'نفد' : n <= (num(low) ?? 5) ? 'منخفض' : 'متوفر';
              return (
                <tr key={p.id} className="border-t border-wine/10">
                  <td className="p-3 font-semibold">{p.name_ar}</td>
                  <td className="p-3"><input type="number" min="0" className="input w-24" value={qty} onChange={(ev) => setE(p.id, 'quantity', ev.target.value)} aria-label={`كمية ${p.name_ar}`} /></td>
                  <td className="p-3"><input type="number" min="0" className="input w-24" value={low} onChange={(ev) => setE(p.id, 'low', ev.target.value)} aria-label={`حد التنبيه ${p.name_ar}`} /></td>
                  <td className="p-3"><span className={status === 'منخفض' || status === 'نفد' ? 'font-bold text-red-700' : ''}>{status}</span></td>
                  <td className="p-3"><button className="btn-primary" disabled={!edits[p.id]} onClick={() => save(p)}>حفظ</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
