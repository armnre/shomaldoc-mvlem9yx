// Screenshots for the student and professor tutorials (docs/guides/build_tutorials.py).
// Walks real cases to the stages the tutorials explain, then captures each screen.
// Run: DATABASE_URL=... CHROMIUM_PATH=... SHOTS_DIR=/tmp/gshots npx tsx --tsconfig tsconfig.json e2e/guide-shots.ts
import { mkdir } from 'node:fs/promises';
import { chromium, type Page } from '@playwright/test';
import { boot, irandocReview, irandocSubmit, ok, seed, sql, STD_ANSWERS, uploadFile, url } from '../test/helpers';

const OUT = process.env.SHOTS_DIR ?? '/tmp/gshots';
await boot();
const w = await seed([
  { u: 'stu1', roles: ['student'] }, { u: 'stu2', roles: ['student'] }, { u: 'stu3', roles: ['student'] }, { u: 'stu4', roles: ['student'] },
  { u: 'prof1', roles: ['professor'], cap: 8 }, { u: 'prof2', roles: ['professor'], cap: 4 }, { u: 'prof3', roles: ['professor'], cap: 3 },
  { u: 'gmanager', roles: ['group_manager', 'professor'], cap: 4 }, { u: 'gradoffice', roles: ['graduate_office'] },
]);
const T = w.tokens, I = w.ids;
const NAMES: Record<string, string> = {
  stu1: 'سارا محمدی', stu2: 'علی رضایی', stu3: 'مریم حسینی', stu4: 'حسین کریمی', prof1: 'دکتر محمدرضا نوری', prof2: 'دکتر لیلا عباسی',
  prof3: 'دکتر کامران یزدانی', gmanager: 'دکتر فاطمه صالحی', gradoffice: 'رضا اکبری',
};
for (const [u, n] of Object.entries(NAMES)) await sql(`UPDATE "Profiles" SET "fullName"=$1, "academicRank"=$3 WHERE id=$2`, [n, I[u], u.startsWith('prof') || u === 'gmanager' ? 'استادیار' : null]);
await sql(`UPDATE "Profiles" SET "facultyType"='هیئت علمی' WHERE id = ANY($1::uuid[])`, [[I.prof1, I.prof2, I.gmanager]]);
await sql(`UPDATE "Profiles" SET "facultyType"='مدعو' WHERE id=$1`, [I.prof3]);
await sql(`UPDATE "Departments" SET name='مهندسی کامپیوتر' WHERE id=$1`, [w.dep]).catch(() => undefined);
await ok('professorProfile', { token: T.prof1, save: { academicRank: 'دانشیار', email: 'noori@shomal.ac.ir', phone: '09111234567', specialization: 'هوش مصنوعی و یادگیری ماشین', researchInterests: 'یادگیری عمیق، بینایی ماشین، پردازش زبان طبیعی فارسی', education: 'دکتری مهندسی کامپیوتر — دانشگاه صنعتی شریف', bio: 'عضو هیئت علمی گروه مهندسی کامپیوتر با بیش از ۱۲ سال سابقهٔ راهنمایی پایان‌نامه.', officeHours: 'شنبه و دوشنبه ۱۰ تا ۱۲ — اتاق ۲۱۴', website: 'https://shomal.ac.ir/noori', scholarUrl: '', orcid: '0000-0002-1825-0097' } });
await ok('professorProfile', { token: T.prof2, save: { academicRank: 'استادیار', email: '', phone: '', specialization: 'شبکه‌های کامپیوتری و اینترنت اشیا', researchInterests: 'امنیت شبکه، اینترنت اشیا', education: '', bio: '', officeHours: '', website: '', scholarUrl: '', orcid: '' } });
const prog = (await sql(`INSERT INTO "Programs"(name, degree, faculty, "isActive", specialization) VALUES ('مهندسی کامپیوتر','کارشناسی ارشد','دانشکده فنی و مهندسی',true,'هوش مصنوعی') RETURNING id::text, name, faculty`)).rows[0];

const pdf = async (tk: string) => [(await uploadFile(tk)).body];
const TITLES: Record<string, string> = {
  stu1: 'تشخیص ناهنجاری در ترافیک شبکه با یادگیری عمیق', stu2: 'سامانهٔ توصیه‌گر آموزشی مبتنی بر گراف دانش',
  stu3: 'خلاصه‌سازی خودکار متون حقوقی فارسی', stu4: 'بهینه‌سازی مصرف انرژی در اینترنت اشیا',
};
const ids: Record<string, string> = {};
for (const s of ['stu1', 'stu2', 'stu3', 'stu4']) {
  ids[s] = (await ok<{ thesisId: string }>('saveThesisDraft', { token: T[s], titleFa: TITLES[s], titleEn: 'Thesis title', keywords: 'یادگیری عمیق، داده‌کاوی', problemStatement: 'شرح مسئلهٔ پژوهش به‌اندازهٔ کافی طولانی برای اعتبارسنجی فرم.', objectives: 'اهداف پژوهش به‌اندازهٔ کافی طولانی.' })).thesisId;
  await ok('requestSupervisor', { token: T[s], professorId: I.prof1, files: await pdf(T[s]) });
}
const act = (k: string, s: string, action: string, extra: Record<string, unknown> = {}) => ok('thesisAction', { token: T[k], thesisId: ids[s], action, ...extra });
// stu1: literature stage, nothing filed yet. stu2: literature + IranDoc filed → supervisor review. stu3: proposal draft. stu4: waiting for supervisor.
for (const s of ['stu1', 'stu2', 'stu3']) await act('prof1', s, 'supervisor_accept');
for (const s of ['stu2', 'stu3']) {
  const f = await pdf(T[s]);
  await irandocSubmit(T[s], ids[s], 'literature', f);
  await ok('submitDocument', { token: T[s], kind: 'literature', content: 'مرور مطالعات داخلی و خارجی مرتبط با موضوع و تبیین شکاف پژوهشی. '.repeat(6), files: f });
}
await act('prof1', 'stu3', 'literature_approve', { comment: 'پیشینه کامل است.' });
await irandocReview(T.gradoffice, ids.stu3, 'literature');
await act('gmanager', 'stu3', 'group_approve_topic', { comment: 'موضوع و پیشینه در جلسهٔ گروه تصویب شد.' });
await ok('setThesisProgram', { token: T.stu3, thesisId: ids.stu3, programId: prog.id, faculty: prog.faculty, major: prog.name });
await ok('saveProposalDraft', { token: T.stu3, draft: { answers: STD_ANSWERS, content: '', coSupervisorIds: [], advisorIds: [I.prof2], files: [], step: 2 } });
for (const [title, stage, audience] of [['فرم پیشنهاد پایان‌نامه (پروپوزال)', 'proposal', 'student'], ['فرم درخواست تمدید', 'general', 'student'], ['فرم ارزیابی داوری', 'defense', 'professor'], ['راهنمای نگارش پایان‌نامه', 'general', 'all']] as const) {
  await ok('formTemplates', { token: T.gradoffice, save: { title, stage, audience, description: 'نسخهٔ Word قابل ویرایش', files: await pdf(T.gradoffice), sortOrder: 1, isActive: true } });
}

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
async function shoot(who: string | null, role: string, path: string, name: string, opts: { phone?: boolean; full?: boolean; prep?: (p: Page) => Promise<void> } = {}) {
  const vp = opts.phone ? { width: 390, height: 844 } : { width: 1366, height: 860 };
  const ctx = await browser.newContext({ viewport: vp, locale: 'fa-IR', deviceScaleFactor: 2 });
  if (who) await ctx.addInitScript(([t, r]) => { localStorage.setItem('shomaldoc-session', t); localStorage.setItem('shomaldoc-role', r); localStorage.setItem('shomaldoc-theme', 'light'); }, [T[who], role]);
  const p = await ctx.newPage();
  await p.goto(url(path)); await p.waitForLoadState('networkidle'); await p.waitForTimeout(900);
  if (opts.prep) { await opts.prep(p); await p.waitForTimeout(700); }
  await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: !!opts.full });
  await ctx.close();
  console.log('shot', name);
}
const tryClick = async (p: Page, text: string) => { const l = p.getByText(text, { exact: false }).first(); if (await l.count()) await l.click().catch(() => undefined); };

await shoot(null, '', '/', 'login');
await shoot(null, '', '/', 'login-phone', { phone: true });
await shoot('stu4', 'student', '/', 'stu-waiting', { full: true });
await shoot('stu1', 'student', '/', 'stu-literature', { full: true });
await shoot('stu1', 'student', '/', 'stu-phone', { phone: true });
await shoot('stu2', 'student', '/', 'stu-irandoc-submitted', { full: true });
await shoot('stu3', 'student', '/', 'stu-proposal', { full: true });
await shoot('stu1', 'student', '/forms', 'stu-forms', { full: true });
await shoot('stu1', 'student', '/profile', 'stu-profile', { full: true });
await shoot('prof1', 'professor', '/', 'prof-home', { full: true });
await shoot('prof1', 'professor', `/thesis/${ids.stu4}`, 'prof-request', { full: true });
await shoot('prof1', 'professor', `/thesis/${ids.stu2}`, 'prof-literature', { full: true });
await shoot('prof1', 'professor', '/theses', 'prof-theses', { full: true });
await shoot('prof1', 'professor', '/profile', 'prof-profile', { full: true });
await shoot('prof1', 'professor', '/forms', 'prof-forms', { full: true });
await shoot('prof1', 'professor', '/', 'prof-phone', { phone: true });
await shoot('gradoffice', 'graduate_office', `/thesis/${ids.stu2}`, 'go-irandoc', { full: true });
void tryClick;
await browser.close();
process.exit(0);
