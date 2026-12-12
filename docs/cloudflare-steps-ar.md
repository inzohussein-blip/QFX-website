# خطوات Cloudflare لمشروع QFX (الخيار الأول)

> الترتيب مهم. لا تكتب أي مفتاح سري في المحادثة، ضعه مباشرة في Railway.

## 1) تشغيل حماية وكاش Cloudflare
1. افتح Cloudflare ← الدومين `qfx-group.com` ← **DNS ← Records**.
2. للسجلين `qfx-group.com` و `www`: اضغط Edit واجعل **Proxy status = Proxied** (السحابة البرتقالية) ثم Save.
3. **SSL/TLS ← Overview**: اختر **Full**.
4. **SSL/TLS ← Edge Certificates**: فعّل **Always Use HTTPS**.
5. بعد دقائق تظهر في Railway بجانب الدومين عبارة «Cloudflare proxy detected».

## 2) الكاش
1. **Caching ← Configuration**: اجعل **Browser Cache TTL = Respect Existing Headers**.
2. **Caching ← Cache Rules ← Create rule**:
   - **القاعدة 1 «بدون كاش»**: الشرط: URI Path يبدأ بـ `/api` **أو** `/account` **أو** `/auth`. ثم **Bypass cache**.
   - **القاعدة 2 «ملفات الموقع والصور»**: الشرط: URI Path يبدأ بـ `/_next/static` **أو** `/media/`. ثم **Eligible for cache** و **Edge TTL = Use cache-control header if present**.
3. **لا تضع** قاعدة تحفظ كل الصفحات (HTML)، وإلا لن تظهر التحديثات والتوصيات الجديدة فوراً.
4. **Speed ← Optimization**: تأكد أن **Rocket Loader معطّل** (يعطّل الموقع).

## 3) حظر الزيارات الضارة
**Security ← WAF ← Custom rules ← Create rule** باسم «Block scanners»، ثم Edit expression والصق:
```
(http.request.uri.path contains "/wp-") or (http.request.uri.path contains ".php") or (http.request.uri.path contains "/.env") or (http.request.uri.path contains "/.git") or (http.request.uri.path contains "xmlrpc")
```
Action = **Block**.
> لا تفعّل **Bot Fight Mode**، لأنه يحظر رسائل TradingView و MT5 التي تصل للموقع.

## 4) نقل الصور إلى R2
1. **R2 Object Storage ← Create bucket**: الاسم `qfx-media`، الموقع Automatic.
2. افتح الـbucket ← **Settings ← Custom Domains ← Connect Domain**، واكتب `media.qfx-group.com`. انتظر حتى تصبح الحالة Active.
3. **R2 ← Manage API Tokens ← Create API Token**:
   - Permissions: **Object Read & Write**
   - Specify bucket: **qfx-media** فقط
   - بعد الإنشاء انسخ: **Access Key ID** و **Secret Access Key** ورابط **S3 endpoint** (يشبه `https://xxxx.r2.cloudflarestorage.com`).
4. في **Railway** ← خدمة الموقع (web) ← **Variables**، أضف:
   | الاسم | القيمة |
   |---|---|
   | `R2_ENDPOINT` | رابط S3 endpoint |
   | `R2_BUCKET` | `qfx-media` |
   | `R2_ACCESS_KEY_ID` | Access Key ID |
   | `R2_SECRET_ACCESS_KEY` | Secret Access Key |
   | `MEDIA_PUBLIC_URL` | `https://media.qfx-group.com` |
5. أضف **نفس المتغيرات الخمسة** لخدمة البوت (bot).
6. بعد إعادة النشر تُنسخ الصور القديمة إلى R2 تلقائياً، وتبقى النسخ الاحتياطية لقاعدة البيانات خاصة في مخزن Railway. أخبرني لأتحقق.
