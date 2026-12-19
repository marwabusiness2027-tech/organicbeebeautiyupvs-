import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Bell, Headset, Bot, Phone, Send, Trash2, MessageCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { fmtDate, money, waLink } from '../lib/format';
import { useSignedUrls } from '../lib/chat';
import { useCatalog } from '../context/CatalogContext';
import ChatMessages from '../components/contact/ChatMessages';
import { ErrorBox, Loading } from '../components/States';
import { Notice } from './ui';
import { canDesktopNotify, enableDesktopNotifications } from './alerts';

const FILTERS = { new: 'جديدة', open: 'مفتوحة', closed: 'مغلقة' };
const inFilter = (c, f) => (f === 'new' ? c.status === 'waiting_human' : f === 'open' ? c.status === 'ai' || c.status === 'human' : c.status === 'closed');
const STATUS = { ai: ['المساعد الذكي', 'bg-blue-100'], waiting_human: ['بانتظار موظف', 'bg-red-100'], human: ['مع موظف', 'bg-green-100'], closed: ['مغلقة', 'bg-gray-200'] };

function Stats() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { supabase.rpc('chat_stats').then(({ data, error }) => (error ? setErr(error.message) : setD(data))); }, []);
  if (err) return <ErrorBox message={err} />;
  if (!d) return <Loading />;
  const card = (t, v) => <div className="card p-4"><p className="text-sm text-wine/70">{t}</p><p className="text-2xl font-extrabold">{v}</p></div>;
  return (
    <div className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {card('إجمالي المحادثات', d.conversations)}{card('تنتظر موظفًا الآن', d.waiting)}
        {card('متوسط التقييم', d.avg_rating ? `${d.avg_rating} / 5 (${d.rating_count})` : 'لا توجد تقييمات')}{card('ردود المساعد (آخر 24 ساعة)', d.ai_replies_24h)}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 font-extrabold">المنتجات الأكثر استفسارًا</h2>
          {d.top_products.length === 0 ? <p className="text-sm text-wine/60">لا توجد بيانات كافية بعد.</p> : (
            <table className="w-full text-sm"><thead><tr className="text-start text-wine/60"><th className="py-1 text-start">المنتج</th><th className="text-start">ذُكر من العملاء</th><th className="text-start">اقترحه المساعد</th></tr></thead>
              <tbody>{d.top_products.slice(0, 8).map((p) => <tr key={p.name} className="border-t border-wine/10"><td className="py-1.5">{p.name}</td><td>{p.mentions}</td><td>{p.suggested}</td></tr>)}</tbody></table>
          )}
        </section>
        <section className="card p-5">
          <h2 className="mb-3 font-extrabold">أكثر الأسئلة تكرارًا</h2>
          {d.top_questions.length === 0 ? <p className="text-sm text-wine/60">تظهر هنا الأسئلة التي تتكرر مرتين أو أكثر.</p> : (
            <ul className="grid gap-2 text-sm">{d.top_questions.map((q) => <li key={q.q} className="flex justify-between gap-3 border-t border-wine/10 pt-2"><span className="break-words">{q.q}</span><b>{q.n}×</b></li>)}</ul>
          )}
        </section>
      </div>
    </div>
  );
}

function Inbox() {
  const { products } = useCatalog();
  const [convs, setConvs] = useState(null);
  const [filter, setFilter] = useState('new');
  const [selId, setSelId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const selRef = useRef(null);
  const endRef = useRef(null);
  const urls = useSignedUrls(messages);
  const sel = convs?.find((c) => c.id === selId) || null;
  selRef.current = selId;

  const loadConvs = useCallback(async () => {
    const { data, error } = await supabase.from('chat_conversations').select('*').order('last_message_at', { ascending: false }).limit(300);
    if (error) return setErr(error.message);
    setConvs(data);
  }, []);
  const loadMessages = useCallback(async (id) => {
    const { data } = await supabase.from('chat_messages').select('*').eq('conversation_id', id).order('created_at');
    if (data && selRef.current === id) setMessages(data);
  }, []);
  const markRead = useCallback(async (id) => {
    await supabase.from('chat_conversations').update({ unread_admin: 0 }).eq('id', id).gt('unread_admin', 0);
  }, []);

  useEffect(() => {
    loadConvs();
    const ch = supabase.channel('admin-inbox')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, ({ new: m }) => {
        if (m.conversation_id === selRef.current) {
          setMessages((cur) => (cur.some((x) => x.id === m.id) ? cur : [...cur, m]));
          if (m.sender_type === 'customer') markRead(m.conversation_id);
        }
        loadConvs();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_conversations' }, () => loadConvs())
      .subscribe();
    const t = setInterval(loadConvs, 30000);
    return () => { clearInterval(t); supabase.removeChannel(ch); };
  }, [loadConvs, markRead]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [messages]);

  const open = async (c) => {
    setErr(''); setSelId(c.id); setMessages([]); selRef.current = c.id;
    await loadMessages(c.id);
    if (c.unread_admin > 0) { await markRead(c.id); loadConvs(); }
  };

  const setStatus = async (status, sysText) => {
    setErr('');
    const patch = { status, closed_at: status === 'closed' ? new Date().toISOString() : null };
    const { error } = await supabase.from('chat_conversations').update(patch).eq('id', sel.id);
    if (error) return setErr(error.message);
    if (sysText) await supabase.from('chat_messages').insert({ conversation_id: sel.id, sender_type: 'system', body: sysText });
    loadConvs(); loadMessages(sel.id);
  };
  const sendReply = async () => {
    const body = reply.trim(); if (!body || !sel || busy) return;
    setBusy(true); setErr('');
    const { error } = await supabase.from('chat_messages').insert({ conversation_id: sel.id, sender_type: 'agent', body });
    if (error) { setBusy(false); return setErr(error.message); }
    setReply('');
    if (sel.status !== 'human') await supabase.from('chat_conversations').update({ status: 'human', closed_at: null }).eq('id', sel.id);
    await loadMessages(sel.id); loadConvs(); setBusy(false);
  };
  const remove = async () => {
    if (!window.confirm('حذف المحادثة وكل رسائلها نهائيًا؟ لا يمكن التراجع.')) return;
    const { error } = await supabase.from('chat_conversations').delete().eq('id', sel.id);
    if (error) return setErr(error.message);
    setSelId(null); setMessages([]); loadConvs();
  };

  if (!convs) return err ? <ErrorBox message={err} onRetry={() => { setErr(''); loadConvs(); }} /> : <Loading />;
  const list = convs.filter((c) => inFilter(c, filter));
  const counts = Object.fromEntries(Object.keys(FILTERS).map((f) => [f, convs.filter((c) => inFilter(c, f)).length]));
  const wa = sel && waLink(sel.customer_phone.replace(/^\+/, ''), `مرحبًا ${sel.customer_name}، معك خدمة عملاء Organic Bee Beauty`);

  return (
    <div className="grid gap-4 lg:h-[calc(100vh-11rem)] lg:grid-cols-[21rem_1fr]">
      <section className={`card flex min-h-0 flex-col ${sel ? 'hidden lg:flex' : ''}`}>
        <div className="flex gap-1 border-b border-wine/10 p-2">
          {Object.entries(FILTERS).map(([k, v]) => (
            <button key={k} onClick={() => setFilter(k)} className={`flex-1 rounded-full px-2 py-1.5 text-sm font-bold ${filter === k ? 'bg-wine text-ivory' : 'hover:bg-cream'}`}>{v} ({counts[k]})</button>
          ))}
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {list.length === 0 && <li className="p-6 text-center text-sm text-wine/60">لا توجد محادثات</li>}
          {list.map((c) => (
            <li key={c.id}>
              <button onClick={() => open(c)} className={`w-full border-b border-wine/10 p-3 text-start hover:bg-cream/60 ${c.id === selId ? 'bg-cream' : ''}`}>
                <div className="flex items-center justify-between gap-2">
                  <b className="truncate">{c.customer_name}</b>
                  {c.unread_admin > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[11px] font-bold">{c.unread_admin}</span>}
                </div>
                <p className="truncate text-xs text-wine/70">{c.last_message_preview || '—'}</p>
                <div className="mt-1 flex items-center justify-between text-[11px] text-wine/60">
                  <span className={`rounded-full px-2 py-0.5 text-wine-900 ${STATUS[c.status][1]}`}>{STATUS[c.status][0]}</span>
                  <span>{fmtDate(c.last_message_at)}</span>
                </div>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className={`card min-h-[60vh] min-w-0 flex-col lg:min-h-0 ${sel ? 'flex' : 'hidden lg:flex'}`}>
        {!sel ? <p className="m-auto p-6 text-sm text-wine/60">اختاري محادثة من القائمة</p> : (
          <>
            <div className="flex flex-wrap items-center gap-2 border-b border-wine/10 p-3">
              <button className="rounded-full p-2 hover:bg-cream lg:hidden" onClick={() => setSelId(null)} aria-label="رجوع"><ArrowRight className="h-5 w-5" /></button>
              <div className="min-w-0 flex-1">
                <p className="truncate font-extrabold">{sel.customer_name}</p>
                <p className="flex flex-wrap gap-x-3 text-xs text-wine/70">
                  <a href={`tel:${sel.customer_phone}`} dir="ltr" className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{sel.customer_phone}</a>
                  {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline"><MessageCircle className="h-3 w-3" />واتساب</a>}
                  <span>بدأت {fmtDate(sel.created_at)}</span>
                  {sel.rating && <span>التقييم: {sel.rating}/5</span>}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {sel.status !== 'human' && sel.status !== 'closed' && <button className="btn-primary px-3 py-1.5" onClick={() => setStatus('human', 'انضم موظف خدمة العملاء إلى المحادثة.')}><Headset className="h-4 w-4" /> استلام</button>}
                {sel.status !== 'ai' && sel.status !== 'closed' && <button className="btn-outline px-3 py-1.5" onClick={() => setStatus('ai', 'تمت إعادة المحادثة إلى المساعد الذكي.')}><Bot className="h-4 w-4" /> للمساعد</button>}
                {sel.status !== 'closed' ? <button className="btn-outline px-3 py-1.5" onClick={() => setStatus('closed', 'تم إغلاق المحادثة.')}>إغلاق</button>
                  : <button className="btn-outline px-3 py-1.5" onClick={() => setStatus('human', 'تمت إعادة فتح المحادثة.')}>إعادة فتح</button>}
                <button className="rounded-full p-2 text-red-700 hover:bg-red-50" onClick={remove} aria-label="حذف المحادثة"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-cream/40 p-4" role="log">
              <ChatMessages messages={messages} viewer="admin" urls={urls} products={products} />
              <div ref={endRef} />
            </div>
            <div className="border-t border-wine/10 p-3">
              <Notice>{err}</Notice>
              <div className="flex items-end gap-2">
                <textarea rows={2} className="input flex-1 resize-none" placeholder={sel.status === 'closed' ? 'المحادثة مغلقة، الرد سيعيد فتحها' : 'اكتبي ردّك للعميل…'} value={reply} maxLength={1000}
                  onChange={(e) => setReply(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendReply(); } }} aria-label="رد الموظف" />
                <button className="btn-primary h-10" disabled={busy || !reply.trim()} onClick={sendReply}><Send className="h-4 w-4 -scale-x-100" /> إرسال</button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

export default function ChatAdmin() {
  const [tab, setTab] = useState('inbox');
  const [perm, setPerm] = useState(canDesktopNotify() ? Notification.permission : 'denied');
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="me-auto text-2xl font-extrabold">محادثات العملاء</h1>
        {perm === 'default' && <button className="btn-outline" onClick={async () => setPerm(await enableDesktopNotifications())}><Bell className="h-4 w-4" /> تفعيل إشعارات المتصفح</button>}
        <div className="flex gap-1 rounded-full bg-cream p-1">
          {[['inbox', 'المحادثات'], ['stats', 'الإحصائيات']].map(([k, v]) => <button key={k} onClick={() => setTab(k)} className={`rounded-full px-4 py-1.5 text-sm font-bold ${tab === k ? 'bg-wine text-ivory' : ''}`}>{v}</button>)}
        </div>
      </div>
      {tab === 'inbox' ? <Inbox /> : <Stats />}
    </div>
  );
}
