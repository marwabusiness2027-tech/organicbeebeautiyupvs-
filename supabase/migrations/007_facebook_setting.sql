-- رابط صفحة فيسبوك (يظهر كزر عند تعبئته)
insert into public.site_settings(key, value) values ('facebook_url', '') on conflict (key) do nothing;
