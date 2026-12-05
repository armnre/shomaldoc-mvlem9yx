// Golestan Excel exports (students with mobile + status, professors with «آخرین وضعیت») → sheet parsing and import.
// Synthetic rows that mirror the university's real column headers (Arabic ي/ك as exported by Golestan).
import { beforeAll, describe, expect, it } from 'vitest';
import { bestSheet, parseSheet } from '../../apps/app/src/lib/importRows';
import { boot, call, ok, seed, sql, uniq, type World } from './helpers';

const STU_HEAD = ['نام کاربری', 'نام خانوادگي', 'نام', 'نقش', 'ترم ورود', 'نام گروه آموزشي', 'شماره دانشجو', 'شماره ملي', 'نام رشته تحصيلي', 'مقطع', 'آخرين وضعيت دانشجو', 'تلفن همراه'];
const STU_HEAD_NOPHONE = ['نام کاربری', 'نام خانوادگي', 'نام', 'نقش', 'نام گروه آموزشي', 'شماره دانشجو', 'شماره ملي', 'نام رشته تحصيلي', 'مقطع'];
const PROF_ALL = ['نام کاربری', 'نام استاد', 'نام خانوادگي استاد', 'گروه آموزشي', 'آخرين مدرك تحصيلي', 'مرتبه علمي', 'وضعيت استخدام', 'آخرين وضعيت'];
const PROF_K = PROF_ALL.slice(0, 7);
const sn = () => String(4041100000 + Math.floor(Math.random() * 99999));
const pu = () => String(370000 + Math.floor(Math.random() * 99999));

describe('parseSheet / bestSheet (Golestan format)', () => {
  it('students: name, number, national code, program, mobile, status', () => {
    const p = parseSheet([STU_HEAD,
      ['4041100011', 'محسني دلارستاق', 'اميرمحمد', 'دانشجو', '4041', 'مهندسي صنايع', '4041100011', '2130687296', 'مهندسي صنايع گرايش مدل سازي', 'كارشناسي ارشد', 'در حال تحصيل', '09117787371'],
      ['4041117007', 'جعفري', 'عليرضا', 'دانشجو', '4041', 'مهندسي كامپيوتر', '4041117007', '5790080146', 'مهندسي و علم كامپيوتر - هوش مصنوعي', 'كارشناسي ارشد', 'ثبت نام نكرده', '9392832153'],
      ['4031100001', 'احمدي', 'سارا', 'دانشجو', '4031', 'حقوق', '4031100001', '2130000001', 'حقوق خصوصي', 'كارشناسي ارشد', 'انصراف', ''],
    ]);
    expect(p.kind).toBe('student');
    expect(p.hasPhone && p.hasStatus).toBe(true);
    expect(p.rows[0]).toMatchObject({ username: '4041100011', fullName: 'امیرمحمد محسنی دلارستاق', department: 'مهندسی صنایع', studentNumber: '4041100011', nationalCode: '2130687296', degree: 'کارشناسی ارشد', phone: '09117787371', eligible: true, active: true });
    expect(p.rows[1]).toMatchObject({ phone: '09392832153', eligible: true, active: true, programName: 'مهندسی و علم کامپیوتر - هوش مصنوعی' }); // not registered this term ≠ left
    expect(p.rows[2]).toMatchObject({ phone: '', eligible: false, active: false });
    expect(p.inactive).toBe(1);
  });

  it('professors: first + last name, «*» stripped, «پایان کار» inactive, default capacity', () => {
    const p = parseSheet([PROF_ALL,
      ['380656', 'عارف', '* يگانه دوست', 'مهندسي عمران', 'دانشوري', 'مربي آموزشيار', 'حق التدريسي', 'پايان كار'],
      ['405035', 'عليرضا', 'آذري مقدم', 'مهندسي كامپيوتر', 'دكترا', 'استاديار', 'هيات علمي مدعو', 'مشغول به كار'],
    ], { defaultCapacity: 6 });
    expect(p.kind).toBe('professor');
    expect(p.rows[0]).toMatchObject({ fullName: 'عارف یگانه دوست', active: false });
    expect(p.rows[1]).toMatchObject({ username: '405035', fullName: 'علیرضا آذری مقدم', academicRank: 'استادیار', capacity: 6, hasCapacity: false, active: true });
  });

  it('picks the sheet with mobile numbers for students and the curated «استاد-کاوشگر» sheet for professors', () => {
    expect(bestSheet([{ name: 'کاوشگر', rows: [STU_HEAD_NOPHONE, ['1', 'a', 'b', 'دانشجو', 'g', '1', '1', 'r', 'm']] }, { name: 'مشخصات با تلفن همراه', rows: [STU_HEAD, ['1', 'a', 'b', 'دانشجو', '4041', 'g', '1', '1', 'r', 'm', 'در حال تحصيل', '09120000000']] }])).toBe(1);
    expect(bestSheet([{ name: 'row', rows: [PROF_ALL, ['1', 'a', 'b', 'g', 'd', 'استاد', 'x', 'مشغول به كار']] }, { name: 'استاد-کاوشگر', rows: [PROF_K, ['1', 'a', 'b', 'g', 'd', 'استاد', 'هيات علمي']] }])).toBe(1);
    expect(() => bestSheet([{ name: 'x', rows: [['a', 'b'], ['1', '2']] }])).toThrow(/نام کاربری/);
  });
});

describe('import with mobile numbers and status', () => {
  let w: World;
  beforeAll(async () => { await boot(); w = await seed([{ u: uniq('gs'), roles: ['student'] }]); });

  it('stores the mobile (SMS on by default), keeps a number the user changed, and blocks students whose study ended', async () => {
    const a = sn(), b = sn();
    const rows = parseSheet([STU_HEAD,
      [a, 'رضايي', 'مريم', 'دانشجو', '4051', 'مهندسي برق', a, '2130111111', 'مهندسي برق - قدرت', 'كارشناسي ارشد', 'در حال تحصيل', '09121112233'],
      [b, 'كريمي', 'علي', 'دانشجو', '4021', 'مهندسي برق', b, '2130222222', 'مهندسي برق - قدرت', 'كارشناسي ارشد', 'دانش آموخته', '09124445566'],
    ]).rows;
    const r = await ok('adminImportUsers', { token: w.admin, kind: 'student', rows });
    expect(r).toMatchObject({ created: 2, errors: [] });
    const { rows: db } = await sql(`SELECT username, phone, "eligibleForThesis", disabled FROM "Profiles" WHERE username = ANY($1) ORDER BY username = $2 DESC`, [[a, b], a]);
    expect(db[0]).toMatchObject({ phone: '09121112233', eligibleForThesis: true, disabled: false });
    expect(db[1]).toMatchObject({ phone: '09124445566', eligibleForThesis: false, disabled: true });

    // The student logs in, sets another number; a re-import must not overwrite it.
    const t = (await ok<{ token: string }>('login', { username: a, password: '2130111111' })).token;
    await ok('changePassword', { token: t, currentPassword: '2130111111', newPassword: 'Shomal1405x' });
    const t2 = (await ok<{ token: string }>('login', { username: a, password: 'Shomal1405x' })).token;
    const prefs = await ok<{ phone: string; notifySms: boolean }>('notifyPrefs', { token: t2 });
    expect(prefs).toMatchObject({ phone: '09121112233', notifySms: true });
    await ok('notifyPrefs', { token: t2, save: { email: '', phone: '09359998877', notifyEmail: false, notifySms: true } });
    await ok('adminImportUsers', { token: w.admin, kind: 'student', rows: rows.slice(0, 1) });
    expect((await sql(`SELECT phone FROM "Profiles" WHERE username = $1`, [a])).rows[0].phone).toBe('09359998877');
  });

  it('professors: default capacity for new ones, an admin-set capacity survives re-import, «پایان کار» imported disabled', async () => {
    const a = pu(), b = pu();
    const rows = parseSheet([PROF_ALL,
      [a, 'حميد', 'افشنگ', 'مهندسي برق', 'دكترا', 'استاديار', 'هيات علمي', 'مشغول به كار'],
      [b, 'محمد', 'آخوندي', 'مهندسي برق', 'كارشناسي ارشد', 'مربي', 'حق التدريسي', 'پايان كار'],
    ], { defaultCapacity: 5 }).rows;
    expect((await ok('adminImportUsers', { token: w.admin, kind: 'professor', rows })).created).toBe(2);
    const q = async (u: string) => (await sql(`SELECT "baseCapacity", disabled, "academicRank" FROM "Profiles" WHERE username = $1`, [u])).rows[0];
    expect(await q(a)).toMatchObject({ baseCapacity: 5, disabled: false, academicRank: 'استادیار' });
    expect((await q(b)).disabled).toBe(true);
    expect((await call('login', { username: b, password: b })).status).not.toBe(200);
    await sql(`UPDATE "Profiles" SET "baseCapacity" = 9 WHERE username = $1`, [a]);
    await ok('adminImportUsers', { token: w.admin, kind: 'professor', rows: rows.slice(0, 1) });
    expect((await q(a)).baseCapacity).toBe(9);
  });
});
