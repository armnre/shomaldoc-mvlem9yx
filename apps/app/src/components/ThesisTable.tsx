import { useSession } from '../lib/session';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDebounce } from 'use-debounce';
import { ChevronLeft, Download, Inbox, Search } from 'lucide-react';
import { toast } from 'sonner';
import { listTheses, type ListThesesOutputType, type ListThesesInputType } from 'zitejs/api';
import { Input } from '@project/components/ui/input';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@project/components/ui/table';
import StatusBadge from './StatusBadge';
import DateChip from './DateChip';
import StageMini from './StageMini';
import { errMsg, fa, jalali, STATUS, STEP_LABELS } from '../lib/format';

type Scope = ListThesesInputType['scope'];

export default function ThesisTable({ scope, inboxOnly, queue }: { scope: Scope; inboxOnly?: boolean; queue?: string }) {
  const { token } = useSession();
  const nav = useNavigate();
  const [search, setSearch] = useState('');
  const [q] = useDebounce(search, 350);
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ListThesesOutputType | null>(null);

  useEffect(() => setPage(1), [q, status, scope, queue]);
  useEffect(() => {
    setData(null);
    listTheses({ token,  scope, inboxOnly, queue, search: q || undefined, status: status === 'all' ? undefined : status, page })
      .then(setData)
      .catch((e) => toast.error(errMsg(e)));
  }, [token, scope, inboxOnly, queue, q, status, page]);

  const exportCsv = async () => {
    const all: ListThesesOutputType['rows'] = [];
    for (let p = 1; ; p++) {
      const r = await listTheses({ token,  scope, inboxOnly, queue, search: q || undefined, status: status === 'all' ? undefined : status, page: p });
      all.push(...r.rows);
      if (p * r.pageSize >= r.total) break;
    }
    const head = ['کد پرونده', 'عنوان', 'دانشجو', 'شماره دانشجویی', 'استاد راهنما', 'گروه', 'وضعیت', 'آخرین تغییر'];
    const lines = all.map((r) => [r.code, r.titleFa, r.studentName, r.studentNumber, r.supervisorName, r.departmentName, STATUS[r.status]?.label ?? r.status, jalali(r.updatedAt)]);
    const csv = '\uFEFF' + [head, ...lines].map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'shomaldoc-theses.csv';
    a.click();
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  return (
    <div className="space-y-3">
      {inboxOnly && data && data.total > 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-sidebar-primary/40 bg-accent/50 px-4 py-2.5 text-sm">
          <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-sidebar-primary px-1.5 text-xs font-bold text-primary">{fa(data.total)}</span>
          پرونده منتظر اقدام شماست
        </div>
      )}
      <div className="flex flex-col gap-2 rounded-2xl border bg-card p-2 shadow-xs sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute start-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="ps-9" placeholder="جستجو: نام، شماره دانشجویی، کد ملی، عنوان، کد پرونده، استاد" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {!inboxOnly && (
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="sm:w-56" aria-label="فیلتر وضعیت"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همهٔ وضعیت‌ها</SelectItem>
              {Object.entries(STATUS).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <Button variant="outline" className="shrink-0 gap-2" onClick={() => exportCsv().catch((e) => toast.error(errMsg(e)))} disabled={!data?.total}>
          <Download className="h-4 w-4" /> خروجی CSV
        </Button>
      </div>
      <div className="space-y-2 md:hidden">
        {!data && [0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        {data?.rows.map((r) => (
          <button key={r.id} type="button" onClick={() => nav(`/thesis/${r.id}`)} className="flex w-full items-center gap-3 rounded-xl border bg-card p-4 text-start shadow-sm transition-colors active:bg-muted">
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center justify-between gap-2"><span className="font-mono text-[11px] text-muted-foreground">{r.code}</span><DateChip iso={r.updatedAt} tone={staleTone(r.updatedAt)} className="py-0 text-[10px]" /></div>
              <div className="line-clamp-2 text-sm font-semibold">{r.titleFa || 'عنوان ثبت نشده'}</div>
              <div className="text-xs text-muted-foreground">{r.studentName || '—'}{r.studentNumber && ` · ${fa(r.studentNumber)}`}</div>
              <div className="flex flex-wrap items-center gap-2"><StatusBadge status={r.status} /><StageMini status={r.status} /></div>
            </div>
            <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
        ))}
      </div>
      <div className="hidden overflow-hidden rounded-2xl border bg-card shadow-xs md:block">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="text-start">کد</TableHead>
              <TableHead className="text-start">عنوان</TableHead>
              <TableHead className="text-start">دانشجو</TableHead>
              <TableHead className="hidden text-start lg:table-cell">استاد راهنما</TableHead>
              <TableHead className="text-start">وضعیت و مرحله</TableHead>
              <TableHead className="hidden text-start md:table-cell">آخرین تغییر</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!data && [0, 1, 2, 3].map((i) => (
              <TableRow key={i}><TableCell colSpan={6}><Skeleton className="h-6 w-full" /></TableCell></TableRow>
            ))}
            {data?.rows.map((r) => (
              <TableRow key={r.id} className="cursor-pointer transition-colors hover:bg-primary/[0.03]" tabIndex={0} onClick={() => nav(`/thesis/${r.id}`)} onKeyDown={(e) => e.key === 'Enter' && nav(`/thesis/${r.id}`)}>
                <TableCell className="font-mono text-xs">{r.code}</TableCell>
                <TableCell className="max-w-xs truncate font-medium">{r.titleFa || '—'}</TableCell>
                <TableCell>{r.studentName || '—'}<div className="text-xs text-muted-foreground">{r.studentNumber && fa(r.studentNumber)}</div></TableCell>
                <TableCell className="hidden lg:table-cell">{r.supervisorName || '—'}</TableCell>
                <TableCell>
                  <div className="flex flex-col items-start gap-1.5"><StatusBadge status={r.status} /><StageMini status={r.status} /></div>
                  {r.status === 'PROPOSAL_REVIEW' && r.proposalStep && <div className="mt-1 text-xs text-muted-foreground">نزد {STEP_LABELS[r.proposalStep]}</div>}
                </TableCell>
                <TableCell className="hidden md:table-cell"><DateChip iso={r.updatedAt} tone={staleTone(r.updatedAt)} relative /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {data && data.rows.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed bg-card py-12 text-muted-foreground">
          <Inbox className="h-8 w-8" />
          {inboxOnly ? 'اقدامی در انتظار شما نیست. 👌' : 'پرونده‌ای یافت نشد.'}
        </div>
      )}
      {data && data.total > data.pageSize && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-muted-foreground">{fa(data.total)} پرونده</span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>قبلی</Button>
            <span>{fa(page)} از {fa(pages)}</span>
            <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>بعدی</Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Older last-change dates draw attention: green (fresh) → amber (a week) → red (two weeks+). */
function staleTone(iso?: string) {
  const days = iso ? (Date.now() - new Date(iso).getTime()) / 86_400_000 : 0;
  return days > 14 ? 'red' as const : days > 7 ? 'amber' as const : 'green' as const;
}
