// Maps an Excel sheet (rows of strings, header first) to user-import rows.
// Works with the university's Golestan exports: students («شماره دانشجو»، «تلفن همراه»، «آخرین وضعیت دانشجو»)
// and professors («نام استاد»، «نام خانوادگی استاد»، «مرتبه علمی»، «آخرین وضعیت»).
import { clean } from './xlsx';

export type ImportKind = 'student' | 'professor';
export type ImportRow = {
  username: string; fullName: string; department: string; studentNumber: string; nationalCode: string; programName: string;
  degree: string; eligible: boolean; academicRank: string; capacity: number; phone: string; active: boolean; hasCapacity: boolean;
};
export type ParsedSheet = { kind: ImportKind; rows: ImportRow[]; inactive: number; hasPhone: boolean; hasStatus: boolean; hasCapacity: boolean; score: number };

/** Find a column whose header contains every given word (headers already normalised). */
const col = (h: string[], ...words: string[]) => h.findIndex((x) => words.every((w) => x.includes(w)));

// Student statuses that end the study (no thesis file can be opened for them).
const ENDED = /انصراف|اخراج|دانش.?آموخته|فارغ|فوت|انتقال/;
// Professor statuses that mean they no longer work at the university.
const LEFT = /پایان کار|بازنشسته|قطع همکاری|فوت/;

export function parseSheet(table: string[][], opts: { defaultCapacity?: number } = {}): ParsedSheet {
  const [head, ...body] = table;
  const h = (head ?? []).map(clean);
  const user = col(h, 'نام کاربری');
  if (user < 0) throw new Error('ستون «نام کاربری» در ردیف اول برگه پیدا نشد.');
  const g = (r: string[], i: number) => (i >= 0 ? clean(r[i] ?? '') : '');
  const dep = col(h, 'گروه');
  const role = h.findIndex((x) => x === 'نقش');
  const sn = col(h, 'شماره دانشجو');
  const isStudent = sn >= 0 || (role >= 0 && body.some((r) => g(r, role).includes('دانشجو')));
  const phoneCol = [col(h, 'تلفن همراه'), col(h, 'موبایل'), col(h, 'همراه')].find((i) => i >= 0) ?? -1;
  const phone = (r: string[]) => {
    let d = g(r, phoneCol).replace(/[\s-]/g, '').replace(/^\+98|^0098/, '0');
    if (/^9\d{9}$/.test(d)) d = '0' + d;
    return /^09\d{9}$/.test(d) ? d : '';
  };

  if (isStudent) {
    const first = h.findIndex((x) => x === 'نام'), last = col(h, 'نام خانوادگی'), full = col(h, 'نام و نام خانوادگی');
    const nc = col(h, 'ملی'), prog = col(h, 'رشته'), deg = col(h, 'مقطع'), el = col(h, 'پایان');
    const status = col(h, 'وضعیت');
    const rows = body.map((r) => {
      const st = g(r, status);
      return {
        username: g(r, user), fullName: full >= 0 ? g(r, full) : `${g(r, first)} ${g(r, last)}`.replace(/\s+/g, ' ').trim(), department: g(r, dep),
        studentNumber: g(r, sn), nationalCode: g(r, nc), programName: g(r, prog), degree: g(r, deg),
        eligible: (el < 0 ? true : !/خیر|نه|false|0/i.test(g(r, el))) && !ENDED.test(st),
        academicRank: '', capacity: 0, phone: phone(r), active: !ENDED.test(st), hasCapacity: false,
      };
    }).filter((r) => r.username);
    return {
      kind: 'student', rows, inactive: rows.filter((r) => !r.active).length, hasPhone: phoneCol >= 0, hasStatus: status >= 0, hasCapacity: false,
      score: 10 + (phoneCol >= 0 ? 5 : 0) + (status >= 0 ? 2 : 0),
    };
  }

  const full = col(h, 'نام و نام خانوادگی'), first = h.findIndex((x) => x === 'نام استاد' || x === 'نام'), last = col(h, 'نام خانوادگی');
  const rank = col(h, 'مرتبه'), cap = col(h, 'ظرفیت'), status = col(h, 'آخرین وضعیت');
  const rows = body.map((r) => {
    const name = full >= 0 ? g(r, full) : `${g(r, first)} ${g(r, last)}`;
    const active = !LEFT.test(g(r, status));
    return {
      username: g(r, user), fullName: name.replace(/^[\s*]+|\*/g, ' ').replace(/\s+/g, ' ').trim(), department: g(r, dep),
      academicRank: g(r, rank), capacity: cap >= 0 ? Number(g(r, cap)) || 0 : opts.defaultCapacity ?? 0, hasCapacity: cap >= 0,
      studentNumber: '', nationalCode: '', programName: '', degree: '', eligible: false, phone: phone(r), active,
    };
  }).filter((r) => r.username);
  return {
    kind: 'professor', rows, inactive: rows.filter((r) => !r.active).length, hasPhone: phoneCol >= 0, hasStatus: status >= 0, hasCapacity: cap >= 0,
    // A curated sheet without a status column (e.g. «استاد-کاوشگر») beats the full staff dump.
    score: 5 + (status < 0 ? 3 : 0) + (cap >= 0 ? 2 : 0),
  };
}

/** Picks the sheet most likely meant for import: parseable, highest score, «کاوش» in the tab name wins ties. */
export function bestSheet(sheets: { name: string; rows: string[][] }[]): number {
  let best = -1, bestScore = -1;
  sheets.forEach((s, i) => {
    try {
      const p = parseSheet(s.rows);
      const score = p.score + (/کاوش/.test(clean(s.name)) ? 1 : 0);
      if (p.rows.length && score > bestScore) { best = i; bestScore = score; }
    } catch { /* not an import sheet */ }
  });
  if (best < 0) throw new Error('هیچ برگه‌ای با ستون «نام کاربری» در فایل پیدا نشد.');
  return best;
}
