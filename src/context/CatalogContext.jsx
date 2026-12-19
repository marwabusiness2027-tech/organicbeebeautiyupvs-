import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const Ctx = createContext(null);
export const useCatalog = () => useContext(Ctx);

export function CatalogProvider({ children }) {
  const [state, setState] = useState({ loading: true, error: null, categories: [], products: [], settings: {} });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const [c, p, s] = await Promise.all([
        supabase.from('categories').select('*').order('sort_order'),
        supabase.from('products').select('*').eq('is_active', true).order('sort_order').order('created_at'),
        supabase.from('site_settings').select('key,value'),
      ]);
      const err = c.error || p.error || s.error;
      if (err) throw err;
      setState({
        loading: false, error: null, categories: c.data, products: p.data,
        settings: Object.fromEntries(s.data.map((r) => [r.key, r.value])),
      });
    } catch (e) {
      setState((x) => ({ ...x, loading: false, error: e.message || 'تعذر تحميل البيانات' }));
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  return <Ctx.Provider value={{ ...state, reload: load }}>{children}</Ctx.Provider>;
}
