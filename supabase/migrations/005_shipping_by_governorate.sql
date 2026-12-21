-- الشحن حسب المحافظة: الإعداد shipping_rates بسطر لكل محافظة بصيغة «المحافظة=السعر».
-- المحافظة غير المذكورة تعود إلى shipping_fee (وإن كان فارغًا يحدد الشحن عند تأكيد الطلب).
insert into public.site_settings(key, value) values ('shipping_rates', '') on conflict (key) do nothing;

create or replace function public.shipping_fee_for(p_gov text) returns numeric
language plpgsql stable security definer set search_path = public as $$
declare v_rates text; v_fee numeric; line text; k text; val text;
begin
  select value into v_rates from public.site_settings where key = 'shipping_rates';
  for line in select unnest(string_to_array(replace(coalesce(v_rates, ''), E'\r', ''), E'\n')) loop
    k := btrim(split_part(line, '=', 1));
    val := translate(btrim(split_part(line, '=', 2)), '٠١٢٣٤٥٦٧٨٩', '0123456789');
    if k <> '' and k = btrim(coalesce(p_gov, '')) and val ~ '^[0-9]+(\.[0-9]+)?$' then return val::numeric; end if;
  end loop;
  select nullif(value, '')::numeric into v_fee from public.site_settings where key = 'shipping_fee';
  return v_fee;
end $$;

do $$
declare d text;
begin
  select pg_get_functiondef('public.place_order(jsonb,jsonb,text)'::regprocedure) into d;
  if position('shipping_fee_for' in d) = 0 then
    d := replace(d, E'select nullif(value,\'\')::numeric into v_fee from public.site_settings where key = \'shipping_fee\';', 'v_fee := public.shipping_fee_for(v_gov);');
    if position('shipping_fee_for' in d) = 0 then raise exception 'place_order patch failed'; end if;
    execute d;
  end if;
end $$;
