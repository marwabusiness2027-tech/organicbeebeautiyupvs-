import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, MessageCircle } from 'lucide-react';
import Seo from '../components/Seo';
import { Empty } from '../components/States';
import { Summary } from './Cart';
import { useCart } from '../context/CartContext';
import { useCatalog } from '../context/CatalogContext';
import { supabase } from '../lib/supabase';
import { GOVERNORATES, money, waLink } from '../lib/format';

const EMPTY = { name: '', phone: '', governorate: '', area: '', address: '', notes: '' };

function validate(f) {
  const e = {};
  if (f.name.trim().length < 2) e.name = 'يرجى إدخال الاسم';
  if (!/^\+?[0-9]{10,14}$/.test(f.phone.replace(/[\s-]/g, ''))) e.phone = 'رقم الهاتف غير صحيح';
  if (!f.governorate) e.governorate = 'اختاري المحافظة';
  if (f.address.trim().length < 8) e.address = 'اكتبي العنوان بالتفصيل';
  return e;
}

export default function Checkout() {
  const cart = useCart();
  const { settings } = useCatalog();
  const [f, setF] = useState(EMPTY);
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const [serverErr, setServerErr] = useState('');
  const [done, setDone] = useState(null);

  const on = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const v = validate(f); setErrs(v); setServerErr('');
    if (Object.keys(v).length) return;
    setBusy(true);
    const shippingUnknown = cart.shipping == null;
    const snapshot = cart.lines.map((l) => ({ name: l.product.name_ar, variant: l.variant, qty: l.qty, price: l.price }));
    const { data, error } = await supabase.rpc('place_order', {
      p_customer: { ...f, phone: f.phone.replace(/[\s-]/g, '') }, p_items: cart.payloadItems, p_coupon: cart.coupon?.code || null,
    });
    setBusy(false);
    if (error) { setServerErr(error.message || 'تعذر إرسال الطلب، حاولي مرة أخرى'); return; }
    cart.clear();
    // إشعار تلقائي لصاحبة المتجر بالإيميل (لا يؤثر على العميل إن فشل)
    supabase.functions.invoke('notify-order', { body: { order_number: data.order_number } }).catch(() => {});
    setDone({ ...data, items: snapshot, customer: f, shippingUnknown });
  };

  if (done) {
    const msg = [
      `طلب جديد رقم ${done.order_number}`, `الاسم: ${done.customer.name}`, `الهاتف: ${done.customer.phone}`, '',
      'المنتجات:', ...done.items.map((i) => `- ${i.name}${i.variant ? ` (${i.variant})` : ''} × ${i.qty} = ${money(i.price * i.qty)}`), '',
      done.discount > 0 ? `الخصم: ${money(done.discount)}` : null,
      `الشحن: ${done.shippingUnknown ? 'يحدد عند تأكيد الطلب' : Number(done.shipping) === 0 ? 'مجاني' : money(done.shipping)}`,
      `الإجمالي: ${money(done.total)}`, '',
      `العنوان: ${done.customer.governorate}${done.customer.area ? ' - ' + done.customer.area : ''} - ${done.customer.address}`,
    ].filter((x) => x !== null).join('\n');
    const wa = waLink(settings.whatsapp_number, msg);
    return (
      <div className="container-x py-14">
        <Seo title="تم استلام طلبك" noindex />
        <div className="card mx-auto max-w-lg p-8 text-center">
          <CheckCircle2 className="mx-auto mb-3 h-14 w-14 text-green-600" />
          <h1 className="mb-2 text-2xl font-extrabold">تم استلام طلبك بنجاح</h1>
          <p className="mb-1">رقم الطلب: <b dir="ltr">{done.order_number}</b></p>
          <p className="mb-1 text-sm text-wine/70">الإجمالي {money(done.total)} — الدفع عند الاستلام. احتفظي برقم الطلب لمتابعته.</p>
          <p className="mb-4 text-sm">وصلنا طلبك وسنتواصل معك قريبًا لتأكيده، ولا يلزمك أي خطوة أخرى.</p>
          <div className="grid gap-2">
            {wa ? <a href={wa} target="_blank" rel="noopener noreferrer" className="btn bg-[#25D366] text-white"><MessageCircle className="h-5 w-5" /> تواصلي معنا على واتساب (اختياري)</a>
              : <p className="rounded-xl bg-cream p-3 text-xs">سنتواصل معك على رقم هاتفك لتأكيد الطلب.</p>}
            <Link to="/track" className="btn-outline">متابعة الطلب</Link>
            <Link to="/" className="btn-primary">العودة للرئيسية</Link>
          </div>
        </div>
      </div>
    );
  }

  if (cart.lines.length === 0) return <Empty title="سلتك فارغة"><Link to="/products" className="btn-primary mt-2">ابدئي التسوق</Link></Empty>;

  const field = (k, label, props = {}) => (
    <div className={props.wide ? 'sm:col-span-2' : ''}>
      <label className="label" htmlFor={k}>{label}</label>
      {props.area ? <textarea id={k} rows={3} className="input" value={f[k]} onChange={on(k)} maxLength={300} />
        : <input id={k} className="input" value={f[k]} onChange={on(k)} {...props.input} />}
      {errs[k] && <p className="mt-1 text-xs text-red-700" role="alert">{errs[k]}</p>}
    </div>
  );

  return (
    <div className="container-x py-10">
      <Seo title="إتمام الطلب" noindex />
      <h1 className="section-title">إتمام الطلب</h1>
      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <form onSubmit={submit} className="card grid gap-4 p-6 sm:grid-cols-2" noValidate>
          {field('name', 'الاسم بالكامل', { input: { autoComplete: 'name' } })}
          {field('phone', 'رقم الهاتف', { input: { type: 'tel', dir: 'ltr', inputMode: 'tel', autoComplete: 'tel', placeholder: '01xxxxxxxxx' } })}
          <div>
            <label className="label" htmlFor="governorate">المحافظة</label>
            <select id="governorate" className="input" value={f.governorate} onChange={(e) => { on('governorate')(e); cart.setGovernorate(e.target.value); }}>
              <option value="">اختاري المحافظة</option>
              {GOVERNORATES.map((g) => <option key={g}>{g}</option>)}
            </select>
            {errs.governorate && <p className="mt-1 text-xs text-red-700" role="alert">{errs.governorate}</p>}
          </div>
          {field('area', 'المنطقة')}
          {field('address', 'العنوان بالتفصيل', { wide: true, area: true })}
          <div className="sm:col-span-2">
            <label className="label" htmlFor="notes">ملاحظات إضافية (اختياري)</label>
            <textarea id="notes" rows={2} className="input" value={f.notes} onChange={on('notes')} maxLength={500} />
          </div>
          <p className="rounded-xl bg-cream p-3 text-sm sm:col-span-2">طريقة الدفع: <b>الدفع عند الاستلام</b></p>
          {serverErr && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800 sm:col-span-2" role="alert">{serverErr}</p>}
          <button className="btn-gold py-3 text-base sm:col-span-2" disabled={busy}>{busy ? 'جاري إرسال الطلب…' : 'تأكيد الطلب'}</button>
        </form>
        <div className="grid h-fit gap-3">
          <Summary />
          <ul className="card grid gap-2 p-4 text-sm">
            {cart.lines.map((l) => <li key={l.key} className="flex justify-between gap-2"><span>{l.product.name_ar}{l.variant ? ` (${l.variant})` : ''} × {l.qty}</span><span>{money(l.total)}</span></li>)}
          </ul>
        </div>
      </div>
    </div>
  );
}
