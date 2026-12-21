-- يمنع تكرار إيميل الإشعار لنفس الطلب
alter table public.orders add column if not exists notified_at timestamptz;
