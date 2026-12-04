import { randomBytes, pbkdf2Sync } from "node:crypto";

const ITERATIONS = 210000;
const password = process.argv[2] || process.env.ADMIN_PASSWORD;

if (!password) {
  console.error("Usage: node scripts/hash-password.mjs <password>");
  console.error("Tip: quote passwords that contain spaces or shell special characters.");
  process.exit(1);
}

const salt = randomBytes(16);
const hash = pbkdf2Sync(password, salt, ITERATIONS, 32, "sha256");
const encoded = `pbkdf2$${ITERATIONS}$${salt.toString("hex")}$${hash.toString("hex")}`;
const secret = randomBytes(32).toString("base64url");

console.log("ADMIN_PASSWORD_HASH=" + encoded);
console.log("");
console.log("SESSION_SECRET (generate a fresh one for production):");
console.log("SESSION_SECRET=" + secret);
console.log("");
console.log("Add these to Vercel → Project → Settings → Environment Variables (Production), then redeploy.");
