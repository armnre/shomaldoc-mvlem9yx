import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, CalendarClock, CalendarRange, FileSearch, FileSignature, FolderOpen, Gauge, GraduationCap, Hourglass, Inbox, ScrollText } from 'lucide-react';
import { toast } from 'sonner';
import { graduateOfficeQueues, type GraduateOfficeQueuesOutputType } from 'zitejs/api';
import { Skeleton } from '@project/components/ui/skeleton';
import { cn } from '@project/components/lib/utils';
import { useSession } from '../lib/session';
import { errMsg, fa } from '../lib/format';
import ThesisTable from './ThesisTable';
import { Section } from './PageHeader';

const ICON: Record<string, typeof Inbox> = {
  literature_cert: ScrollText, proposal: FileSignature, irandoc: BadgeCheck, extension: Hourglass,
  plagiarism: FileSearch, defense: CalendarClock, graduation: GraduationCap,
};
const HINT: Record<string, string> = {
  literature_cert: 'تأیید استاد راهنما انجام شده؛ تأیید نهایی با شماست',
  proposal: 'پروپوزال‌هایی که در زنجیرهٔ تأیید به تحصیلات تکمیلی رسیده‌اند',
  irandoc: 'کد ایرانداک و تاریخ تصویب نهایی را بررسی کنید',
  extension: 'درخواست‌های تمدید و پرونده‌های کمیسیون موارد خاص',
  plagiarism: 'گزارش سامانهٔ تیک و نتیجهٔ همانندجویی',
  defense: 'تعیین زمان و محل دفاع و ثبت نتیجه',
  graduation: 'گواهی ثبت ایرانداک، چک‌لیست مدارک و بستن پرونده',
};
const TOOLS = [
  { to: '/theses', label: 'همهٔ پرونده‌ها', icon: FolderOpen },
  { to: '/terms', label: 'ترم‌ها و کنترل ترم', icon: CalendarRange },
  { to: '/capacities', label: 'ظرفیت استادان', icon: Gauge },
  { to: '/reports', label: 'گزارش‌ها', icon: ScrollText },
];

export default function GraduateOfficeHome() {
  const { token } = useSession();
  const [d, setD] = useState<GraduateOfficeQueuesOutputType | null>(null);
  const [queue, setQueue] = useState<string | undefined>();
  useEffect(() => { graduateOfficeQueues({ token }).then(setD).catch((e) => toast.error(errMsg(e))); }, [token]);
  const pending = d?.queues.reduce((a, q) => a + q.count, 0) ?? 0;
  const active = d?.queues.find((q) => q.key === queue);
  return (
    <div className="space-y-8">
      <Section title="صف‌های کاری تحصیلات تکمیلی" hint="روی هر کارت بزنید تا فقط پرونده‌های همان مرحله نمایش داده شوند">
        {!d ? <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-28" />)}</div> : (
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-4">
            <QueueCard icon={Inbox} label="همهٔ کارهای منتظر" hint={`${fa(d.activeTotal)} پروندهٔ فعال · ${fa(d.graduatedThisYear)} فارغ‌التحصیل در یک سال اخیر`} count={pending} active={!queue} onClick={() => setQueue(undefined)} primary />
            {d.queues.map((q) => <QueueCard key={q.key} icon={ICON[q.key] ?? Inbox} label={q.label} hint={HINT[q.key]} count={q.count} active={queue === q.key} onClick={() => setQueue(q.key)} />)}
          </div>
        )}
      </Section>
      <Section title={active ? `کارتابل — ${active.label}` : 'کارتابل تحصیلات تکمیلی'} hint="پرونده را باز کنید؛ دکمه‌های اقدام در بالای صفحهٔ پرونده نمایش داده می‌شوند">
        <ThesisTable scope="graduate_office" inboxOnly queue={queue} />
      </Section>
      <Section title="ابزارها">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {TOOLS.map((t) => (
            <Link key={t.to} to={t.to} className="flex items-center gap-3 rounded-xl border bg-card p-4 text-sm font-medium transition hover:border-primary/50 hover:bg-primary/5">
              <t.icon className="h-5 w-5 shrink-0 text-primary" /><span className="min-w-0">{t.label}</span>
            </Link>
          ))}
        </div>
      </Section>
    </div>
  );
}

function QueueCard({ icon: Icon, label, hint, count, active, onClick, primary }: { icon: typeof Inbox; label: string; hint?: string; count: number; active: boolean; onClick: () => void; primary?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cn('flex min-w-0 flex-col gap-2 rounded-xl border bg-card p-4 text-right transition hover:border-primary/60',
        active && 'border-primary ring-2 ring-primary/30', primary && 'bg-primary text-primary-foreground hover:border-primary')}>
      <div className="flex items-center justify-between gap-2">
        <Icon className={cn('h-5 w-5', primary ? 'text-primary-foreground' : 'text-primary')} />
        <span className={cn('text-2xl font-extrabold tabular-nums', !primary && count === 0 && 'text-muted-foreground')}>{fa(count)}</span>
      </div>
      <div className="text-sm font-semibold leading-6">{label}</div>
      {hint && <div className={cn('text-[11px] leading-5', primary ? 'text-primary-foreground/80' : 'text-muted-foreground')}>{hint}</div>}
    </button>
  );
}
