import { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff, Pencil, Plus, Star, Trash2, Upload } from 'lucide-react';
import { supabase, uploadImage } from '../lib/supabase';
import ProductImage from '../components/ProductImage';
import { ErrorBox, Loading } from '../components/States';
import { fromLocalInput, money, slugify, toLocalInput } from '../lib/format';
import { Check, Field, Modal, Notice, num } from './ui';

const inv = (p) => (Array.isArray(p.inventory) ? p.inventory[0] : p.inventory) || {};
const blank = { name_ar: '', name_en: '', slug: '', category_id: '', short_desc: '', description: '', ingredients: '', usage: '', size: '', price: '', sale_price: '', sale_starts_at: '', sale_ends_at: '', images: [], variants: '', is_active: true, is_featured: false, is_new: false, sort_order: 0, quantity: '', low_stock_threshold: 5 };

function toForm(p) {
  return { ...blank, ...p, id: p.id, price: p.price ?? '', sale_price: p.sale_price ?? '', name_en: p.name_en || '', short_desc: p.short_desc || '', description: p.description || '', ingredients: p.ingredients || '', usage: p.usage || '', size: p.size || '', category_id: p.category_id || '',
    sale_starts_at: toLocalInput(p.sale_starts_at), sale_ends_at: toLocalInput(p.sale_ends_at), variants: (p.variants || []).join('\n'),
    quantity: inv(p).quantity ?? '', low_stock_threshold: inv(p).low_stock_threshold ?? 5 };
}

function ProductForm({ initial, categories, onClose, onSaved }) {
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const upload = async (e) => {
    const files = [...e.target.files]; if (!files.length) return;
    setBusy(true); setErr('');
    try { const urls = []; for (const file of files) urls.push(await uploadImage(file)); setF((x) => ({ ...x, images: [...x.images, ...urls] })); }
    catch (ex) { setErr(ex.message); } finally { setBusy(false); e.target.value = ''; }
  };

  const save = async (e) => {
    e.preventDefault(); setErr('');
    const slug = f.slug.trim() || slugify(f.name_en || f.name_ar);
    if (!f.name_ar.trim()) return setErr('اسم المنتج مطلوب');
    if (!slug) return setErr('الرابط (slug) مطلوب');
    if (!f.category_id) return setErr('اختاري التصنيف');
    const price = num(f.price), sale = num(f.sale_price);
    if (sale != null && (price == null || sale >= price)) return setErr('سعر الخصم يجب أن يكون أقل من السعر الأصلي');
    const payload = {
      name_ar: f.name_ar.trim(), name_en: f.name_en.trim() || null, slug, category_id: f.category_id,
      short_desc: f.short_desc.trim() || null, description: f.description.trim() || null, ingredients: f.ingredients.trim() || null,
      usage: f.usage.trim() || null, size: f.size.trim() || null, price, sale_price: sale,
      sale_starts_at: fromLocalInput(f.sale_starts_at), sale_ends_at: fromLocalInput(f.sale_ends_at),
      images: f.images, variants: f.variants.split('\n').map((v) => v.trim()).filter(Boolean),
      is_active: f.is_active, is_featured: f.is_featured, is_new: f.is_new, sort_order: num(f.sort_order) ?? 0,
    };
    setBusy(true);
    try {
      let id = f.id;
      if (id) { const { error } = await supabase.from('products').update(payload).eq('id', id); if (error) throw error; }
      else { const { data, error } = await supabase.from('products').insert(payload).select('id').single(); if (error) throw error; id = data.id; }
      const { error: ie } = await supabase.from('inventory').upsert({ product_id: id, quantity: num(f.quantity), low_stock_threshold: num(f.low_stock_threshold) ?? 5, updated_at: new Date().toISOString() });
      if (ie) throw ie;
      onSaved();
    } catch (ex) { setErr(ex.code === '23505' ? 'الرابط (slug) مستخدم لمنتج آخر' : ex.message); } finally { setBusy(false); }
  };

  const t = (k, label, props = {}) => <Field label={label} wide={props.wide} hint={props.hint}><input className="input" value={f[k]} onChange={set(k)} {...props.input} /></Field>;
  const ta = (k, label) => <Field label={label} wide><textarea rows={3} className="input" value={f[k]} onChange={set(k)} /></Field>;

  return (
    <Modal title={f.id ? 'تعديل المنتج' : 'منتج جديد'} onClose={onClose}>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        {t('name_ar', 'الاسم (عربي)*')}{t('name_en', 'الاسم (إنجليزي)', { input: { dir: 'ltr' } })}
        {t('slug', 'الرابط (slug)', { hint: 'اتركيه فارغًا للتوليد التلقائي', input: { dir: 'ltr' } })}
        <Field label="التصنيف*"><select className="input" value={f.category_id} onChange={set('category_id')}><option value="">اختاري</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name_ar}</option>)}</select></Field>
        {t('price', 'السعر (جنيه)', { hint: 'اتركيه فارغًا إذا لم يُحدد بعد: لن يمكن شراء المنتج', input: { type: 'number', min: 0, step: '0.01', inputMode: 'decimal' } })}
        {t('sale_price', 'سعر الخصم (اختياري)', { input: { type: 'number', min: 0, step: '0.01' } })}
        <Field label="بداية الخصم"><input type="datetime-local" className="input" value={f.sale_starts_at} onChange={set('sale_starts_at')} /></Field>
        <Field label="نهاية الخصم"><input type="datetime-local" className="input" value={f.sale_ends_at} onChange={set('sale_ends_at')} /></Field>
        {t('size', 'الحجم / الوزن')}{t('sort_order', 'ترتيب العرض', { input: { type: 'number' } })}
        {t('short_desc', 'وصف مختصر', { wide: true })}
        {ta('description', 'الوصف')}{ta('ingredients', 'المكونات (من العبوة فقط)')}{ta('usage', 'طريقة الاستخدام (عند توفر معلومة موثوقة)')}
        <Field label="الأنواع التي يختارها العميل (نوع في كل سطر)" wide hint="مثال: رجالي / حريمي، أو أسماء أنواع الصابون. اتركيه فارغًا إن لم يوجد.">
          <textarea rows={3} className="input" value={f.variants} onChange={set('variants')} />
        </Field>
        <Field label="الكمية في المخزون" hint="اتركيه فارغًا = غير محدد (بدون تتبع)"><input type="number" min="0" className="input" value={f.quantity} onChange={set('quantity')} /></Field>
        <Field label="تنبيه عند الوصول إلى"><input type="number" min="0" className="input" value={f.low_stock_threshold} onChange={set('low_stock_threshold')} /></Field>
        <div className="flex flex-wrap gap-5 sm:col-span-2">
          <Check label="ظاهر في المتجر" checked={f.is_active} onChange={(v) => setF({ ...f, is_active: v })} />
          <Check label="منتج مميز (الرئيسية)" checked={f.is_featured} onChange={(v) => setF({ ...f, is_featured: v })} />
          <Check label="منتج جديد" checked={f.is_new} onChange={(v) => setF({ ...f, is_new: v })} />
        </div>
        <div className="sm:col-span-2">
          <p className="label">الصور</p>
          <div className="mb-2 flex flex-wrap gap-2">
            {f.images.map((src, i) => (
              <div key={src + i} className="relative h-24 w-24 overflow-hidden rounded-xl border border-wine/20 bg-white">
                <ProductImage src={src} alt="" className="h-full w-full p-1" />
                <button type="button" className="absolute end-1 top-1 rounded-full bg-white p-1 text-red-700 shadow" onClick={() => setF({ ...f, images: f.images.filter((_, j) => j !== i) })} aria-label="حذف الصورة"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            ))}
          </div>
          <label className="btn-outline cursor-pointer"><Upload className="h-4 w-4" /> رفع صور<input type="file" accept="image/webp,image/jpeg,image/png" multiple hidden onChange={upload} /></label>
        </div>
        <div className="grid gap-3 sm:col-span-2"><Notice>{err}</Notice>
          <div className="flex gap-2"><button className="btn-primary" disabled={busy}>{busy ? 'جاري الحفظ…' : 'حفظ'}</button><button type="button" className="btn-outline" onClick={onClose}>إلغاء</button></div></div>
      </form>
    </Modal>
  );
}

export default function ProductsAdmin() {
  const [rows, setRows] = useState(null);
  const [cats, setCats] = useState([]);
  const [err, setErr] = useState('');
  const [edit, setEdit] = useState(null);
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    const [p, c] = await Promise.all([supabase.from('products').select('*, inventory(quantity,low_stock_threshold)').order('sort_order').order('created_at'), supabase.from('categories').select('*').order('sort_order')]);
    if (p.error || c.error) return setErr((p.error || c.error).message);
    setRows(p.data); setCats(c.data);
  }, []);
  useEffect(() => { load(); }, [load]);

  const toggle = async (p, k) => {
    const { error } = await supabase.from('products').update({ [k]: !p[k] }).eq('id', p.id);
    if (error) setErr(error.message); else load();
  };

  if (err) return <ErrorBox message={err} onRetry={() => { setErr(''); load(); }} />;
  if (!rows) return <Loading />;
  const catName = Object.fromEntries(cats.map((c) => [c.id, c.name_ar]));
  const list = rows.filter((p) => !q || p.name_ar.includes(q) || (p.name_en || '').toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="me-auto text-2xl font-extrabold">المنتجات والأسعار</h1>
        <input className="input w-56" placeholder="بحث" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn-gold" onClick={() => setEdit(blank)}><Plus className="h-4 w-4" /> منتج جديد</button>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-cream text-start"><tr>{['', 'المنتج', 'التصنيف', 'السعر', 'المخزون', 'إجراءات'].map((h) => <th key={h} className="p-3 text-start">{h}</th>)}</tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id} className={`border-t border-wine/10 ${p.is_active ? '' : 'opacity-50'}`}>
                <td className="p-2"><ProductImage src={p.images?.[0]} alt="" className="h-12 w-12 rounded-lg" /></td>
                <td className="p-3 font-semibold">{p.name_ar}</td>
                <td className="p-3">{catName[p.category_id]}</td>
                <td className="p-3">{p.price == null ? <span className="text-red-700">غير محدد</span> : <>{money(p.price)}{p.sale_price != null && <span className="block text-xs text-green-700">خصم: {money(p.sale_price)}</span>}</>}</td>
                <td className="p-3">{inv(p).quantity ?? 'غير محدد'}</td>
                <td className="p-3"><div className="flex gap-1">
                  <button className="rounded-full p-2 hover:bg-cream" onClick={() => setEdit(toForm(p))} aria-label="تعديل"><Pencil className="h-4 w-4" /></button>
                  <button className="rounded-full p-2 hover:bg-cream" onClick={() => toggle(p, 'is_active')} aria-label={p.is_active ? 'إخفاء' : 'إظهار'}>{p.is_active ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}</button>
                  <button className={`rounded-full p-2 hover:bg-cream ${p.is_featured ? 'text-gold-600' : ''}`} onClick={() => toggle(p, 'is_featured')} aria-label="تمييز"><Star className="h-4 w-4" fill={p.is_featured ? 'currentColor' : 'none'} /></button>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit && <ProductForm initial={edit} categories={cats} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
    </div>
  );
}
