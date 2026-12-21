// يرسل إيميل تلقائي لصاحبة المتجر عند وصول طلب جديد.
// السر RESEND_API_KEY يُضبط من Supabase → Edge Functions → Secrets (لا يوضع في كود الموقع).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const RESEND_KEY = Deno.env.get('RESEND_API_KEY') ?? '';
const SHEET_URL = Deno.env.get('SHEET_WEBHOOK_URL') ?? ''; // رابط Google Apps Script الخاص بشيت الطلبات
const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') ?? '*';
const cors = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const egp = (n: unknown) => `${Number(n ?? 0).toLocaleString('en-US')} ج.م`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  try {
    const { order_number } = await req.json().catch(() => ({}));
    if (!/^[A-Za-z0-9-]{3,30}$/.test(String(order_number ?? ''))) return json({ error: 'bad_request' }, 400);
    if (!RESEND_KEY && !SHEET_URL) return json({ skipped: 'nothing_configured' });

    const db = createClient(SUPABASE_URL, SERVICE_KEY);
    // الطلب يجب أن يكون جديداً (آخر 15 دقيقة) ولم يُرسل عنه إشعار من قبل: يمنع التكرار والإساءة
    const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const { data: claimed } = await db.from('orders').update({ notified_at: new Date().toISOString() })
      .eq('order_number', order_number).is('notified_at', null).gte('created_at', since).select('*').maybeSingle();
    if (!claimed) return json({ skipped: 'not_eligible' });

    const [{ data: items }, { data: st }] = await Promise.all([
      db.from('order_items').select('product_name,variant,quantity,line_total').eq('order_id', claimed.id),
      db.from('site_settings').select('value').eq('key', 'contact_email').maybeSingle(),
    ]);
    const to = (st?.value ?? '').trim();
    const result: Record<string, string> = {};

    // 1) إضافة الطلب كصف في شيت جوجل
    if (SHEET_URL) {
      try {
        const r = await fetch(SHEET_URL, {
          method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            created_at: claimed.created_at, order_number: claimed.order_number, name: claimed.customer_name, phone: claimed.phone,
            governorate: claimed.governorate, area: claimed.area ?? '', address: claimed.address,
            items: (items ?? []).map((i) => `${i.product_name}${i.variant ? ` (${i.variant})` : ''} × ${i.quantity}`).join(' | '),
            subtotal: claimed.subtotal, discount: claimed.discount, shipping: claimed.shipping, total: claimed.total,
            payment: claimed.payment_method, notes: claimed.notes ?? '', status: claimed.status,
          }),
        });
        result.sheet = r.ok ? 'ok' : `failed_${r.status}`;
      } catch (_e) { result.sheet = 'failed'; }
    }
    if (!RESEND_KEY || !to) {
      if (result.sheet !== 'ok') await db.from('orders').update({ notified_at: null }).eq('id', claimed.id);
      return json({ ok: result.sheet === 'ok', ...result });
    }

    const rows = (items ?? []).map((i) =>
      `<tr><td style="padding:6px 8px;border-bottom:1px solid #eee">${esc(i.product_name)}${i.variant ? ` (${esc(i.variant)})` : ''}</td><td style="padding:6px 8px;border-bottom:1px solid #eee;text-align:center">${esc(i.quantity)}</td><td style="padding:6px 8px;border-bottom:1px solid #eee">${egp(i.line_total)}</td></tr>`).join('');
    const html = `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;max-width:560px;margin:auto;color:#3a1d22">
      <h2 style="color:#6e2f3a">🛍️ طلب جديد رقم ${esc(claimed.order_number)}</h2>
      <p><b>الاسم:</b> ${esc(claimed.customer_name)}<br><b>الهاتف:</b> <span dir="ltr">${esc(claimed.phone)}</span><br>
      <b>العنوان:</b> ${esc(claimed.governorate)}${claimed.area ? ' - ' + esc(claimed.area) : ''} - ${esc(claimed.address)}</p>
      ${claimed.notes ? `<p><b>ملاحظات:</b> ${esc(claimed.notes)}</p>` : ''}
      <table style="width:100%;border-collapse:collapse"><tr style="background:#fbeee9"><th style="padding:6px 8px;text-align:right">المنتج</th><th>الكمية</th><th style="text-align:right">الإجمالي</th></tr>${rows}</table>
      <p>المجموع: ${egp(claimed.subtotal)}${Number(claimed.discount) > 0 ? `<br>الخصم: ${egp(claimed.discount)}` : ''}<br>الشحن: ${Number(claimed.shipping) > 0 ? egp(claimed.shipping) : 'يحدد عند تأكيد الطلب أو مجاني'}<br>
      <b style="font-size:18px">الإجمالي: ${egp(claimed.total)}</b></p>
      <p>طريقة الدفع: ${esc(claimed.payment_method)}</p></div>`;

    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: 'Organic Bee Beauty <onboarding@resend.dev>', to: [to], subject: `طلب جديد ${claimed.order_number} - ${egp(claimed.total)}`, html }),
    });
    if (!r.ok) {
      if (result.sheet !== 'ok') await db.from('orders').update({ notified_at: null }).eq('id', claimed.id); // للسماح بإعادة المحاولة
      return json({ error: 'email_failed', status: r.status, ...result }, 502);
    }
    return json({ ok: true, email: 'ok', ...result });
  } catch (_e) {
    return json({ error: 'server_error' }, 500);
  }
});
