-- نظام التواصل: دردشة (مساعد ذكي + موظف) ونموذج تواصل
-- يتطلب تفعيل Anonymous sign-ins من Supabase: Authentication > Sign In / Providers

-- ============ الجداول ============
create table public.chat_conversations (
  id uuid primary key default gen_random_uuid(),
  visitor_id uuid not null,                              -- auth.uid() للزائر (حساب مجهول)
  customer_name text not null,
  customer_phone text not null,
  status text not null default 'ai' check (status in ('ai','waiting_human','human','closed')),
  last_message_at timestamptz not null default now(),
  last_message_preview text,
  unread_admin int not null default 0,
  rating int check (rating between 1 and 5),
  rating_comment text,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create index on public.chat_conversations (visitor_id);
create index on public.chat_conversations (status, last_message_at desc);

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.chat_conversations(id) on delete cascade,
  sender_type text not null check (sender_type in ('customer','ai','agent','system')),
  body text not null default '' check (char_length(body) <= 4000),
  attachments jsonb not null default '[]',               -- [{path,type,name}] في bucket خاص
  product_ids uuid[] not null default '{}',              -- منتجات اقترحها المساعد
  created_at timestamptz not null default now()
);
create index on public.chat_messages (conversation_id, created_at);
create index on public.chat_messages (sender_type, created_at);

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  email text,
  kind text not null default 'inquiry' check (kind in ('inquiry','complaint')),
  message text not null check (char_length(message) between 5 and 2000),
  status text not null default 'new' check (status in ('new','read','done')),
  created_at timestamptz not null default now()
);
create index on public.contact_messages (status, created_at desc);
create index on public.contact_messages (phone, created_at desc);

-- ============ Triggers ============
create or replace function public.chat_after_message() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.chat_conversations set
    last_message_at = new.created_at,
    last_message_preview = left(case when new.body <> '' then new.body else '[صورة]' end, 80),
    unread_admin = case when new.sender_type = 'customer' then unread_admin + 1 else unread_admin end
  where id = new.conversation_id;
  return new;
end $$;
create trigger t_chat_after_message after insert on public.chat_messages for each row execute function public.chat_after_message();

-- ============ RLS ============
alter table public.chat_conversations enable row level security;
alter table public.chat_messages enable row level security;
alter table public.contact_messages enable row level security;

create policy "conv owner or admin read" on public.chat_conversations for select using (visitor_id = auth.uid() or public.is_admin());
create policy "conv admin update" on public.chat_conversations for update using (public.is_admin()) with check (public.is_admin());
create policy "conv admin delete" on public.chat_conversations for delete using (public.is_admin());

create policy "msg owner or admin read" on public.chat_messages for select using (
  public.is_admin() or exists (select 1 from public.chat_conversations c where c.id = conversation_id and c.visitor_id = auth.uid()));
create policy "msg admin insert" on public.chat_messages for insert with check (public.is_admin() and sender_type in ('agent','system'));

create policy "contact admin all" on public.contact_messages for all using (public.is_admin()) with check (public.is_admin());
-- لا توجد سياسة كتابة للزوار: كل الكتابة عبر الدوال أدناه (SECURITY DEFINER) أو من دالة الذكاء الاصطناعي (service role)

-- ============ دوال للزائر ============
create or replace function public.chat_start(p_name text, p_phone text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_name text := btrim(coalesce(p_name,'')); v_phone text := regexp_replace(coalesce(p_phone,''), '[^0-9+]', '', 'g'); v_id uuid;
begin
  if auth.uid() is null then raise exception 'يلزم بدء جلسة أولًا'; end if;
  if char_length(v_name) < 2 or char_length(v_name) > 100 then raise exception 'يرجى إدخال الاسم'; end if;
  if v_phone !~ '^\+?[0-9]{10,14}$' then raise exception 'رقم الهاتف غير صحيح'; end if;
  select id into v_id from public.chat_conversations where visitor_id = auth.uid() and status <> 'closed' order by created_at desc limit 1;
  if v_id is not null then
    update public.chat_conversations set customer_name = v_name, customer_phone = v_phone where id = v_id;
    return v_id;
  end if;
  if (select count(*) from public.chat_conversations where visitor_id = auth.uid() and created_at > now() - interval '1 day') >= 5 then
    raise exception 'تم تجاوز عدد المحادثات المسموح به اليوم';
  end if;
  insert into public.chat_conversations(visitor_id, customer_name, customer_phone) values (auth.uid(), v_name, v_phone) returning id into v_id;
  insert into public.customers(name, phone) values (v_name, v_phone) on conflict (phone) do nothing;
  return v_id;
end $$;

create or replace function public.chat_send(p_conversation uuid, p_body text, p_attachments jsonb default '[]') returns uuid
language plpgsql security definer set search_path = public as $$
declare c public.chat_conversations; v_body text := btrim(coalesce(p_body,'')); el jsonb; v_id uuid; v_att jsonb := coalesce(p_attachments, '[]'::jsonb);
begin
  select * into c from public.chat_conversations where id = p_conversation and visitor_id = auth.uid();
  if not found then raise exception 'المحادثة غير موجودة'; end if;
  if char_length(v_body) > 1000 then raise exception 'الرسالة طويلة جدًا (الحد 1000 حرف)'; end if;
  if jsonb_typeof(v_att) <> 'array' or jsonb_array_length(v_att) > 3 then raise exception 'يمكن إرسال 3 صور كحد أقصى'; end if;
  for el in select * from jsonb_array_elements(v_att) loop
    if coalesce(el->>'path','') not like auth.uid()::text || '/%' or (el->>'path') like '%..%' then raise exception 'مرفق غير صالح'; end if;
    if coalesce(el->>'type','') not in ('image/jpeg','image/png','image/webp') then raise exception 'نوع الصورة غير مسموح'; end if;
  end loop;
  if v_body = '' and jsonb_array_length(v_att) = 0 then raise exception 'اكتبي رسالة أولًا'; end if;
  if (select count(*) from public.chat_messages where conversation_id = c.id and sender_type = 'customer' and created_at > now() - interval '1 minute') >= 8 then
    raise exception 'رسائل كثيرة خلال وقت قصير، انتظري قليلًا';
  end if;
  if (select count(*) from public.chat_messages where conversation_id = c.id and sender_type = 'customer' and created_at > now() - interval '1 day') >= 200 then
    raise exception 'تم بلوغ الحد اليومي للرسائل';
  end if;
  if c.status = 'closed' then
    update public.chat_conversations set status = 'ai', closed_at = null where id = c.id;
  end if;
  insert into public.chat_messages(conversation_id, sender_type, body, attachments) values (c.id, 'customer', v_body, v_att) returning id into v_id;
  return v_id;
end $$;

create or replace function public.chat_request_human(p_conversation uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c public.chat_conversations;
begin
  select * into c from public.chat_conversations where id = p_conversation and visitor_id = auth.uid();
  if not found then raise exception 'المحادثة غير موجودة'; end if;
  if c.status in ('waiting_human','human') then return; end if;
  update public.chat_conversations set status = 'waiting_human', closed_at = null where id = c.id;
  insert into public.chat_messages(conversation_id, sender_type, body) values (c.id, 'system', 'تم تحويل المحادثة إلى موظف خدمة العملاء، سيرد عليك في أقرب وقت.');
end $$;

create or replace function public.chat_close(p_conversation uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.chat_conversations set status = 'closed', closed_at = now() where id = p_conversation and visitor_id = auth.uid() and status <> 'closed';
end $$;

create or replace function public.chat_rate(p_conversation uuid, p_rating int, p_comment text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_rating not between 1 and 5 then raise exception 'تقييم غير صالح'; end if;
  update public.chat_conversations set rating = p_rating, rating_comment = left(nullif(btrim(coalesce(p_comment,'')),''), 500)
    where id = p_conversation and visitor_id = auth.uid();
end $$;

create or replace function public.submit_contact(p_name text, p_phone text, p_email text, p_kind text, p_message text, p_website text default '') returns void
language plpgsql security definer set search_path = public as $$
declare v_name text := btrim(coalesce(p_name,'')); v_phone text := regexp_replace(coalesce(p_phone,''), '[^0-9+]', '', 'g');
        v_msg text := btrim(coalesce(p_message,'')); v_email text := nullif(btrim(coalesce(p_email,'')),'');
begin
  if coalesce(p_website,'') <> '' then return; end if;                -- honeypot للروبوتات: نتجاهل بصمت
  if char_length(v_name) < 2 or char_length(v_name) > 100 then raise exception 'يرجى إدخال الاسم'; end if;
  if v_phone !~ '^\+?[0-9]{10,14}$' then raise exception 'رقم الهاتف غير صحيح'; end if;
  if v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'البريد الإلكتروني غير صحيح'; end if;
  if p_kind not in ('inquiry','complaint') then raise exception 'نوع الرسالة غير صحيح'; end if;
  if char_length(v_msg) < 5 or char_length(v_msg) > 2000 then raise exception 'اكتبي رسالتك (5 إلى 2000 حرف)'; end if;
  if (select count(*) from public.contact_messages where phone = v_phone and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'تم إرسال عدة رسائل من هذا الرقم، حاولي بعد قليل';
  end if;
  insert into public.contact_messages(name, phone, email, kind, message) values (v_name, v_phone, v_email, p_kind, v_msg);
  insert into public.customers(name, phone) values (v_name, v_phone) on conflict (phone) do nothing;
end $$;

-- إحصائيات للإدارة فقط
create or replace function public.chat_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'غير مصرح'; end if;
  return jsonb_build_object(
    'conversations', (select count(*) from public.chat_conversations),
    'waiting', (select count(*) from public.chat_conversations where status = 'waiting_human'),
    'avg_rating', (select round(avg(rating)::numeric, 2) from public.chat_conversations where rating is not null),
    'rating_count', (select count(*) from public.chat_conversations where rating is not null),
    'ai_replies_24h', (select count(*) from public.chat_messages where sender_type = 'ai' and created_at > now() - interval '1 day'),
    'top_products', (select coalesce(jsonb_agg(t order by (t->>'mentions')::int + (t->>'suggested')::int desc), '[]'::jsonb) from (
        select jsonb_build_object('name', p.name_ar,
          'mentions', (select count(*) from public.chat_messages m where m.sender_type = 'customer' and m.body ilike '%' || p.name_ar || '%'),
          'suggested', (select count(*) from public.chat_messages m where p.id = any(m.product_ids))) as t
        from public.products p order by 1 limit 200) x
      where (t->>'mentions')::int + (t->>'suggested')::int > 0),
    'top_questions', (select coalesce(jsonb_agg(jsonb_build_object('q', q, 'n', n)), '[]'::jsonb) from (
        select min(btrim(body)) q, count(*) n from public.chat_messages
        where sender_type = 'customer' and char_length(btrim(body)) > 3
        group by lower(left(btrim(body), 80)) having count(*) >= 2 order by count(*) desc limit 10) y)
  );
end $$;

revoke execute on function public.chat_start(text, text), public.chat_send(uuid, text, jsonb), public.chat_request_human(uuid),
  public.chat_close(uuid), public.chat_rate(uuid, int, text), public.submit_contact(text, text, text, text, text, text), public.chat_stats() from public;
grant execute on function public.chat_start(text, text), public.chat_send(uuid, text, jsonb), public.chat_request_human(uuid),
  public.chat_close(uuid), public.chat_rate(uuid, int, text) to authenticated;
grant execute on function public.submit_contact(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.chat_stats() to authenticated;

-- ============ تخزين صور المحادثات (خاص) ============
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-uploads', 'chat-uploads', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy "chat uploads owner insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-uploads' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "chat uploads owner or admin read" on storage.objects for select to authenticated
  using (bucket_id = 'chat-uploads' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
create policy "chat uploads admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'chat-uploads' and public.is_admin());

-- ============ Realtime ============
alter table public.chat_conversations replica identity full;
do $$ begin
  alter publication supabase_realtime add table public.chat_messages, public.chat_conversations, public.contact_messages;
exception when others then raise notice 'realtime publication: %', sqlerrm; end $$;

-- ============ إعدادات ============
insert into public.site_settings (key, value) values
 ('chat_enabled', 'true'),
 ('ai_enabled', 'true'),
 ('ai_daily_limit', '300'),
 ('chat_greeting', 'أهلًا بحضرتك في Organic Bee Beauty. أنا المساعد الذكي، اسأليني عن المنتجات أو الأسعار أو الشحن، أو ارفعي صورة وأساعدك في الاختيار.')
on conflict (key) do nothing;

-- إضافة بند المحادثات إلى سياسة الخصوصية (تُعدَّل من لوحة التحكم > الإعدادات)
update public.site_settings set value = value || E'\n\nالمحادثة ونموذج التواصل: عند استخدام نافذة المحادثة أو نموذج التواصل نحفظ اسمك ورقم هاتفك ومحتوى المحادثة والصور التي ترسلينها، لخدمتك والرد عليك وتحسين الخدمة، ولا يطّلع عليها إلا فريق المتجر. يُرسَل نص المحادثة والصور إلى مزوّد خدمة الذكاء الاصطناعي (Anthropic) لتوليد ردود المساعد الذكي. يمكنك طلب حذف محادثاتك في أي وقت عبر التواصل معنا.'
where key = 'policy_privacy' and value not like '%نافذة المحادثة%';
