-- بيانات المتجر الحقيقية كما وردت في المواصفات (الأسعار بدون أي تعديل)
insert into public.categories (slug, name_ar, name_en, image, sort_order) values
 ('hair',        'العناية بالشعر',   'Hair Care',          '/images/products/14.webp', 1),
 ('skin',        'العناية بالبشرة',  'Skin Care',          '/images/products/15.webp', 2),
 ('body',        'العناية بالجسم',   'Body Care',          null, 3),
 ('collections', 'مجموعات العناية', 'Special Collections', null, 4);

insert into public.products (slug, category_id, name_ar, name_en, short_desc, size, ingredients, price, images, variants, sort_order) values
-- الشعر
('argan-honey-shampoo', (select id from public.categories where slug='hair'), 'شامبو الأرجان والعسل', 'Argan Oil & Honey Shampoo', 'شامبو بالأرجان والعسل للعناية بالشعر.', '500 مل', null, 250, '{/images/products/11.webp}', '{}', 1),
('shea-honey-shampoo',  (select id from public.categories where slug='hair'), 'شامبو الشيا والعسل',  'Shea Butter & Honey Shampoo', 'ترطيب وتغذية وعناية بالشعر الجاف والعادي.', '250 مل', null, 200, '{/images/products/16.webp}', '{}', 2),
('anti-dandruff-shampoo',(select id from public.categories where slug='hair'), 'شامبو ضد القشرة', 'Dandruff Relief Shampoo', 'شامبو ضد القشرة بانتعاش المنثول.', '250 مل', null, 200, '{/images/products/8.webp}', '{}', 3),
('conditioner',         (select id from public.categories where slug='hair'), 'البلسم', 'Repairing Conditioner', 'بلسم بزبدة الشيا واللانولين.', '250 مل', 'زبدة الشيا، اللانولين (كما هو مكتوب على العبوة)', 200, '{/images/products/7.webp}', '{}', 4),
('hair-mask',           (select id from public.categories where slug='hair'), 'حمام كريم / ماسك الشعر', 'Hair Mask – Shea Butter & Coconut Oil', 'ماسك بزبدة الشيا وزيت جوز الهند.', '500 جم', 'زبدة الشيا، زيت جوز الهند (كما هو مكتوب على العبوة)', 375, '{/images/products/9.webp}', '{}', 5),
('hair-oils-serum',     (select id from public.categories where slug='hair'), 'سيرم الزيوت', 'Hair Oils Serum', null, null, null, 375, '{}', '{}', 6),
-- البشرة
('hyaluronic-serum',    (select id from public.categories where slug='skin'), 'سيرم الهيالورونيك الصغير', 'Hyaluronic Acid Serum', 'سيرم لترطيب البشرة.', 'عبوة صغيرة', null, 250, '{}', '{}', 1),
('niacinamide-serum',   (select id from public.categories where slug='skin'), 'سيرم النياسيناميد', 'Niacinamide Serum', 'لتوحيد مظهر البشرة والترطيب.', null, null, 250, '{/images/products/13.webp}', '{}', 2),
('retinol-serum',       (select id from public.categories where slug='skin'), 'سيرم الريتينول', 'Retinol Serum', 'للعناية بمظهر الخطوط وتجديد مظهر البشرة.', null, null, 350, '{/images/products/12.webp}', '{}', 3),
('whitening-collagen-soap',(select id from public.categories where slug='skin'), 'صابون التفتيح والكولاجين', null, null, null, null, 125, '{}', '{}', 4),
('sidr-soap',           (select id from public.categories where slug='skin'), 'صابون السدر', null, null, null, null, 100, '{}', '{}', 5),
('other-soaps',         (select id from public.categories where slug='skin'), 'باقي أنواع الصابون', null, 'أضيفي الأنواع من لوحة التحكم (حقل الأنواع) لتظهر للعميل عند الشراء.', null, null, 85, '{}', '{}', 6),
('facial-wash',         (select id from public.categories where slug='skin'), 'غسول البشرة', null, null, null, null, 175, '{}', '{}', 7),
('mask-cream-small',    (select id from public.categories where slug='skin'), 'كريم الماسك – العبوة الصغيرة', null, null, 'عبوة صغيرة', null, 200, '{}', '{}', 8),
-- الجسم
('shower-gel',          (select id from public.categories where slug='body'), 'الشاور جيل', null, null, null, null, 150, '{}', '{}', 1),
('venom-oil',           (select id from public.categories where slug='body'), 'زيت السم', null, null, null, null, 200, '{}', '{}', 2),
('venom-cream',         (select id from public.categories where slug='body'), 'كريم السم', null, null, null, null, 350, '{}', '{}', 3),
('roll-on',             (select id from public.categories where slug='body'), 'رول أون', 'Roll-On', 'متوفر للرجال والحريم.', null, null, null, '{/images/products/10.webp}', '{حريمي,رجالي}', 4);

insert into public.site_settings (key, value) values
 ('store_name', 'Organic Bee Beauty'),
 ('hero_title', 'جمالك يبدأ من العناية الطبيعية'),
 ('hero_description', 'اكتشفي مجموعة Organic Bee Beauty للعناية بالشعر والبشرة والجسم، واختاري المنتجات المناسبة لروتين جمالك اليومي.'),
 ('hero_button', 'تسوقي الآن'),
 ('hero_image', ''),
 ('announcement', ''),
 ('whatsapp_number', ''),
 ('contact_phone', ''),
 ('contact_email', ''),
 ('contact_address', ''),
 ('shipping_fee', ''),
 ('free_shipping_threshold', ''),
 ('about_text', 'Organic Bee Beauty علامة متخصصة في منتجات العناية بالشعر والبشرة والجسم، نقدّم منتجات مستوحاة من الطبيعة لروتين جمالك اليومي.'),
 ('policy_privacy', E'نحترم خصوصيتك. نجمع اسمك ورقم هاتفك وعنوانك فقط لمعالجة طلبك وتوصيله والتواصل معك بشأنه.\nلا نبيع بياناتك ولا نشاركها مع أي طرف إلا بالقدر اللازم لتنفيذ الطلب (مثل شركة الشحن).\nللاستفسار عن بياناتك أو طلب حذفها تواصلي معنا عبر وسائل الاتصال في صفحة «اتصل بنا».'),
 ('policy_returns', E'نرغب أن تكوني راضية تمامًا عن مشترياتك.\nللاستبدال أو الاسترجاع تواصلي معنا عبر واتساب أو الهاتف مع رقم الطلب، وسنوضح لك الخطوات المتاحة حسب حالة المنتج.\n(يمكن لإدارة المتجر تعديل هذه السياسة ومدة الاستبدال من لوحة التحكم > الإعدادات).')
on conflict (key) do nothing;

-- ===== ربط الصور بالمنتجات (الصور في public/images/products) =====
update public.products set images = v.imgs from (values
 ('argan-honey-shampoo',      '{/images/products/11.webp,/images/products/2.webp}'::text[]),
 ('shea-honey-shampoo',       '{/images/products/16.webp,/images/products/6.webp,/images/products/2.webp}'),
 ('anti-dandruff-shampoo',    '{/images/products/8.webp,/images/products/2.webp}'),
 ('conditioner',              '{/images/products/7.webp,/images/products/2.webp}'),
 ('hair-mask',                '{/images/products/9.webp}'),
 ('hyaluronic-serum',         '{/images/products/4.webp,/images/products/15.webp}'),
 ('niacinamide-serum',        '{/images/products/13.webp,/images/products/15.webp}'),
 ('retinol-serum',            '{/images/products/12.webp,/images/products/15.webp}'),
 ('whitening-collagen-soap',  '{/images/products/1.webp,/images/products/5.webp}'),
 ('sidr-soap',                '{/images/products/1.webp,/images/products/5.webp}'),
 ('other-soaps',              '{/images/products/1.webp,/images/products/5.webp}'),
 ('facial-wash',              '{/images/products/3.webp}'),
 ('roll-on',                  '{/images/products/10.webp}')
) as v(slug, imgs) where products.slug = v.slug;

-- معلومات مأخوذة من الصور نفسها فقط
update public.products set name_en='Deep Cleansing Foam Wash', short_desc='غسول فوم بالعرقسوس.', size='200 مل' where slug='facial-wash';
update public.products set size='30 مل' where slug='retinol-serum';
update public.products set size='50 مل' where slug='roll-on';
update public.products set short_desc='متوفر بأنواع: عسل، فحم، شاي أخضر.', variants='{عسل,فحم,"شاي أخضر"}' where slug='other-soaps';

-- منتجات الصفحة الرئيسية (يمكن تغييرها من لوحة التحكم)
update public.products set is_featured = true where slug in
 ('argan-honey-shampoo','shea-honey-shampoo','anti-dandruff-shampoo','conditioner','hair-mask','hyaluronic-serum','niacinamide-serum','retinol-serum');
