import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, Headset, ImagePlus, Loader2, Send, Star, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { CHAT_LIMITS, SAVED_KEY, ensureSession, readSaved, uploadChatImage, useSignedUrls } from '../../lib/chat';
import { useCatalog } from '../../context/CatalogContext';
import { waLink } from '../../lib/format';
import ChatMessages from './ChatMessages';

const QUICK = ['ما سعر شامبو الأرجان والعسل؟', 'عايزة ترشيح لروتين للشعر الجاف', 'كم تكلفة الشحن؟', 'عندكم إيه للعناية بالبشرة؟'];
const STATUS_TEXT = { ai: 'المساعد الذكي', waiting_human: 'في انتظار موظف خدمة العملاء…', human: 'موظف خدمة العملاء', closed: 'المحادثة مغلقة' };

export default function ChatPanel({ onClose }) {
  const { settings, products } = useCatalog();
  const [phase, setPhase] = useState('loading'); // loading | form | chat | error
  const [fatal, setFatal] = useState('');
  const [conv, setConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]); // [{file, preview}]
  const [busy, setBusy] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [notice, setNotice] = useState('');
  const [aiDown, setAiDown] = useState(false);
  const [form, setForm] = useState(readSaved);
  const [formErr, setFormErr] = useState('');
  const endRef = useRef(null);
  const urls = useSignedUrls(messages);
  const wa = waLink(settings.whatsapp_number);

  // بدء الجلسة واسترجاع المحادثة المفتوحة (إن وجدت)
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const session = await ensureSession();
        const { data, error } = await supabase.from('chat_conversations').select('*').eq('visitor_id', session.user.id)
          .neq('status', 'closed').order('created_at', { ascending: false }).limit(1);
        if (error) throw error;
        if (!alive) return;
        if (data.length) { setConv(data[0]); setPhase('chat'); } else setPhase('form');
      } catch (e) { if (alive) { setFatal(e.message || 'تعذر بدء المحادثة'); setPhase('error'); } }
    })();
    return () => { alive = false; };
  }, []);

  const loadMessages = useCallback(async (id) => {
    const { data, error } = await supabase.from('chat_messages').select('*').eq('conversation_id', id).order('created_at');
    if (!error) setMessages(data);
  }, []);
  const refreshConv = useCallback(async (id) => {
    const { data } = await supabase.from('chat_conversations').select('*').eq('id', id).maybeSingle();
    if (data) setConv(data);
    return data;
  }, []);

  // تحديث لحظي (Realtime) + استعلام احتياطي كل 10 ثوانٍ
  useEffect(() => {
    if (!conv?.id) return undefined;
    const id = conv.id;
    loadMessages(id);
    const ch = supabase.channel(`chat-${id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `conversation_id=eq.${id}` },
        ({ new: m }) => setMessages((cur) => (cur.some((x) => x.id === m.id) ? cur : [...cur, m])))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'chat_conversations', filter: `id=eq.${id}` },
        ({ new: c }) => setConv((cur) => ({ ...cur, ...c })))
      .subscribe();
    const t = setInterval(() => { loadMessages(id); refreshConv(id); }, 10000);
    return () => { clearInterval(t); supabase.removeChannel(ch); };
  }, [conv?.id, loadMessages, refreshConv]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [messages, thinking, phase]);
  useEffect(() => () => files.forEach((f) => URL.revokeObjectURL(f.preview)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const startChat = async (e) => {
    e.preventDefault(); setFormErr('');
    const name = form.name.trim(); const phone = form.phone.replace(/[\s-]/g, '');
    if (name.length < 2) return setFormErr('يرجى إدخال الاسم');
    if (!/^\+?[0-9]{10,14}$/.test(phone)) return setFormErr('رقم الهاتف غير صحيح');
    setBusy(true);
    const { data: id, error } = await supabase.rpc('chat_start', { p_name: name, p_phone: phone });
    if (error) { setBusy(false); return setFormErr(error.message); }
    try { localStorage.setItem(SAVED_KEY, JSON.stringify({ name, phone })); } catch { /* غير متاح */ }
    const c = await refreshConv(id);
    setMessages([]); setAiDown(false); setNotice(''); setBusy(false);
    if (c) setPhase('chat');
  };

  const askAi = async (id) => {
    setThinking(true);
    try {
      const { error } = await supabase.functions.invoke('chat-ai', { body: { conversation_id: id } });
      if (error) throw error;
      setAiDown(false);
    } catch {
      setAiDown(true);
      setNotice('المساعد الذكي غير متاح الآن. يمكنك طلب التحدث مع موظف خدمة العملاء.');
    } finally {
      setThinking(false);
      await loadMessages(id); await refreshConv(id);
    }
  };

  const send = async (override) => {
    const body = (typeof override === 'string' ? override : text).trim();
    if (busy || !conv || (!body && !files.length)) return;
    setBusy(true); setNotice('');
    try {
      const atts = [];
      for (const f of files) atts.push(await uploadChatImage(f.file, conv.id));
      const { error } = await supabase.rpc('chat_send', { p_conversation: conv.id, p_body: body, p_attachments: atts });
      if (error) throw error;
      files.forEach((f) => URL.revokeObjectURL(f.preview));
      setText(''); setFiles([]);
      await loadMessages(conv.id);
      const fresh = await refreshConv(conv.id);
      if ((fresh?.status ?? conv.status) === 'ai') await askAi(conv.id);
    } catch (e) { setNotice(e.message || 'تعذر الإرسال'); } finally { setBusy(false); }
  };

  const pickFiles = (e) => {
    const picked = [...e.target.files]; e.target.value = '';
    const room = CHAT_LIMITS.maxFiles - files.length;
    const ok = [];
    for (const file of picked) {
      if (!CHAT_LIMITS.types.includes(file.type)) { setNotice('الصيغ المسموحة للصور: jpg أو png أو webp'); continue; }
      if (file.size > CHAT_LIMITS.maxBytes) { setNotice('حجم الصورة يجب ألا يتجاوز 5 ميجابايت'); continue; }
      ok.push({ file, preview: URL.createObjectURL(file) });
    }
    if (ok.length > room) setNotice(`يمكن إرسال ${CHAT_LIMITS.maxFiles} صور كحد أقصى`);
    setFiles((cur) => [...cur, ...ok.slice(0, Math.max(room, 0))]);
  };
  const dropFile = (i) => setFiles((cur) => { URL.revokeObjectURL(cur[i].preview); return cur.filter((_, j) => j !== i); });

  const requestHuman = async () => {
    setNotice('');
    const { error } = await supabase.rpc('chat_request_human', { p_conversation: conv.id });
    if (error) return setNotice(error.message);
    await loadMessages(conv.id); await refreshConv(conv.id);
  };
  const endChat = async () => {
    const { error } = await supabase.rpc('chat_close', { p_conversation: conv.id });
    if (error) return setNotice(error.message);
    await loadMessages(conv.id); await refreshConv(conv.id);
  };
  const rate = async (n) => {
    const { error } = await supabase.rpc('chat_rate', { p_conversation: conv.id, p_rating: n, p_comment: null });
    if (error) return setNotice(error.message);
    await refreshConv(conv.id);
  };
  const newChat = () => { setConv(null); setMessages([]); setAiDown(false); setNotice(''); setPhase('form'); };

  const onKey = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };
  const status = conv?.status;
  const closed = status === 'closed';

  return (
    <div role="dialog" aria-label="المحادثة" className="fixed inset-0 z-[55] flex flex-col overflow-hidden bg-ivory sm:inset-auto sm:bottom-24 sm:end-5 sm:h-[36rem] sm:max-h-[calc(100vh-7rem)] sm:w-[24rem] sm:rounded-3xl sm:border sm:border-wine/10 sm:shadow-2xl">
      <header className="flex items-center gap-3 bg-wine px-4 py-3 text-ivory">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-gold text-wine-900">{status === 'human' || status === 'waiting_human' ? <Headset className="h-5 w-5" /> : <Bot className="h-5 w-5" />}</span>
        <div className="min-w-0 flex-1">
          <p className="font-extrabold leading-tight">Organic Bee Beauty</p>
          <p className="truncate text-xs text-ivory/80">{conv ? STATUS_TEXT[status] : 'تواصلي معنا'}</p>
        </div>
        <button onClick={onClose} className="rounded-full p-2 hover:bg-white/10" aria-label="إغلاق المحادثة"><X className="h-5 w-5" /></button>
      </header>

      {phase === 'loading' && <div className="grid flex-1 place-items-center text-wine" role="status"><Loader2 className="h-6 w-6 animate-spin" /></div>}

      {phase === 'error' && (
        <div className="grid flex-1 place-content-center gap-3 p-6 text-center">
          <p className="text-sm" role="alert">{fatal}</p>
          {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn bg-[#25D366] text-white">تواصلي عبر واتساب</a>}
        </div>
      )}

      {phase === 'form' && (
        <form onSubmit={startChat} className="flex flex-1 flex-col gap-3 overflow-y-auto p-5" noValidate>
          <p className="text-sm leading-7">{settings.chat_greeting}</p>
          <div><label className="label" htmlFor="ch-name">الاسم</label><input id="ch-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" maxLength={100} /></div>
          <div><label className="label" htmlFor="ch-phone">رقم الهاتف</label><input id="ch-phone" className="input" dir="ltr" inputMode="tel" autoComplete="tel" placeholder="01xxxxxxxxx" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          {formErr && <p className="text-sm text-red-700" role="alert">{formErr}</p>}
          <button className="btn-primary" disabled={busy}>{busy ? 'جاري البدء…' : 'ابدئي المحادثة'}</button>
          <p className="text-xs leading-6 text-wine/60">نحفظ المحادثة والصور لخدمتك ويطّلع عليها فريق المتجر، ويعالج مزوّد ذكاء اصطناعي نصوصها لتوليد الردود. التفاصيل في <Link to="/privacy" onClick={onClose} className="underline">سياسة الخصوصية</Link>.</p>
        </form>
      )}

      {phase === 'chat' && conv && (
        <>
          <div className="flex flex-1 flex-col gap-3 overflow-y-auto bg-cream/40 p-4" role="log" aria-live="polite">
            <p className="mx-auto max-w-[95%] rounded-2xl bg-white p-3 text-center text-xs leading-6 text-wine/80 shadow-soft">
              {settings.chat_greeting}
              <span className="mt-1 block text-[11px] text-wine/50">المساعد الذكي قد يخطئ، راجعي بيانات المنتج. لا يقدّم تشخيصًا طبيًا ولا يضمن نتائج.</span>
            </p>
            {messages.length === 0 && status === 'ai' && (
              <div className="flex flex-wrap justify-center gap-2">
                {QUICK.map((q) => <button key={q} type="button" onClick={() => send(q)} disabled={busy} className="rounded-full border border-wine/20 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-wine hover:text-ivory">{q}</button>)}
              </div>
            )}
            <ChatMessages messages={messages} viewer="customer" urls={urls} products={products} />
            {thinking && <p className="self-end rounded-2xl bg-white px-3 py-2 text-xs text-wine/70 shadow-soft" role="status"><Loader2 className="me-1 inline h-3 w-3 animate-spin" />المساعد يكتب…</p>}
            {status === 'waiting_human' && <p className="rounded-xl bg-gold-100 p-3 text-center text-xs">طلبك وصل لفريق خدمة العملاء. إن كان الأمر عاجلًا{wa ? <> يمكنك مراسلتنا على <a href={wa} target="_blank" rel="noopener noreferrer" className="font-bold underline">واتساب</a></> : ' اتصلي بنا'}.</p>}
            {closed && !conv.rating && (
              <div className="rounded-2xl bg-white p-4 text-center shadow-soft">
                <p className="mb-2 text-sm font-bold">كيف كانت تجربتك؟</p>
                <div className="flex justify-center gap-1" role="group" aria-label="التقييم">
                  {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" onClick={() => rate(n)} aria-label={`${n} من 5`} className="p-1 text-gold hover:scale-110"><Star className="h-7 w-7" /></button>)}
                </div>
              </div>
            )}
            {closed && conv.rating && <p className="text-center text-sm font-bold">شكرًا لتقييمك!</p>}
            <div ref={endRef} />
          </div>

          {closed ? (
            <div className="border-t border-wine/10 p-3"><button className="btn-primary w-full" onClick={newChat}>محادثة جديدة</button></div>
          ) : (
            <div className="border-t border-wine/10 bg-white p-3">
              {notice && <p className="mb-2 rounded-xl bg-red-50 p-2 text-xs text-red-800" role="alert">{notice}</p>}
              {files.length > 0 && (
                <div className="mb-2 flex gap-2">
                  {files.map((f, i) => (
                    <div key={f.preview} className="relative h-14 w-14">
                      <img src={f.preview} alt="" className="h-full w-full rounded-lg bg-cream object-contain" />
                      <button type="button" onClick={() => dropFile(i)} className="absolute -end-1 -top-1 rounded-full bg-wine p-0.5 text-ivory" aria-label="حذف الصورة"><X className="h-3 w-3" /></button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex items-end gap-2">
                <label className="cursor-pointer rounded-full p-2 text-wine hover:bg-cream" title="إرفاق صورة" aria-label="إرفاق صورة">
                  <ImagePlus className="h-5 w-5" />
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={pickFiles} />
                </label>
                <textarea rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} maxLength={1000} placeholder="اكتبي رسالتك…" aria-label="رسالتك" className="input max-h-28 flex-1 resize-none" />
                <button type="button" onClick={() => send()} disabled={busy || (!text.trim() && !files.length)} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-wine text-ivory disabled:opacity-40" aria-label="إرسال">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4 -scale-x-100" />}
                </button>
              </div>
              <div className="mt-2 flex items-center justify-between text-xs">
                {status === 'ai' ? <button type="button" onClick={requestHuman} className="font-bold text-gold-600 underline">{aiDown ? 'التحدث مع موظف' : 'أريد التحدث مع موظف'}</button> : <span />}
                <button type="button" onClick={endChat} className="text-wine/60 underline">إنهاء المحادثة</button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
