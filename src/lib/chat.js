import { useEffect, useState } from 'react';
import { supabase } from './supabase';

export const CHAT_LIMITS = { maxFiles: 3, maxBytes: 5 * 1024 * 1024, types: ['image/jpeg', 'image/png', 'image/webp'] };
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

// جلسة مجهولة للزائر (تتطلب تفعيل Anonymous sign-ins في Supabase). لا تُنشأ إلا عند فتح المحادثة.
export async function ensureSession() {
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session;
  const { data: d, error } = await supabase.auth.signInAnonymously();
  if (error || !d.session) throw new Error('تعذر بدء المحادثة الآن. يمكنك التواصل معنا عبر واتساب أو نموذج التواصل.');
  return d.session;
}

export async function uploadChatImage(file, conversationId) {
  if (!CHAT_LIMITS.types.includes(file.type)) throw new Error('الصيغ المسموحة للصور: jpg أو png أو webp');
  if (file.size > CHAT_LIMITS.maxBytes) throw new Error('حجم الصورة يجب ألا يتجاوز 5 ميجابايت');
  const { data } = await supabase.auth.getSession();
  const uid = data.session?.user.id;
  if (!uid) throw new Error('انتهت الجلسة، أعيدي فتح المحادثة');
  const path = `${uid}/${conversationId}/${crypto.randomUUID()}.${EXT[file.type]}`;
  const { error } = await supabase.storage.from('chat-uploads').upload(path, file, { contentType: file.type, cacheControl: '3600' });
  if (error) throw new Error('تعذر رفع الصورة، حاولي مرة أخرى');
  return { path, type: file.type, name: file.name.slice(0, 80) };
}

export async function signedUrls(paths) {
  if (!paths.length) return {};
  const { data } = await supabase.storage.from('chat-uploads').createSignedUrls(paths, 3600);
  return Object.fromEntries((data || []).filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]));
}

export function useSignedUrls(messages) {
  const [urls, setUrls] = useState({});
  useEffect(() => {
    const need = [...new Set(messages.flatMap((m) => (m.attachments || []).map((a) => a.path)))].filter((p) => !urls[p]);
    if (!need.length) return undefined;
    let alive = true;
    signedUrls(need).then((r) => alive && setUrls((u) => ({ ...u, ...r })));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages]);
  return urls;
}

export const SAVED_KEY = 'obb_chat_contact';
export function readSaved() {
  try { return { name: '', phone: '', ...JSON.parse(localStorage.getItem(SAVED_KEY) || '{}') }; } catch { return { name: '', phone: '' }; }
}
export const timeOf = (iso) => new Date(iso).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
