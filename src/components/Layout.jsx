import { Outlet, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import Header from './Header';
import Footer from './Footer';
import WhatsAppButton from './WhatsAppButton';
import ContactHub from './contact/ContactHub';
import { useCatalog } from '../context/CatalogContext';
import { ErrorBox, Loading } from './States';

export default function Layout() {
  const { pathname } = useLocation();
  const { loading, error, reload } = useCatalog();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        {loading ? <Loading /> : error ? <ErrorBox message={error} onRetry={reload} /> : <Outlet />}
      </main>
      <Footer />
      <WhatsAppButton />
      <ContactHub />
    </div>
  );
}
