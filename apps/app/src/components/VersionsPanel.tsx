import { useState } from 'react';
import { BookOpen, FileCheck2, FileText, Lightbulb, MessageSquareQuote, UserRound, ChevronDown } from 'lucide-react';
import type { ThesisDetailOutputType } from 'zitejs/api';
import { Card, CardContent, CardHeader, CardTitle } from '@project/components/ui/card';
import { cn } from '@project/components/lib/utils';
import { fa } from '../lib/format';
import { FileLinks } from './CaseFile';

type V = ThesisDetailOutputType['versions'][number];
const KINDS = [
  { key: 'topic', label: 'موضوع', icon: Lightbulb },
  { key: 'literature', label: 'پیشینه تحقیق', icon: BookOpen },
  { key: 'proposal', label: 'پروپوزال', icon: FileText },
  { key: 'final', label: 'نسخهٔ نهایی', icon: FileCheck2 },
] as const;
export const REVIEW: Record<string, { label: string; cls: string; dot: string }> = {
  submitted: { label: 'در انتظار بررسی', cls: 'bg-amber-50 text-amber-800 border-amber-200', dot: 'bg-amber-500' },
  supervisor_approved: { label: 'تأیید استاد راهنما', cls: 'bg-sky-50 text-sky-800 border-sky-200', dot: 'bg-sky-500' },
  approved: { label: 'تأیید شده', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200', dot: 'bg-emerald-500' },
  revision: { label: 'نیازمند اصلاح', cls: 'bg-red-50 text-red-800 border-red-200', dot: 'bg-red-500' },
  superseded: { label: 'جایگزین شده', cls: 'bg-muted text-muted-foreground border-border', dot: 'bg-muted-foreground/40' },
};
const rv = (s: string) => REVIEW[s] ?? { label: s, cls: 'bg-muted border-border', dot: 'bg-muted-foreground' };

function KindTile({ k, list, active, onClick }: { k: (typeof KINDS)[number]; list: V[]; active: boolean; onClick: () => void }) {
  const cur = list.find((v) => v.isActive);
  const Icon = k.icon;
  return (
    <button type="button" onClick={onClick} className={cn('group flex flex-col items-start gap-2 rounded-2xl border p-3 text-start transition-all', active ? 'border-primary bg-primary/5 shadow-sm ring-1 ring-primary/30' : 'bg-card hover:border-primary/40 hover:bg-muted/40', !list.length && 'opacity-60')}>
      <div className="flex w-full items-center justify-between">
        <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl', active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}><Icon className="h-4.5 w-4.5" /></span>
        <span className="text-xs text-muted-foreground">{list.length ? `${fa(list.length)} نسخه` : 'بدون نسخه'}</span>
      </div>
      <div className="text-sm font-bold">{k.label}</div>
      {cur ? <span className="inline-flex items-center gap-1.5 text-xs"><span className={cn('h-2 w-2 rounded-full', rv(cur.reviewStatus).dot)} />{rv(cur.reviewStatus).label}</span> : <span className="text-xs text-muted-foreground">—</span>}
    </button>
  );
}

function VersionItem({ v, last }: { v: V; last: boolean }) {
  const [open, setOpen] = useState(v.isActive);
  const r = rv(v.reviewStatus);
  return (
    <li className="relative ps-10">
      {!last && <span className="absolute start-[15px] top-9 bottom-0 w-px bg-border" />}
      <span className={cn('absolute start-0 top-1 flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold', v.isActive ? 'bg-primary text-primary-foreground shadow' : 'bg-muted text-muted-foreground')}>{fa(v.versionNumber)}</span>
      <div className={cn('rounded-2xl border bg-card transition-shadow', v.isActive ? 'border-primary/30 shadow-sm' : 'hover:shadow-sm')}>
        <button type="button" onClick={() => setOpen(!open)} className="flex w-full flex-wrap items-center gap-2 p-3.5 text-start text-sm">
          <span className="font-bold">نسخهٔ {fa(v.versionNumber)}</span>
          {v.isActive && <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">نسخهٔ فعال</span>}
          <span className={cn('rounded-full border px-2 py-0.5 text-[11px] font-medium', r.cls)}>{r.label}</span>
          {v.files.length > 0 && <span className="text-xs text-muted-foreground">{fa(v.files.length)} فایل</span>}
          <span className="ms-auto flex items-center gap-1 text-xs text-muted-foreground"><UserRound className="h-3.5 w-3.5" />{v.submittedBy}<ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} /></span>
        </button>
        {open && (
          <div className="space-y-3 border-t p-4">
            {v.reviewComment && (
              <div className="flex gap-2.5 rounded-xl border-s-4 border-amber-400 bg-amber-50/70 p-3 text-sm text-amber-950 dark:bg-amber-950/20 dark:text-amber-100">
                <MessageSquareQuote className="mt-0.5 h-4 w-4 shrink-0" /><div><div className="mb-0.5 text-xs font-bold">نظر بررسی‌کننده</div><span className="rtl-content">{v.reviewComment}</span></div>
              </div>
            )}
            {v.content && <div dir="rtl" className="rtl-content max-h-96 overflow-auto whitespace-pre-wrap rounded-xl bg-muted/40 p-4 text-sm leading-8">{v.content}</div>}
            {v.files.length > 0 && <FileLinks files={v.files} />}
          </div>
        )}
      </div>
    </li>
  );
}

export function Versions({ versions }: { versions: V[] }) {
  const [kind, setKind] = useState<string>(KINDS.slice().reverse().find((k) => versions.some((v) => v.kind === k.key))?.key ?? 'topic');
  const list = versions.filter((v) => v.kind === kind).sort((a, b) => b.versionNumber - a.versionNumber);
  return (
    <Card dir="rtl">
      <CardHeader className="pb-3"><CardTitle className="section-title"><FileText className="h-5 w-5 text-primary" /> مدارک و نسخه‌ها</CardTitle></CardHeader>
      <CardContent className="space-y-5">
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
          {KINDS.map((k) => <KindTile key={k.key} k={k} list={versions.filter((v) => v.kind === k.key)} active={kind === k.key} onClick={() => setKind(k.key)} />)}
        </div>
        {list.length === 0
          ? <div className="rounded-2xl border border-dashed py-12 text-center text-sm text-muted-foreground">برای این بخش هنوز نسخه‌ای ثبت نشده است.</div>
          : <ol className="space-y-3">{list.map((v, i) => <VersionItem key={v.id} v={v} last={i === list.length - 1} />)}</ol>}
      </CardContent>
    </Card>
  );
}
