-- Organic Bee Beauty — Schema, RLS, RPCs, Storage, Seed
create extension if not exists pgcrypto;

-- ============ Tables ============
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name_ar text not null,
  name_en text,
  image text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  category_id uuid references public.categories(id) on delete restrict,
  name_ar text not null,
  name_en text,
  short_desc text,
  description text,
  ingredients text,
  usage text,
  size text,
  price numeric(10,2) check (price is null or price >= 0),          -- null = السعر يضاف لاحقًا
  sale_price numeric(10,2) check (sale_price is null or sale_price >= 0),
  sale_starts_at timestamptz,
  sale_ends_at timestamptz,
  images text[] not null default '{}',
  variants text[] not null default '{}',                              -- أنواع يختارها العميل (مثل رجالي/حريمي)
  is_active boolean not null default true,
  is_featured boolean not null default false,
  is_new boolean not null default false,
  in_stock boolean not null default true,                             -- يُحدَّث تلقائيًا من الـ inventory
  sales_count int not null default 0,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.products (category_id);
create index on public.products (is_active, sort_order);

create table public.inventory (
  product_id uuid primary key references public.products(id) on delete cascade,
  quantity int check (quantity is null or quantity >= 0),             -- null = غير محدد (لا يتم تتبعه)
  low_stock_threshold int not null default 5 check (low_stock_threshold >= 0),
  updated_at timestamptz not null default now()
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null unique,
  governorate text,
  area text,
  address text,
  created_at timestamptz not null default now()
);

create sequence public.order_number_seq start 1001;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text unique not null,
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null,
  phone text not null,
  governorate text not null,
  area text,
  address text not null,
  notes text,
  subtotal numeric(10,2) not null default 0,
  discount numeric(10,2) not null default 0,
  shipping numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,
  coupon_code text,
  payment_method text not null default 'cod',
  status text not null default 'new' check (status in ('new','processing','shipped','delivered','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.orders (status, created_at desc);
create index on public.orders (phone);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  variant text,
  unit_price numeric(10,2) not null,
  quantity int not null check (quantity > 0),
  line_total numeric(10,2) not null
);
create index on public.order_items (order_id);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text unique not null check (code = upper(code)),
  discount_type text not null check (discount_type in ('percent','fixed')),
  value numeric(10,2) not null check (value > 0),
  min_subtotal numeric(10,2) not null default 0,
  category_id uuid references public.categories(id) on delete set null,  -- عرض على مجموعة منتجات
  starts_at timestamptz,
  ends_at timestamptz,
  usage_limit int,
  used_count int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (discount_type <> 'percent' or value <= 100)
);

create table public.site_settings (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);

create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ============ Helpers / triggers ============
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.admin_users where user_id = auth.uid()) $$;

create or replace function public.touch_updated_at() returns trigger language plpgsql as
$$ begin new.updated_at = now(); return new; end $$;
create trigger t_products_touch before update on public.products for each row execute function public.touch_updated_at();
create trigger t_orders_touch before update on public.orders for each row execute function public.touch_updated_at();

create or replace function public.create_inventory_row() returns trigger
language plpgsql security definer set search_path = public as
$$ begin insert into public.inventory(product_id) values (new.id) on conflict do nothing; return new; end $$;
create trigger t_products_inventory after insert on public.products for each row execute function public.create_inventory_row();

create or replace function public.sync_in_stock() returns trigger
language plpgsql security definer set search_path = public as
$$ begin
  update public.products set in_stock = (new.quantity is null or new.quantity > 0) where id = new.product_id;
  return new;
end $$;
create trigger t_inventory_sync after insert or update of quantity on public.inventory for each row execute function public.sync_in_stock();

create or replace function public.effective_price(p public.products) returns numeric
language sql stable as $$
  select case
    when p.price is null then null
    when p.sale_price is not null
      and (p.sale_starts_at is null or now() >= p.sale_starts_at)
      and (p.sale_ends_at is null or now() <= p.sale_ends_at) then p.sale_price
    else p.price end
$$;

-- عند إلغاء الطلب تُرجَع الكميات للمخزون
create or replace function public.on_order_status() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if old.status = 'cancelled' and new.status <> 'cancelled' then
    raise exception 'لا يمكن إعادة تفعيل طلب ملغي، أنشئ طلبًا جديدًا';
  end if;
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    for r in select product_id, sum(quantity)::int q from public.order_items
             where order_id = new.id and product_id is not null group by product_id loop
      update public.inventory set quantity = quantity + r.q, updated_at = now()
        where product_id = r.product_id and quantity is not null;
      update public.products set sales_count = greatest(sales_count - r.q, 0) where id = r.product_id;
    end loop;
  end if;
  return new;
end $$;
create trigger t_orders_status before update of status on public.orders for each row execute function public.on_order_status();

-- ============ RPCs (كل حسابات الأسعار تتم على السيرفر) ============
create or replace function public._resolve_items(p_items jsonb)
returns table(product_id uuid, category_id uuid, name text, variant text, unit_price numeric, qty int)
language plpgsql stable security definer set search_path = public as $$
declare it jsonb; p public.products; q int; v text; price numeric;
begin
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'السلة فارغة أو غير صالحة';
  end if;
  for it in select * from jsonb_array_elements(p_items) loop
    q := (it->>'qty')::int;
    if q is null or q < 1 or q > 99 then raise exception 'كمية غير صالحة'; end if;
    select * into p from public.products where id = (it->>'product_id')::uuid and is_active;
    if not found then raise exception 'أحد المنتجات لم يعد متاحًا'; end if;
    price := public.effective_price(p);
    if price is null then raise exception 'المنتج "%" غير متاح للشراء حاليًا', p.name_ar; end if;
    v := nullif(btrim(coalesce(it->>'variant','')), '');
    if coalesce(array_length(p.variants,1),0) > 0 then
      if v is null or not (v = any(p.variants)) then raise exception 'يرجى اختيار النوع للمنتج "%"', p.name_ar; end if;
    else v := null; end if;
    product_id := p.id; category_id := p.category_id; name := p.name_ar; variant := v; unit_price := price; qty := q;
    return next;
  end loop;
end $$;

create or replace function public._coupon_discount(c public.coupons, elig numeric) returns numeric
language plpgsql stable as $$
begin
  if not c.is_active or (c.starts_at is not null and now() < c.starts_at) or (c.ends_at is not null and now() > c.ends_at) then
    raise exception 'كود الخصم غير ساري';
  end if;
  if c.usage_limit is not null and c.used_count >= c.usage_limit then raise exception 'تم استهلاك كود الخصم بالكامل'; end if;
  if elig <= 0 then raise exception 'كود الخصم لا ينطبق على منتجات السلة'; end if;
  if elig < c.min_subtotal then raise exception 'الحد الأدنى لاستخدام الكود هو % جنيه', c.min_subtotal; end if;
  return case when c.discount_type = 'percent' then round(elig * c.value / 100, 2) else least(c.value, elig) end;
end $$;

create or replace function public.preview_coupon(p_code text, p_items jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c public.coupons; r record; elig numeric := 0;
begin
  select * into c from public.coupons where code = upper(btrim(coalesce(p_code,'')));
  if not found then raise exception 'كود الخصم غير صحيح'; end if;
  for r in select * from public._resolve_items(p_items) loop
    if c.category_id is null or r.category_id = c.category_id then elig := elig + r.unit_price * r.qty; end if;
  end loop;
  return jsonb_build_object('code', c.code, 'discount', public._coupon_discount(c, elig));
end $$;

create or replace function public.place_order(p_customer jsonb, p_items jsonb, p_coupon text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_name text := btrim(coalesce(p_customer->>'name',''));
  v_phone text := regexp_replace(coalesce(p_customer->>'phone',''), '[^0-9+]', '', 'g');
  v_gov text := btrim(coalesce(p_customer->>'governorate',''));
  v_area text := nullif(btrim(coalesce(p_customer->>'area','')), '');
  v_addr text := btrim(coalesce(p_customer->>'address',''));
  v_notes text := nullif(btrim(coalesce(p_customer->>'notes','')), '');
  v_cust uuid; v_order public.orders; r record; v_q int;
  v_sub numeric := 0; v_elig numeric := 0; v_disc numeric := 0; v_ship numeric := 0;
  v_c public.coupons; v_fee numeric; v_thr numeric; v_has_coupon boolean := false;
begin
  if char_length(v_name) < 2 or char_length(v_name) > 100 then raise exception 'يرجى إدخال الاسم'; end if;
  if v_phone !~ '^\+?[0-9]{10,14}$' then raise exception 'رقم الهاتف غير صحيح'; end if;
  if v_gov = '' then raise exception 'يرجى اختيار المحافظة'; end if;
  if char_length(v_addr) < 8 or char_length(v_addr) > 300 then raise exception 'يرجى كتابة العنوان بالتفصيل'; end if;

  if nullif(btrim(coalesce(p_coupon,'')),'') is not null then
    select * into v_c from public.coupons where code = upper(btrim(p_coupon)) for update;
    if not found then raise exception 'كود الخصم غير صحيح'; end if;
    v_has_coupon := true;
  end if;

  insert into public.customers(name, phone, governorate, area, address)
    values (v_name, v_phone, v_gov, v_area, v_addr)
    on conflict (phone) do update set name = excluded.name, governorate = excluded.governorate,
      area = excluded.area, address = excluded.address
    returning id into v_cust;

  insert into public.orders(order_number, customer_id, customer_name, phone, governorate, area, address, notes)
    values ('OBB-' || lpad(nextval('public.order_number_seq')::text, 6, '0'), v_cust, v_name, v_phone, v_gov, v_area, v_addr, v_notes)
    returning * into v_order;

  for r in select * from public._resolve_items(p_items) loop
    select quantity into v_q from public.inventory where product_id = r.product_id for update;
    if found and v_q is not null then
      if v_q < r.qty then raise exception 'الكمية المطلوبة من "%" غير متوفرة حاليًا', r.name; end if;
      update public.inventory set quantity = quantity - r.qty, updated_at = now() where product_id = r.product_id;
    end if;
    insert into public.order_items(order_id, product_id, product_name, variant, unit_price, quantity, line_total)
      values (v_order.id, r.product_id, r.name, r.variant, r.unit_price, r.qty, r.unit_price * r.qty);
    update public.products set sales_count = sales_count + r.qty where id = r.product_id;
    v_sub := v_sub + r.unit_price * r.qty;
    if v_has_coupon and (v_c.category_id is null or r.category_id = v_c.category_id) then v_elig := v_elig + r.unit_price * r.qty; end if;
  end loop;

  if v_has_coupon then
    v_disc := public._coupon_discount(v_c, v_elig);
    update public.coupons set used_count = used_count + 1 where id = v_c.id;
  end if;

  select nullif(value,'')::numeric into v_fee from public.site_settings where key = 'shipping_fee';
  select nullif(value,'')::numeric into v_thr from public.site_settings where key = 'free_shipping_threshold';
  v_ship := coalesce(v_fee, 0);
  if v_thr is not null and (v_sub - v_disc) >= v_thr then v_ship := 0; end if;

  update public.orders set subtotal = v_sub, discount = v_disc, shipping = v_ship,
    total = v_sub - v_disc + v_ship, coupon_code = case when v_has_coupon then v_c.code end
    where id = v_order.id;

  return jsonb_build_object('order_number', v_order.order_number, 'subtotal', v_sub,
    'discount', v_disc, 'shipping', v_ship, 'total', v_sub - v_disc + v_ship);
end $$;

create or replace function public.track_order(p_order_number text, p_phone text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o public.orders; ph text := regexp_replace(coalesce(p_phone,''), '\D', '', 'g');
begin
  if char_length(ph) < 10 then return null; end if;
  select * into o from public.orders where order_number = upper(btrim(coalesce(p_order_number,'')));
  if not found or right(regexp_replace(o.phone, '\D', '', 'g'), 10) <> right(ph, 10) then return null; end if;
  return jsonb_build_object('order_number', o.order_number, 'status', o.status, 'created_at', o.created_at,
    'subtotal', o.subtotal, 'discount', o.discount, 'shipping', o.shipping, 'total', o.total,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('name', product_name, 'variant', variant,
        'qty', quantity, 'unit_price', unit_price)), '[]'::jsonb) from public.order_items where order_id = o.id));
end $$;

revoke execute on function public.place_order(jsonb, jsonb, text) from public;
revoke execute on function public.preview_coupon(text, jsonb) from public;
revoke execute on function public.track_order(text, text) from public;
revoke execute on function public._resolve_items(jsonb) from public;
grant execute on function public.place_order(jsonb, jsonb, text) to anon, authenticated;
grant execute on function public.preview_coupon(text, jsonb) to anon, authenticated;
grant execute on function public.track_order(text, text) to anon, authenticated;

-- ============ Row Level Security ============
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.inventory enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.coupons enable row level security;
alter table public.site_settings enable row level security;
alter table public.admin_users enable row level security;

create policy "categories public read" on public.categories for select using (true);
create policy "categories admin write" on public.categories for all using (public.is_admin()) with check (public.is_admin());

create policy "products public read active" on public.products for select using (is_active or public.is_admin());
create policy "products admin write" on public.products for all using (public.is_admin()) with check (public.is_admin());

create policy "inventory admin all" on public.inventory for all using (public.is_admin()) with check (public.is_admin());
create policy "customers admin all" on public.customers for all using (public.is_admin()) with check (public.is_admin());
create policy "orders admin read" on public.orders for select using (public.is_admin());
create policy "orders admin update" on public.orders for update using (public.is_admin()) with check (public.is_admin());
create policy "order_items admin read" on public.order_items for select using (public.is_admin());
create policy "coupons admin all" on public.coupons for all using (public.is_admin()) with check (public.is_admin());

create policy "settings public read" on public.site_settings for select using (true);
create policy "settings admin write" on public.site_settings for all using (public.is_admin()) with check (public.is_admin());

create policy "admin_users read own" on public.admin_users for select using (user_id = auth.uid());

-- ============ Storage ============
insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true) on conflict (id) do nothing;
create policy "product images public read" on storage.objects for select using (bucket_id = 'product-images');
create policy "product images admin insert" on storage.objects for insert with check (bucket_id = 'product-images' and public.is_admin());
create policy "product images admin update" on storage.objects for update using (bucket_id = 'product-images' and public.is_admin());
create policy "product images admin delete" on storage.objects for delete using (bucket_id = 'product-images' and public.is_admin());
