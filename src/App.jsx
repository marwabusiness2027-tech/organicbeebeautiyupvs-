import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { isConfigured } from './lib/supabase';
import { CatalogProvider } from './context/CatalogContext';
import { CartProvider } from './context/CartContext';
import Layout from './components/Layout';
import { Loading } from './components/States';
import Home from './pages/Home';
import Products from './pages/Products';
import ProductDetail from './pages/ProductDetail';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import Track from './pages/Track';
import { About, Contact, Privacy, Returns, NotFound } from './pages/Static';

const AdminApp = lazy(() => import('./admin/AdminApp'));

function SetupNotice() {
  return (
    <div dir="rtl" className="grid min-h-screen place-items-center bg-ivory p-6">
      <div className="card max-w-lg p-8 text-center">
        <h1 className="mb-3 text-2xl font-extrabold text-wine">الموقع يحتاج إلى ربط Supabase</h1>
        <p className="text-sm leading-7">أنشئي ملف <code dir="ltr">.env</code> من <code dir="ltr">.env.example</code> وضعي فيه <code dir="ltr">VITE_SUPABASE_URL</code> و <code dir="ltr">VITE_SUPABASE_ANON_KEY</code> ثم أعيدي تشغيل الموقع. التفاصيل في README.</p>
      </div>
    </div>
  );
}

export default function App() {
  if (!isConfigured) return <SetupNotice />;
  return (
    <CatalogProvider>
      <CartProvider>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/admin/*" element={<AdminApp />} />
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="products" element={<Products />} />
              <Route path="category/:slug" element={<Products />} />
              <Route path="product/:slug" element={<ProductDetail />} />
              <Route path="cart" element={<Cart />} />
              <Route path="checkout" element={<Checkout />} />
              <Route path="track" element={<Track />} />
              <Route path="about" element={<About />} />
              <Route path="contact" element={<Contact />} />
              <Route path="privacy" element={<Privacy />} />
              <Route path="returns" element={<Returns />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </Suspense>
      </CartProvider>
    </CatalogProvider>
  );
}
