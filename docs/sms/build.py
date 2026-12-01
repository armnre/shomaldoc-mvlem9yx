#!/usr/bin/env python3
"""Builds docs/sms/farasms-integration.pdf (FaraSMS panel integration guide).
Usage: python3 docs/sms/build.py <chrome-path>"""
import base64, os, subprocess, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CHROME = sys.argv[1]
FONT = os.path.join(ROOT, 'node_modules/@fontsource-variable/vazirmatn/files/vazirmatn-arabic-wght-normal.woff2')
FONT_L = os.path.join(ROOT, 'node_modules/@fontsource-variable/vazirmatn/files/vazirmatn-latin-wght-normal.woff2')
LOGO = os.path.join(ROOT, 'apps/app/public/brand/university-logo.jpg')
b64 = lambda p: base64.b64encode(open(p, 'rb').read()).decode()

EVENTS = [
    ('تغییر وضعیت پرونده', 'status_change', 'هر انتقال مرحله در گردش‌کار (ثبت موضوع، تأیید استاد، تأیید گروه، پروپوزال، پیشینه، پایان‌نامه، داوری، دفاع، فارغ‌التحصیلی) — به دانشجو و نقش‌های درگیر', 'thesisAction ← lib/server.ts (transition)'),
    ('ارجاع داوری', 'review_assigned', 'وقتی پایان‌نامه برای داوری به داور ارجاع می‌شود — به داور', 'thesisAction (assign_reviewers)'),
    ('تعیین زمان دفاع', 'defense_scheduled', 'ثبت تاریخ و مکان جلسهٔ دفاع — به دانشجو، اساتید راهنما/مشاور و داوران', 'thesisAction (schedule_defense)'),
    ('تغییر زمان دفاع', 'defense_changed', 'جابه‌جایی تاریخ دفاع همراه با علت — به همان افراد', 'thesisAction (reschedule_defense)'),
    ('یادآوری مهلت اقدام', 'reminder', 'وقتی پرونده بیش از مهلت تعیین‌شده منتظر اقدام کسی مانده است — به مسئول همان مرحله', 'runReminders (زمان‌بندی خودکار روزانه)'),
    ('ارتقا به مدیر بالادست', 'escalation', 'اگر پس از یادآوری هم اقدامی نشود — به مدیر گروه/تحصیلات تکمیلی', 'runReminders (زمان‌بندی خودکار روزانه)'),
    ('پیامک آزمایشی', 'sms_test', 'دکمهٔ «پیامک آزمایشی» در پنل مدیر برای بررسی اتصال', 'notificationAdmin (testSms)'),
]
NO_SMS = [('تغییر موضوع', 'topic_change'), ('فرآیند فارغ‌التحصیلی', 'graduation'), ('اعلان عمومی', 'generic')]

rows = ''.join(f'<tr><td><b>{a}</b></td><td class="ltr">{b}</td><td>{c}</td><td class="ltr small">{d}</td></tr>' for a, b, c, d in EVENTS)
nosms = '، '.join(f'«{a}» (<span class="ltr">{b}</span>)' for a, b in NO_SMS)

HTML = f"""<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><style>
@font-face{{font-family:Vazir;src:url(data:font/woff2;base64,{b64(FONT)}) format('woff2');font-weight:100 900;unicode-range:U+0600-06FF,U+200C-200F,U+FB50-FDFF,U+FE70-FEFF}}
@font-face{{font-family:Vazir;src:url(data:font/woff2;base64,{b64(FONT_L)}) format('woff2');font-weight:100 900}}
@page{{size:A4;margin:16mm 15mm}}
body{{font-family:Vazir,sans-serif;font-size:10.5pt;line-height:1.95;color:#1c2430}}
h1{{font-size:21pt;margin:0;color:#0f4c5c}} h2{{font-size:14pt;color:#0f4c5c;border-bottom:2px solid #d8e6ea;padding-bottom:4px;margin-top:22px;break-after:avoid}}
h3{{font-size:11.5pt;margin:14px 0 4px;color:#23404a}}
.cover{{display:flex;align-items:center;gap:16px;border-bottom:3px solid #0f4c5c;padding-bottom:12px;margin-bottom:10px}}
.cover img{{height:70px}} .sub{{color:#5b6b74}}
table{{width:100%;border-collapse:collapse;margin:8px 0;font-size:9.5pt;break-inside:auto}} tr{{break-inside:avoid}}
th{{background:#0f4c5c;color:#fff;padding:6px;text-align:right}} td{{border:1px solid #d5dee2;padding:5px 6px;vertical-align:top}}
tr:nth-child(even) td{{background:#f5f9fa}}
.ltr{{direction:ltr;unicode-bidi:embed;font-family:Consolas,monospace;font-size:9pt}} .small{{font-size:8pt}}
pre{{direction:ltr;text-align:left;background:#10232a;color:#e6f2f4;padding:10px 12px;border-radius:6px;font-size:8.6pt;line-height:1.6;white-space:pre-wrap;word-break:break-all}}
.box{{border-right:4px solid #0f8a6a;background:#eef8f4;padding:8px 12px;border-radius:4px;margin:10px 0}}
.warn{{border-right:4px solid #c27c0e;background:#fdf6e8;padding:8px 12px;border-radius:4px;margin:10px 0}}
.flow{{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:8px 0}} .flow span{{background:#e3eff2;border-radius:6px;padding:4px 9px;font-size:9pt}} .flow i{{color:#0f4c5c;font-style:normal}}
</style></head><body>
<div class="cover"><img src="data:image/jpeg;base64,{b64(LOGO)}"><div><h1>اتصال پنل پیامکی دانشگاه به کاوش‌یار</h1>
<div class="sub">مستند فنی و راهنمای راه‌اندازی — درگاه فراSMS (farasms.ir) — نسخهٔ ۱٫۰ — آذر ۱۴۰۵</div></div></div>

<h2>۱. خلاصه</h2>
<p>سامانهٔ کاوش‌یار اکنون اعلان‌های مهم گردش‌کار پایان‌نامه را علاوه بر اعلان درون‌سامانه و ایمیل، از طریق <b>پنل پیامکی دانشگاه (فراSMS)</b> به موبایل کاربران ارسال می‌کند. اتصال با روش «ارسال از طریق URL» پنل انجام شده و تمام ارسال‌ها، موفق یا ناموفق، با کد پیگیری در «لاگ ارسال اعلان‌ها» ثبت می‌شوند. خطای پنل پیامکی هرگز باعث توقف یا خطای گردش‌کار نمی‌شود.</p>
<div class="flow"><span>اقدام کاربر / زمان‌بندی</span><i>←</i><span>notifyT (قالب اعلان)</span><i>←</i><span>کانال درون‌سامانه</span><span>کانال ایمیل</span><span>کانال پیامک</span><i>←</i><span>FaraSmsProvider</span><i>←</i><span>farasms.ir</span><i>←</i><span>NotificationLogs</span></div>

<h2>۲. نحوهٔ پیاده‌سازی</h2>
<h3>۲-۱. روش اتصال به پنل</h3>
<p>بر اساس مستند پنل، ارسال با یک درخواست HTTPS از نوع GET به آدرس زیر انجام می‌شود (همهٔ پارامترها به‌صورت امن URL-encode می‌شوند؛ متن فارسی و نویسه‌های خاص مثل & مشکلی ایجاد نمی‌کنند):</p>
<pre>GET https://farasms.ir/index.php?m=url&username=&lt;USER&gt;&password=&lt;PASS&gt;&from=&lt;LINE&gt;&to=09xxxxxxxxx&text=&lt;MESSAGE&gt;&flash=0</pre>
<table><tr><th>پارامتر</th><th>مقدار در کاوش‌یار</th></tr>
<tr><td class="ltr">username / password</td><td>از متغیرهای <span class="ltr">FARASMS_USERNAME</span> و <span class="ltr">FARASMS_PASSWORD</span> فایل <span class="ltr">.env</span> سرور (هرگز در کد یا مخزن گیت ذخیره نمی‌شوند)</td></tr>
<tr><td class="ltr">from</td><td>شمارهٔ خط اختصاصی دانشگاه — <span class="ltr">FARASMS_FROM</span></td></tr>
<tr><td class="ltr">to</td><td>شمارهٔ موبایل کاربر پس از استانداردسازی به قالب <span class="ltr">09xxxxxxxxx</span></td></tr>
<tr><td class="ltr">text</td><td>عنوان + متن قالب اعلان + لینک سامانه + امضای «کاوش‌یار» (حداکثر ۳۳۰ نویسه، معادل حدود ۵ بخش پیامک فارسی)</td></tr>
<tr><td class="ltr">flash</td><td>پیش‌فرض <b>0</b> (پیامک عادی)؛ با <span class="ltr">FARASMS_FLASH=1</span> پیامک فلش</td></tr></table>

<h3>۲-۲. تشخیص موفقیت و خطا</h3>
<ul>
<li><b>موفق:</b> پاسخ HTTP 200 که فقط یک عدد (کد پیگیری) باشد. کد پیگیری در لاگ با عنوان «کد پیگیری: …» ذخیره می‌شود.</li>
<li><b>خطاهای شناخته‌شدهٔ پنل:</b> <span class="ltr">0</span> (درج نشد)، <span class="ltr">1001</span> (گیرنده خالی)، <span class="ltr">1002</span> (گیرندهٔ بیش از حد)، <span class="ltr">1005</span> (شمارهٔ خط نامعتبر) با توضیح فارسی ثبت می‌شوند.</li>
<li>هر پاسخ متنی/HTML (مثلاً نام کاربری یا رمز اشتباه، اعتبار ناکافی) به‌عنوان خطا همراه با متن پاسخ پنل ثبت می‌شود.</li>
<li><b>تلاش مجدد:</b> فقط برای قطعی شبکه، اتمام زمان (۱۵ ثانیه) یا خطای 5xx سرور پنل، یک بار دیگر تلاش می‌شود. خطاهای منطقی پنل تکرار نمی‌شوند تا <b>هرگز پیامک تکراری</b> ارسال نشود.</li>
</ul>

<h3>۲-۳. استانداردسازی شمارهٔ موبایل</h3>
<p>شماره با ارقام فارسی یا عربی، با فاصله و خط تیره، یا با پیشوندهای <span class="ltr">+98</span>، <span class="ltr">0098</span>، <span class="ltr">98</span> یا بدون صفر اول پذیرفته و به <span class="ltr">09xxxxxxxxx</span> تبدیل می‌شود. شمارهٔ نامعتبر پیش از تماس با پنل رد و با وضعیت «رد شد» ثبت می‌شود (هزینه‌ای از اعتبار پنل کم نمی‌شود).</p>

<h3>۲-۴. چه کسی پیامک دریافت می‌کند؟</h3>
<ul>
<li>کاربری که در «پروفایل ← ترجیحات اعلان» شمارهٔ موبایل ثبت کرده باشد، به‌صورت پیش‌فرض پیامک دریافت می‌کند.</li>
<li>هر کاربر می‌تواند با خاموش کردن کلید «دریافت اعلان با پیامک» از دریافت پیامک انصراف دهد.</li>
<li>کاربر بدون شمارهٔ موبایل فقط اعلان درون‌سامانه (و ایمیل در صورت فعال بودن) می‌گیرد.</li>
<li>مدیر سیستم برای هر رویداد در «مدیریت ← قالب‌های اعلان» تعیین می‌کند که کانال پیامک فعال باشد یا نه، و متن پیامک را ویرایش می‌کند.</li>
</ul>

<h3>۲-۵. فایل‌های تغییریافته در مخزن</h3>
<table><tr><th>فایل</th><th>نقش</th></tr>
<tr><td class="ltr">server/src/notify.ts</td><td>کلاس <span class="ltr">FaraSmsProvider</span>، استانداردسازی شماره، ساخت متن پیامک، انتخاب درگاه از روی <span class="ltr">.env</span> و نصب کانال پیامک هنگام راه‌اندازی سرور</td></tr>
<tr><td class="ltr">apps/app/src/lib/server.ts</td><td>سرویس اعلان (<span class="ltr">notifyT</span>): انتخاب کانال‌ها برای هر کاربر و ثبت لاگ هر ارسال</td></tr>
<tr><td class="ltr">apps/app/src/api/notificationAdmin.ts</td><td>وضعیت اتصال پنل و «پیامک آزمایشی» برای مدیر (فقط نقش admin)</td></tr>
<tr><td class="ltr">apps/app/src/api/notifyPrefs.ts</td><td>ثبت شمارهٔ موبایل کاربر (با پذیرش ارقام فارسی و +98) و انتخاب دریافت پیامک</td></tr>
<tr><td class="ltr">apps/app/src/pages/admin/SmsPanelCard.tsx</td><td>کارت «پنل پیامکی دانشگاه» در صفحهٔ قالب‌های اعلان</td></tr>
<tr><td class="ltr">server/test/farasms.test.ts</td><td>۴۲ آزمون خودکار درگاه و ارسال سرتاسری</td></tr>
<tr><td class="ltr">server/.env.example · server/README.md</td><td>متغیرهای پیکربندی و راهنمای کوتاه</td></tr></table>

<h2>۳. محل‌های استفاده از پیامک در سامانه</h2>
<table><tr><th>رویداد</th><th>کلید قالب</th><th>چه زمانی و برای چه کسی</th><th>محل در کد</th></tr>{rows}</table>
<p>رویدادهای {nosms} به‌صورت پیش‌فرض فقط درون‌سامانه/ایمیل هستند؛ مدیر در صورت نیاز می‌تواند کانال پیامک را برای آن‌ها هم در قالب مربوط روشن کند.</p>
<h3>نمونهٔ متن پیامک ارسالی</h3>
<pre style="direction:rtl;text-align:right;font-family:Vazir">پرونده T-1405-012: بررسی گروه
وضعیت پرونده «تحلیل داده‌های سامانه‌های آموزشی» به «بررسی گروه» تغییر کرد.
https://kavoshyar.example.ac.ir
کاوش‌یار</pre>

<h2>۴. راه‌اندازی روی سرور دانشگاه</h2>
<p>۱) دریافت آخرین نسخه:</p>
<pre>cd /opt/shomaldoc && git fetch origin && git merge origin/main
cd server && npm install</pre>
<p>۲) افزودن اطلاعات پنل به <span class="ltr">/opt/shomaldoc/server/.env</span> (با <span class="ltr">nano</span>):</p>
<pre>SMS_PROVIDER=farasms
FARASMS_USERNAME=نام‌کاربری‌پنل
FARASMS_PASSWORD=رمز‌پنل
FARASMS_FROM=3000xxxx
FARASMS_FLASH=0
PUBLIC_URL=https://آدرس-سامانه</pre>
<p>۳) ساخت رابط کاربری و راه‌اندازی مجدد:</p>
<pre>sudo -u shomaldoc HOME=/opt/shomaldoc bash -c 'set -a; . ./.env; set +a; npm run build:web'
sudo systemctl restart shomaldoc
journalctl -u shomaldoc -n 20 | grep notify     # باید ببینید: sms=farasms</pre>
<p>۴) بررسی: با حساب مدیر سیستم وارد شوید ← «مدیریت ← قالب‌های اعلان». در کارت «پنل پیامکی دانشگاه» باید نشان «متصل (فراSMS)» دیده شود. شمارهٔ خود را وارد و «پیامک آزمایشی» را بزنید؛ پیام موفقیت همراه کد پیگیری نمایش داده و پیامک دریافت می‌شود.</p>
<div class="warn"><b>توجه:</b> اگر سرور پشت فایروال است، دسترسی خروجی HTTPS (پورت ۴۴۳) به <span class="ltr">farasms.ir</span> باید باز باشد. اگر پنل محدودیت IP دارد، IP سرور دانشگاه را در پنل فراSMS مجاز کنید.</div>

<h2>۵. پایش و رفع اشکال</h2>
<table><tr><th>وضعیت در لاگ</th><th>معنا / اقدام</th></tr>
<tr><td>ارسال شد</td><td>پیامک به پنل تحویل شد؛ کد پیگیری در توضیح ردیف (نگه‌داشتن ماوس روی نشان) آمده است.</td></tr>
<tr><td>ثبت در لاگ (پنل متصل نیست)</td><td>متغیرهای <span class="ltr">FARASMS_*</span> تنظیم نشده یا سرویس پس از تنظیم راه‌اندازی مجدد نشده است.</td></tr>
<tr><td>خطا — 1005</td><td>شمارهٔ خط (<span class="ltr">FARASMS_FROM</span>) اشتباه است یا به حساب تعلق ندارد.</td></tr>
<tr><td>خطا — متن پاسخ پنل</td><td>نام کاربری/رمز اشتباه، اعتبار تمام‌شده یا حساب غیرفعال؛ متن دقیق پنل ثبت شده است.</td></tr>
<tr><td>خطا — network</td><td>سرور به farasms.ir دسترسی ندارد (فایروال/DNS/قطعی اینترنت).</td></tr>
<tr><td>رد شد</td><td>کاربر شماره ثبت نکرده یا شمارهٔ او نامعتبر است.</td></tr></table>
<p>فیلتر «پیامک» در جدول «لاگ ارسال اعلان‌ها» فقط ارسال‌های پیامکی را نشان می‌دهد. همچنین هر پیامک آزمایشی در «گزارش رویدادها (Audit)» ثبت می‌شود.</p>

<h2>۶. امنیت</h2>
<ul>
<li>نام کاربری و رمز پنل فقط در فایل <span class="ltr">.env</span> سرور با دسترسی ۶۰۰ نگه‌داری می‌شوند و در لاگ‌ها، پاسخ‌ها یا رابط کاربری نمایش داده نمی‌شوند.</li>
<li>ارتباط با پنل فقط از سمت سرور و روی HTTPS است؛ مرورگر کاربران هیچ‌گاه به پنل دسترسی ندارد.</li>
<li>«پیامک آزمایشی» فقط برای نقش مدیر سیستم مجاز است و در گزارش رویدادها ثبت می‌شود.</li>
</ul>

<h2>۷. آزمون‌ها</h2>
<p>مجموعهٔ آزمون خودکار سرور (<span class="ltr">npm test</span> در پوشهٔ server) با پایگاه‌دادهٔ واقعی PostgreSQL اجرا شد: <b>۹۰ آزمون از ۹۰ آزمون موفق</b> (شامل ۴۲ آزمون جدید پنل پیامکی). پنل در آزمون‌ها شبیه‌سازی می‌شود تا هیچ پیامک واقعی ارسال نشود. موارد پوشش‌داده‌شده:</p>
<ul>
<li>ساخت دقیق آدرس مستند پنل با همهٔ پارامترها و کدگذاری متن فارسی و نویسه‌های خاص</li>
<li>تشخیص کد پیگیری، خطاهای 0/1001/1002/1005، پاسخ متنی و HTML، پاسخ خالی، خطای 4xx</li>
<li>تلاش مجدد فقط در قطعی شبکه و 5xx و عدم تکرار در خطاهای منطقی (جلوگیری از پیامک تکراری)</li>
<li>استانداردسازی ۹ قالب مختلف شماره و رد ۶ شمارهٔ نامعتبر</li>
<li>ارسال سرتاسری برای هر ۶ رویداد دارای پیامک؛ عدم ارسال به کاربر منصرف‌شده یا بدون شماره</li>
<li>ثبت «خطا» در لاگ هنگام خطای پنل، بدون اختلال در گردش‌کار و با تحویل اعلان درون‌سامانه</li>
<li>وضعیت اتصال و پیامک آزمایشی مدیر؛ رد شمارهٔ نامعتبر و منع دسترسی غیرمدیر (403)</li>
<li>آزمون کامل گردش‌کار از ثبت موضوع تا فارغ‌التحصیلی بدون تغییر رفتار</li>
</ul>
<div class="box">پیش از بهره‌برداری کافی است یک «پیامک آزمایشی» از پنل مدیر ارسال کنید تا اتصال واقعی با حساب دانشگاه تأیید شود.</div>
</body></html>"""

out_html = os.path.join(os.path.dirname(__file__), 'farasms-integration.html')
open(out_html, 'w').write(HTML)
pdf = os.path.join(os.path.dirname(__file__), 'farasms-integration.pdf')
subprocess.run([CHROME, '--headless=new', '--no-sandbox', '--disable-gpu', '--no-pdf-header-footer', f'--print-to-pdf={pdf}', 'file://' + out_html], check=True, capture_output=True)
os.remove(out_html)
print(pdf)
