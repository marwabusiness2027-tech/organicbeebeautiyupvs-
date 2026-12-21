import { Link } from 'react-router-dom';
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import Seo from '../components/Seo';
import { Empty } from '../components/States';
import { useCatalog } from '../context/CatalogContext';
import ContactForm from '../components/contact/ContactForm';
import { waLink } from '../lib/format';
import InstagramIcon from '../components/InstagramIcon';
import FacebookIcon from '../components/FacebookIcon';

function TextPage({ title, text }) {
  return (
    <div className="container-x max-w-3xl py-10">
      <Seo title={title} description={title} />
      <h1 className="section-title">{title}</h1>
      <div className="card whitespace-pre-line p-6 leading-9">{text}</div>
    </div>
  );
}

export const About = () => { const { settings } = useCatalog(); return <TextPage title="من نحن" text={settings.about_text} />; };
export const Privacy = () => { const { settings } = useCatalog(); return <TextPage title="سياسة الخصوصية" text={settings.policy_privacy} />; };
export const Returns = () => { const { settings } = useCatalog(); return <TextPage title="سياسة الاستبدال والاسترجاع" text={settings.policy_returns} />; };

export function Contact() {
  const { settings: s } = useCatalog();
  const wa = waLink(s.whatsapp_number, 'مرحبًا، لدي استفسار');
  const rows = [
    wa && { Icon: MessageCircle, label: 'واتساب', href: wa, text: 'ابدئي محادثة' },
    s.instagram_url && { Icon: InstagramIcon, label: 'انستجرام', href: s.instagram_url, text: 'تابعينا على انستجرام' },
    s.facebook_url && { Icon: FacebookIcon, label: 'فيسبوك', href: s.facebook_url, text: 'تابعينا على فيسبوك' },
    s.contact_phone && { Icon: Phone, label: 'الهاتف', href: `tel:${s.contact_phone}`, text: s.contact_phone, ltr: true },
    s.contact_email && { Icon: Mail, label: 'البريد الإلكتروني', href: `mailto:${s.contact_email}`, text: s.contact_email, ltr: true },
    s.contact_address && { Icon: MapPin, label: 'العنوان', text: s.contact_address },
  ].filter(Boolean);
  return (
    <div className="container-x max-w-2xl py-10">
      <Seo title="اتصل بنا" description="تواصلي مع Organic Bee Beauty" />
      <h1 className="section-title">اتصل بنا</h1>
      {rows.length === 0 ? <Empty title="بيانات التواصل ستظهر هنا قريبًا" /> : (
        <ul className="grid gap-3">
          {rows.map(({ Icon, label, href, text, ltr }) => (
            <li key={label} className="card flex items-center gap-4 p-4">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-gold-100"><Icon className="h-5 w-5" /></span>
              <div><p className="text-xs text-wine/60">{label}</p>
                {href ? <a href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer" className="font-bold" dir={ltr ? 'ltr' : undefined}>{text}</a> : <p className="font-bold">{text}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
      <section className="card mt-8 p-6">
        <h2 className="mb-4 text-xl font-extrabold">أرسلي لنا رسالة</h2>
        <ContactForm />
      </section>
    </div>
  );
}

export const NotFound = () => <Empty title="الصفحة غير موجودة"><Link to="/" className="underline">العودة للرئيسية</Link></Empty>;
