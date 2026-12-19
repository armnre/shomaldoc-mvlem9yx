import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { GraduationCap } from 'lucide-react';
import { professorProfile, type ProfessorProfileOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@project/components/ui/card';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Textarea } from '@project/components/ui/textarea';
import { Skeleton } from '@project/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { useSession } from '../lib/session';
import { errMsg, jalali } from '../lib/format';

type P = ProfessorProfileOutputType;
const RANKS = ['مربی', 'استادیار', 'دانشیار', 'استاد'];
const TEXT: [keyof P, string, string, boolean?][] = [
  ['specialization', 'حوزهٔ تخصصی *', 'مثلاً: هوش مصنوعی، یادگیری ماشین'],
  ['email', 'ایمیل', 'name@shomal.ac.ir', true], ['phone', 'تلفن همراه', '09xxxxxxxxx', true],
  ['officeHours', 'ساعات حضور / مشاوره', 'شنبه و دوشنبه ۱۰ تا ۱۲'],
  ['website', 'وب‌سایت شخصی', 'https://', true], ['scholarUrl', 'Google Scholar', 'https://scholar.google.com/…', true],
  ['orcid', 'ORCID', '0000-0000-0000-0000', true],
];
const AREA: [keyof P, string, string][] = [
  ['researchInterests', 'علایق پژوهشی', 'هر مورد در یک خط'], ['education', 'سوابق تحصیلی', 'مقطع، رشته، دانشگاه، سال — هر مورد در یک خط'],
  ['bio', 'معرفی کوتاه و سوابق علمی', 'سوابق پژوهشی، مقالات و طرح‌های مهم'],
];

/** Professors keep their academic profile up to date; it is shown to students when choosing supervisors and reused in other modules. */
export default function ProfessorProfileCard() {
  const { token } = useSession();
  const [p, setP] = useState<P | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { professorProfile({ token }).then(setP).catch((e) => toast.error(errMsg(e))); }, [token]);
  if (!p) return <Skeleton className="h-96 lg:col-span-2" />;
  const set = (k: keyof P, v: string) => setP({ ...p, [k]: v });
  const save = async () => {
    if (!p.specialization.trim()) return toast.error('حوزهٔ تخصصی را وارد کنید.');
    setBusy(true);
    try {
      const { id: _i, fullName: _f, facultyType: _t, departmentName: _d, profileUpdatedAt: _u, ...rest } = p;
      setP(await professorProfile({ token, save: { ...rest, academicRank: rest.academicRank as never } }));
      toast.success('پروفایل استاد به‌روز شد.');
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Card className="lg:col-span-2">
      <CardHeader className="border-b"><CardTitle className="flex flex-wrap items-center gap-2 text-base"><GraduationCap className="h-5 w-5 text-primary" />پروفایل علمی استاد
        {p.profileUpdatedAt && <span className="text-xs font-normal text-muted-foreground">· آخرین به‌روزرسانی {jalali(p.profileUpdatedAt, true)}</span>}</CardTitle></CardHeader>
      <CardContent className="space-y-4 pt-5">
        <p className="text-xs leading-6 text-muted-foreground">این اطلاعات هنگام انتخاب استاد راهنما/مشاور به دانشجویان نمایش داده می‌شود و در سایر بخش‌های سامانه استفاده خواهد شد. نوع همکاری ({p.facultyType || '—'}) و گروه آموزشی ({p.departmentName || '—'}) را تحصیلات تکمیلی تعیین می‌کند.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5"><Label>مرتبهٔ علمی</Label>
            <Select value={p.academicRank || undefined} onValueChange={(v) => set('academicRank', v)}><SelectTrigger><SelectValue placeholder="انتخاب کنید" /></SelectTrigger>
              <SelectContent>{RANKS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent></Select></div>
          {TEXT.map(([k, l, ph, ltr]) => (
            <div key={k} className="space-y-1.5"><Label htmlFor={`pp-${k}`}>{l}</Label>
              <Input id={`pp-${k}`} dir={ltr ? 'ltr' : undefined} placeholder={ph} value={p[k]} onChange={(e) => set(k, e.target.value)} /></div>
          ))}
        </div>
        {AREA.map(([k, l, ph]) => (
          <div key={k} className="space-y-1.5"><Label htmlFor={`pp-${k}`}>{l}</Label>
            <Textarea id={`pp-${k}`} rows={4} placeholder={ph} value={p[k]} onChange={(e) => set(k, e.target.value)} /></div>
        ))}
        <div className="flex justify-end"><Button onClick={save} disabled={busy}>{busy ? 'در حال ذخیره…' : 'ذخیرهٔ پروفایل'}</Button></div>
      </CardContent>
    </Card>
  );
}
