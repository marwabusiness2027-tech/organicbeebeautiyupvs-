import { useEffect, useState } from 'react';
import { Bot, Mail, MessageCircle, Phone, X } from 'lucide-react';
import { useCatalog } from '../../context/CatalogContext';
import ChatPanel from './ChatPanel';
import ContactForm from './ContactForm';

export default function ContactHub() {
  const { settings } = useCatalog();
  const [menu, setMenu] = useState(false);
  const [panel, setPanel] = useState(null); // 'chat' | 'form'
  const chatOn = settings.chat_enabled !== 'false';
  const phone = settings.contact_phone;

  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') { setMenu(false); setPanel(null); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const item = 'flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold text-wine hover:bg-cream';
  return (
    <>
      {menu && (
        <div className="fixed bottom-24 end-5 z-50 w-64 rounded-3xl bg-white p-2 shadow-2xl ring-1 ring-wine/10" role="menu">
          {chatOn && <button role="menuitem" className={item} onClick={() => { setPanel('chat'); setMenu(false); }}><Bot className="h-5 w-5 text-gold-600" /> اسألي المساعد الذكي</button>}
          {phone && <a role="menuitem" className={item} href={`tel:${phone}`}><Phone className="h-5 w-5 text-gold-600" /> اتصلي بنا</a>}
          <button role="menuitem" className={item} onClick={() => { setPanel('form'); setMenu(false); }}><Mail className="h-5 w-5 text-gold-600" /> أرسلي رسالة</button>
        </div>
      )}
      {panel === 'chat' && <ChatPanel onClose={() => setPanel(null)} />}
      {panel === 'form' && (
        <div className="fixed inset-0 z-[55] grid place-items-center overflow-y-auto bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="نموذج التواصل">
          <div className="card my-6 w-full max-w-md p-6">
            <div className="mb-3 flex items-center justify-between"><h2 className="text-xl font-extrabold">تواصلي معنا</h2><button onClick={() => setPanel(null)} className="rounded-full p-2 hover:bg-cream" aria-label="إغلاق"><X /></button></div>
            <ContactForm onDone={() => setPanel(null)} />
          </div>
        </div>
      )}
      {panel !== 'chat' && (
        <button onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label={menu ? 'إغلاق قائمة التواصل' : 'تواصلي معنا'}
          className="fixed bottom-5 end-5 z-50 grid h-14 w-14 place-items-center rounded-full bg-wine text-ivory shadow-lg transition hover:scale-110">
          {menu ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
        </button>
      )}
    </>
  );
}
