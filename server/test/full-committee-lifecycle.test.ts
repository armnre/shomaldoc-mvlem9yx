// A complete case with two supervisors and two advisors, from topic to graduation.
// At every stage the person who must act sees the case in their own inbox (panel) and can act; co-supervisors act for real.
import { beforeAll, describe, expect, it } from 'vitest';
import { boot, call, draft, ok, seed, sql, uniq, uploadFile, type World, irandocReview, irandocSubmit, STD_ANSWERS } from './helpers';

let w: World;
const sfx = uniq('');
const U = (k: string) => `${k}_${sfx}`;
const status = async (id: string) => (await sql(`SELECT status, "isLocked" FROM "Theses" WHERE id::text = $1`, [id])).rows[0];

beforeAll(async () => {
  await boot();
  w = await seed([
    { u: U('stu'), roles: ['student'] }, { u: U('sup'), roles: ['professor'], cap: 3 }, { u: U('sup2'), roles: ['professor'], cap: 3 },
    { u: U('adv1'), roles: ['professor'], cap: 3 }, { u: U('adv2'), roles: ['professor'], cap: 3 },
    { u: U('gm'), roles: ['group_manager', 'professor'] }, { u: U('go'), roles: ['graduate_office'] },
    { u: U('r1'), roles: ['reviewer'] }, { u: U('r2'), roles: ['reviewer'] },
  ]);
  await sql(`UPDATE "Profiles" SET "advisorCapacity" = 3 WHERE username IN ($1,$2)`, [U('adv1'), U('adv2')]);
});

describe('full lifecycle with 2 supervisors + 2 advisors', () => {
  it('every role sees and handles its step in its own panel', async () => {
    const T = w.tokens;
    const stu = T[U('stu')], sup = T[U('sup')], sup2 = T[U('sup2')], gm = T[U('gm')], go = T[U('go')];
    const files = [(await uploadFile(stu)).body];
    const id = await draft(stu);
    const act = (token: string, action: string, extra: Record<string, unknown> = {}) => ok('thesisAction', { token, thesisId: id, action, ...extra });
    const allowed = async (token: string) => (await ok<{ allowedActions: string[] }>('thesisDetail', { token, thesisId: id })).allowedActions;
    const inbox = async (token: string, scope: string) =>
      (await ok<{ rows: { id: string }[] }>('listTheses', { token, scope, inboxOnly: true, page: 1 })).rows.some((r) => r.id === id);
    const listed = async (token: string) => (await ok<{ rows: { id: string }[] }>('listTheses', { token, scope: 'professor', page: 1 })).rows.some((r) => r.id === id);
    let committeeOn = false;
    // the supervisor who acts: the co-supervisor once the committee exists, to prove equal rights
    const S = () => (committeeOn ? sup2 : sup);
    const seen: string[] = [];

    for (let i = 0; i < 70; i++) {
      const s = (await status(id)).status as string;
      seen.push(s);
      if (s === 'GRADUATED') break;
      const expectInbox = async (token: string, scope: string) => expect(await inbox(token, scope), `${s}: inbox ${scope}`).toBe(true);
      switch (s) {
        case 'DRAFT': await ok('requestSupervisor', { token: stu, professorId: w.ids[U('sup')], files }); break;
        case 'WAITING_SUPERVISOR': await expectInbox(sup, 'professor'); await act(sup, 'supervisor_accept'); break;
        case 'GROUP_REVIEW': {
          await expectInbox(gm, 'group_manager');
          const st = await ok<{ steps: { stage: string; status: string }[] }>('iranDocSteps', { token: go, thesisId: id });
          if (st.steps.find((x) => x.stage === 'literature')?.status === 'supervisor_approved') { await expectInbox(go, 'graduate_office'); expect((await irandocReview(go, id, 'literature')).status).toBe(200); }
          await act(gm, 'group_approve_topic'); break;
        }
        case 'LITERATURE_REVIEW': {
          await ok('iranDocSteps', { token: stu, thesisId: id, op: 'submit', stage: 'literature', trackingCode: 'IRD-LIT-9', doneOn: '2026-10-01', files });
          await expectInbox(sup, 'professor');
          expect((await irandocReview(sup, id, 'literature')).status).toBe(200);
          await ok('submitDocument', { token: stu, kind: 'literature', content: 'پیشینهٔ تحقیق '.repeat(20), files }); break;
        }
        case 'LITERATURE_SUPERVISOR_REVIEW': await expectInbox(S(), 'professor'); await act(S(), 'literature_approve'); break;
        case 'LITERATURE_GROUP_REVIEW': await expectInbox(gm, 'group_manager'); await act(gm, 'literature_gm_approve'); break;
        case 'PROPOSAL_DRAFT': {
          const pr = (await sql(`INSERT INTO "Programs"(name, degree, faculty, "isActive") VALUES ('مهندسی برق','کارشناسی ارشد','دانشکده فنی',true) RETURNING id::text, name, faculty`)).rows[0];
          await ok('setThesisProgram', { token: stu, thesisId: id, programId: pr.id, faculty: pr.faculty, major: pr.name });
          await ok('submitDocument', { token: stu, kind: 'proposal', content: 'متن پروپوزال '.repeat(20), files, formAnswers: STD_ANSWERS,
            coSupervisorIds: [w.ids[U('sup2')]], advisorIds: [w.ids[U('adv1')], w.ids[U('adv2')]] });
          committeeOn = true;
          for (const k of ['sup', 'sup2', 'adv1', 'adv2']) expect(await listed(T[U(k)]), `${k} lists the case`).toBe(true);
          break;
        }
        case 'PROPOSAL_REVIEW': {
          let done = false;
          for (const tk of [sup2, gm, go]) if ((await allowed(tk)).includes('proposal_approve')) { await act(tk, 'proposal_approve'); done = true; break; }
          expect(done, 'someone in the chain approves').toBe(true); break;
        }
        case 'IRANDOC_PENDING': await ok('submitIranDoc', { token: stu, trackingCode: 'IRD-1405-5555', registeredOn: '2026-10-01', receipt: files, certificate: files }); break;
        case 'IRANDOC_REVIEW': await expectInbox(go, 'graduate_office'); await act(go, 'irandoc_approve'); break;
        case 'THESIS_ACTIVE': await ok('submitDocument', { token: stu, kind: 'final', content: 'نسخهٔ نهایی پایان‌نامه برای بررسی', files }); break;
        case 'FINAL_SUPERVISOR_REVIEW': {
          await expectInbox(sup, 'professor'); await expectInbox(sup2, 'professor');
          expect(await allowed(T[U('adv1')])).not.toContain('final_approve');
          await act(sup2, 'final_approve'); break;
        }
        case 'PLAGIARISM_CHECK': {
          expect((await irandocSubmit(stu, id, 'similarity', files, { similarityPercent: 10 })).status).toBe(200);
          await expectInbox(go, 'graduate_office');
          await act(go, 'plagiarism_pass', { similarity: 10, files }); break;
        }
        case 'REVIEWER_ASSIGNMENT': {
          await expectInbox(gm, 'group_manager');
          const bad = await call('thesisAction', { token: gm, thesisId: id, action: 'assign_reviewers', reviewers: [{ id: w.ids[U('sup2')], type: 'internal' }, { id: w.ids[U('r2')], type: 'external' }] });
          expect(bad.status, 'co-supervisor cannot review').toBe(400);
          await act(gm, 'assign_reviewers', { reviewers: [{ id: w.ids[U('r1')], type: 'internal' }, { id: w.ids[U('r2')], type: 'external' }] }); break;
        }
        case 'REVIEWING':
          for (const r of [U('r1'), U('r2')]) {
            const mine = await ok<{ items: { reviewId: string; thesisId: string; verdict: string }[] }>('myReviews', { token: T[r] });
            const it = mine.items.find((x) => x.thesisId === id && x.verdict === 'pending');
            if (it) await ok('submitReview', { token: T[r], reviewId: it.reviewId, verdict: 'approve', score: 18, comment: 'قابل دفاع است.', files: [] });
          }
          break;
        case 'DEFENSE_SCHEDULING': {
          await expectInbox(go, 'graduate_office');
          await act(go, 'schedule_defense', { defenseDate: new Date(Date.now() + 7 * 86400_000).toISOString(), defenseLocation: 'سالن ۲', gapException: true, comment: 'مجوز شورای تحصیلات تکمیلی شمارهٔ ۱۴' }); break;
        }
        case 'DEFENSE_SCHEDULED': await expectInbox(go, 'graduate_office'); await act(go, 'record_defense', { score: 18.5, files }); break;
        case 'DEFENDED': await act(sup2, 'confirm_completion'); break;
        case 'THESIS_COMPLETED': {
          await expectInbox(go, 'graduate_office');
          expect((await irandocSubmit(stu, id, 'registration', files)).status).toBe(200);
          expect((await irandocReview(go, id, 'registration')).status).toBe(200);
          await act(go, 'start_graduation'); break;
        }
        case 'GRADUATION_PROCESS': {
          await expectInbox(go, 'graduate_office');
          const list = await ok<{ items: { id: string; status: string }[] }>('graduationItems', { token: stu, thesisId: id, op: 'list' });
          for (const item of list.items) if (item.status !== 'verified') {
            await ok('graduationItems', { token: stu, thesisId: id, op: 'submit', itemId: item.id, files });
            await ok('graduationItems', { token: go, thesisId: id, op: 'verify', itemId: item.id });
          }
          await act(go, 'graduate'); break;
        }
        default: throw new Error(`unexpected status ${s} after ${seen.join(' → ')}`);
      }
    }
    expect((await status(id)).status, seen.join(' → ')).toBe('GRADUATED');
    // all three IranDoc steps ticked
    const st = await ok<{ steps: { stage: string; status: string }[] }>('iranDocSteps', { token: go, thesisId: id });
    expect(st.steps.map((x) => x.status)).toEqual(['approved', 'approved', 'approved']);
    // minutes lists both supervisors and both advisors
    const d = await ok<{ committee: { role: string; isActive: boolean }[] }>('thesisDetail', { token: go, thesisId: id });
    const active = d.committee.filter((x) => x.isActive);
    expect(active.filter((x) => x.role === 'supervisor')).toHaveLength(2);
    expect(active.filter((x) => x.role === 'advisor')).toHaveLength(2);
  });
});
