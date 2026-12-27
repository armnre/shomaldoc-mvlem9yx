// Work queues of the graduate office (تحصیلات تکمیلی): SQL conditions over the "Theses" alias `t`.
// Shared by listTheses (filter) and graduateOfficeQueues (counts) so the dashboard and the list always agree.
const stepPending = (stage: string, ...status: string[]) =>
  `EXISTS (SELECT 1 FROM "IranDocSteps" s WHERE s."thesisId" = t.id::text AND s."stage" = '${stage}' AND s."stepStatus" IN (${status.map((x) => `'${x}'`).join(',')}) AND s."isActive" IS TRUE)`;

export const GRAD_QUEUES = {
  literature_cert: { label: 'تأیید نهایی گواهی پیشینهٔ ایرانداک', sql: stepPending('literature', 'supervisor_approved') },
  proposal: { label: 'تأیید پروپوزال', sql: `(t."status" = 'PROPOSAL_REVIEW' AND t."proposalStep" = 'graduate_office')` },
  irandoc: { label: 'بررسی ایرانداک و تصویب نهایی', sql: `t."status" = 'IRANDOC_REVIEW'` },
  extension: { label: 'تمدید و کمیسیون موارد خاص', sql: `((t."status" = 'EXTENSION_REQUESTED' AND t."proposalStep" = 'graduate_office') OR t."status" = 'SPECIAL_COMMISSION')` },
  plagiarism: { label: 'همانندجویی تیک', sql: `(${stepPending('similarity', 'submitted')} OR (t."status" = 'PLAGIARISM_CHECK' AND ${stepPending('similarity', 'approved')}))` },
  defense: { label: 'زمان‌بندی و ثبت نتیجهٔ دفاع', sql: `t."status" IN ('DEFENSE_SCHEDULING','DEFENSE_SCHEDULED')` },
  graduation: { label: 'ثبت ایرانداک و فارغ‌التحصیلی', sql: `(t."status" = 'GRADUATION_PROCESS' OR ${stepPending('registration', 'submitted')} OR (t."status" = 'THESIS_COMPLETED' AND ${stepPending('registration', 'approved')}))` },
} as const;
export type GradQueue = keyof typeof GRAD_QUEUES;
export const GRAD_QUEUE_KEYS = Object.keys(GRAD_QUEUES) as GradQueue[];
export const GRAD_INBOX_SQL = `(t."isLocked" IS NOT TRUE AND (${GRAD_QUEUE_KEYS.map((k) => GRAD_QUEUES[k].sql).join(' OR ')}))`;
