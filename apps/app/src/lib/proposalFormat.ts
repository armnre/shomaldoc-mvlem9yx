// Standard proposal format (فرم پیشنهاد پایان‌نامه کارشناسی ارشد) — shared by the form, Word/PDF export and the blank template.
import type { FormFieldDef } from './server';
import { LOGO_DATA_URI } from './logoData';

const f = (key: string, label: string, required: boolean, minLength: number | null, helpText: string, type = 'textarea'): FormFieldDef =>
  ({ id: `std-${key}`, key, label, type, required, order: 0, options: [], minLength, maxLength: 20000, helpText });

/** Sections in the order of the university's proposal format. Used whenever the admin has not defined a custom form. */
export const STANDARD_PROPOSAL_FIELDS: FormFieldDef[] = [
  f('title_en', 'عنوان پایان‌نامه به انگلیسی', true, 5, 'Title in English', 'text'),
  f('keywords', 'واژگان کلیدی', true, 3, '۳ تا ۷ واژه، با «،» جدا شود.', 'text'),
  f('research_type', 'نوع پژوهش', true, null, '', 'select'),
  f('problem_statement', '۱. بیان مسئله', true, 150, 'تشریح دقیق مسئله، ابعاد و حدود آن.'),
  f('importance', '۲. اهمیت و ضرورت انجام پژوهش', true, 80, ''),
  f('literature', '۳. پیشینهٔ پژوهش (داخلی و خارجی)', true, 150, 'مرور مطالعات مرتبط با ذکر منبع؛ نتیجهٔ گواهی پیشینهٔ ایرانداک نیز ذکر شود.'),
  f('objectives', '۴. اهداف پژوهش (اصلی و فرعی)', true, 40, ''),
  f('questions', '۵. سؤالات یا فرضیه‌های پژوهش', true, 30, ''),
  f('innovation', '۶. جنبهٔ نوآوری و جدید بودن', true, 30, ''),
  f('methodology', '۷. روش انجام پژوهش', true, 80, 'روش، جامعه و نمونهٔ آماری، ابزار گردآوری داده‌ها و روش تجزیه‌وتحلیل.'),
  f('beneficiaries', '۸. بهره‌وران نتایج پژوهش', false, null, ''),
  f('timeline', '۹. زمان‌بندی مراحل انجام پژوهش', true, 30, 'مراحل و مدت هر مرحله (ماه).'),
  f('references', '۱۰. فهرست منابع', true, 50, 'به شیوهٔ APA.'),
].map((x, i) => ({ ...x, order: i + 1, options: x.key === 'research_type' ? ['بنیادی', 'کاربردی', 'توسعه‌ای'] : [] }));

const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const para = (v: string) => (v.trim() ? esc(v).replace(/\n/g, '<br>') : '<span class="blank">&nbsp;</span>');

export type ProposalDoc = {
  titleFa: string; student: string; studentNumber: string; department: string; program: string;
  supervisors: string[]; advisors: string[]; fields: FormFieldDef[]; answers: Record<string, string>; date: string;
};

/** Self-contained HTML of the proposal in the standard layout; `word` adds Office markup so it opens as an editable .doc. */
export function proposalHtml(d: ProposalDoc, word = false) {
  const blankTpl = !d.titleFa && !d.student;
  const row = (k: string, v: string) => `<tr><th>${k}</th><td>${para(v)}</td></tr>`;
  const sections = d.fields.map((x) => `<section><h2>${esc(x.label)}</h2>${x.helpText && blankTpl ? `<p class="hint">${esc(x.helpText)}</p>` : ''}<div class="box">${para(d.answers[x.key] ?? '')}</div></section>`).join('');
  const sign = (t: string, names: string[]) => (names.length ? names : ['']).map((n, i) => `<td><div>${t}${names.length > 1 ? ' ' + (i + 1) : ''}</div><div class="nm">${esc(n)}</div><div class="sg">امضا و تاریخ</div></td>`).join('');
  return `<!doctype html><html lang="fa" dir="rtl"${word ? ' xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"' : ''}><head><meta charset="utf-8"><title>فرم پروپوزال</title>
${word ? '<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->' : ''}
<style>
@page { size: A4; margin: 18mm 16mm; }
body { font-family: 'B Nazanin', Vazirmatn, Tahoma, sans-serif; font-size: 12pt; line-height: 1.9; color: #111; direction: rtl; }
header { text-align: center; border-bottom: 2px solid #1e3a6e; padding-bottom: 6px; margin-bottom: 12px; }
header img { height: 70px; } h1 { font-size: 15pt; margin: 4px 0; color: #1e3a6e; } .sub { font-size: 10pt; color: #444; }
table { width: 100%; border-collapse: collapse; margin-bottom: 12px; } th, td { border: 1px solid #8892a6; padding: 5px 8px; text-align: right; vertical-align: top; }
th { background: #eef2f9; width: 28%; font-weight: bold; } h2 { font-size: 12.5pt; color: #1e3a6e; margin: 14px 0 4px; }
.box { border: 1px solid #c5cbd8; padding: 8px 10px; min-height: 60px; text-align: justify; } .hint { font-size: 9.5pt; color: #666; margin: 0 0 4px; }
.blank { display: inline-block; min-height: 50px; } .signs td { text-align: center; height: 90px; } .nm { font-weight: bold; margin-top: 6px; } .sg { font-size: 9pt; color: #666; margin-top: 24px; }
section { page-break-inside: avoid; } footer { margin-top: 14px; font-size: 9pt; color: #555; text-align: center; }
</style></head><body>
<header>${word ? '' : `<img src="${LOGO_DATA_URI}" alt="">`}<h1>فرم پیشنهاد پایان‌نامهٔ کارشناسی ارشد (پروپوزال)</h1><div class="sub">دانشگاه شمال · معاونت پژوهش و فناوری · مدیریت تحصیلات تکمیلی</div></header>
<table>${row('عنوان پایان‌نامه (فارسی)', d.titleFa)}${row('نام و نام خانوادگی دانشجو', d.student)}${row('شمارهٔ دانشجویی', d.studentNumber)}${row('گروه آموزشی', d.department)}${row('رشته / گرایش', d.program)}${row('استاد(ان) راهنما', d.supervisors.join('، '))}${row('استاد(ان) مشاور', d.advisors.join('، '))}${row('تاریخ تنظیم', d.date)}</table>
${sections}
<h2>تأییدات</h2><table class="signs"><tr><td><div>دانشجو</div><div class="nm">${esc(d.student)}</div><div class="sg">امضا و تاریخ</div></td>${sign('استاد راهنما', d.supervisors)}${d.advisors.length ? sign('استاد مشاور', d.advisors) : ''}</tr><tr><td colspan="${1 + Math.max(1, d.supervisors.length) + (d.advisors.length || 0)}">مدیر گروه: ........................ &nbsp; امضا و تاریخ &nbsp;&nbsp;|&nbsp;&nbsp; مدیر تحصیلات تکمیلی: ........................ &nbsp; امضا و تاریخ</td></tr></table>
<footer>این فرم در سامانهٔ کاوش‌یار تنظیم شده و برای بارگذاری در سامانهٔ ایرانداک قابل استفاده است.</footer>
</body></html>`;
}
