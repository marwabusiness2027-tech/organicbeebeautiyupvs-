import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';

function beep() {
  try {
    const C = window.AudioContext || window.webkitAudioContext;
    const ctx = new C(); const o = ctx.createOscillator(); const g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination); o.frequency.value = 880; g.gain.value = 0.05; o.start();
    setTimeout(() => { o.stop(); ctx.close(); }, 180);
  } catch { /* المتصفح منع الصوت */ }
}

export const canDesktopNotify = () => typeof Notification !== 'undefined';
export const enableDesktopNotifications = () => (canDesktopNotify() ? Notification.requestPermission() : Promise.resolve('denied'));

// عدّادات الشارات + إشعارات لحظية للرسائل الجديدة وطلبات التحويل لموظف
export function useAdminAlerts(enabled) {
  const [counts, setCounts] = useState({ chat: 0, contacts: 0 });
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const notify = useCallback((title, body) => {
    setToast({ title, body }); beep();
    clearTimeout(timer.current); timer.current = setTimeout(() => setToast(null), 6000);
    if (canDesktopNotify() && Notification.permission === 'granted' && document.hidden) {
      try { new Notification(title, { body, tag: 'obb-admin' }); } catch { /* غير مدعوم */ }
    }
  }, []);

  const refresh = useCallback(async () => {
    const [a, b, c] = await Promise.all([
      supabase.from('chat_conversations').select('id', { count: 'exact', head: true }).eq('status', 'waiting_human'),
      supabase.from('chat_conversations').select('id', { count: 'exact', head: true }).gt('unread_admin', 0).neq('status', 'closed'),
      supabase.from('contact_messages').select('id', { count: 'exact', head: true }).eq('status', 'new'),
    ]);
    // وصلت رسالة جديدة؟ نعدّ المحادثات المنتظرة + غير المقروءة كرقم واحد للتنبيه
    setCounts({ chat: Math.max(a.count || 0, b.count || 0), contacts: c.count || 0 });
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    refresh();
    document.title = 'لوحة التحكم';
    const ch = supabase.channel('admin-alerts')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, (p) => {
        if (p.new.sender_type === 'customer') notify('رسالة جديدة من عميل', p.new.body || 'أرسل صورة');
        refresh();
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'chat_conversations' }, (p) => {
        if (p.new.status === 'waiting_human' && p.old?.status && p.old.status !== 'waiting_human') notify('عميل يطلب موظف خدمة العملاء', p.new.customer_name);
        refresh();
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'contact_messages' }, (p) => {
        notify(p.new.kind === 'complaint' ? 'شكوى جديدة' : 'استفسار جديد', p.new.name);
        refresh();
      })
      .subscribe();
    const t = setInterval(refresh, 60000);
    return () => { clearInterval(t); clearTimeout(timer.current); supabase.removeChannel(ch); };
  }, [enabled, refresh, notify]);

  return { counts, toast, dismiss: () => setToast(null) };
}
