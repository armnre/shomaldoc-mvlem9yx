// IranDoc steps (rejection + resubmission), professor profile, sample forms and proposal export — against the real server + PostgreSQL.
import { beforeAll, describe, expect, it } from 'vitest';
import { boot, call, irandocReview, irandocSubmit, ok, seed, uniq, uploadFile, type World } from './helpers';

let w: World;
let id = '';
const sfx = uniq('');
const U = (k: string) => `${k}_${sfx}`;
const T = (k: string) => w.tokens[U(k)];
let files: { url: string; filename: string }[] = [];

beforeAll(async () => {
  await boot();
  w = await seed([{ u: U('stu'), roles: ['student'] }, { u: U('sup'), roles: ['professor'], cap: 3 }, { u: U('p2'), roles: ['professor'], cap: 2 }, { u: U('go'), roles: ['graduate_office'] }]);
  id = (await ok<{ thesisId: string }>('saveThesisDraft', { token: T('stu'), titleFa: 'سامانهٔ هوشمند پایش کیفیت آب' })).thesisId;
  await ok('requestSupervisor', { token: T('stu'), professorId: w.ids[U('sup')], files: [] });
  await ok('thesisAction', { token: T('sup'), thesisId: id, action: 'supervisor_accept' });
  files = [(await uploadFile(T('stu'))).body];
});

describe('IranDoc research-background step (two-level)', () => {
  it('validates input and only the student files it', async () => {
    expect((await irandocSubmit(T('sup'), id, 'literature', files)).status).toBe(403);
    expect((await irandocSubmit(T('stu'), id, 'literature', [])).status).toBe(400);
    expect((await irandocSubmit(T('stu'), id, 'literature', files, { trackingCode: 'x' })).status).toBe(400);
    expect((await irandocSubmit(T('stu'), id, 'similarity', files, { similarityPercent: 5 })).status).toBe(403); // wrong stage
    expect((await irandocSubmit(T('stu'), id, 'literature', files)).status).toBe(200);
  });
  it('graduate office cannot skip the supervisor; rejection needs a reason; resubmission restarts', async () => {
    expect((await irandocReview(T('go'), id, 'literature')).status).toBe(403);
    expect((await irandocReview(T('sup'), id, 'literature', false, '')).status).toBe(400);
    expect((await irandocReview(T('sup'), id, 'literature', false, 'گواهی خوانا نیست')).status).toBe(200);
    let s = await ok<{ steps: { stage: string; status: string; reviewComment: string; attempts: number; canSubmit: boolean }[] }>('iranDocSteps', { token: T('stu'), thesisId: id });
    const lit = () => s.steps.find((x) => x.stage === 'literature')!;
    expect(lit()).toMatchObject({ status: 'rejected', reviewComment: 'گواهی خوانا نیست', canSubmit: true });
    expect((await irandocSubmit(T('stu'), id, 'literature', files)).status).toBe(200);
    expect((await irandocReview(T('sup'), id, 'literature')).status).toBe(200);
    expect((await irandocSubmit(T('stu'), id, 'literature', files)).status).toBe(400); // waiting for the graduate office
    expect((await irandocReview(T('go'), id, 'literature')).status).toBe(200);
    s = await ok('iranDocSteps', { token: T('stu'), thesisId: id });
    expect(lit()).toMatchObject({ status: 'approved', attempts: 2, canSubmit: false });
  });
});

describe('professor profile', () => {
  it('a professor updates their own profile; validation; others read it', async () => {
    const save = { academicRank: 'دانشیار', email: 'prof@example.com', phone: '09121234567', specialization: 'هوش مصنوعی', researchInterests: 'یادگیری ماشین', education: 'دکتری', bio: 'عضو هیئت علمی', officeHours: 'شنبه ۱۰ تا ۱۲', website: 'https://x.ir', scholarUrl: '', orcid: '0000-0002-1825-0097' };
    expect((await call('professorProfile', { token: T('sup'), save: { ...save, orcid: '123' } })).status).toBe(400);
    expect((await call('professorProfile', { token: T('sup'), save: { ...save, website: 'x.ir' } })).status).toBe(400);
    const r = await ok<{ specialization: string; profileUpdatedAt: string }>('professorProfile', { token: T('sup'), save });
    expect(r.specialization).toBe('هوش مصنوعی');
    expect(r.profileUpdatedAt).not.toBe('');
    const seen = await ok<{ academicRank: string }>('professorProfile', { token: T('stu'), profileId: w.ids[U('sup')] });
    expect(seen.academicRank).toBe('دانشیار');
    expect((await call('professorProfile', { token: T('stu'), save })).status).toBeGreaterThanOrEqual(400); // students have no professor profile
  });
});

describe('sample forms', () => {
  it('only graduate office/admin manage; everyone lists active ones', async () => {
    const item = { title: 'فرم پروپوزال', stage: 'proposal', audience: 'student', description: 'نسخهٔ Word', files, sortOrder: 1, isActive: true };
    expect((await call('formTemplates', { token: T('stu'), save: item })).status).toBe(400);
    expect((await call('formTemplates', { token: T('go'), save: { ...item, files: [] } })).status).toBe(400);
    await ok('formTemplates', { token: T('go'), save: item });
    const l = await ok<{ canManage: boolean; items: { title: string }[] }>('formTemplates', { token: T('stu') });
    expect(l.canManage).toBe(false);
    expect(l.items.map((x) => x.title)).toContain('فرم پروپوزال');
  });
});

describe('proposal export', () => {
  it('builds a Word template and a PDF of the case; outsiders are refused', async () => {
    const wd = await ok<{ filename: string; html: string }>('proposalExport', { token: T('stu'), format: 'word' });
    expect(wd.filename).toBe('proposal-template.doc');
    expect(wd.html).toContain('بیان مسئله');
    const own = await ok<{ html: string }>('proposalExport', { token: T('stu'), thesisId: id, format: 'word', answers: { problem_statement: 'آلودگی <آب>' } });
    expect(own.html).toContain('سامانهٔ هوشمند پایش کیفیت آب');
    expect(own.html).toContain('آلودگی &lt;آب&gt;');
    expect((await call('proposalExport', { token: T('p2'), thesisId: id, format: 'word' })).status).toBe(403);
    expect((await call('proposalExport', { token: T('sup'), thesisId: id, format: 'word', answers: { a: 'b' } })).status).toBe(403);
    const pdf = await ok<{ url: string }>('proposalExport', { token: T('sup'), thesisId: id, format: 'pdf' });
    expect(pdf.url).toBeTruthy();
  });
});
