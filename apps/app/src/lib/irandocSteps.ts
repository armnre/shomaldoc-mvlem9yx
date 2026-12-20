// The three IranDoc steps a thesis must pass (server-side only).
//  1) literature   — IranDoc research-background (پیشینه پژوهش) certificate; required before sending the literature review.
//  2) similarity   — plagiarism check in IranDoc's TIK system (همانندجویی سامانهٔ تیک); required before the graduate office's plagiarism decision.
//  3) registration — final thesis registration in IranDoc (ثبت پایان‌نامه); required after the defense, before the graduation process starts.
import { zite, type IranDocStepsRecordType, type ThesesRecordType } from 'zitejs/db';
import { bad } from './server';

export type IranDocStage = 'literature' | 'similarity' | 'registration';
export const IRANDOC_STAGES: IranDocStage[] = ['literature', 'similarity', 'registration'];

export const STAGE_CONFIG: Record<IranDocStage, {
  label: string; submitStatuses: string[]; reviewer: 'supervisor' | 'graduate_office'; needsPercent: boolean; fileLabel: string;
  /** Two-level review: the supervisor approves first (→ supervisor_approved), then the graduate office gives final approval. */
  twoLevel?: boolean;
}> = {
  literature: {
    label: 'گواهی پیشینهٔ پژوهش (ایرانداک)',
    submitStatuses: ['LITERATURE_REVIEW', 'LITERATURE_REVISION', 'LITERATURE_SUPERVISOR_REVIEW', 'GROUP_REVIEW', 'LITERATURE_GROUP_REVIEW'],
    reviewer: 'supervisor', needsPercent: false, fileLabel: 'گواهی/گزارش پیشینهٔ پژوهش', twoLevel: true,
  },
  similarity: {
    label: 'همانندجویی در سامانهٔ تیک',
    submitStatuses: ['FINAL_SUPERVISOR_REVIEW', 'FINAL_REVISION', 'PLAGIARISM_CHECK'],
    reviewer: 'graduate_office', needsPercent: true, fileLabel: 'گزارش همانندجویی تیک',
  },
  registration: {
    label: 'ثبت پایان‌نامه در ایرانداک',
    submitStatuses: ['DEFENDED', 'THESIS_COMPLETED'],
    reviewer: 'graduate_office', needsPercent: false, fileLabel: 'گواهی ثبت پایان‌نامه',
  },
};

export async function activeStep(thesisId: string, stage: IranDocStage): Promise<IranDocStepsRecordType | undefined> {
  const { records } = await zite.iranDocSteps.findAll({ filters: { thesisId, stage, isActive: true }, limit: 10 });
  return records.sort((a, b) => (b.created ?? '').localeCompare(a.created ?? ''))[0];
}

/** Throws unless the thesis has this IranDoc step submitted (or approved, when `approvedOnly`). */
export async function requireStep(t: ThesesRecordType, stage: IranDocStage, approvedOnly = false) {
  const s = await activeStep(t.id, stage);
  const ok = s && (s.stepStatus === 'approved' || (!approvedOnly && (s.stepStatus === 'submitted' || s.stepStatus === 'supervisor_approved')));
  if (!ok) {
    const what = STAGE_CONFIG[stage].label;
    bad(approvedOnly ? `مرحلهٔ «${what}» هنوز تأیید ${STAGE_CONFIG[stage].twoLevel ? 'نهایی تحصیلات تکمیلی ' : ''}نشده است.` : `ابتدا اطلاعات مرحلهٔ «${what}» باید توسط دانشجو ثبت شود.`);
  }
  return s!;
}

export async function reviewStep(stepId: string, approved: boolean, reviewerId: string, comment?: string | null, status?: 'supervisor_approved') {
  await zite.iranDocSteps.update({
    id: stepId,
    record: { stepStatus: status ?? (approved ? 'approved' : 'rejected'), reviewComment: comment?.trim() || null, reviewedById: reviewerId, reviewedAt: new Date().toISOString() },
  });
}
