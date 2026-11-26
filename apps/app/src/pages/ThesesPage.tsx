import { useSession } from '../lib/session';
import { FolderOpen } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import ThesisTable from '../components/ThesisTable';
import { ROLE_LABELS } from '../lib/format';

export default function ThesesPage() {
  const { role } = useSession();
  if (!['professor', 'group_manager', 'graduate_office', 'finance', 'admin'].includes(role))
    return <p className="text-muted-foreground">این بخش برای نقش {ROLE_LABELS[role] ?? '—'} در دسترس نیست.</p>;
  return (
    <div className="space-y-5">
      <PageHeader icon={FolderOpen} title="پرونده‌های پایان‌نامه" subtitle="جستجو، فیلتر و دسترسی به همهٔ پرونده‌های در حوزهٔ شما." />
      <ThesisTable scope={role as 'professor'} />
    </div>
  );
}
