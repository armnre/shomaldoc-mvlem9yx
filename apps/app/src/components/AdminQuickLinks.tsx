import { Link } from 'react-router-dom';
import { ArrowLeft, BarChart3, Building2, CalendarRange, ScrollText, Settings, SlidersHorizontal, Users, type LucideIcon } from 'lucide-react';

const LINKS: { to: string; label: string; desc: string; icon: LucideIcon }[] = [
  { to: '/admin/users', label: 'کاربران و نقش‌ها', desc: 'صدور حساب، نقش‌ها، ورود از اکسل', icon: Users },
  { to: '/admin/departments', label: 'گروه‌های آموزشی', desc: 'گروه‌ها و مدیران گروه', icon: Building2 },
  { to: '/admin/config', label: 'پیکربندی فرآیند', desc: 'ساختار، فرم پروپوزال، یادآوری، قالب‌ها', icon: SlidersHorizontal },
  { to: '/admin/settings', label: 'قواعد و گردش‌کار', desc: 'مقادیر سامانه و زنجیره‌های تأیید', icon: Settings },
  { to: '/terms', label: 'ترم‌ها', desc: 'ترم جاری و کنترل مهلت‌ها', icon: CalendarRange },
  { to: '/reports', label: 'گزارش‌ها', desc: 'خروجی و آمار تفصیلی', icon: BarChart3 },
  { to: '/admin/audit', label: 'رویدادها', desc: 'ردپای کامل اقدامات کاربران', icon: ScrollText },
];

/** Admin quick-access grid shown on the dashboard. */
export default function AdminQuickLinks() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {LINKS.map(({ to, label, desc, icon: Icon }) => (
        <Link key={to} to={to} className="group flex items-center gap-3 rounded-2xl border bg-card p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground"><Icon className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold">{label}</div>
            <div className="truncate text-xs text-muted-foreground">{desc}</div>
          </div>
          <ArrowLeft className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-x-1 group-hover:text-primary" />
        </Link>
      ))}
    </div>
  );
}
