// Real delivery providers for the self-hosted server. Installed into lib/server.ts CHANNELS at boot.
// When a provider isn't configured the original log provider stays in place (status "logged").
import nodemailer from 'nodemailer';
import { CHANNELS, type NotifyChannel } from '../../apps/app/src/lib/server';

type Msg = Parameters<NotifyChannel['send']>[0];

/** Swappable SMS gateway interface. */
export interface SmsProvider { name: string; send(to: string, text: string): Promise<unknown> }

export class KavenegarProvider implements SmsProvider {
  name = 'kavenegar';
  constructor(private apiKey: string, private sender?: string) {}
  async send(to: string, text: string) {
    const qs = new URLSearchParams({ receptor: to, message: text, ...(this.sender ? { sender: this.sender } : {}) });
    const res = await fetch(`https://api.kavenegar.com/v1/${encodeURIComponent(this.apiKey)}/sms/send.json`, {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: qs, signal: AbortSignal.timeout(15000),
    });
    const body = (await res.json().catch(() => null)) as { return?: { status?: number; message?: string } } | null;
    if (!res.ok || body?.return?.status !== 200) throw new Error(`Kavenegar ${body?.return?.status ?? res.status}: ${body?.return?.message ?? res.statusText}`);
  }
}

/** Normalises an Iranian mobile number (Persian/Arabic digits, +98/0098/98 prefixes, spaces) to 09xxxxxxxxx; null if invalid. */
export function normalizeIranMobile(raw: string): string | null {
  let d = raw.replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0)).replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660)).replace(/[^\d+]/g, '');
  d = d.replace(/^\+98|^0098|^98(?=9\d{9}$)/, '0');
  if (/^9\d{9}$/.test(d)) d = '0' + d;
  return /^09\d{9}$/.test(d) ? d : null;
}

/** Known FaraSMS error codes (URL + SOAP web service). */
export const FARASMS_ERRORS: Record<string, string> = {
  '0': 'پیامک در سامانه درج نشد',
  '1001': 'گیرنده خالی است',
  '1002': 'تعداد گیرندگان بیش از حد مجاز است',
  '1005': 'شمارهٔ ارسال‌کننده (خط) معتبر نیست',
};

/**
 * FaraSMS (farasms.ir) gateway, URL method:
 * GET https://farasms.ir/index.php?m=url&username=&password=&from=&to=&text=&flash=0
 * Success = HTTP 200 with a numeric tracking code; anything else (error code, text, HTML) is a failure.
 */
export class FaraSmsProvider implements SmsProvider {
  name = 'farasms';
  constructor(private cfg: { username: string; password: string; from: string; baseUrl?: string; flash?: boolean; timeoutMs?: number; retries?: number }) {}
  async send(to: string, text: string) {
    const mobile = normalizeIranMobile(to);
    if (!mobile) throw new Error(`شمارهٔ موبایل نامعتبر: ${to}`);
    const qs = new URLSearchParams({ m: 'url', username: this.cfg.username, password: this.cfg.password, from: this.cfg.from, to: mobile, text, flash: this.cfg.flash ? '1' : '0' });
    const url = `${this.cfg.baseUrl ?? 'https://farasms.ir/index.php'}?${qs}`;
    const tries = 1 + (this.cfg.retries ?? 1);
    let last: Error = new Error('FaraSMS: no attempt');
    for (let i = 0; i < tries; i++) {
      let res: Response;
      try {
        res = await fetch(url, { method: 'GET', signal: AbortSignal.timeout(this.cfg.timeoutMs ?? 15000) });
      } catch (e) {
        last = new Error(`FaraSMS network: ${(e as Error).message ?? e}`); // network/timeout: retry
        if (i < tries - 1) await new Promise((r) => setTimeout(r, 800 * (i + 1)));
        continue;
      }
      const body = (await res.text().catch(() => '')).trim();
      const code = body.replace(/[^\d-]/g, '');
      if (res.ok && /^\d+$/.test(body) && !(body in FARASMS_ERRORS) && Number(body) > 9999) return body; // tracking code
      if (res.status >= 500 && i < tries - 1) { last = new Error(`FaraSMS HTTP ${res.status}`); await new Promise((r) => setTimeout(r, 800 * (i + 1))); continue; }
      throw new Error(`FaraSMS ${FARASMS_ERRORS[code] ? `${code}: ${FARASMS_ERRORS[code]}` : `HTTP ${res.status}: ${body.slice(0, 200) || 'پاسخ خالی'}`}`);
    }
    throw last;
  }
}

export function smsProviderFromEnv(): SmsProvider | null {
  const kind = (process.env.SMS_PROVIDER ?? (process.env.FARASMS_USERNAME ? 'farasms' : '')).toLowerCase();
  if (kind === 'farasms' && process.env.FARASMS_USERNAME && process.env.FARASMS_PASSWORD && process.env.FARASMS_FROM) {
    return new FaraSmsProvider({
      username: process.env.FARASMS_USERNAME, password: process.env.FARASMS_PASSWORD, from: process.env.FARASMS_FROM,
      baseUrl: process.env.FARASMS_URL || undefined, flash: process.env.FARASMS_FLASH === '1',
    });
  }
  if (kind === 'kavenegar' && process.env.KAVENEGAR_API_KEY) return new KavenegarProvider(process.env.KAVENEGAR_API_KEY, process.env.KAVENEGAR_SENDER);
  return null;
}

/** SMS text: short (title + body + link), capped so it stays within a few SMS parts. */
export function smsText(title: string, body: string) {
  const link = process.env.PUBLIC_URL ? `\n${process.env.PUBLIC_URL}` : '';
  const sig = '\nکاوش‌یار';
  let main = `${title}\n${body}`.replace(/\n{2,}/g, '\n').trim();
  const max = 330 - link.length - sig.length;
  if (main.length > max) main = main.slice(0, max - 1) + '…';
  return main + link + sig;
}

const asText = (m: Msg) => `${m.title}\n\n${m.body}${process.env.PUBLIC_URL ? `\n\n${process.env.PUBLIC_URL}` : ''}`;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export function installDeliveryProviders() {
  const status: string[] = [];
  if (process.env.SMTP_HOST) {
    const port = Number(process.env.SMTP_PORT ?? 587);
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST, port, secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
    const email: NotifyChannel = {
      name: 'email',
      provider: 'smtp',
      async send(m) {
        if (!m.profile.email) return { status: 'skipped', error: 'ایمیل کاربر ثبت نشده است' };
        try {
          await transport.sendMail({
            from: process.env.SMTP_FROM, to: m.profile.email, subject: m.title, text: asText(m),
            html: `<div dir="rtl" style="font-family:Tahoma,sans-serif;line-height:1.9"><h3>${esc(m.title)}</h3><p>${esc(m.body).replace(/\n/g, '<br>')}</p>${process.env.PUBLIC_URL ? `<p><a href="${esc(process.env.PUBLIC_URL)}">ورود به کاوش‌یار</a></p>` : ''}</div>`,
          });
          return { status: 'sent', recipient: m.profile.email };
        } catch (e) {
          return { status: 'failed', recipient: m.profile.email, error: String((e as Error).message ?? e).slice(0, 500) };
        }
      },
    };
    CHANNELS.email = email;
    status.push(`email=smtp(${process.env.SMTP_HOST})`);
  } else status.push('email=log (SMTP_HOST not set)');

  const sms = smsProviderFromEnv();
  if (sms) {
    CHANNELS.sms = {
      name: 'sms',
      provider: sms.name,
      async send(m) {
        if (!m.profile.phone) return { status: 'skipped', error: 'شماره موبایل ثبت نشده است' };
        const to = normalizeIranMobile(m.profile.phone);
        if (!to) return { status: 'skipped', recipient: m.profile.phone, error: 'شمارهٔ موبایل نامعتبر است' };
        try {
          const ref = await sms.send(to, smsText(m.title, m.body));
          return { status: 'sent', recipient: to, ...(ref ? { error: `کد پیگیری: ${ref}` } : {}) };
        } catch (e) { return { status: 'failed', recipient: to, error: String((e as Error).message ?? e).slice(0, 500) }; }
      },
    };
    status.push(`sms=${sms.name}`);
  } else status.push('sms=log (FARASMS_USERNAME/PASSWORD/FROM not set)');
  console.log('[notify]', status.join(', '));
}
