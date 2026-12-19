-- تشديد صلاحيات الدوال: لا يُسمح إلا بما تحتاجه الواجهة
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.place_order(jsonb, jsonb, text) to anon, authenticated;
grant execute on function public.preview_coupon(text, jsonb) to anon, authenticated;
grant execute on function public.track_order(text, text) to anon, authenticated;
grant execute on function public.submit_contact(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.chat_start(text, text), public.chat_send(uuid, text, jsonb), public.chat_request_human(uuid),
  public.chat_close(uuid), public.chat_rate(uuid, int, text), public.chat_stats() to authenticated;

alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
