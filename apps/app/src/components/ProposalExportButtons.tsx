import { useState } from 'react';
import { toast } from 'sonner';
import { FileDown, FileType2, Loader2 } from 'lucide-react';
import { proposalExport } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { useSession } from '../lib/session';
import { errMsg } from '../lib/format';

/** Downloads the proposal (or a blank template when no thesisId) in the standard format as Word or PDF, ready for IranDoc. */
export default function ProposalExportButtons({ thesisId, answers, size = 'sm' }: { thesisId?: string; answers?: Record<string, string>; size?: 'sm' | 'default' }) {
  const { token } = useSession();
  const [busy, setBusy] = useState<'' | 'pdf' | 'word'>('');
  const run = async (format: 'pdf' | 'word') => {
    setBusy(format);
    try {
      const r = await proposalExport({ token, thesisId, format, answers });
      const a = document.createElement('a');
      let href = r.url ?? '';
      if (r.html) href = URL.createObjectURL(new Blob(['\ufeff', r.html], { type: 'application/msword' }));
      a.href = href; a.download = r.filename; a.target = '_blank'; document.body.appendChild(a); a.click(); a.remove();
      if (r.html) setTimeout(() => URL.revokeObjectURL(href), 5000);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); }
  };
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" size={size} disabled={!!busy} onClick={() => run('word')}>
        {busy === 'word' ? <Loader2 className="ml-1 h-4 w-4 animate-spin" /> : <FileType2 className="ml-1 h-4 w-4" />}{thesisId ? 'خروجی Word' : 'قالب خام Word'}
      </Button>
      <Button type="button" variant="outline" size={size} disabled={!!busy} onClick={() => run('pdf')}>
        {busy === 'pdf' ? <Loader2 className="ml-1 h-4 w-4 animate-spin" /> : <FileDown className="ml-1 h-4 w-4" />}{thesisId ? 'خروجی PDF' : 'قالب خام PDF'}
      </Button>
    </div>
  );
}
