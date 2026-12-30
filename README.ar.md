<div dir="rtl">

<p align="center" dir="ltr">
  <span dir="ltr"><a href="README.md">English</a></span> |
  <span dir="ltr"><a href="README.ru.md">Русский</a></span> |
  <span dir="ltr">العربية</span> |
  <span dir="ltr"><a href="README.he.md">עברית</a></span>
</p>

<p align="center">
  <img src="assets/banner.png" alt="WebTop Native" width="720">
</p>

<p align="center">
  WebTop في نافذته الخاصة، بدل تبويب آخر في المتصفح.
</p>

<p align="center">
  <a href="https://github.com/Dan5ro2282/webtop-native/releases/latest"><img src="https://img.shields.io/github/v/release/Dan5ro2282/webtop-native?label=release" alt="آخر إصدار"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="الرخصة: MIT"></a>
  <img src="https://img.shields.io/badge/platforms-Windows%20%7C%20Linux-0E7490" alt="المنصات: Windows | Linux">
</p>

<p align="center">
  <a href="https://github.com/Dan5ro2282/webtop-native/releases/latest/download/WebTopNative-Windows-x64.zip"><img src="https://img.shields.io/badge/Download-Windows-0078D4?style=for-the-badge&logo=windows&logoColor=white" alt="تنزيل لنظام Windows"></a>
  &nbsp;
  <a href="https://github.com/Dan5ro2282/webtop-native/releases/latest/download/WebTopNative-Linux.tar.gz"><img src="https://img.shields.io/badge/Download-Linux-FCC624?style=for-the-badge&logo=linux&logoColor=black" alt="تنزيل لنظام Linux"></a>
</p>

<p align="center">
  <a href="https://github.com/Dan5ro2282/webtop-native/raw/main/assets/video/webtop-native-promo-ar.mp4"><img src="assets/video/webtop-native-promo-ar.webp" alt="معاينة فيديو WebTop Native" width="720"></a>
</p>

<p align="center">
  <a href="https://github.com/Dan5ro2282/webtop-native/raw/main/assets/video/webtop-native-promo-ar.mp4">شاهد الفيديو كاملًا مع الصوت</a>
</p>

## لماذا

WebTop يعمل فقط في المتصفح. أردته تطبيقًا عاديًا لي ولزملائي في الصف، وهو مجاني لكل طالب في إسرائيل.

## الميزات

- نافذة خاصة، وليست تبويبًا في المتصفح
- يبقى مسجّل الدخول بعد إغلاقه
- عنوان النافذة يتبع الصفحة
- F5 أو Ctrl+R يعيد التحميل، وAlt+Left / Alt+Right للرجوع والتقدم
- Ctrl+= / Ctrl+- / Ctrl+0 للتكبير والتصغير وإعادة الضبط
- الروابط والنوافذ المنبثقة تُفتح في نافذة منفصلة، فتبقى صفحة WebTop في مكانها
- إذا انقطع الإنترنت تظهر شاشة Retry
- تصميم Normal أو Glass. تصميم Glass يضع خلفية وراء WebTop ويجعل لوحات الصفحة شفافة
- على Windows يمكن للتطبيق أن يبقى في علبة النظام وينبّهك إلى البريد والتنبيهات الجديدة
- على Windows يمكن من Settings التحقق من إصدار جديد وتثبيته
- عدّادا FPS وping اختياريان في زاوية النافذة
- اختبار New GUI beta test اختياري. يعرض جدولك وواجباتك ورسائلك ودرجاتك وفعالياتك في صفحة منفصلة. يبقى Classic WebTop هو العرض الافتراضي.

## التثبيت

### Windows

1. نزّل <code dir="ltr">WebTopNative-Windows-x64.zip</code> وفك الضغط عنه.
2. شغّل <code dir="ltr">WebTopNative.exe</code>.

Windows 10 و11 يتضمّنان WebView2 على معظم الأجهزة. إذا قال التطبيق إنه غير موجود، ثبّته من [صفحة WebView2 لدى Microsoft](https://developer.microsoft.com/microsoft-edge/webview2/).

### Linux

ثبّت حزم GTK وWebKit، ثم شغّل المثبّت:

<div dir="ltr">

```bash
sudo apt install python3-gi gir1.2-webkit2-4.1
tar -xzf WebTopNative-Linux.tar.gz
cd WebTopNative-Linux
./install.sh
```

</div>

ينسخ التطبيق إلى <code dir="ltr">~/.local/bin</code> ويضيف عنصرًا إلى القائمة. يمكنك أيضًا تشغيل <code dir="ltr">./webtop-native</code> من المجلد بعد فك الضغط دون تثبيت.

## السمات

يبدأ التطبيق بتصميم Normal. اضغط زر الشعار في زاوية الصفحة لفتح الإعدادات. من هناك يمكنك التبديل إلى Glass، واختيار خلفية، وتشغيل عدّاد FPS أو ping. يحافظ Glass على تخطيط WebTop ويغيّر الألوان فقط. التمويه اختياري لأنه أبطأ على بعض الحواسيب المحمولة.

على Windows، يوجد في About داخل تلك اللوحة زر Copy debug log. يُحفظ السجل في <code dir="ltr">%LOCALAPPDATA%\WebTopNative\log.txt</code>. يسجّل إجراءات الإعدادات فقط. لا يحفظ الأسماء ولا الدرجات ولا نص الصفحة.

إذا لم تُحمَّل الصفحة بعد، فإن Settings في قائمة علبة النظام ما زال يفتح نافذة عادية.

في Settings يوجد أيضًا Save page structure. ذلك الملف يسرد الوسوم وأسماء الأصناف والأحجام فقط. لا يتضمّن نص الرسائل ولا الأسماء ولا الدرجات.

إذا جعلت النافذة الضيقة WebTop ينتقل إلى تخطيط الهاتف، يصغّر التطبيق الصفحة حتى يبقى تخطيط سطح المكتب ظاهرًا. Ctrl+0 يعيد ذلك التكبير التلقائي.

## البناء من المصدر

Windows (يحتاج .NET SDK):

<div dir="ltr">

```bash
dotnet build windows/WebTopNative.csproj -c Release
```

</div>

يظهر ملف exe في <code dir="ltr">windows/bin/Release/net48/</code>.

Linux: ثبّت الحزم أعلاه، ثم شغّل <code dir="ltr">python3 linux/webtop-native</code>.

## New GUI beta وبيانات المدرسة

Classic WebTop هو العرض العادي. New GUI beta test متوقف حتى تشغّله من الإعدادات أو قائمة علبة النظام أو بالاختصار Ctrl+Shift+B. صفحة البيتا تقرأ نفس تسجيل الدخول الذي استخدمته. لا تطلب كلمة مرور، وتقرأ بياناتك فقط. إذا تعذّر تحميل بطاقة، يمكنك فتح ذلك الجزء في Classic WebTop.

يمكن عرض واجهة البيتا بالروسية أو الإنجليزية أو العبرية.

## الخطط

- قائمة واجبات دون اتصال
- واجهة بالعبرية والروسية والإنجليزية
- تطبيق macOS — قريبًا
- تطبيق Android (مخطط له)
- اختبارات

## المساهمة

طلبات الدمج مرحب بها. إذا تعطّل شيء في WebTop الخاص بمدرستك، افتح issue واكتب ما حدث.

## ملاحظة

هذا مشروع غير رسمي. لا يتبع SmartSchool ولا وزارة التعليم.

## الرخصة

[MIT](LICENSE)

</div>
