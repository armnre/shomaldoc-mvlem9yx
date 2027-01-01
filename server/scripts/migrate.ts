// Applies db/schema.sql (idempotent) and migrates legacy public file URLs to the authenticated route.
// Usage: npm run migrate
import { readFile } from 'node:fs/promises';
import meta from '../src/meta.json' with { type: 'json' };
import { pool } from '../src/shims/runtime';

const sql = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
await pool.query(sql);
console.log('Schema applied.');

// "/files/<key>" or "https://host/files/<key>"  →  "/api/_file/<key>"
let changed = 0;
for (const [table, t] of Object.entries(meta as Record<string, { fields: Record<string, { kind: string }> }>)) {
  for (const [col, d] of Object.entries(t.fields)) {
    if (d.kind !== 'attachments') continue;
    const r = await pool.query(
      `UPDATE "${table}" SET "${col}" = regexp_replace("${col}"::text, '"(https?://[^"/]+)?/files/', '"/api/_file/', 'g')::jsonb
       WHERE "${col}"::text ~ '"(https?://[^"/]+)?/files/'`,
    );
    changed += r.rowCount ?? 0;
  }
}
console.log(`Legacy file URLs migrated: ${changed} row(s).`);

// ---- Repair existing cases (idempotent) ----
// 1) Allow several supervisors and advisors: raise old single-seat limits.
const lim = await pool.query(
  `UPDATE "Settings" SET "value" = '3', updated_at = now() WHERE "key" IN ('maxSupervisors','maxAdvisors') AND ("value" IS NULL OR "value" !~ '^[0-9]+$' OR "value"::int < 2)`,
);
console.log(`Committee limits raised: ${lim.rowCount ?? 0} setting(s).`);

// 2) Cases that passed an IranDoc stage before the three-step IranDoc cards existed have no step record,
//    so the cards show unticked and the graduate office queue cannot see them. Mark passed stages approved.
// Copy of STATUS_ORDER in apps/app/src/lib/server.ts
const ORDER = [
  'DRAFT', 'WAITING_SUPERVISOR', 'SUPERVISOR_REJECTED', 'GROUP_ASSIGNMENT', 'GROUP_REVIEW', 'TOPIC_REVISION', 'LITERATURE_REVIEW',
  'LITERATURE_SUPERVISOR_REVIEW', 'LITERATURE_GROUP_REVIEW', 'LITERATURE_REVISION', 'PROPOSAL_DRAFT', 'PROPOSAL_REVIEW', 'PROPOSAL_REVISION', 'IRANDOC_PENDING',
  'IRANDOC_REVIEW', 'THESIS_ACTIVE', 'EXTENSION_REQUIRED', 'EXTENSION_REQUESTED', 'SPECIAL_COMMISSION', 'FINAL_SUPERVISOR_REVIEW',
  'FINAL_REVISION', 'PLAGIARISM_CHECK', 'REVIEWER_ASSIGNMENT', 'REVIEWING', 'DEFENSE_SCHEDULING', 'DEFENSE_SCHEDULED', 'DEFENDED',
  'THESIS_COMPLETED', 'GRADUATION_PROCESS', 'GRADUATED',
];
const idx = (s: string) => ORDER.indexOf(s);
const stages: [string, string, string][] = [
  ['literature', 'PROPOSAL_DRAFT', 'گواهی پیشینهٔ پژوهش (ایرانداک)'],
  ['similarity', 'REVIEWER_ASSIGNMENT', 'همانندجویی در سامانهٔ تیک'],
  ['registration', 'GRADUATION_PROCESS', 'ثبت پایان‌نامه در ایرانداک'],
];
let fixed = 0;
for (const [stage, fromStatus, label] of stages) {
  const passed = ORDER.slice(idx(fromStatus));
  // A still-pending step on a passed stage is approved in place.
  const up = await pool.query(
    `UPDATE "IranDocSteps" s SET "stepStatus" = 'approved', "reviewedAt" = COALESCE(s."reviewedAt", now()),
       "reviewComment" = COALESCE(s."reviewComment", 'تأیید خودکار: پرونده از این مرحله عبور کرده بود'), updated_at = now()
     FROM "Theses" t WHERE s."thesisId" = t.id::text AND s."stage" = $1 AND s."isActive" IS TRUE
       AND s."stepStatus" IN ('submitted','supervisor_approved') AND t."status" = ANY($2)`,
    [stage, passed],
  );
  const ins = await pool.query(
    `INSERT INTO "IranDocSteps" ("label","thesisId","stage","trackingCode","doneOn","similarityPercent","files","stepStatus","reviewComment","isActive")
     SELECT COALESCE(t."thesisCode",'') || ' — ' || $3, t.id::text, $1,
       COALESCE((SELECT ir."trackingCode" FROM "IranDocRecordsTheses" l JOIN "IranDocRecords" ir ON ir.id = l."iranDocRecordsId"
                 WHERE l."thesesId" = t.id AND ir."trackingCode" IS NOT NULL ORDER BY ir.created DESC LIMIT 1), 'LEGACY'),
       COALESCE(t."defendedAt", t."thesisApprovedAt", t.updated_at)::date,
       CASE WHEN $1 = 'similarity' THEN t."similarityPercent" END, '[]'::jsonb, 'approved',
       'ثبت خودکار: پرونده پیش از راه‌اندازی مراحل ایرانداک از این مرحله عبور کرده بود', TRUE
     FROM "Theses" t
     WHERE t."status" = ANY($2)
       AND NOT EXISTS (SELECT 1 FROM "IranDocSteps" s WHERE s."thesisId" = t.id::text AND s."stage" = $1 AND s."isActive" IS TRUE AND s."stepStatus" = 'approved')`,
    [stage, passed, label],
  );
  fixed += (up.rowCount ?? 0) + (ins.rowCount ?? 0);
}
console.log(`IranDoc steps repaired for existing cases: ${fixed}.`);
await pool.end();
