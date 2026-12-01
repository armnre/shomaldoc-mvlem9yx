import { useState } from 'react';
import { toast } from 'sonner';
import { MessageSquareText, Mail, Send, Loader2 } from 'lucide-react';
import { notificationAdmin, type NotificationAdminInputType, type NotificationAdminOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Card, CardContent } from '@project/components/ui/card';
import { Input } from '@project/components/ui/input';
import { Badge } from '@project/components/ui/badge';
import { useSession } from '../../lib/session';
import { errMsg } from '../../lib/format';

type D = NotificationAdminOutputType;
const RES: Record<string, string> = { sent: 'پیامک با موفقیت به پنل تحویل شد', logged: 'پنل پیامکی وصل نیست؛ فقط در لاگ ثبت شد', failed: 'ارسال ناموفق بود', skipped: 'شماره نامعتبر است' };

/** Status of the university SMS panel (FaraSMS) + a test-send box for admins. */
export default function SmsPanelCard({ d, onDone, channel, page }: { d: D; onDone: (d: D) => void; channel: NotificationAdminInputType['logChannel']; page: number }) {
  const { token } = useSession();
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const test = async () => {
    setBusy(true);
    try {
      const r = await notificationAdmin({ token, logChannel: channel, logPage: page, testSms: { phone } });
      onDone(r);
      const t = r.testResult;
      if (t?.status === 'sent') toast.success(`${RES.sent}${t.error ? ` — ${t.error}` : ''}`);
      else toast.error(`${RES[t?.status ?? 'failed'] ?? t?.status}${t?.error ? `: ${t.error}` : ''}`);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Card>
      <CardContent className="grid gap-4 p-4 md:grid-cols-[1fr_auto] md:items-center">
        <div className="space-y-2 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <MessageSquareText className="h-4 w-4 text-primary" /><span className="font-semibold">پنل پیامکی دانشگاه</span>
            {d.sms.live ? <Badge>متصل ({d.sms.provider === 'farasms' ? 'فراSMS' : d.sms.provider})</Badge> : <Badge variant="secondary">متصل نیست — فقط ثبت در لاگ</Badge>}
            <Mail className="ms-2 h-4 w-4 text-primary" /><span className="font-semibold">ایمیل</span>
            {d.emailLive ? <Badge>متصل (SMTP)</Badge> : <Badge variant="secondary">متصل نیست</Badge>}
          </div>
          <p className="text-muted-foreground">
            پیامک برای رویدادهای مهم (تغییر وضعیت پرونده، ارجاع داوری، زمان و تغییر دفاع، یادآوری و ارتقای مهلت) به کاربرانی ارسال می‌شود که شمارهٔ موبایل ثبت کرده‌اند و پیامک را خاموش نکرده‌اند. کانال‌های هر رویداد را در قالب‌های زیر تنظیم کنید.
          </p>
        </div>
        <div className="flex w-full gap-2 md:w-80">
          <Input dir="ltr" inputMode="tel" placeholder="09xxxxxxxxx" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <Button onClick={test} disabled={busy || phone.trim().length < 10} className="shrink-0">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}پیامک آزمایشی
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
