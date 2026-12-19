import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';

const EMPTY = { kind: 'inquiry', name: '', phone: '', email: '', message: '', website: '' };

function validate(f) {
  const e = {};
  if (f.name.trim().length < 2) e.name = 'يرجى إدخال الاسم';
  if (!/^\+?[0-9]{10,14}$/.test(f.phone.replace(/[\s-]/g, ''))) e.phone = 'رقم الهاتف غير صحيح';
  if (f.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) e.email = 'البريد الإلكتروني غير صحيح';
  if (f.message.trim().length < 5) e.message = 'اكتبي رسالتك (5 أحرف على الأقل)';
  return e;
}

export default function ContactForm({ onDone }) {
  const [f, setF] = useState(EMPTY);
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const [serverErr, setServerErr] = useState('');
  const [sent, setSent] = useState(false);
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const v = validate(f); setErrs(v); setServerErr('');
    if (Object.keys(v).length) return;
    setBusy(true);
    const { error } = await supabase.rpc('submit_contact', {
      p_name: f.name, p_phone: f.phone.replace(/[\s-]/g, ''), p_email: f.email, p_kind: f.kind, p_message: f.message, p_website: f.website,
    });
    setBusy(false);
    if (error) return setServerErr(error.message || 'تعذر إرسال الرسالة، حاولي مرة أخرى');
    setSent(true);
  };

  if (sent) {
    return (
      <div className="py-6 text-center" role="status">
        <CheckCircle2 className="mx-auto mb-2 h-12 w-12 text-green-600" />
        <p className="mb-1 text-lg font-extrabold">وصلتنا رسالتك</p>
        <p className="mb-4 text-sm text-wine/70">سنتواصل معك على رقم هاتفك في أقرب وقت.</p>
        <button type="button" className="btn-outline" onClick={() => { setF(EMPTY); setSent(false); onDone?.(); }}>{onDone ? 'إغلاق' : 'إرسال رسالة أخرى'}</button>
      </div>
    );
  }

  const err = (k) => errs[k] && <p className="mt-1 text-xs text-red-700" role="alert">{errs[k]}</p>;
  return (
    <form onSubmit={submit} className="grid gap-3" noValidate>
      <fieldset className="flex gap-4 text-sm">
        <legend className="label">نوع الرسالة</legend>
        <label className="flex items-center gap-2"><input type="radio" name="kind" checked={f.kind === 'inquiry'} onChange={() => setF({ ...f, kind: 'inquiry' })} /> استفسار</label>
        <label className="flex items-center gap-2"><input type="radio" name="kind" checked={f.kind === 'complaint'} onChange={() => setF({ ...f, kind: 'complaint' })} /> شكوى</label>
      </fieldset>
      <div><label className="label" htmlFor="cf-name">الاسم</label><input id="cf-name" className="input" value={f.name} onChange={on('name')} autoComplete="name" maxLength={100} />{err('name')}</div>
      <div><label className="label" htmlFor="cf-phone">رقم الهاتف</label><input id="cf-phone" className="input" dir="ltr" inputMode="tel" autoComplete="tel" placeholder="01xxxxxxxxx" value={f.phone} onChange={on('phone')} />{err('phone')}</div>
      <div><label className="label" htmlFor="cf-email">البريد الإلكتروني (اختياري)</label><input id="cf-email" type="email" className="input" dir="ltr" value={f.email} onChange={on('email')} />{err('email')}</div>
      <div><label className="label" htmlFor="cf-msg">رسالتك</label><textarea id="cf-msg" rows={4} className="input" value={f.message} onChange={on('message')} maxLength={2000} />{err('message')}</div>
      <div aria-hidden="true" style={{ position: 'absolute', insetInlineStart: '-9999px', height: 0, overflow: 'hidden' }}>
        <label>الموقع<input tabIndex={-1} autoComplete="off" value={f.website} onChange={on('website')} /></label>
      </div>
      {serverErr && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{serverErr}</p>}
      <button className="btn-primary" disabled={busy}>{busy ? 'جاري الإرسال…' : 'إرسال'}</button>
      <p className="text-xs text-wine/60">باستخدامك النموذج توافقين على حفظ بياناتك للرد عليك وفق سياسة الخصوصية.</p>
    </form>
  );
}
