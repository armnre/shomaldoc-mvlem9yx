import { useEffect, useState } from 'react';
import { useDebounce } from 'use-debounce';
import { Copy, KeyRound, Lock, Search } from 'lucide-react';
import { toast } from 'sonner';
import { adminListUsers, adminResetPassword, type AdminListUsersOutputType } from 'zitejs/api';
import { Badge } from '@project/components/ui/badge';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Skeleton } from '@project/components/ui/skeleton';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@project/components/ui/alert-dialog';
import { useSession } from '../lib/session';
import { errMsg, fa, ROLE_LABELS } from '../lib/format';
import { Section } from '../components/PageHeader';

type U = AdminListUsersOutputType['users'][number];
const PROTECTED = ['admin', 'graduate_office'];
const genPassword = () => {
  const a = 'abcdefghjkmnpqrstuvwxyz', d = '23456789';
  const pick = (s: string) => s[crypto.getRandomValues(new Uint32Array(1))[0] % s.length];
  return Array.from({ length: 6 }, () => pick(a)).join('') + Array.from({ length: 4 }, () => pick(d)).join('');
};

/** Graduate office: find a student or professor account and issue a temporary password (also unlocks it). */
export default function AccountSupport() {
  const { token } = useSession();
  const [search, setSearch] = useState('');
  const [q] = useDebounce(search, 350);
  const [users, setUsers] = useState<U[] | null>(null);
  const [target, setTarget] = useState<U | null>(null);
  const [temp, setTemp] = useState('');
  const load = () => adminListUsers({ token, search: q || undefined }).then((r) => setUsers(r.users)).catch((e) => toast.error(errMsg(e)));
  useEffect(() => { setUsers(null); load(); }, [token, q]); // eslint-disable-line react-hooks/exhaustive-deps

  const reset = async () => {
    if (!target) return;
    const pw = genPassword();
    try {
      await adminResetPassword({ token, profileId: target.profileId, tempPassword: pw });
      setTemp(pw);
      load();
    } catch (e) { toast.error(errMsg(e)); setTarget(null); }
  };
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-extrabold">پشتیبانی حساب‌ها</h1><p className="text-sm text-muted-foreground">جستجوی دانشجو یا استاد، صدور رمز موقت و رفع قفل حساب. تغییر نقش‌ها با مدیر سیستم است.</p></div>
      <Section title="کاربران" hint={users ? `${fa(users.length)} حساب` : undefined}>
        <div className="relative"><Search className="absolute start-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input className="ps-9" placeholder="نام، نام کاربری یا شماره دانشجویی" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        {!users ? <Skeleton className="h-64" /> : (
          <div className="divide-y rounded-xl border bg-card">
            {users.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">کاربری یافت نشد.</p>}
            {users.slice(0, 100).map((u) => {
              const prot = u.roles.some((r) => PROTECTED.includes(r));
              return (
                <div key={u.profileId} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{u.fullName || u.username}</div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      <span dir="ltr">{u.username}</span>{u.studentNumber && <span>· {fa(u.studentNumber)}</span>}
                      {u.roles.map((r) => <Badge key={r} variant="secondary" className="text-[10px]">{ROLE_LABELS[r] ?? r}</Badge>)}
                      {u.locked && <Badge variant="destructive" className="gap-1 text-[10px]"><Lock className="h-3 w-3" />قفل</Badge>}
                      {u.disabled && <Badge variant="outline" className="text-[10px]">غیرفعال</Badge>}
                      {u.mustChangePassword && <Badge variant="outline" className="text-[10px]">رمز موقت</Badge>}
                    </div>
                  </div>
                  <Button size="sm" variant="outline" disabled={prot} title={prot ? 'فقط مدیر سیستم' : undefined} onClick={() => { setTemp(''); setTarget(u); }}>
                    <KeyRound className="ml-1 h-4 w-4" />رمز موقت و رفع قفل
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </Section>
      <AlertDialog open={!!target} onOpenChange={(o) => { if (!o) { setTarget(null); setTemp(''); } }}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle>{temp ? 'رمز موقت صادر شد' : `صدور رمز موقت برای ${target?.fullName ?? ''}`}</AlertDialogTitle>
            <AlertDialogDescription>{temp ? 'این رمز را به کاربر بدهید؛ در اولین ورود باید آن را تغییر دهد.' : 'رمز فعلی باطل، قفل حساب برداشته و همهٔ نشست‌های کاربر بسته می‌شود.'}</AlertDialogDescription>
          </AlertDialogHeader>
          {temp && (
            <div className="flex items-center justify-between rounded-lg border bg-muted p-3">
              <code dir="ltr" className="text-lg font-bold tracking-wider">{temp}</code>
              <Button size="sm" variant="ghost" onClick={() => navigator.clipboard.writeText(temp).then(() => toast.success('کپی شد'))}><Copy className="h-4 w-4" /></Button>
            </div>
          )}
          <AlertDialogFooter>
            {temp ? <AlertDialogCancel>بستن</AlertDialogCancel> : (
              <><AlertDialogCancel>انصراف</AlertDialogCancel><AlertDialogAction onClick={(e) => { e.preventDefault(); reset(); }}>صدور رمز موقت</AlertDialogAction></>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
