import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { effectivePrice, parseRates } from '../lib/format';
import { useCatalog } from './CatalogContext';

const KEY = 'obb_cart_v1';
const Ctx = createContext(null);
export const useCart = () => useContext(Ctx);

function read() {
  try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v : []; } catch { return []; }
}
const num = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));

export function CartProvider({ children }) {
  const { products, settings } = useCatalog();
  const [raw, setRaw] = useState(read);
  const [coupon, setCoupon] = useState(null); // { code, discount }
  const [governorate, setGovernorate] = useState('');

  // السلة تبقى محفوظة حتى بعد إغلاق الموقع
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(raw)); } catch { /* التخزين غير متاح */ } }, [raw]);
  useEffect(() => { setCoupon(null); }, [raw]);

  const lines = useMemo(() => raw.map((r) => {
    const product = products.find((p) => p.id === r.productId);
    if (!product) return null;
    const price = effectivePrice(product);
    if (price == null) return null;
    return { key: `${r.productId}|${r.variant || ''}`, productId: r.productId, variant: r.variant || null, qty: r.qty, product, price, total: price * r.qty };
  }).filter(Boolean), [raw, products]);

  const add = useCallback((product, variant = null, qty = 1) => {
    setRaw((cur) => {
      const i = cur.findIndex((x) => x.productId === product.id && (x.variant || null) === variant);
      if (i >= 0) return cur.map((x, j) => (j === i ? { ...x, qty: Math.min(x.qty + qty, 99) } : x));
      return [...cur, { productId: product.id, variant, qty: Math.min(qty, 99) }];
    });
  }, []);
  const setQty = useCallback((key, qty) => setRaw((cur) => cur.map((x) => (`${x.productId}|${x.variant || ''}` === key ? { ...x, qty: Math.max(1, Math.min(99, qty)) } : x))), []);
  const remove = useCallback((key) => setRaw((cur) => cur.filter((x) => `${x.productId}|${x.variant || ''}` !== key)), []);
  const clear = useCallback(() => setRaw([]), []);

  const payloadItems = useMemo(() => lines.map((l) => ({ product_id: l.productId, variant: l.variant, qty: l.qty })), [lines]);

  const applyCoupon = useCallback(async (code) => {
    const { data, error } = await supabase.rpc('preview_coupon', { p_code: code, p_items: payloadItems });
    if (error) throw new Error(error.message);
    setCoupon({ code: data.code, discount: Number(data.discount) });
  }, [payloadItems]);

  const subtotal = lines.reduce((s, l) => s + l.total, 0);
  const discount = coupon?.discount || 0;
  const rates = useMemo(() => parseRates(settings.shipping_rates), [settings.shipping_rates]);
  const hasRates = Object.keys(rates).length > 0;
  const defaultFee = num(settings.shipping_fee);
  const fee = governorate && rates[governorate] != null ? rates[governorate] : defaultFee;
  const threshold = num(settings.free_shipping_threshold);
  // null = غير محدد بعد (قبل اختيار المحافظة، أو محافظة بلا سعر)
  const shipping = fee == null ? null : threshold != null && subtotal - discount >= threshold ? 0 : fee;
  const shippingNote = shipping != null ? null : hasRates && !governorate ? 'يحدد حسب المحافظة' : 'يحدد عند تأكيد الطلب';
  const total = subtotal - discount + (shipping || 0);
  const count = lines.reduce((s, l) => s + l.qty, 0);

  return (
    <Ctx.Provider value={{ lines, count, subtotal, discount, shipping, shippingNote, governorate, setGovernorate, total, coupon, add, setQty, remove, clear, applyCoupon, clearCoupon: () => setCoupon(null), payloadItems }}>
      {children}
    </Ctx.Provider>
  );
}
