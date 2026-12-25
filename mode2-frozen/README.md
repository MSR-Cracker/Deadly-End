# Deadly End — Mode 2: Frozen ❄️ (منفصل / Separate)

> **تنبيه مهم:** ده مود تجريبي **منفصل تمامًا** عن لعبة Deadly End الأساسية، ومش جزء منها لسه. بيتبني ويتطور هنا لوحده، وبعد ما يظبط ويتعتمد هيتدمج في اللعبة ويفتح المود المقفول.
>
> **Important:** This is a **separate experimental mode**, not part of the main Deadly End game yet. It is developed standalone here and will only be integrated after it works and is approved.

## اللي فيه / What's inside
- 30 مرحلة، 3 عوالم: بحيرة متجمدة، كهف جليد، قمة العاصفة
- أرض زلقة بدرجتين (جليد / جليد زجاجي) وبقع تلج بتفرمل
- أرض تنشق وتنهار، رقاقات سقف بتقع، منصات بتسيح
- انهيار ثلجي بيطاردك بسرعة في مراحل المطاردة
- زر تكبير وتصغير: الصغير يعدي من الضيق، والكبير يكسر الجليد الرقيق
- مراحل عريضة وطويلة والكاميرا بتلاحق الشخصية
- باب بيهرب، باب مزيف، عملة كدابة، جاذبية مقلوبة، بوابات، رياح ثلجية
- كل الصور من توليد صاحب المشروع، اتقصت من الخلفية الخضرا واتركبت هنا

## التشغيل / Run
افتح `index.html` في المتصفح، أو شغّل سيرفر محلي: `python3 -m http.server`
Open `index.html` in a browser, or serve locally.

## ملحوظة / Note
اللعبة الأساسية في جذر الريبو مش بتتلمس من الشغل ده. / The main game at the repo root is untouched by this work.

## إعادة التطوير / Redevelopment
اتعاد تطوير المود من الصفر على **نفس محرك وخوارزمية المود الأول** (نفس الرسم والتحجيم والـHUD والقائمة والخريطة والإعدادات وإحساس الحركة والموت/الرجوع والصوت الإجرائي)، واتضافت فوقه ميكانيكيات الجليد والكاميرا المتحركة والتكبير/التصغير. اختبارات محاكاة: `node test.mjs` (18 اختبار).
Redeveloped from scratch on the **exact Mode 1 engine** with ice mechanics, scrolling camera and grow/shrink added on top. Simulation tests: `node test.mjs` (18 tests).
