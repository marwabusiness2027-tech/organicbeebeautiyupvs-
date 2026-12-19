import { useCallback, useEffect, useState } from 'react';
import { Mail, MessageCircle, Phone } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { fmtDate, waLink } from '../lib/format';
import { ErrorBox, Loading } from '../components/States';

const ST = { new: ['جديدة', 'bg-blue-100'], read: ['مقروءة', 'bg-yellow-100'], done: ['تمت المعالجة', 'bg-green-100'] };

export default function ContactAdmin() {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const [status, setStatus] = useState('');
  const [kind, setKind] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('contact_messages').select('*').order('created_at', { ascending: false }).limit(300);
    if (error) return setErr(error.message);
    setRows(data);
  }, []);
  useEffect(() => { load(); }, [load]);

  const set = async (id, s) => {
    const { error } = await supabase.from('contact_messages').update({ status: s }).eq('id', id);
    if (error) setErr(error.message); else load();
  };

  if (err) return <ErrorBox message={err} onRetry={() => { setErr(''); load(); }} />;
  if (!rows) return <Loading />;
  const list = rows.filter((r) => (!status || r.status === status) && (!kind || r.kind === kind));
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="me-auto text-2xl font-extrabold">رسائل التواصل</h1>
        <select className="input w-auto" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="النوع"><option value="">الاستفسارات والشكاوى</option><option value="inquiry">استفسارات</option><option value="complaint">شكاوى</option></select>
        <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="الحالة"><option value="">كل الحالات</option>{Object.entries(ST).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select>
      </div>
      {list.length === 0 && <p className="card p-8 text-center text-sm text-wine/60">لا توجد رسائل</p>}
      {list.map((r) => {
        const wa = waLink(r.phone.replace(/^\+/, ''), `مرحبًا ${r.name}، بخصوص رسالتك إلى Organic Bee Beauty`);
        return (
          <article key={r.id} className="card p-4">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-3 py-0.5 text-xs font-bold ${r.kind === 'complaint' ? 'bg-red-100' : 'bg-cream'}`}>{r.kind === 'complaint' ? 'شكوى' : 'استفسار'}</span>
              <span className={`rounded-full px-3 py-0.5 text-xs font-bold ${ST[r.status][1]}`}>{ST[r.status][0]}</span>
              <b>{r.name}</b>
              <span className="ms-auto text-xs text-wine/60">{fmtDate(r.created_at)}</span>
            </div>
            <p className="mb-3 whitespace-pre-wrap text-sm leading-7">{r.message}</p>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <a href={`tel:${r.phone}`} dir="ltr" className="inline-flex items-center gap-1"><Phone className="h-4 w-4" />{r.phone}</a>
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline"><MessageCircle className="h-4 w-4" />واتساب</a>}
              {r.email && <a href={`mailto:${r.email}`} dir="ltr" className="inline-flex items-center gap-1"><Mail className="h-4 w-4" />{r.email}</a>}
              <span className="ms-auto flex gap-2">
                {r.status === 'new' && <button className="btn-outline px-3 py-1.5" onClick={() => set(r.id, 'read')}>تحديد كمقروءة</button>}
                {r.status !== 'done' && <button className="btn-primary px-3 py-1.5" onClick={() => set(r.id, 'done')}>تمت المعالجة</button>}
              </span>
            </div>
          </article>
        );
      })}
    </div>
  );
}
