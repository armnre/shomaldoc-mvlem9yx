#!/usr/bin/env python3
"""Builds the step-by-step tutorials for students and professors (PDF).

Usage:  python3 docs/guides/build_tutorials.py <screenshots-dir> <chrome-path>
Screenshots come from `server/e2e/guide-shots.ts`.
Output: docs/guides/pdf/student-guide.pdf, docs/guides/pdf/professor-guide.pdf
"""
import base64, io, os, subprocess, sys, tempfile
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SHOTS, CHROME = sys.argv[1], sys.argv[2]
OUT = os.path.join(ROOT, 'docs/guides/pdf')
FONT = os.path.join(ROOT, 'node_modules/@fontsource-variable/vazirmatn/files')
LOGO = os.path.join(ROOT, 'apps/app/public/brand')
os.makedirs(OUT, exist_ok=True)


def b64(path, mime):
    return f'data:{mime};base64,' + base64.b64encode(open(path, 'rb').read()).decode()


def img(name, max_h_ratio=1.15):
    path = os.path.join(SHOTS, name + '.png')
    if not os.path.exists(path):
        return ''
    im = Image.open(path).convert('RGB')
    w, h = im.size
    if h > w * max_h_ratio:  # long pages: keep the top part, which holds what the step explains
        im = im.crop((0, 0, w, int(w * max_h_ratio)))
    im.thumbnail((1500, 2200))
    buf = io.BytesIO(); im.save(buf, 'JPEG', quality=80, optimize=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()


def fig(name, cap, kind='wide', ratio=1.15):
    s = img(name, ratio)
    return f'<figure class="{kind}"><img src="{s}"><figcaption>{cap}</figcaption></figure>' if s else ''


def phones(*items):
    return '<div class="phones">' + ''.join(fig(n, c, 'phone', 3) for n, c in items) + '</div>'


def logo():
    for n in sorted(os.listdir(LOGO)):
        if n.lower().endswith(('.png', '.jpg', '.svg')) and 'favicon' not in n:
            return b64(os.path.join(LOGO, n), 'image/svg+xml' if n.endswith('.svg') else 'image/png')
    return ''


def k(t):
    return f'<span class="kbd">{t}</span>'


def steps(*items):
    return '<ol class="steps">' + ''.join(f'<li>{i}</li>' for i in items) + '</ol>'


def box(kind, title, body):
    return f'<div class="{kind}"><b>{title}</b> {body}</div>'


CSS = """
@font-face{font-family:Vazirmatn;src:url(%s) format('woff2');font-weight:100 900;unicode-range:U+0600-06FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE80-FEFC}
@font-face{font-family:Vazirmatn;src:url(%s) format('woff2');font-weight:100 900}
@page{size:A4;margin:16mm 15mm 18mm 15mm;@bottom-center{content:counter(page);font-family:Vazirmatn;font-size:9pt;color:#7a8794}}
*{box-sizing:border-box}
body{font-family:Vazirmatn,sans-serif;direction:rtl;color:#1c2733;font-size:10.6pt;line-height:1.95;margin:0}
.cover{height:262mm;display:flex;flex-direction:column;justify-content:space-between;padding:14mm 10mm;page-break-after:always;
  background:linear-gradient(155deg,#0d2a52 0%%,#173f78 55%%,#1f5aa6 100%%);color:#fff;border-radius:5mm}
.cover .top{display:flex;align-items:center;gap:5mm}
.cover .top img{height:22mm;background:#fff;border-radius:4mm;padding:2mm}
.cover .uni{font-size:12pt;opacity:.95;line-height:1.7}
.cover h1{font-size:31pt;margin:0;line-height:1.45;font-weight:900}
.cover .role{display:inline-block;background:#f2b134;color:#0d2a52;font-weight:800;border-radius:3mm;padding:1mm 6mm;margin-bottom:5mm;font-size:14pt}
.cover p{margin:2mm 0 0;opacity:.92;font-size:11.5pt}
.cover .meta{display:grid;grid-template-columns:1fr 1fr;gap:3mm;font-size:9.8pt}
.cover .meta div{background:rgba(255,255,255,.1);border-radius:3mm;padding:2.5mm 4mm}
.toc{background:#f3f6fb;border-radius:3mm;padding:4mm 6mm;font-size:10pt;columns:2;column-gap:10mm}
.toc div{break-inside:avoid;padding:.6mm 0;border-bottom:1px dotted #c7d2e2}
h2{font-size:16.5pt;color:#0d2a52;border-bottom:2.5px solid #f2b134;padding-bottom:1.5mm;margin:0 0 3mm;page-break-after:avoid}
section{page-break-before:always}
section.cont{page-break-before:auto;margin-top:8mm}
h3{font-size:12.5pt;color:#173f78;margin:5mm 0 1.5mm;page-break-after:avoid}
p{margin:1.2mm 0 2mm;text-align:justify}
ul{padding-right:6mm;margin:1mm 0 3mm} li{margin:.8mm 0}
ol.steps{counter-reset:s;list-style:none;padding:0;margin:2mm 0 4mm}
ol.steps li{counter-increment:s;position:relative;padding:1.6mm 10mm 1.6mm 2mm;margin:1.3mm 0;background:#f7f9fc;border-radius:2.5mm;page-break-inside:avoid}
ol.steps li:before{content:counter(s);position:absolute;right:2mm;top:1.7mm;width:6mm;height:6mm;border-radius:50%%;background:#173f78;color:#fff;font-weight:800;font-size:9pt;text-align:center;line-height:6mm}
.note,.warn,.tip,.ok{border-radius:3mm;padding:2.6mm 4mm;margin:3mm 0;page-break-inside:avoid;font-size:10pt}
.note{background:#eef3fb;border-right:4px solid #1f5aa6}
.tip{background:#fff8e6;border-right:4px solid #f2b134}
.warn{background:#fdeeee;border-right:4px solid #c0392b}
.ok{background:#eaf7ef;border-right:4px solid #1e8e4f}
figure{margin:3mm 0 5mm;text-align:center;page-break-inside:avoid}
figure img{border:1px solid #d3dbe6;border-radius:2.5mm;box-shadow:0 1mm 3mm rgba(0,0,0,.08);max-width:100%%}
figure.wide img{width:100%%;max-height:150mm;object-fit:contain}
figure.phone img{width:50mm}
.phones{display:flex;gap:6mm;justify-content:center;page-break-inside:avoid}
figcaption{font-size:8.6pt;color:#5d6b75;margin-top:1mm}
table{width:100%%;border-collapse:collapse;margin:2mm 0 4mm;font-size:9.5pt}
th{background:#173f78;color:#fff;font-weight:700;padding:1.8mm 2.5mm;text-align:right}
td{border-bottom:1px solid #e1e7ef;padding:1.7mm 2.5mm;vertical-align:top}
tr{page-break-inside:avoid} tr:nth-child(even) td{background:#f7f9fc}
.kbd{background:#eef1f5;border:1px solid #cad3de;border-radius:1.5mm;padding:0 1.6mm;font-size:9pt;white-space:nowrap;font-weight:600}
.flow{display:flex;flex-wrap:wrap;gap:1.6mm;margin:3mm 0;align-items:center}
.flow span{background:#eef3fb;border:1px solid #c5d3ea;border-radius:2mm;padding:.8mm 2.6mm;font-size:9pt;font-weight:600}
.flow i{color:#7a8794;font-style:normal}
.check li{list-style:none;position:relative;padding-right:6mm} .check li:before{content:'☐';position:absolute;right:0;color:#173f78}
""" % (b64(os.path.join(FONT, 'vazirmatn-arabic-wght-normal.woff2'), 'font/woff2'), b64(os.path.join(FONT, 'vazirmatn-latin-wght-normal.woff2'), 'font/woff2'))


def flow(*names):
    return '<div class="flow">' + '<i>←</i>'.join(f'<span>{n}</span>' for n in names) + '</div>'


def page(role_title, who, intro, sections, date='دی ۱۴۰۵', version='نسخهٔ ۲'):
    toc = ''.join(f'<div>{i + 1}. {t}</div>' for i, (t, _) in enumerate(sections))
    body = ''.join(f'<section id="s{i}"{" class=\"cont\"" if i == 0 else ""}><h2>{i + 1}. {t}</h2>{b}</section>' for i, (t, b) in enumerate(sections))
    return f"""<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><title>راهنمای {role_title} — کاوش‌یار</title><style>{CSS}</style></head><body>
<div class="cover"><div class="top"><img src="{logo()}"><div class="uni"><b>دانشگاه شمال آمل</b><br>معاونت پژوهش و فناوری · مدیریت تحصیلات تکمیلی</div></div>
<div><div class="role">راهنمای {role_title}</div><h1>کاوش‌یار<br>سامانهٔ پروندهٔ الکترونیکی پایان‌نامه</h1><p>{intro}</p></div>
<div class="meta"><div><b>مخاطب:</b> {who}</div><div><b>{version}</b> · {date}</div><div><b>شامل:</b> آموزش گام‌به‌گام با تصویر واقعی سامانه</div><div><b>پشتیبانی:</b> تحصیلات تکمیلی دانشگاه</div></div></div>
<h2>فهرست مطالب</h2><div class="toc">{toc}</div>
{body}</body></html>"""


def build(name, html):
    with tempfile.NamedTemporaryFile('w', suffix='.html', delete=False, encoding='utf-8') as f:
        f.write(html)
        src = f.name
    pdf = os.path.join(OUT, name)
    subprocess.run([CHROME, '--headless', '--no-sandbox', '--disable-gpu', '--no-pdf-header-footer', '--virtual-time-budget=8000',
                    f'--print-to-pdf={pdf}', 'file://' + src], check=True, capture_output=True, timeout=110)
    print(name, os.path.getsize(pdf) // 1024, 'KB')


exec(open(os.path.join(os.path.dirname(__file__), 'tutorials_content.py'), encoding='utf-8').read())
