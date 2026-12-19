import { useEffect, useState } from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';
import { Boxes, ClipboardList, LayoutDashboard, LogOut, Mail, MessageSquare, Settings, Tag, Users } from 'lucide-react';
import { supabase } from '../lib/supabase';
import Seo from '../components/Seo';
import { Loading } from '../components/States';
import { Notice } from './ui';
import Dashboard from './Dashboard';
import ProductsAdmin from './ProductsAdmin';
import OrdersAdmin from './OrdersAdmin';
import InventoryAdmin from './InventoryAdmin';
import CouponsAdmin from './CouponsAdmin';
import SettingsAdmin from './SettingsAdmin';
import ChatAdmin from './ChatAdmin';
import ContactAdmin from './ContactAdmin';
import CustomersAdmin from './CustomersAdmin';
import { useAdminAlerts } from './alerts';

function useAdmin() {
  const [st, setSt] = useState({ loading: true, session: null, isAdmin: false });
  useEffect(() => {
    let alive = true;
    const check = async (session) => {
      if (!session || session.user.is_anonymous) return alive && setSt({ loading: false, session: null, isAdmin: false });
      const { data } = await supabase.from('admin_users').select('user_id').eq('user_id', session.user.id).maybeSingle();
      if (alive) setSt({ loading: false, session, isAdmin: Boolean(data) });
    };
    supabase.auth.getSession().then(({ data }) => check(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => setTimeout(() => check(session), 0));
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);
  return st;
}

function Login({ denied }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setErr('بيانات الدخول غير صحيحة');
  };
  return (
    <div className="grid min-h-screen place-items-center bg-cream p-4">
      <Seo title="دخول الإدارة" noindex />
      <form onSubmit={submit} className="card grid w-full max-w-sm gap-4 p-8">
        <h1 className="text-center text-2xl font-extrabold">لوحة تحكم المتجر</h1>
        {denied && <Notice>هذا الحساب ليس لديه صلاحية الإدارة.</Notice>}
        <div><label className="label" htmlFor="em">البريد الإلكتروني</label><input id="em" type="email" dir="ltr" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" /></div>
        <div><label className="label" htmlFor="pw">كلمة المرور</label><input id="pw" type="password" dir="ltr" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" /></div>
        <Notice>{err}</Notice>
        <button className="btn-primary" disabled={busy}>{busy ? 'جاري الدخول…' : 'دخول'}</button>
        {denied && <button type="button" className="text-sm underline" onClick={() => supabase.auth.signOut()}>تسجيل الخروج</button>}
      </form>
    </div>
  );
}

const nav = [['', 'الرئيسية', LayoutDashboard, true], ['products', 'المنتجات والأسعار', Tag], ['orders', 'الطلبات', ClipboardList], ['chat', 'محادثات العملاء', MessageSquare, false, 'chat'], ['contact', 'رسائل التواصل', Mail, false, 'contacts'], ['customers', 'العملاء', Users], ['inventory', 'المخزون', Boxes], ['coupons', 'الخصومات والعروض', Tag], ['settings', 'الإعدادات والصفحة الرئيسية', Settings]];

export default function AdminApp() {
  const { loading, session, isAdmin } = useAdmin();
  const { counts, toast, dismiss } = useAdminAlerts(Boolean(session) && isAdmin);
  if (loading) return <Loading />;
  if (!session || !isAdmin) return <Login denied={Boolean(session)} />;
  return (
    <div className="min-h-screen bg-ivory lg:flex">
      <Seo title="لوحة التحكم" noindex />
      {toast && (
        <button onClick={dismiss} className="fixed end-4 top-4 z-[70] max-w-xs rounded-2xl bg-wine p-4 text-start text-ivory shadow-2xl" role="alert">
          <b className="block">{toast.title}</b><span className="text-sm text-ivory/80">{toast.body}</span>
        </button>
      )}
      <aside className="bg-wine p-4 text-ivory lg:min-h-screen lg:w-64 lg:shrink-0">
        <p className="mb-4 text-lg font-extrabold" dir="ltr">🐝 OBB Admin</p>
        <nav className="flex gap-2 overflow-x-auto lg:grid" aria-label="لوحة التحكم">
          {nav.map(([to, label, Icon, end, badge]) => (
            <NavLink key={to} to={`/admin/${to}`} end={end}
              className={({ isActive }) => `flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold ${isActive ? 'bg-gold text-wine-900' : 'hover:bg-white/10'}`}>
              <Icon className="h-4 w-4" /> {label}
              {badge && counts[badge] > 0 && <span className="ms-auto grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white">{counts[badge]}</span>}
            </NavLink>
          ))}
          <button onClick={() => supabase.auth.signOut()} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-white/10"><LogOut className="h-4 w-4" /> خروج</button>
        </nav>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-8">
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="products" element={<ProductsAdmin />} />
          <Route path="orders" element={<OrdersAdmin />} />
          <Route path="inventory" element={<InventoryAdmin />} />
          <Route path="coupons" element={<CouponsAdmin />} />
          <Route path="chat" element={<ChatAdmin />} />
          <Route path="contact" element={<ContactAdmin />} />
          <Route path="customers" element={<CustomersAdmin />} />
          <Route path="settings" element={<SettingsAdmin />} />
        </Routes>
      </main>
    </div>
  );
}
