-- رابط انستجرام للمتجر (يظهر كزر في الصفحة الرئيسية والفوتر وصفحة التواصل عند تعبئته)
insert into public.site_settings(key, value) values ('instagram_url', '') on conflict (key) do nothing;
