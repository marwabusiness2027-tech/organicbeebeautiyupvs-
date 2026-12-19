import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { ErrorBox, Loading } from '../components/States';
import { fmtDate, fromLocalInput, toLocalInput } from '../lib/format';
import { Check, Field, Modal, Notice, num } from './ui';

const blank = { code: '', discount_type: 'percent', value: '', min_subtotal: 0, category_id: '', starts_at: '', ends_at: '', usage_limit: '', is_active: true };

function CouponForm({ initial, cats, onClose, onSaved }) {
  const [f, setF] = useState(initial);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault(); setErr('');
    const code = f.code.trim().toUpperCase();
    const value = num(f.value);
    if (!code) return setErr('الكود مطلوب');
    if (value == null || value <= 0) return setErr('قيمة الخصم مطلوبة');
    if (f.discount_type === 'percent' && value > 100) return setErr('النسبة لا تتجاوز 100');
    const payload = { code, discount_type: f.discount_type, value, min_subtotal: num(f.min_subtotal) ?? 0, category_id: f.category_id || null,
      starts_at: fromLocalInput(f.starts_at), ends_at: fromLocalInput(f.ends_at), usage_limit: num(f.usage_limit), is_active: f.is_active };
    setBusy(true);
    const q = f.id ? supabase.from('coupons').update(payload).eq('id', f.id) : supabase.from('coupons').insert(payload);
    const { error } = await q; setBusy(false);
    if (error) setErr(error.code === '23505' ? 'هذا الكود موجود بالفعل' : error.message); else onSaved();
  };
  return (
    <Modal title={f.id ? 'تعديل خصم' : 'خصم جديد'} onClose={onClose}>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <Field label="الكود*"><input className="input" dir="ltr" value={f.code} onChange={set('code')} /></Field>
        <Field label="نوع الخصم"><select className="input" value={f.discount_type} onChange={set('discount_type')}><option value="percent">نسبة %</option><option value="fixed">مبلغ ثابت (جنيه)</option></select></Field>
        <Field label="القيمة*"><input type="number" min="0" step="0.01" className="input" value={f.value} onChange={set('value')} /></Field>
        <Field label="الحد الأدنى للطلب (جنيه)"><input type="number" min="0" className="input" value={f.min_subtotal} onChange={set('min_subtotal')} /></Field>
        <Field label="ينطبق على قسم معيّن (عرض على مجموعة)" hint="اتركيه فارغًا ليشمل كل المنتجات"><select className="input" value={f.category_id} onChange={set('category_id')}><option value="">كل المنتجات</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name_ar}</option>)}</select></Field>
        <Field label="أقصى عدد استخدامات" hint="فارغ = غير محدود"><input type="number" min="1" className="input" value={f.usage_limit} onChange={set('usage_limit')} /></Field>
        <Field label="تاريخ البداية"><input type="datetime-local" className="input" value={f.starts_at} onChange={set('starts_at')} /></Field>
        <Field label="تاريخ النهاية"><input type="datetime-local" className="input" value={f.ends_at} onChange={set('ends_at')} /></Field>
        <div className="sm:col-span-2"><Check label="مفعّل" checked={f.is_active} onChange={(v) => setF({ ...f, is_active: v })} /></div>
        <div className="grid gap-3 sm:col-span-2"><Notice>{err}</Notice><div className="flex gap-2"><button className="btn-primary" disabled={busy}>{busy ? 'جاري الحفظ…' : 'حفظ'}</button><button type="button" className="btn-outline" onClick={onClose}>إلغاء</button></div></div>
      </form>
    </Modal>
  );
}

export default function CouponsAdmin() {
  const [rows, setRows] = useState(null);
  const [cats, setCats] = useState([]);
  const [err, setErr] = useState('');
  const [edit, setEdit] = useState(null);
  const load = useCallback(async () => {
    const [c, k] = await Promise.all([supabase.from('coupons').select('*').order('created_at', { ascending: false }), supabase.from('categories').select('id,name_ar').order('sort_order')]);
    if (c.error || k.error) return setErr((c.error || k.error).message);
    setRows(c.data); setCats(k.data);
  }, []);
  useEffect(() => { load(); }, [load]);
  if (err) return <ErrorBox message={err} onRetry={() => { setErr(''); load(); }} />;
  if (!rows) return <Loading />;
  const catName = Object.fromEntries(cats.map((c) => [c.id, c.name_ar]));
  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-3"><h1 className="me-auto text-2xl font-extrabold">الخصومات والعروض</h1><button className="btn-gold" onClick={() => setEdit(blank)}><Plus className="h-4 w-4" /> خصم جديد</button></div>
      <p className="text-sm text-wine/70">أكواد الخصم هنا. لخصم مباشر على منتج بعينه استخدمي «سعر الخصم» مع تاريخ البداية والنهاية من صفحة المنتجات.</p>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-cream"><tr>{['الكود', 'الخصم', 'النطاق', 'الفترة', 'الاستخدام', 'الحالة', ''].map((h) => <th key={h} className="p-3 text-start">{h}</th>)}</tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-wine/60">لا توجد أكواد خصم</td></tr>}
            {rows.map((c) => (
              <tr key={c.id} className="border-t border-wine/10">
                <td className="p-3 font-bold" dir="ltr">{c.code}</td>
                <td className="p-3">{c.discount_type === 'percent' ? `${c.value}%` : `${c.value} جنيه`}</td>
                <td className="p-3">{c.category_id ? catName[c.category_id] : 'كل المنتجات'}</td>
                <td className="p-3 text-xs">{c.starts_at ? fmtDate(c.starts_at) : '—'} → {c.ends_at ? fmtDate(c.ends_at) : '—'}</td>
                <td className="p-3">{c.used_count}{c.usage_limit ? ` / ${c.usage_limit}` : ''}</td>
                <td className="p-3">{c.is_active ? 'مفعّل' : 'متوقف'}</td>
                <td className="p-3"><button className="rounded-full p-2 hover:bg-cream" aria-label="تعديل" onClick={() => setEdit({ ...c, category_id: c.category_id || '', usage_limit: c.usage_limit ?? '', starts_at: toLocalInput(c.starts_at), ends_at: toLocalInput(c.ends_at) })}><Pencil className="h-4 w-4" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit && <CouponForm initial={edit} cats={cats} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
    </div>
  );
}
