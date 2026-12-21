import { Link } from 'react-router-dom';
import { useCatalog } from '../context/CatalogContext';
import { waLink } from '../lib/format';
import InstagramIcon from './InstagramIcon';
import FacebookIcon from './FacebookIcon';

export default function Footer() {
  const { settings: s } = useCatalog();
  const wa = waLink(s.whatsapp_number);
  return (
    <footer className="mt-16 bg-wine text-ivory">
      <div className="container-x grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="mb-2 text-lg font-extrabold" dir="ltr">🐝 Organic Bee Beauty</p>
          <p className="text-sm leading-7 text-ivory/80">عناية طبيعية بالشعر والبشرة والجسم.</p>
        </div>
        <div>
          <p className="mb-3 font-bold text-gold">تسوقي</p>
          <ul className="grid gap-2 text-sm text-ivory/80">
            <li><Link to="/category/hair">منتجات الشعر</Link></li><li><Link to="/category/skin">منتجات البشرة</Link></li>
            <li><Link to="/category/body">منتجات الجسم</Link></li><li><Link to="/products">جميع المنتجات</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 font-bold text-gold">المعلومات</p>
          <ul className="grid gap-2 text-sm text-ivory/80">
            <li><Link to="/about">من نحن</Link></li><li><Link to="/contact">اتصل بنا</Link></li><li><Link to="/track">متابعة الطلب</Link></li>
            <li><Link to="/privacy">سياسة الخصوصية</Link></li><li><Link to="/returns">سياسة الاستبدال والاسترجاع</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 font-bold text-gold">تواصلي معنا</p>
          <ul className="grid gap-2 text-sm text-ivory/80">
            {s.contact_phone && <li dir="ltr" className="text-end"><a href={`tel:${s.contact_phone}`}>{s.contact_phone}</a></li>}
            {s.contact_email && <li><a href={`mailto:${s.contact_email}`}>{s.contact_email}</a></li>}
            {wa && <li><a href={wa} target="_blank" rel="noopener noreferrer">واتساب</a></li>}
            {s.instagram_url && <li><a href={s.instagram_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2"><InstagramIcon className="h-4 w-4" /> تابعينا على انستجرام</a></li>}
            {s.facebook_url && <li><a href={s.facebook_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2"><FacebookIcon className="h-4 w-4" /> تابعينا على فيسبوك</a></li>}
            {!s.contact_phone && !s.contact_email && !wa && !s.instagram_url && !s.facebook_url && <li>بيانات التواصل تضاف من لوحة التحكم</li>}
          </ul>
        </div>
      </div>
      <div className="border-t border-ivory/10 py-4 text-center text-xs text-ivory/60">© {new Date().getFullYear()} Organic Bee Beauty. جميع الحقوق محفوظة.</div>
    </footer>
  );
}
