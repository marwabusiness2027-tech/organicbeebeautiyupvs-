import { MessageCircle } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { waLink } from '../lib/format';

// يظهر فقط عند ضبط رقم واتساب من لوحة التحكم (لا يوجد رقم افتراضي)
export default function WhatsAppButton() {
  const { settings } = useCatalog();
  const href = waLink(settings.whatsapp_number, 'مرحبًا، لدي استفسار عن منتجات Organic Bee Beauty');
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label="تواصلي معنا عبر واتساب"
      className="fixed bottom-5 start-5 z-50 grid h-14 w-14 place-items-center rounded-full bg-[#25D366] text-white shadow-lg transition hover:scale-110">
      <MessageCircle className="h-7 w-7" />
    </a>
  );
}
