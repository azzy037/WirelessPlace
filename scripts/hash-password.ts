/**
 * Prints a bcrypt hash for the admin password.
 *   npm run hash-password -- 'my-strong-password'
 */
import bcrypt from "bcryptjs";

const pw = process.argv[2];
if (!pw || pw.length < 10) {
  console.error("Usage: npm run hash-password -- '<password of at least 10 characters>'");
  process.exit(1);
}
const hash = bcrypt.hashSync(pw, 12);
console.log("\nFor Vercel / hosting dashboards, paste as-is:\n");
console.log(hash);
console.log("\nFor a local .env file ($ must be escaped):\n");
console.log(`ADMIN_PASSWORD_HASH="${hash.replace(/\$/g, "\\$")}"\n`);
