// Creates (or updates) a system admin account on the self-hosted database.
// Usage: npm run create-admin -- <username> <password> "<full name>"
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { pool } from '../src/shims/runtime';

const [username0, password, fullName] = process.argv.slice(2);
if (!username0 || !password || !fullName) {
  console.error('Usage: npm run create-admin -- <username> <password> "<full name>"');
  process.exit(1);
}
const username = username0.trim().toLowerCase();
const iter = Number(process.env.PBKDF2_ITERATIONS ?? 600_000);
const salt = randomBytes(16);
const hash = pbkdf2Sync(password, salt, iter, 32, 'sha256');
const passwordHash = `pbkdf2$${iter}$${salt.toString('base64')}$${hash.toString('base64')}`;
const email = username.includes('@') ? username : null;

const upd = await pool.query(
  `UPDATE "Profiles" SET "fullName"=$2, "passwordHash"=$3,
     "roles"=CASE WHEN COALESCE("roles",'[]'::jsonb) ? 'admin' THEN "roles" ELSE COALESCE("roles",'[]'::jsonb) || '["admin"]'::jsonb END,
     "email"=COALESCE($4,"email"), "failedLogins"=0, "lockedUntil"=NULL, "mustChangePassword"=false, "disabled"=false
   WHERE lower("username")=$1`,
  [username, fullName, passwordHash, email],
);
if (upd.rowCount) {
  console.log(`Updated existing user "${username}" as admin.`);
} else {
  await pool.query(
    `INSERT INTO "Profiles" ("fullName","username","email","passwordHash","roles","failedLogins","lockedUntil","mustChangePassword","disabled","eligibleForThesis")
     VALUES ($2,$1,$4,$3,'["admin"]'::jsonb,0,NULL,false,false,false)`,
    [username, fullName, passwordHash, email],
  );
  console.log(`Created admin "${username}".`);
}
await pool.end();
