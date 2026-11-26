import { useSession } from '../lib/session';
import { FileCheck2, Gavel, GraduationCap, Layers, Lightbulb, PenLine } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';
import { dashboardStats, type DashboardStatsOutputType } from 'zitejs/api';
import { Card, CardContent, CardHeader, CardTitle } from '@project/components/ui/card';
import { Skeleton } from '@project/components/ui/skeleton';
import { errMsg, fa, STATUS } from '../lib/format';

const groups = (rows: DashboardStatsOutputType['byStatus']) => {
  const sum = (keys: string[]) => rows.filter((r) => keys.includes(r.status)).reduce((a, b) => a + b.count, 0);
  return [
    { label: 'کل پرونده‌ها', value: rows.reduce((a, b) => a + b.count, 0) },
    { label: 'موضوع، استاد و پیشینه', value: sum(['DRAFT', 'WAITING_SUPERVISOR', 'SUPERVISOR_REJECTED', 'GROUP_ASSIGNMENT', 'LITERATURE_REVIEW', 'LITERATURE_SUPERVISOR_REVIEW', 'LITERATURE_REVISION']) },
    { label: 'تصویب گروه، پروپوزال و ایرانداک', value: sum(['GROUP_REVIEW', 'TOPIC_REVISION', 'LITERATURE_GROUP_REVIEW', 'PROPOSAL_DRAFT', 'PROPOSAL_REVIEW', 'PROPOSAL_REVISION', 'IRANDOC_PENDING', 'IRANDOC_REVIEW']) },
    { label: 'مصوب و در حال نگارش', value: sum(['PROPOSAL_APPROVED', 'THESIS_ACTIVE', 'EXTENSION_REQUIRED', 'EXTENSION_REQUESTED', 'SPECIAL_COMMISSION']) },
    { label: 'داوری و دفاع', value: sum(['FINAL_SUPERVISOR_REVIEW', 'PLAGIARISM_CHECK', 'FINAL_REVISION', 'REVIEWER_ASSIGNMENT', 'REVIEWING', 'DEFENSE_SCHEDULING', 'DEFENSE_SCHEDULED']) },
    { label: 'دفاع‌شده / فارغ‌التحصیل', value: sum(['DEFENDED', 'THESIS_COMPLETED', 'GRADUATION_PROCESS', 'GRADUATED']) },
  ];
};

const ICONS = [Layers, Lightbulb, FileCheck2, PenLine, Gavel, GraduationCap];

export default function StatsPanel({ scope }: { scope: 'group_manager' | 'graduate_office' | 'admin' }) {
  const { token } = useSession();
  const [d, setD] = useState<DashboardStatsOutputType | null>(null);
  useEffect(() => {
    dashboardStats({ token,  scope }).then(setD).catch((e) => toast.error(errMsg(e)));
  }, [token, scope]);
  if (!d) return <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-24" />)}</div>;
  const chart = d.byStatus.map((r) => ({ name: STATUS[r.status]?.label ?? r.status, count: r.count }));
  return (
    <div className="space-y-4">
      <div className="-mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 xl:grid-cols-6">
        {groups(d.byStatus).map((g, i) => {
          const Icon = ICONS[i];
          const total = groups(d.byStatus)[0].value || 1;
          return (
            <Card key={g.label} className={`min-w-[10rem] shrink-0 snap-start ${i === 0 ? 'border-primary bg-primary text-primary-foreground' : ''}`}>
              <CardContent className="space-y-3 p-4">
                <div className="flex items-center justify-between">
                  <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${i === 0 ? 'bg-white/15' : 'bg-primary/10 text-primary'}`}><Icon className="h-4 w-4" /></span>
                  {i > 0 && <span className="text-[11px] font-semibold text-muted-foreground">{fa(Math.round((g.value / total) * 100))}٪</span>}
                </div>
                <div>
                  <div className="text-2xl font-extrabold tabular-nums sm:text-3xl">{fa(g.value)}</div>
                  <div className={`mt-0.5 text-xs leading-5 ${i === 0 ? 'opacity-80' : 'text-muted-foreground'}`}>{g.label}</div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
      {chart.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">توزیع پرونده‌ها بر اساس وضعیت</CardTitle></CardHeader>
          <CardContent style={{ height: Math.max(220, chart.length * 30 + 40) }} dir="ltr">
            <ResponsiveContainer>
              <BarChart data={chart} layout="vertical" margin={{ left: 16, right: 16 }}>
                <XAxis type="number" allowDecimals={false} tickFormatter={(v) => fa(v)} />
                <YAxis type="category" dataKey="name" width={typeof window !== 'undefined' && window.innerWidth < 640 ? 110 : 160} orientation="right" tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v: number) => fa(v)} />
                <Bar dataKey="count" name="تعداد" fill="hsl(var(--chart-1))" radius={[4, 4, 4, 4]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
