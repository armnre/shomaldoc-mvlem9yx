// Graduate-office panel: work queues, queue filter of the inbox, and account support (temporary passwords).
import { beforeAll, describe, expect, it } from 'vitest';
import { boot, call, ok, seed, sql, uniq, type World } from './helpers';

let w: World;
const sfx = uniq('');
const U = (k: string) => `${k}_${sfx}`;
const T = (k: string) => w.tokens[U(k)];
let id = '';
type Q = { queues: { key: string; count: number }[] };
const count = async (key: string) => (await ok<Q>('graduateOfficeQueues', { token: T('go') })).queues.find((q) => q.key === key)!.count;
const inQueue = async (queue?: string) => (await ok<{ rows: { id: string }[] }>('listTheses', { token: T('go'), scope: 'graduate_office', inboxOnly: true, queue, page: 1 })).rows.some((r) => r.id === id);
const setStatus = (s: string) => sql(`UPDATE "Theses" SET "status" = $1 WHERE id = $2`, [s, id]);
const step = (stage: string, status: string) => sql(`INSERT INTO "IranDocSteps" ("thesisId","stage","stepStatus","isActive") VALUES ($1,$2,$3,TRUE)`, [id, stage, status]);
const clearSteps = () => sql(`DELETE FROM "IranDocSteps" WHERE "thesisId" = $1`, [id]);

beforeAll(async () => {
  await boot();
  w = await seed([{ u: U('stu'), roles: ['student'] }, { u: U('sup'), roles: ['professor'], cap: 3 }, { u: U('go'), roles: ['graduate_office'] }, { u: U('go2'), roles: ['graduate_office'] }]);
  id = (await ok<{ thesisId: string }>('saveThesisDraft', { token: T('stu'), titleFa: 'بررسی صف‌های تحصیلات تکمیلی' })).thesisId;
  await ok('requestSupervisor', { token: T('stu'), professorId: w.ids[U('sup')], files: [] });
  await ok('thesisAction', { token: T('sup'), thesisId: id, action: 'supervisor_accept' });
});

describe('graduate office work queues', () => {
  it('IranDoc research-background certificate reaches the office only after the supervisor approves it', async () => {
    await clearSteps();
    await step('literature', 'submitted');
    expect(await inQueue('literature_cert')).toBe(false);
    const before = await count('literature_cert');
    await clearSteps();
    await step('literature', 'supervisor_approved');
    expect(await count('literature_cert')).toBe(before + 1);
    expect(await inQueue('literature_cert')).toBe(true);
    expect(await inQueue()).toBe(true);
  });
  it('each workflow stage lands in its own queue', async () => {
    await clearSteps();
    const cases: [string, string, (() => Promise<unknown>)?][] = [
      ['IRANDOC_REVIEW', 'irandoc'],
      ['SPECIAL_COMMISSION', 'extension'],
      ['DEFENSE_SCHEDULING', 'defense'],
      ['DEFENSE_SCHEDULED', 'defense'],
      ['GRADUATION_PROCESS', 'graduation'],
      ['FINAL_SUPERVISOR_REVIEW', 'plagiarism', () => step('similarity', 'submitted')],
      ['DEFENDED', 'graduation', () => step('registration', 'submitted')],
      ['THESIS_COMPLETED', 'graduation', () => step('registration', 'approved')],
    ];
    for (const [status, queue, prep] of cases) {
      await clearSteps();
      await setStatus(status);
      if (prep) await prep();
      expect(await inQueue(queue), `${status} → ${queue}`).toBe(true);
      expect(await inQueue(queue === 'defense' ? 'irandoc' : 'defense'), `${status} not elsewhere`).toBe(false);
    }
  });
  it('nothing to do for the office means the case is not in its inbox', async () => {
    await clearSteps();
    for (const s of ['THESIS_ACTIVE', 'THESIS_COMPLETED', 'PLAGIARISM_CHECK', 'REVIEWING']) {
      await setStatus(s);
      expect(await inQueue(), s).toBe(false);
    }
    await sql(`UPDATE "Theses" SET "status" = 'GRADUATION_PROCESS', "isLocked" = TRUE WHERE id = $1`, [id]);
    expect(await inQueue()).toBe(false);
    await sql(`UPDATE "Theses" SET "isLocked" = FALSE WHERE id = $1`, [id]);
  });
  it('the professor inbox shows a submitted research-background certificate', async () => {
    await clearSteps();
    await setStatus('LITERATURE_REVIEW');
    await step('literature', 'submitted');
    const r = await ok<{ rows: { id: string }[] }>('listTheses', { token: T('sup'), scope: 'professor', inboxOnly: true, page: 1 });
    expect(r.rows.some((x) => x.id === id)).toBe(true);
  });
  it('only the graduate office reads the queues and the queue filter is validated', async () => {
    expect((await call('graduateOfficeQueues', { token: T('stu') })).status).toBe(403);
    expect((await call('listTheses', { token: T('go'), scope: 'graduate_office', queue: 'nope' })).status).toBe(400);
  });
});

describe('account support', () => {
  it('graduate office resets a student password but not another office or admin account', async () => {
    const users = await ok<{ users: { profileId: string; username: string }[] }>('adminListUsers', { token: T('go'), search: sfx });
    expect(users.users.length).toBeGreaterThanOrEqual(4);
    expect((await call('adminResetPassword', { token: T('go'), profileId: w.ids[U('stu')], tempPassword: 'Temp12345a' })).status).toBe(200);
    const [row] = (await sql(`SELECT "mustChangePassword" FROM "Profiles" WHERE id = $1`, [w.ids[U('stu')]])).rows;
    expect(row.mustChangePassword).toBe(true);
    expect((await call('adminResetPassword', { token: T('go'), profileId: w.ids[U('go2')], tempPassword: 'Temp12345a' })).status).toBe(403);
    const [adm] = (await sql(`SELECT id FROM "Profiles" WHERE "roles" @> '["admin"]'::jsonb LIMIT 1`)).rows;
    expect((await call('adminResetPassword', { token: T('go'), profileId: adm.id, tempPassword: 'Temp12345a' })).status).toBe(403);
    expect((await call('adminResetPassword', { token: T('sup'), profileId: w.ids[U('stu')], tempPassword: 'Temp12345a' })).status).toBe(403);
  });
});
