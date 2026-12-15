import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Gauge, Search } from 'lucide-react';
import { listDepartments, professorCapacities, type ListDepartmentsOutputType, type ProfessorCapacitiesOutputType } from 'zitejs/api';
import PageHeader from '../../components/PageHeader';
import { Badge } from '@project/components/ui/badge';
import { Button } from '@project/components/ui/button';
import { Card, CardContent } from '@project/components/ui/card';
import { Input } from '@project/components/ui/input';
import { Skeleton } from '@project/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@project/components/ui/table';
import { useSession } from '../../lib/session';
import { errMsg, fa } from '../../lib/format';

type Prof = ProfessorCapacitiesOutputType['professors'][number];
type FacultyType = 'هیئت علمی' | 'مدعو';

/** Graduate office sets each professor's capacity per role (supervisor / advisor) by hand, per the university's approved rules. */
export default function ProfessorCapacities() {
  const { token } = useSession();
  const [profs, setProfs] = useState<Prof[] | null>(null);
  const [deps, setDeps] = useState<ListDepartmentsOutputType['departments']>([]);
  const [q, setQ] = useState('');
  const [dep, setDep] = useState('all');
  const load = useCallback((save?: { profileId: string; facultyType: FacultyType; baseCapacity: number; advisorCapacity: number }) =>
    professorCapacities({ token, save }).then((r) => setProfs(r.professors)), [token]);
  useEffect(() => {
    load().catch((e) => toast.error(errMsg(e)));
    listDepartments({ token }).then((r) => setDeps(r.departments)).catch(() => {});
  }, [load, token]);
  const shown = useMemo(() => (profs ?? []).filter((p) => (dep === 'all' || p.departmentId === dep) && (!q.trim() || p.name.includes(q.trim()))), [profs, dep, q]);
  const depName = (id: string) => deps.find((d) => d.id === id)?.name ?? '—';

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader icon={Gauge} title="ظرفیت استادان" subtitle="ظرفیت هر استاد برای نقش راهنما و نقش مشاور جداگانه و مطابق صورتجلسهٔ مصوب (بر اساس مرتبه و نوع همکاری) ثبت می‌شود. سامانه هنگام انتخاب استاد، ظرفیت همان نقش را کنترل می‌کند." />
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1"><Search className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input className="pr-9" placeholder="جستجوی نام استاد" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Select value={dep} onValueChange={setDep}>
          <SelectTrigger className="sm:w-64"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">همهٔ گروه‌ها</SelectItem>{deps.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <Card><CardContent className="overflow-x-auto p-0">
        {!profs ? <div className="space-y-2 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div> : (
          <Table>
            <TableHeader><TableRow>
              <TableHead>استاد</TableHead><TableHead>گروه</TableHead><TableHead>نوع همکاری</TableHead>
              <TableHead>ظرفیت راهنمایی</TableHead><TableHead>ظرفیت مشاوره</TableHead><TableHead />
            </TableRow></TableHeader>
            <TableBody>
              {shown.map((p) => <CapacityRow key={p.id} p={p} depName={depName(p.departmentId)} onSave={load} />)}
              {!shown.length && <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">استادی یافت نشد.</TableCell></TableRow>}
            </TableBody>
          </Table>
        )}
      </CardContent></Card>
    </div>
  );
}

function CapacityRow({ p, depName, onSave }: { p: Prof; depName: string; onSave: (s: { profileId: string; facultyType: FacultyType; baseCapacity: number; advisorCapacity: number }) => Promise<void> }) {
  const [type, setType] = useState<FacultyType>(p.facultyType === 'مدعو' ? 'مدعو' : 'هیئت علمی');
  const [sup, setSup] = useState(p.capacity);
  const [adv, setAdv] = useState(p.advisorCapacity);
  const [busy, setBusy] = useState(false);
  const dirty = type !== (p.facultyType === 'مدعو' ? 'مدعو' : 'هیئت علمی') || sup !== p.capacity || adv !== p.advisorCapacity || !p.facultyType;
  const num = (v: string) => Math.max(0, Math.min(50, Math.round(Number(v)) || 0));
  const save = async () => {
    setBusy(true);
    try { await onSave({ profileId: p.id, facultyType: type, baseCapacity: sup, advisorCapacity: adv }); toast.success(`ظرفیت ${p.name} ذخیره شد.`); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const usage = (used: number, cap: number, extra?: string) => (
    <span className={`text-xs ${used >= cap && cap > 0 ? 'text-destructive' : 'text-muted-foreground'}`}>مصرف {fa(used)} از {fa(cap)}{extra}</span>
  );
  return (
    <TableRow className={p.disabled ? 'opacity-60' : ''}>
      <TableCell className="min-w-40"><div className="font-medium">{p.name}</div><div className="text-xs text-muted-foreground">{p.rank || 'مرتبه ثبت نشده'}{p.disabled && <Badge variant="outline" className="mr-2">غیرفعال</Badge>}</div></TableCell>
      <TableCell className="text-sm">{depName}</TableCell>
      <TableCell>
        <Select value={type} onValueChange={(v) => setType(v as FacultyType)}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="هیئت علمی">هیئت علمی</SelectItem><SelectItem value="مدعو">مدعو</SelectItem></SelectContent>
        </Select>
      </TableCell>
      <TableCell><div className="space-y-1"><Input type="number" min={0} max={50} className="w-20" value={sup} onChange={(e) => setSup(num(e.target.value))} />{usage(p.used + p.pending, p.capacity, p.pending ? ` (${fa(p.pending)} در انتظار)` : '')}</div></TableCell>
      <TableCell><div className="space-y-1"><Input type="number" min={0} max={50} className="w-20" value={adv} onChange={(e) => setAdv(num(e.target.value))} />{usage(p.advisorUsed, p.advisorCapacity)}</div></TableCell>
      <TableCell><Button size="sm" onClick={save} disabled={busy || !dirty}>{busy ? 'در حال ذخیره…' : 'ذخیره'}</Button></TableCell>
    </TableRow>
  );
}
