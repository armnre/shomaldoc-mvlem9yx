import { useMemo, useState } from 'react';
import { Check, History, RotateCcw, Search, Send, X, CircleDot, UserCheck } from 'lucide-react';
import type { ThesisDetailOutputType } from 'zitejs/api';
import { Card, CardContent, CardHeader, CardTitle } from '@project/components/ui/card';
import { Input } from '@project/components/ui/input';
import { Button } from '@project/components/ui/button';
import { cn } from '@project/components/lib/utils';
import { ACTION_LABELS, fa, ROLE_LABELS, STATUS } from '../lib/format';

type D = ThesisDetailOutputType;
type E = D['timeline'][number];
type Kind = 'ok' | 'bad' | 'back' | 'send' | 'other';
const kindOf = (a: string): Kind => /reject|cancel|fail/.test(a) ? 'bad' : /revision|reschedule/.test(a) ? 'back' : /approve|accept|pass|graduate|record/.test(a) ? 'ok' : /submit|request|create|draft/.test(a) ? 'send' : 'other';
const K: Record<Kind, { icon: typeof Check; cls: string; label: string }> = {
  ok: { icon: Check, cls: 'bg-emerald-500 text-white', label: 'تأییدها' },
  back: { icon: RotateCcw, cls: 'bg-amber-500 text-white', label: 'برگشت‌ها' },
  bad: { icon: X, cls: 'bg-red-500 text-white', label: 'ردها' },
  send: { icon: Send, cls: 'bg-sky-500 text-white', label: 'ارسال‌ها' },
  other: { icon: CircleDot, cls: 'bg-primary text-primary-foreground', label: 'سایر' },
};
const dayKey = (iso: string) => new Date(iso).toLocaleDateString('fa-IR-u-ca-persian', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const time = (iso: string) => new Date(iso).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });

function Event({ e }: { e: E }) {
  const k = K[kindOf(e.action)];
  const Icon = k.icon;
  return (
    <li className="relative ps-12">
      <span className={cn('absolute start-1 top-2 flex h-7 w-7 items-center justify-center rounded-full ring-4 ring-card', k.cls)}><Icon className="h-3.5 w-3.5" /></span>
      <div className="rounded-2xl border bg-card p-3.5 transition-shadow hover:shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="text-sm font-bold">{ACTION_LABELS[e.action] ?? e.action}</div>
          <span className="text-xs tabular-nums text-muted-foreground">{time(e.at)}</span>
        </div>
        <div className="mt-1 text-xs text-muted-foreground">{e.actorName || '—'} · {ROLE_LABELS[e.role] ?? e.role}</div>
        {e.to && e.from !== e.to && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
            {e.from && <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">{STATUS[e.from]?.label ?? e.from}</span>}
            {e.from && <span className="text-muted-foreground">←</span>}
            <span className="rounded-full bg-primary/10 px-2 py-0.5 font-semibold text-primary">{STATUS[e.to]?.label ?? e.to}</span>
          </div>
        )}
        {e.comment && <div className="rtl-content mt-2.5 rounded-xl border-s-4 border-primary/40 bg-muted/50 p-2.5 text-sm leading-7">{e.comment}</div>}
      </div>
    </li>
  );
}

function Requests({ requests }: { requests: D['requests'] }) {
  const RS: Record<string, string> = { pending: 'در انتظار', accepted: 'پذیرفته', rejected: 'رد شده', withdrawn: 'لغو شده' };
  return (
    <div className="rounded-2xl border bg-muted/30 p-3.5">
      <div className="mb-2 flex items-center gap-2 text-xs font-bold text-muted-foreground"><UserCheck className="h-4 w-4" />درخواست‌های استاد راهنما</div>
      <div className="flex flex-wrap gap-2">
        {requests.map((r) => (
          <span key={r.id} className={cn('inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs', r.status === 'accepted' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : r.status === 'rejected' ? 'border-red-200 bg-red-50 text-red-800' : 'border-amber-200 bg-amber-50 text-amber-800')}>
            <b>{r.professorName}</b>{RS[r.status] ?? r.status}
          </span>
        ))}
      </div>
    </div>
  );
}

export function Timeline({ items, requests }: { items: E[]; requests: D['requests'] }) {
  const [q, setQ] = useState('');
  const [f, setF] = useState<Kind | 'all'>('all');
  const [limit, setLimit] = useState(12);
  const filtered = useMemo(() => items
    .filter((e) => f === 'all' || kindOf(e.action) === f)
    .filter((e) => !q.trim() || [ACTION_LABELS[e.action], e.actorName, e.comment].join(' ').includes(q.trim()))
    .sort((a, b) => b.at.localeCompare(a.at)), [items, f, q]);
  const groups = useMemo(() => {
    const m = new Map<string, E[]>();
    for (const e of filtered.slice(0, limit)) m.set(dayKey(e.at), [...(m.get(dayKey(e.at)) ?? []), e]);
    return [...m.entries()];
  }, [filtered, limit]);
  const counts = (k: Kind) => items.filter((e) => kindOf(e.action) === k).length;
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="section-title"><History className="h-5 w-5 text-primary" /> تاریخچهٔ پرونده <span className="text-sm font-normal text-muted-foreground">({fa(items.length)} رویداد)</span></CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {requests.length > 0 && <Requests requests={requests} />}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative sm:w-64"><Search className="absolute start-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="جستجو در رویدادها…" className="ps-9" /></div>
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'ok', 'send', 'back', 'bad'] as const).map((k) => (
              <button key={k} type="button" onClick={() => setF(k)} className={cn('rounded-full border px-3 py-1 text-xs transition-colors', f === k ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-muted')}>
                {k === 'all' ? `همه (${fa(items.length)})` : `${K[k].label} (${fa(counts(k))})`}
              </button>
            ))}
          </div>
        </div>
        {groups.length === 0 && <div className="rounded-2xl border border-dashed py-10 text-center text-sm text-muted-foreground">رویدادی یافت نشد.</div>}
        {groups.map(([day, evs]) => (
          <section key={day} className="space-y-3">
            <div className="sticky top-14 z-10 inline-flex rounded-full border bg-background/90 px-3 py-1 text-xs font-bold text-muted-foreground backdrop-blur">{day}</div>
            <ol className="relative space-y-3 before:absolute before:start-[18px] before:top-2 before:bottom-2 before:w-px before:bg-border">{evs.map((e) => <Event key={e.id} e={e} />)}</ol>
          </section>
        ))}
        {filtered.length > limit && <Button variant="outline" className="w-full" onClick={() => setLimit(limit + 20)}>نمایش رویدادهای قدیمی‌تر ({fa(filtered.length - limit)})</Button>}
      </CardContent>
    </Card>
  );
}
