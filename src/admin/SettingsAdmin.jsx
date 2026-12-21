import { useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import { supabase, uploadImage } from '../lib/supabase';
import ProductImage from '../components/ProductImage';
import { ErrorBox, Loading } from '../components/States';
import { Field, Notice } from './ui';

const GROUPS = [
  ['الصفحة الرئيسية', [['hero_title', 'عنوان القسم الرئيسي'], ['hero_description', 'الوصف', 'area'], ['hero_button', 'نص الزر'], ['announcement', 'شريط إعلان أعلى الموقع (اتركيه فارغًا لإخفائه)']]],
  ['التواصل والشحن', [['whatsapp_number', 'رقم واتساب (مثال 01xxxxxxxxx أو 201xxxxxxxxx)', 'tel'], ['contact_phone', 'هاتف التواصل', 'tel'], ['contact_email', 'البريد الإلكتروني'], ['instagram_url', 'رابط انستجرام (https://www.instagram.com/...)'], ['facebook_url', 'رابط صفحة فيسبوك (https://www.facebook.com/...)'], ['contact_address', 'العنوان'], ['shipping_rates', 'الشحن حسب المحافظة — سطر لكل محافظة بصيغة: الجيزة=80', 'area'], ['shipping_fee', 'تكلفة الشحن للمحافظات غير المذكورة (جنيه) — فارغ = تحدد عند التأكيد', 'number'], ['free_shipping_threshold', 'شحن مجاني عند طلب بقيمة (جنيه) — اختياري', 'number']]],
  ['المحادثة والمساعد الذكي', [['chat_enabled', 'تفعيل نافذة المحادثة في الموقع', 'bool'], ['ai_enabled', 'تفعيل المساعد الذكي (عند الإيقاف تذهب المحادثات لموظف)', 'bool'], ['ai_daily_limit', 'الحد الأقصى لردود المساعد يوميًا (للتحكم في التكلفة)', 'number'], ['chat_greeting', 'رسالة الترحيب', 'area']]],
  ['الصفحات', [['about_text', 'من نحن', 'area'], ['policy_privacy', 'سياسة الخصوصية', 'area'], ['policy_returns', 'سياسة الاستبدال والاسترجاع', 'area']]],
];

export default function SettingsAdmin() {
  const [v, setV] = useState(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState({ type: 'ok', text: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.from('site_settings').select('key,value').then(({ data, error }) => (error ? setErr(error.message) : setV(Object.fromEntries(data.map((r) => [r.key, r.value])))));
  }, []);
  if (err) return <ErrorBox message={err} />;
  if (!v) return <Loading />;

  const uploadHero = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    setBusy(true); setMsg({ type: 'ok', text: '' });
    try { const url = await uploadImage(file); setV((x) => ({ ...x, hero_image: url })); } catch (ex) { setMsg({ type: 'error', text: ex.message }); } finally { setBusy(false); e.target.value = ''; }
  };

  const save = async (e) => {
    e.preventDefault(); setBusy(true); setMsg({ type: 'ok', text: '' });
    for (const k of ['shipping_fee', 'free_shipping_threshold']) {
      if (v[k] !== '' && (Number.isNaN(Number(v[k])) || Number(v[k]) < 0)) { setBusy(false); return setMsg({ type: 'error', text: 'قيم الشحن يجب أن تكون أرقامًا موجبة' }); }
    }
    const rows = Object.entries(v).map(([key, value]) => ({ key, value: String(value ?? '').trim(), updated_at: new Date().toISOString() }));
    const { error } = await supabase.from('site_settings').upsert(rows);
    setBusy(false);
    setMsg(error ? { type: 'error', text: error.message } : { type: 'ok', text: 'تم حفظ الإعدادات' });
  };

  return (
    <form onSubmit={save} className="grid max-w-3xl gap-6">
      <h1 className="text-2xl font-extrabold">الإعدادات والصفحة الرئيسية</h1>
      {GROUPS.map(([title, fields]) => (
        <section key={title} className="card grid gap-4 p-5">
          <h2 className="font-extrabold">{title}</h2>
          {title === 'الصفحة الرئيسية' && (
            <Field label="الصورة الرئيسية" hint="اتركيها فارغة لعرض صور المنتجات المميزة تلقائيًا">
              <div className="flex items-center gap-3">
                {v.hero_image && <ProductImage src={v.hero_image} alt="" className="h-24 w-24 rounded-xl border" />}
                <label className="btn-outline cursor-pointer"><Upload className="h-4 w-4" /> رفع صورة<input type="file" accept="image/webp,image/jpeg,image/png" hidden onChange={uploadHero} /></label>
                {v.hero_image && <button type="button" className="text-sm underline" onClick={() => setV({ ...v, hero_image: '' })}>إزالة</button>}
              </div>
            </Field>
          )}
          {fields.map(([k, label, type]) => (
            <Field key={k} label={label}>
              {type === 'bool' ? <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v[k] !== 'false'} onChange={(e) => setV({ ...v, [k]: e.target.checked ? 'true' : 'false' })} /> مفعّل</label>
                : type === 'area' ? <textarea rows={5} className="input" value={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
                : <input className="input" type={type === 'number' ? 'number' : 'text'} min={type === 'number' ? 0 : undefined} dir={type === 'tel' ? 'ltr' : undefined} value={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} />}
            </Field>
          ))}
        </section>
      ))}
      <Notice type={msg.type}>{msg.text}</Notice>
      <button className="btn-primary w-fit px-8" disabled={busy}>{busy ? 'جاري الحفظ…' : 'حفظ الإعدادات'}</button>
    </form>
  );
}
