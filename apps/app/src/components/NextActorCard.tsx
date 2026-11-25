import type { ThesisDetailOutputType } from 'zitejs/api';
import { ArrowLeftCircle, Clock, MapPin, UserCog, Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@project/components/ui/card';
import { cn } from '@project/components/lib/utils';
import { ACTION_LABELS, fa, jalali } from '../lib/format';

type D = ThesisDetailOutputType;
const ORD = ['اول', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم'];

/** Who acts next + the last action, as one clear "where is my case" hero. */
export function NextStepHero({ d }: { d: D }) {
  const n = d.nextActor;
  const last = d.timeline[0];
  return (
    <div className={cn('overflow-hidden rounded-2xl border shadow-sm', n?.isMe ? 'border-primary/40 bg-primary/5' : 'bg-card')}>
      <div className="flex items-start gap-3 p-4 sm:p-5">
        <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl', n?.isMe ? 'bg-primary text-primary-foreground' : 'bg-muted text-primary')}><ArrowLeftCircle className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="text-xs font-bold text-muted-foreground">{n?.isMe ? 'نوبت شماست' : 'گام بعدی پرونده'}</div>
          {n ? (
            <>
              <div className="text-base font-extrabold leading-7">{n.expected}</div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1"><UserCog className="h-3.5 w-3.5" />{n.roleLabel}{n.people.length ? `: ${n.people.join('، ')}` : ''}{n.isMe && ' (شما)'}</span>
                <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{n.where}</span>
              </div>
            </>
          ) : <div className="text-sm text-muted-foreground">پرونده بسته است و اقدام دیگری لازم نیست.</div>}
        </div>
      </div>
      {last && (
        <div className="border-t bg-muted/30 px-4 py-3 text-xs sm:px-5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-muted-foreground">آخرین اقدام:</span>
            <b>{ACTION_LABELS[last.action] ?? last.action}</b>
            <span className="text-muted-foreground">· {last.actorName || 'سامانه'} · {jalali(last.at, true)}</span>
          </div>
          {last.comment && <p className="rtl-content mt-1.5 line-clamp-2 text-muted-foreground">«{last.comment}»</p>}
        </div>
      )}
    </div>
  );
}

export function CommitteeCard({ d }: { d: D }) {
  const active = d.committee.filter((c) => c.isActive).sort((a, b) => (a.role === b.role ? a.position - b.position : a.role === 'supervisor' ? -1 : 1));
  const removed = d.committee.filter((c) => !c.isActive);
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="section-title"><Users className="h-5 w-5 text-primary" /> هیئت استادان</CardTitle>
        <p className="text-xs text-muted-foreground">سقف: {fa(d.committeeLimits.maxSupervisors)} راهنما · {fa(d.committeeLimits.maxAdvisors)} مشاور</p>
      </CardHeader>
      <CardContent className="space-y-2">
        {active.map((c) => (
          <div key={c.id} className="flex items-center gap-3 rounded-xl border bg-muted/20 p-2.5">
            <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold', c.role === 'supervisor' ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground')}>{c.name.slice(0, 1)}</span>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold">{c.name}</div>
              <div className="text-[11px] text-muted-foreground">{c.role === 'supervisor' ? 'استاد راهنمای' : 'استاد مشاور'} {ORD[c.position - 1] ?? fa(c.position)}</div>
            </div>
          </div>
        ))}
        {!active.length && <div className="rounded-xl border border-dashed py-6 text-center text-sm text-muted-foreground">هنوز استادی تعیین نشده</div>}
        {removed.length > 0 && (
          <details className="text-xs text-muted-foreground"><summary className="cursor-pointer py-1">سابقهٔ تغییر استادان ({fa(removed.length)})</summary>
            <ul className="mt-1 space-y-1">{removed.map((c) => <li key={c.id}>{c.role === 'supervisor' ? 'راهنما' : 'مشاور'}: {c.name} — حذف توسط {c.removedBy} ({jalali(c.removedAt, true)})</li>)}</ul>
          </details>
        )}
      </CardContent>
    </Card>
  );
}

export default NextStepHero;
