import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { ZitePdf } from 'zitejs/pdf';
import { activeCommittee, bad, canView, first, forbidden, loadProposalForm, profileNames, requireAuth } from '../lib/server';
import { proposalHtml } from '../lib/proposalFormat';

const parse = (s?: string | null): Record<string, string> => { try { const v = s ? JSON.parse(s) : {}; return (v.answers ?? v) as Record<string, string>; } catch { return {}; } };

/** Builds the proposal in the university's standard format as PDF (stored file) or Word (.doc HTML) — or a blank template without a thesis. */
export default createEndpoint({
  description: 'Exports a thesis proposal (or a blank proposal template) in the standard format as PDF or Word for IranDoc upload',
  inputSchema: z.object({
    token: z.string(),
    thesisId: z.string().optional(),
    format: z.enum(['pdf', 'word']),
    answers: z.record(z.string(), z.string().max(20000)).optional(),
  }),
  outputSchema: z.object({ filename: z.string(), url: z.string().nullable(), html: z.string().nullable() }),
  execute: async ({ input }) => {
    const me = await requireAuth(input.token);
    const { fields } = await loadProposalForm();
    const date = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'long', timeZone: 'Asia/Tehran' }).format(new Date());
    let doc = { titleFa: '', student: '', studentNumber: '', department: '', program: '', supervisors: [] as string[], advisors: [] as string[], fields, answers: {} as Record<string, string>, date: '' };
    let base = 'proposal-template';
    if (input.thesisId) {
      const t = await zite.theses.findOne({ id: input.thesisId });
      if (!t) bad('پرونده یافت نشد.');
      if (!(await canView(me, t))) forbidden();
      // Only the student may export unsaved answers from the form; everyone else gets what is stored.
      if (input.answers && t.studentId !== me.id) forbidden();
      const c = await activeCommittee(t);
      const depId = first(t.department); const progId = first(t.program);
      const [names, dep, prog] = await Promise.all([
        profileNames([t.studentId ?? '', ...c.supervisors, ...c.advisors]),
        depId ? zite.departments.findOne({ id: depId }) : undefined,
        progId ? zite.programs.findOne({ id: progId }) : undefined,
      ]);
      const student = t.studentId ? await zite.profiles.findOne({ id: t.studentId }) : undefined;
      const stored = { ...parse(t.proposalDraft), ...parse(t.formAnswers) };
      doc = {
        titleFa: t.titleFa ?? '', student: names[t.studentId ?? ''] ?? '', studentNumber: student?.studentNumber ?? '', department: dep?.name ?? '',
        program: prog ? [prog.name, prog.specialization].filter(Boolean).join(' — ') : '', supervisors: c.supervisors.map((id) => names[id] ?? ''),
        advisors: c.advisors.map((id) => names[id] ?? ''), fields, answers: input.answers ?? stored, date,
      };
      base = `proposal-${t.thesisCode ?? t.id}`;
    }
    if (input.format === 'word') return { filename: `${base}.doc`, url: null, html: proposalHtml(doc, true) };
    const pdf = await ZitePdf.renderHtml({ html: proposalHtml(doc), filename: `${base}.pdf` });
    return { filename: `${base}.pdf`, url: pdf.url, html: null };
  },
});
