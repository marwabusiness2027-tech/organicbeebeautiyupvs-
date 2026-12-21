export const money = (n) => `${Number(n).toLocaleString('ar-EG', { maximumFractionDigits: 2 })} جنيه`;

// نفس منطق دالة effective_price في قاعدة البيانات (السيرفر هو المرجع النهائي عند الطلب)
export function effectivePrice(p, now = new Date()) {
  if (p.price == null) return null;
  const sp = p.sale_price;
  const started = !p.sale_starts_at || now >= new Date(p.sale_starts_at);
  const notEnded = !p.sale_ends_at || now <= new Date(p.sale_ends_at);
  if (sp != null && started && notEnded) return Number(sp);
  return Number(p.price);
}
export const isOnSale = (p) => p.price != null && effectivePrice(p) < Number(p.price);

export const GOVERNORATES = ['القاهرة','الجيزة','الإسكندرية','القليوبية','الشرقية','الدقهلية','الغربية','المنوفية','البحيرة','كفر الشيخ','دمياط','بورسعيد','الإسماعيلية','السويس','شمال سيناء','جنوب سيناء','الفيوم','بني سويف','المنيا','أسيوط','سوهاج','قنا','الأقصر','أسوان','البحر الأحمر','الوادي الجديد','مطروح'];

export const STATUS = { new: 'جديد', processing: 'قيد التجهيز', shipped: 'تم الشحن', delivered: 'تم التسليم', cancelled: 'ملغي' };
export const STATUS_FLOW = ['new', 'processing', 'shipped', 'delivered'];

export const slugify = (s) => String(s || '').trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');

export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' }) : '');

// datetime-local <-> ISO
export const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
export const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);

export function waLink(number, text) {
  let n = String(number || '').replace(/\D/g, '');
  if (!n) return null;
  if (n.startsWith('00')) n = n.slice(2);
  else if (n.startsWith('0')) n = '20' + n.slice(1);
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

export const SITE_URL = (import.meta.env.VITE_SITE_URL || (typeof window !== 'undefined' ? window.location.origin : '')).replace(/\/$/, '');
export const absUrl = (u) => (!u ? '' : /^https?:/.test(u) ? u : SITE_URL + u);

// الشحن حسب المحافظة: سطر لكل محافظة بصيغة «المحافظة=السعر»
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
export function parseRates(text) {
  const out = {};
  String(text || '').split(/\r?\n/).forEach((line) => {
    const [k, ...rest] = line.split('=');
    const val = rest.join('=').trim().replace(/[٠-٩]/g, (d) => AR_DIGITS.indexOf(d));
    if (k && k.trim() && /^[0-9]+(\.[0-9]+)?$/.test(val)) out[k.trim()] = Number(val);
  });
  return out;
}
