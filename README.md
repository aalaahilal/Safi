# صافي / Safi

موقع لتقسيم مصاريف الطلعات (كشتة، شاليه، جاخور) برابط واحد. ملفات ثابتة + Supabase، بدون خطوة بناء.

## التشغيل
1. **Supabase:** أنشئ مشروعاً، افتح SQL Editor، والصق محتوى `schema.sql` ثم Run.
2. من Project Settings > API انسخ `Project URL` و `anon public key` وضعهما في `config.js`.
3. **GitHub:** أنشئ مستودعاً جديداً وارفع كل الملفات (index.html, app.js, config.js, schema.sql, README.md).
4. **Vercel:** Add New > Project، اختر المستودع، واضغط Deploy بدون تغيير أي إعداد (Framework: Other).

## إضافة نوع طلعة جديد
أضفه في الكائن `TYPES` داخل `app.js`، وأضف اسمه في `check` الخاص بجدول `trips` في `schema.sql`.

## ملاحظة أمان
الصلاحيات في MVP مفتوحة للجميع، والحماية الوحيدة أن رابط الطلعة طويل وغير قابل للتخمين.
قبل الإطلاق العام يُفضّل نقل القراءة إلى دوال RPC بحيث لا يمكن سرد كل الطلعات.
