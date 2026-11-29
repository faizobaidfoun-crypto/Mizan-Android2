# ميزان | MIZAN — تطبيق إدارة مالية شخصية (ريال يمني فقط)

تطبيق ويب (PWA) يتحول إلى تطبيق أندرويد APK عبر Capacitor، ويُبنى تلقائياً على GitHub Actions دون تثبيت أي شيء على جهازك.

## الخطوات
1. أنشئ مستودعاً جديداً على GitHub (فارغاً).
2. ارفع **محتويات** هذا المجلد كما هي، مع المجلد المخفي `.github`. الأسهل عبر الطرفية:
   ```
   git init && git add . && git commit -m "MIZAN"
   git branch -M main
   git remote add origin https://github.com/<حسابك>/<المستودع>.git
   git push -u origin main
   ```
   إن رفعت الملفات من المتصفح ولم يظهر `.github`، فأنشئ الملف يدوياً: **Add file ← Create new file** باسم `.github/workflows/build-apk.yml` والصق فيه محتوى الملف نفسه من هذا الأرشيف.
3. افتح تبويب **Actions** ← **Build Android APK**. يبدأ البناء تلقائياً مع أول رفع، أو اضغط **Run workflow**. يستغرق نحو 5–10 دقائق.
4. بعد النجاح افتح التشغيل ونزّل **mizan-apk** من قسم Artifacts، وفك ضغطه لتحصل على `app-debug.apk`.
5. انقله إلى هاتفك وثبّته (فعّل «السماح بالتثبيت من مصادر غير معروفة» عند الطلب).

**للحصول على APK في صفحة Releases:** أنشئ وسماً يبدأ بـ v، مثل `git tag v1.0.0 && git push --tags`.

## ملاحظات
- النسخة الناتجة **Debug** موقّعة بمفتاح تطوير وتصلح للتثبيت المباشر. للنشر على Google Play تحتاج توقيع Release وصيغة AAB.
- البيانات تُحفظ على الجهاز فقط. حذف التطبيق يحذف بياناته، فاستخدم **تصدير JSON** من الإعدادات بانتظام (يفتح نافذة المشاركة لحفظ الملف).
- زر «طباعة» غير مدعوم داخل التطبيق؛ استخدم تصدير CSV أو Excel.
- معرّف التطبيق `com.mizan.finance` (غيّره في `capacitor.config.json` قبل أول تثبيت؛ تغييره لاحقاً يجعله تطبيقاً مختلفاً).
- `npm test` يشغّل 15 اختباراً للمحرك المالي، وتُشغَّل تلقائياً قبل كل بناء.

## البنية
`www/` كود التطبيق · `tests/` الاختبارات · `capacitor.config.json` · `.github/workflows/build-apk.yml` خط البناء.

## بناء محلي (اختياري)
يتطلب Node 18+ وJDK 17 وAndroid SDK: `npm install && npx cap add android && npx cap sync android && cd android && ./gradlew assembleDebug`
