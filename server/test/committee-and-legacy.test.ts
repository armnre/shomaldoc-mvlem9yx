// Several supervisors/advisors per case, their panels and rights; graduate office on cases stuck before graduation.
import { beforeAll, describe, expect, it } from 'vitest';
import { boot, call, ok, seed, sql, uniq, uploadFile, type World } from './helpers';

let w: World;
const sfx = uniq('');
const U = (k: string) => `${k}_${sfx}`;
const T = (k: string) => w.tokens[U(k)];
let id = '';
const setStatus = (s: string) => sql(`UPDATE "Theses" SET "status" = $1 WHERE id = $2`, [s, id]);
const addMember = (k: string, role: 'supervisor' | 'advisor', pos: number) =>
  sql(`INSERT INTO "ThesisCommittee" ("thesisId","professorId","committeeRole","position","isActive") VALUES ($1,$2,$3,$4,TRUE)`, [id, w.ids[U(k)], role, pos]);
const list = async (k: string, inboxOnly = false) =>
  (await ok<{ rows: { id: string }[] }>('listTheses', { token: T(k), scope: 'professor', inboxOnly, page: 1 })).rows.some((r) => r.id === id);

beforeAll(async () => {
  await boot();
  w = await seed([
    { u: U('stu'), roles: ['student'] }, { u: U('sup'), roles: ['professor'], cap: 5 }, { u: U('sup2'), roles: ['professor'], cap: 5 },
    { u: U('sup3'), roles: ['professor'], cap: 5 }, { u: U('adv'), roles: ['professor'], cap: 5 }, { u: U('adv2'), roles: ['professor'], cap: 5 },
    { u: U('other'), roles: ['professor'], cap: 5 }, { u: U('go'), roles: ['graduate_office'] },
  ]);
  id = (await ok<{ thesisId: string }>('saveThesisDraft', { token: T('stu'), titleFa: 'پرونده با چند استاد راهنما و مشاور' })).thesisId;
  await ok('requestSupervisor', { token: T('stu'), professorId: w.ids[U('sup')], files: [] });
  await ok('thesisAction', { token: T('sup'), thesisId: id, action: 'supervisor_accept' });
  await addMember('sup2', 'supervisor', 2);
  await addMember('sup3', 'supervisor', 3);
  await addMember('adv', 'advisor', 1);
  await addMember('adv2', 'advisor', 2);
});

describe('several supervisors and advisors', () => {
  it('default limits allow at least two supervisors and two advisors', async () => {
    const d = await ok<{ committeeLimits: { maxSupervisors: number; maxAdvisors: number } }>('thesisDetail', { token: T('stu') });
    expect(d.committeeLimits.maxSupervisors).toBeGreaterThanOrEqual(2);
    expect(d.committeeLimits.maxAdvisors).toBeGreaterThanOrEqual(2);
  });
  it('every supervisor and advisor sees the case in their own panel; others do not', async () => {
    for (const k of ['sup', 'sup2', 'sup3', 'adv', 'adv2']) expect(await list(k), k).toBe(true);
    expect(await list('other')).toBe(false);
  });
  it('a second supervisor has the same review rights as the first', async () => {
    await setStatus('FINAL_SUPERVISOR_REVIEW');
    for (const k of ['sup', 'sup2', 'sup3']) {
      const d = await ok<{ allowedActions: string[] }>('thesisDetail', { token: T(k), thesisId: id });
      expect(d.allowedActions, k).toContain('final_approve');
      expect(await list(k, true), `${k} inbox`).toBe(true);
    }
    const a = await ok<{ allowedActions: string[] }>('thesisDetail', { token: T('adv'), thesisId: id });
    expect(a.allowedActions).not.toContain('final_approve');
  });
  it('a co-supervisor can approve the IranDoc research-background certificate (first level)', async () => {
    await setStatus('LITERATURE_REVIEW');
    const f = (await uploadFile(T('stu'))).body;
    const s = await call('iranDocSteps', { token: T('stu'), thesisId: id, op: 'submit', stage: 'literature', trackingCode: 'IRD-lit-1', doneOn: '2026-10-01', files: [f] });
    expect(s.status).toBe(200);
    expect((await call('iranDocSteps', { token: T('sup2'), thesisId: id, op: 'approve', stage: 'literature' })).status).toBe(200);
  });
});

describe('graduate office on a case waiting only for graduation', () => {
  it('THESIS_COMPLETED without an IranDoc registration record is visible in the graduation queue', async () => {
    await sql(`DELETE FROM "IranDocSteps" WHERE "thesisId" = $1`, [id]);
    await setStatus('THESIS_COMPLETED');
    const r = await ok<{ rows: { id: string }[] }>('listTheses', { token: T('go'), scope: 'graduate_office', inboxOnly: true, queue: 'graduation', page: 1 });
    expect(r.rows.some((x) => x.id === id)).toBe(true);
  });
  it('the office records the IranDoc registration itself (approved at once) and can start graduation', async () => {
    const steps = await ok<{ steps: { stage: string; canSubmit: boolean; status: string }[] }>('iranDocSteps', { token: T('go'), thesisId: id });
    expect(steps.steps.find((s) => s.stage === 'registration')!.canSubmit).toBe(true);
    expect(steps.steps.find((s) => s.stage === 'similarity')!.canSubmit).toBe(true);
    const r = await ok<{ steps: { stage: string; status: string }[] }>('iranDocSteps', { token: T('go'), thesisId: id, op: 'submit', stage: 'registration', trackingCode: 'IRD-REG-1', doneOn: '2026-10-01', files: [] });
    expect(r.steps.find((s) => s.stage === 'registration')!.status).toBe('approved');
    await ok('thesisAction', { token: T('go'), thesisId: id, action: 'start_graduation' });
    const d = await ok<{ thesis: { status: string } }>('thesisDetail', { token: T('go'), thesisId: id });
    expect(d.thesis.status).toBe('GRADUATION_PROCESS');
  });
  it('a student cannot use the office shortcut', async () => {
    await setStatus('THESIS_ACTIVE');
    const r = await call('iranDocSteps', { token: T('stu'), thesisId: id, op: 'submit', stage: 'similarity', trackingCode: 'IRD-SIM-1', doneOn: '2026-10-01', files: [] });
    expect(r.status).toBe(403);
  });
});