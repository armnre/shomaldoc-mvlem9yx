import { useCallback, useEffect, useState } from 'react';
import { useDebounce } from 'use-debounce';
import { toast } from 'sonner';
import { FileSpreadsheet, Lock, Plus, Search, Users } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import { cn } from '@project/components/lib/utils';
import { adminListUsers, listDepartments, type AdminListUsersOutputType, type ListDepartmentsOutputType } from 'zitejs/api';
import { Input } from '@project/components/ui/input';
import { Badge } from '@project/components/ui/badge';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@project/components/ui/table';
import { useSession } from '../../lib/session';
import { errMsg, fa, ROLE_LABELS } from '../../lib/format';
import UserEditDialog from './UserEditDialog';
import ImportUsersDialog from './ImportUsersDialog';

export type AdminUser = AdminListUsersOutputType['users'][number];

export default function AdminUsers() {
  const { token } = useSession();
  const [search, setSearch] = useState('');
  const [q] = useDebounce(search, 300);
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [deps, setDeps] = useState<ListDepartmentsOutputType['departments']>([]);
  const [edit, setEdit] = useState<AdminUser | 'new' | null>(null);
  const [importing, setImporting] = useState(false);
  const [roleFilter, setRoleFilter] = useState('all');
  const load = useCallback(() => {
    // Departments are reloaded with users: an Excel import may have just created new ones.
    Promise.all([adminListUsers({ token, search: q }), listDepartments({ token })])
      .then(([u, d]) => { setUsers(u.users); setDeps(d.departments); })
      .catch((e) => toast.error(errMsg(e)));
  }, [q, token]);
  useEffect(load, [load]);
  const list = users?.filter((u) => roleFilter === 'all' || (roleFilter === 'none' ? u.roles.length === 0 : roleFilter === 'disabled' ? u.disabled : u.roles.includes(roleFilter))) ?? null;
  const count = (f: string) => users?.filter((u) => (f === 'all' ? true : f === 'none' ? u.roles.length === 0 : f === 'disabled' ? u.disabled : u.roles.includes(f))).length ?? 0;
  const FILTERS = ['all', 'student', 'professor', 'group_manager', 'graduate_office', 'reviewer', 'finance', 'admin', 'none', 'disabled'];
  const depName = (id: string) => deps.find((d) => d.id === id)?.name ?? '—';

  return (
    <div className="space-y-5">
      <PageHeader icon={Users} title="کاربران و نقش‌ها"
        subtitle="حساب‌ها با نام کاربری (شماره دانشجویی / کد پرسنلی) و رمز موقت صادر می‌شوند؛ کاربر در نخستین ورود رمز را تغییر می‌دهد."
        actions={<>
          <Button variant="outline" onClick={() => setImporting(true)}><FileSpreadsheet className="ml-1 h-4 w-4" />ورود از اکسل</Button>
          <Button onClick={() => setEdit('new')}><Plus className="ml-1 h-4 w-4" />کاربر جدید</Button>
        </>} />
      <div className="space-y-3 rounded-2xl border bg-card p-3 sm:p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="جستجو بر اساس نام، نام کاربری یا شماره دانشجویی" value={search} onChange={(e) => setSearch(e.target.value)} className="pr-9" />
        </div>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {FILTERS.map((f) => (
            <button key={f} type="button" onClick={() => setRoleFilter(f)} className={cn('flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors',
              roleFilter === f ? 'border-primary bg-primary text-primary-foreground' : 'bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground')}>
              {f === 'all' ? 'همه' : f === 'none' ? 'بدون نقش' : f === 'disabled' ? 'غیرفعال' : ROLE_LABELS[f]}
              <span className={cn('rounded-full px-1.5 text-[10px] tabular-nums', roleFilter === f ? 'bg-white/20' : 'bg-muted')}>{fa(count(f))}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-2 md:hidden">
        {!users && <Skeleton className="h-24" />}
        {list?.map((u) => (
          <button key={u.profileId} onClick={() => setEdit(u)} className={`w-full rounded-xl border bg-card p-3 text-right ${u.disabled ? 'opacity-60' : ''}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><div className="truncate font-semibold">{u.fullName || '—'}</div><div dir="ltr" className="text-right text-xs text-muted-foreground">{u.username}</div></div>
              <span className="shrink-0 text-xs text-muted-foreground">{depName(u.departmentId)}</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              {u.roles.map((r) => <Badge key={r} variant="secondary">{ROLE_LABELS[r]}</Badge>)}
              {u.disabled && <Badge variant="destructive">غیرفعال</Badge>}
              {u.locked && <Badge variant="destructive">قفل موقت</Badge>}
              {u.mustChangePassword && !u.disabled && <Badge variant="outline">رمز موقت</Badge>}
            </div>
          </button>
        ))}
        {list?.length === 0 && <p className="py-10 text-center text-muted-foreground">کاربری یافت نشد.</p>}
      </div>
      <div className="hidden overflow-x-auto rounded-2xl border bg-card shadow-xs md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-right">نام</TableHead>
              <TableHead className="text-right">نام کاربری</TableHead>
              <TableHead className="text-right">نقش‌ها</TableHead>
              <TableHead className="text-right">گروه</TableHead>
              <TableHead className="text-right">وضعیت</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {!users && <TableRow><TableCell colSpan={6}><Skeleton className="h-8" /></TableCell></TableRow>}
            {list?.map((u) => (
              <TableRow key={u.profileId} className={u.disabled ? 'opacity-60' : ''}>
                <TableCell><div className="flex items-center gap-2.5"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">{(u.fullName || u.username).slice(0, 1)}</span><span className="font-medium">{u.fullName || '—'}</span></div></TableCell>
                <TableCell dir="ltr" className="text-right text-sm">{u.username}</TableCell>
                <TableCell><div className="flex flex-wrap gap-1">{u.roles.length ? u.roles.map((r) => <Badge key={r} variant="secondary">{ROLE_LABELS[r]}</Badge>) : <Badge variant="outline">بدون نقش</Badge>}</div></TableCell>
                <TableCell>{depName(u.departmentId)}</TableCell>
                <TableCell className="space-y-1 text-sm">
                  {u.disabled && <Badge variant="destructive">غیرفعال</Badge>}
                  {u.locked && <Badge variant="destructive" className="gap-1"><Lock className="h-3 w-3" />قفل موقت</Badge>}
                  {u.mustChangePassword && !u.disabled && <Badge variant="outline">رمز موقت</Badge>}
                  {u.roles.includes('professor') && <div>{u.facultyType === 'مدعو' ? 'مدعو · ' : ''}راهنمایی: {fa(u.baseCapacity)} · مشاوره: {fa(u.advisorCapacity)}</div>}
                  {u.roles.includes('student') && <div>{u.eligibleForThesis ? 'واجد شرایط پایان‌نامه' : 'فاقد مجوز پایان‌نامه'}</div>}
                </TableCell>
                <TableCell><Button size="sm" variant="ghost" onClick={() => setEdit(u)}>ویرایش</Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {list?.length === 0 && <p className="py-10 text-center text-muted-foreground">کاربری یافت نشد.</p>}
      </div>
      {importing && <ImportUsersDialog onClose={() => setImporting(false)} onDone={load} />}
      {edit && <UserEditDialog user={edit === 'new' ? null : edit} departments={deps} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
    </div>
  );
}
