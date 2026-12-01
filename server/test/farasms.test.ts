// FaraSMS (university SMS panel) — provider unit tests + end-to-end delivery through notifyT and the admin test-send endpoint.
// The gateway is stubbed at the fetch level, so the exact URL the server would call is asserted.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { FaraSmsProvider, normalizeIranMobile, smsProviderFromEnv, smsText } from '../src/notify';
import { boot, ok, call, seed, sql, uniq, type World } from './helpers';

const calls: URL[] = [];
/** Stubs only farasms.ir; replies with each item of `replies` in turn (a string body, a [status, body] pair, or an Error to throw). */
function gateway(...replies: (string | [number, string] | Error)[]) {
  const realFetch = globalThis.fetch;
  let i = 0;
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const u = new URL(String(input));
    if (u.hostname !== 'farasms.ir') return realFetch(input, init);
    calls.push(u);
    const r = replies[Math.min(i++, replies.length - 1)];
    if (r instanceof Error) throw r;
    const [status, body] = Array.isArray(r) ? r : [200, r];
    return new Response(body, { status });
  }));
}
afterEach(() => { vi.unstubAllGlobals(); calls.length = 0; });

const P = () => new FaraSmsProvider({ username: 'uni', password: 'p@ss&1', from: '3000123', retries: 1, timeoutMs: 2000 });

describe('normalizeIranMobile', () => {
  it.each([
    ['09121234567', '09121234567'], ['۰۹۱۲۱۲۳۴۵۶۷', '09121234567'], ['+989121234567', '09121234567'],
    ['00989121234567', '09121234567'], ['989121234567', '09121234567'], ['9121234567', '09121234567'], ['0912 123 4567', '09121234567'],
    ['0912-123-4567', '09121234567'], ['٠٩١٢١٢٣٤٥٦٧', '09121234567'],
  ])('%s → %s', (a, b) => expect(normalizeIranMobile(a)).toBe(b));
  it.each(['', '0212345678', '0912123456', '091212345678', 'abc', '08121234567'])('rejects %s', (a) => expect(normalizeIranMobile(a)).toBeNull());
});

describe('smsText', () => {
  it('keeps title + body + signature and caps long text', () => {
    process.env.PUBLIC_URL = 'https://kavoshyar.example.ir';
    const t = smsText('عنوان', 'متن'.repeat(400));
    expect(t.length).toBeLessThanOrEqual(330);
    expect(t).toContain('عنوان');
    expect(t).toContain('https://kavoshyar.example.ir');
    expect(t.endsWith('کاوش‌یار')).toBe(true);
    expect(t).toContain('…');
  });
});

describe('FaraSmsProvider', () => {
  it('calls the documented URL with every parameter encoded and returns the tracking code', async () => {
    gateway('8461273901');
    expect(await P().send('+989121234567', 'سلام & test!')).toBe('8461273901');
    const u = calls[0];
    expect(u.origin + u.pathname).toBe('https://farasms.ir/index.php');
    expect(Object.fromEntries(u.searchParams)).toEqual({ m: 'url', username: 'uni', password: 'p@ss&1', from: '3000123', to: '09121234567', text: 'سلام & test!', flash: '0' });
  });
  it.each([['1005', /1005.*خط/], ['1001', /1001/], ['1002', /1002/], ['0', /0: پیامک در سامانه درج نشد/], ['خطا در نام کاربری', /HTTP 200: خطا در نام کاربری/], ['', /پاسخ خالی/], ['<html>login</html>', /HTTP 200/]])(
    'treats gateway reply %j as failure', async (body, re) => {
      gateway(body);
      await expect(P().send('09121234567', 'x')).rejects.toThrow(re);
      expect(calls).toHaveLength(1); // business errors are not retried (no duplicate SMS)
    });
  it('fails on HTTP 4xx without retry', async () => {
    gateway([403, 'forbidden']);
    await expect(P().send('09121234567', 'x')).rejects.toThrow(/HTTP 403/);
    expect(calls).toHaveLength(1);
  });
  it('retries once on network error / 5xx, then succeeds', async () => {
    gateway(new Error('ECONNRESET'), '99887766');
    expect(await P().send('09121234567', 'x')).toBe('99887766');
    expect(calls).toHaveLength(2);
    gateway([502, 'bad gateway'], '55554444');
    expect(await P().send('09121234567', 'x')).toBe('55554444');
  });
  it('gives up after the retry budget with the network error', async () => {
    gateway(new Error('timeout'));
    await expect(P().send('09121234567', 'x')).rejects.toThrow(/network: timeout/);
    expect(calls).toHaveLength(2);
  });
  it('rejects an invalid number before calling the gateway', async () => {
    gateway('123456');
    await expect(P().send('0212345678', 'x')).rejects.toThrow(/نامعتبر/);
    expect(calls).toHaveLength(0);
  });
  it('supports flash messages and a custom base URL', async () => {
    gateway('123456789');
    await new FaraSmsProvider({ username: 'u', password: 'p', from: '3000', flash: true, baseUrl: 'https://farasms.ir/index.php' }).send('09121234567', 'x');
    expect(calls[0].searchParams.get('flash')).toBe('1');
  });
});

describe('smsProviderFromEnv', () => {
  const keep = { ...process.env };
  afterEach(() => { process.env = { ...keep }; });
  it('picks FaraSMS when its credentials are set (SMS_PROVIDER optional)', () => {
    delete process.env.SMS_PROVIDER;
    Object.assign(process.env, { FARASMS_USERNAME: 'u', FARASMS_PASSWORD: 'p', FARASMS_FROM: '3000' });
    expect(smsProviderFromEnv()?.name).toBe('farasms');
  });
  it('stays in log mode when a credential is missing', () => {
    Object.assign(process.env, { SMS_PROVIDER: 'farasms', FARASMS_USERNAME: 'u', FARASMS_PASSWORD: '' });
    expect(smsProviderFromEnv()).toBeNull();
  });
});

describe('end-to-end delivery through the server', () => {
  let w: World;
  const stu = uniq('fs_'), off = uniq('fsoff_'), nophone = uniq('fsno_');
  beforeAll(async () => {
    Object.assign(process.env, { SMS_PROVIDER: 'farasms', FARASMS_USERNAME: 'uni', FARASMS_PASSWORD: 'secret', FARASMS_FROM: '3000123' });
    delete process.env.SMTP_HOST;
    await boot();
    w = await seed([{ u: stu, roles: ['student'] }, { u: off, roles: ['student'] }, { u: nophone, roles: ['student'] }]);
    await ok('notifyPrefs', { token: w.tokens[stu], save: { email: '', phone: '۰۹۱۲ ۱۱۱ ۲۲۳۳', notifyEmail: false, notifySms: true } });
    await ok('notifyPrefs', { token: w.tokens[off], save: { email: '', phone: '09124445566', notifyEmail: false, notifySms: false } });
  });

  it('notifyPrefs stores the normalised number', async () => {
    const r = await ok<{ phone: string; notifySms: boolean }>('notifyPrefs', { token: w.tokens[stu] });
    expect(r).toMatchObject({ phone: '09121112233', notifySms: true });
  });

  it.each(['status_change', 'review_assigned', 'defense_scheduled', 'defense_changed', 'reminder', 'escalation'])('template %s reaches the phone via FaraSMS', async (key) => {
    const { notifyT } = await import('../../apps/app/src/lib/server');
    gateway('70001234');
    await notifyT([w.ids[stu], w.ids[off], w.ids[nophone]], key, { code: 'T-9', title: 'آزمون', status: 'بررسی گروه', comment: '', date: '۱۴۰۵/۰۹/۱۰', location: 'سالن ۱', oldDate: '-', reason: '-', days: '3' });
    expect(calls.map((c) => c.searchParams.get('to'))).toEqual(['09121112233']); // opted-out + no-phone users get no SMS
    expect(calls[0].searchParams.get('text')).toContain('T-9');
    const { rows } = await sql(`SELECT "deliveryStatus", recipient, error FROM "NotificationLogs" WHERE "profileId" = $1 AND channel = 'sms' AND "templateKey" = $2`, [w.ids[stu], key]);
    expect(rows.at(-1)).toMatchObject({ deliveryStatus: 'sent', recipient: '09121112233', error: 'کد پیگیری: 70001234' });
  });

  it('a gateway error is logged as failed and never breaks the workflow', async () => {
    const { notifyT } = await import('../../apps/app/src/lib/server');
    gateway('1005');
    await expect(notifyT([w.ids[stu]], 'status_change', { code: 'T-10', title: 'x', status: 'y', comment: '' })).resolves.not.toThrow();
    const { rows } = await sql(`SELECT "deliveryStatus", error FROM "NotificationLogs" WHERE "profileId" = $1 AND channel = 'sms' ORDER BY created DESC LIMIT 1`, [w.ids[stu]]);
    expect(rows[0].deliveryStatus).toBe('failed');
    expect(rows[0].error).toMatch(/1005/);
    const inApp = await sql(`SELECT 1 FROM "Notifications" WHERE "profileId" = $1 AND title LIKE '%T-10%'`, [w.ids[stu]]);
    expect(inApp.rowCount).toBe(1); // in-app notification still delivered
  });

  it('templates without the sms channel never send SMS', async () => {
    const { notifyT } = await import('../../apps/app/src/lib/server');
    gateway('70001234');
    await notifyT([w.ids[stu]], 'topic_change', { code: 'T-11', title: 'x', result: 'تأیید' });
    expect(calls).toHaveLength(0);
  });

  it('admin sees the panel status and can send a test SMS', async () => {
    const st = await ok<{ sms: { provider: string; live: boolean } }>('notificationAdmin', { token: w.admin });
    expect(st.sms).toEqual({ provider: 'farasms', live: true });
    gateway('123456789');
    const r = await ok<{ testResult: { status: string; recipient: string; error: string } }>('notificationAdmin', { token: w.admin, testSms: { phone: '+98 912 999 8877' } });
    expect(r.testResult).toEqual({ status: 'sent', recipient: '09129998877', error: 'کد پیگیری: 123456789' });
    expect(calls[0].searchParams.get('text')).toContain('پیامک آزمایشی');
    const log = await sql(`SELECT "deliveryStatus" FROM "NotificationLogs" WHERE "templateKey" = 'sms_test' ORDER BY created DESC LIMIT 1`);
    expect(log.rows[0].deliveryStatus).toBe('sent');
  });

  it('test SMS: invalid number is rejected, and only admins may use it', async () => {
    const bad = await call('notificationAdmin', { token: w.admin, testSms: { phone: '123' } });
    expect(bad.status).toBeGreaterThanOrEqual(400);
    const forb = await call('notificationAdmin', { token: w.tokens[stu], testSms: { phone: '09121234567' } });
    expect(forb.status).toBe(403);
  });
});
