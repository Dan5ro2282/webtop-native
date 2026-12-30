<div dir="rtl">

<p align="center" dir="ltr">
  <span dir="ltr"><a href="README.md">English</a></span> |
  <span dir="ltr"><a href="README.ru.md">Русский</a></span> |
  <span dir="ltr"><a href="README.ar.md">العربية</a></span> |
  <span dir="ltr">עברית</span>
</p>

<p align="center">
  <img src="assets/banner.png" alt="WebTop Native" width="720">
</p>

<p align="center">
  WebTop בחלון משלו, במקום עוד לשונית בדפדפן.
</p>

<p align="center">
  <a href="https://github.com/Dan5ro2282/webtop-native/releases/latest"><img src="https://img.shields.io/github/v/release/Dan5ro2282/webtop-native?label=release" alt="הגרסה האחרונה"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="רישיון: MIT"></a>
  <img src="https://img.shields.io/badge/platforms-Windows%20%7C%20Linux-0E7490" alt="פלטפורמות: Windows | Linux">
</p>

<p align="center">
  <a href="https://github.com/Dan5ro2282/webtop-native/releases/latest/download/WebTopNative-Windows-x64.zip"><img src="https://img.shields.io/badge/Download-Windows-0078D4?style=for-the-badge&logo=windows&logoColor=white" alt="הורדה ל-Windows"></a>
  &nbsp;
  <a href="https://github.com/Dan5ro2282/webtop-native/releases/latest/download/WebTopNative-Linux.tar.gz"><img src="https://img.shields.io/badge/Download-Linux-FCC624?style=for-the-badge&logo=linux&logoColor=black" alt="הורדה ל-Linux"></a>
</p>

<p align="center">
  <a href="https://github.com/Dan5ro2282/webtop-native/raw/main/assets/video/webtop-native-promo-he.mp4"><img src="assets/video/webtop-native-promo-he.webp" alt="תצוגה מקדימה של סרטון WebTop Native" width="720"></a>
</p>

<p align="center">
  <a href="https://github.com/Dan5ro2282/webtop-native/raw/main/assets/video/webtop-native-promo-he.mp4">צפו בסרטון המלא עם סאונד</a>
</p>

## למה

WebTop עובד רק בדפדפן. רציתי אותו כאפליקציה רגילה בשבילי ובשביל החברים לכיתה, וזה בחינם לכל תלמיד בישראל.

## יכולות

- חלון משלו, לא לשונית בדפדפן
- נשאר מחובר אחרי שסוגרים אותו
- כותרת החלון עוקבת אחרי הדף
- F5 או Ctrl+R מרעננים, Alt+Left / Alt+Right עוברים אחורה וקדימה
- Ctrl+= / Ctrl+- / Ctrl+0 מגדילים, מקטינים ומאפסים את התצוגה
- קישורים וחלונות קופצים נפתחים בחלון נפרד, כך שדף WebTop נשאר במקום
- אם אין אינטרנט, מופיע מסך Retry
- עיצוב Normal או Glass. ב-Glass יש טפט מאחורי WebTop והלוחות בדף נעשים שקופים
- ב-Windows האפליקציה יכולה לשבת במגש ולהודיע על דואר והתראות חדשים
- ב-Windows, ב-Settings אפשר לבדוק אם יש גרסה חדשה ולהתקין אותה
- מוני FPS ו-ping אופציונליים בפינת החלון
- New GUI beta test אופציונלי. הוא מציג את מערכת השעות, שיעורי הבית, ההודעות, הציונים והאירועים שלכם בדף נפרד. Classic WebTop נשאר ברירת המחדל.

## התקנה

### Windows

1. הורידו את <code dir="ltr">WebTopNative-Windows-x64.zip</code> וחלצו אותו.
2. הריצו את <code dir="ltr">WebTopNative.exe</code>.

ב-Windows 10 ו-11 רכיב WebView2 כבר מותקן ברוב המחשבים. אם האפליקציה אומרת שהוא חסר, התקינו אותו מ[דף WebView2 של Microsoft](https://developer.microsoft.com/microsoft-edge/webview2/).

### Linux

התקינו את חבילות GTK ו-WebKit, ואז הריצו את המתקין:

<div dir="ltr">

```bash
sudo apt install python3-gi gir1.2-webkit2-4.1
tar -xzf WebTopNative-Linux.tar.gz
cd WebTopNative-Linux
./install.sh
```

</div>

הוא מעתיק את האפליקציה אל <code dir="ltr">~/.local/bin</code> ומוסיף פריט לתפריט. אפשר גם להריץ את <code dir="ltr">./webtop-native</code> מהתיקייה שחולצה, בלי להתקין.

## ערכות נושא

האפליקציה נפתחת ב-Normal. לחצו על כפתור הלוגו בפינת הדף כדי לפתוח את ההגדרות. משם אפשר לעבור ל-Glass, לבחור טפט, ולהפעיל את מונה ה-FPS או ה-ping. Glass שומר על הפריסה של WebTop ומשנה רק צבעים. טשטוש הוא אופציונלי כי במחשבים ניידים מסוימים הוא איטי יותר.

ב-Windows, ב-About שבלוח הזה יש Copy debug log. היומן נשמר ב-<code dir="ltr">%LOCALAPPDATA%\WebTopNative\log.txt</code>. הוא רושם רק פעולות של הגדרות. הוא לא שומר שמות, ציונים או טקסט מהדף.

אם הדף עדיין לא נטען, Settings בתפריט המגש עדיין פותח חלון רגיל.

ב-Settings יש גם Save page structure. הקובץ הזה מפרט רק תגיות, שמות מחלקות וגדלים. הוא לא כולל טקסט של הודעות, שמות או ציונים.

אם חלון צר גורם ל-WebTop לעבור לפריסת טלפון, האפליקציה מקטינה את הדף כך שפריסת המחשב עדיין נכנסת. Ctrl+0 מחזיר להקטנה האוטומטית הזו.

## בנייה מקוד המקור

Windows (צריך את .NET SDK):

<div dir="ltr">

```bash
dotnet build windows/WebTopNative.csproj -c Release
```

</div>

קובץ ה-exe נוצר ב-<code dir="ltr">windows/bin/Release/net48/</code>.

Linux: התקינו את החבילות למעלה, ואז הריצו <code dir="ltr">python3 linux/webtop-native</code>.

## New GUI beta ונתוני בית הספר

Classic WebTop הוא התצוגה הרגילה. New GUI beta test כבוי עד שמפעילים אותו בהגדרות, בתפריט המגש, או עם Ctrl+Shift+B. דף הבטא קורא את אותה כניסה שכבר השתמשתם בה. הוא לא מבקש סיסמה, והוא קורא רק את הנתונים שלכם. אם כרטיס לא נטען, אפשר לפתוח את החלק הזה ב-Classic WebTop.

אפשר להציג את ממשק הבטא ברוסית, באנגלית או בעברית.

## בהמשך

- רשימת שיעורי בית בלי רשת
- ממשק בעברית, ברוסית ובאנגלית
- אפליקציה ל-macOS — בקרוב
- אפליקציה ל-Android (מתוכנן)
- בדיקות

## תרומה

בקשות משיכה יתקבלו בברכה. אם משהו נשבר ב-WebTop של בית הספר שלכם, פתחו issue וכתבו מה קרה.

## הערה

זה פרויקט לא רשמי. הוא לא קשור ל-SmartSchool או למשרד החינוך.

## רישיון

[MIT](LICENSE)

</div>
