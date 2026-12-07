import express from "express";
import { createServer as createViteServer } from "vite";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";
import QRCode from "qrcode";
import crypto from "crypto";
import rateLimit from "express-rate-limit";
import { GoogleGenAI } from "@google/genai";

const require = createRequire(import.meta.url);
const { authenticator } = require("otplib");
const Database = require("better-sqlite3");

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read public Firebase web config for token verification and caller-scoped Firestore checks
let firebaseWebApiKey = "";
let firebaseProjectId = "";
let firebaseDatabaseId = "(default)";
try {
  const fbConfigRaw = fs.readFileSync(path.join(__dirname, "firebase-applet-config.json"), "utf8");
  const fbConfig = JSON.parse(fbConfigRaw);
  firebaseWebApiKey = typeof fbConfig?.apiKey === "string" ? fbConfig.apiKey : "";
  firebaseProjectId = typeof fbConfig?.projectId === "string" ? fbConfig.projectId : "";
  firebaseDatabaseId = typeof fbConfig?.firestoreDatabaseId === "string" && fbConfig.firestoreDatabaseId
    ? fbConfig.firestoreDatabaseId
    : "(default)";
} catch (err) {
  console.warn("Could not read firebase-applet-config.json:", err);
}

// Initialize server-side SQLite security database
const dbPath = path.join(__dirname, "rowina_security.db");
const secDb = new Database(dbPath);
secDb.pragma("journal_mode = WAL");
secDb.exec(`
  CREATE TABLE IF NOT EXISTS app_locks (
    uid TEXT PRIMARY KEY,
    lock_type TEXT NOT NULL CHECK (lock_type IN ('pin', 'password')),
    secret_hash TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS staff_invites (
    email TEXT PRIMARY KEY,
    owner_uid TEXT NOT NULL,
    display_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('executive', 'employee')),
    assigned_store_ids TEXT NOT NULL DEFAULT '[]',
    can_view_financial_breakdown INTEGER NOT NULL DEFAULT 1,
    can_upload_logo INTEGER NOT NULL DEFAULT 1,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS usernames (
    username TEXT PRIMARY KEY,
    uid TEXT NOT NULL,
    email TEXT NOT NULL,
    display_name TEXT,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS subscriptions (
    uid TEXT PRIMARY KEY,
    plan TEXT NOT NULL CHECK (plan IN ('Free', 'Basic', 'Pro')),
    billing_cycle INTEGER NOT NULL,
    amount_ugx INTEGER NOT NULL,
    is_trial INTEGER NOT NULL DEFAULT 0,
    has_subscribed INTEGER NOT NULL DEFAULT 0,
    receipt_id TEXT NOT NULL,
    activated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS message_logs (
    id TEXT PRIMARY KEY,
    sender_uid TEXT NOT NULL,
    channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'sms')),
    recipient TEXT NOT NULL,
    mode TEXT,
    provider TEXT NOT NULL,
    dispatched INTEGER NOT NULL DEFAULT 0,
    external_id TEXT,
    created_at TEXT NOT NULL
  );
`);

function getTableColumns(tableName: string): Set<string> {
  try {
    const cols = secDb.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>;
    return new Set(cols.map((c) => c.name));
  } catch {
    return new Set();
  }
}

function ensureSecuritySchema() {
  const migrate = secDb.transaction(() => {
    const appLockCols = getTableColumns("app_locks");
    if (appLockCols.has("salt") || !appLockCols.has("secret_hash")) {
      secDb.exec(`
        ALTER TABLE app_locks RENAME TO app_locks_legacy;
        CREATE TABLE app_locks (
          uid TEXT PRIMARY KEY,
          lock_type TEXT NOT NULL CHECK (lock_type IN ('pin', 'password')),
          secret_hash TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);
      if (appLockCols.has("uid") && appLockCols.has("lock_type") && appLockCols.has("secret_hash")) {
        secDb.exec(`
          INSERT OR IGNORE INTO app_locks (uid, lock_type, secret_hash, updated_at)
          SELECT uid,
                 CASE WHEN lock_type IN ('pin', 'password') THEN lock_type ELSE 'pin' END,
                 CASE WHEN salt IS NOT NULL AND instr(secret_hash, ':') = 0 THEN salt || ':' || secret_hash ELSE secret_hash END,
                 COALESCE(updated_at, datetime('now'))
          FROM app_locks_legacy;
        `);
      }
      secDb.exec(`DROP TABLE IF EXISTS app_locks_legacy;`);
    }

    const staffCols = getTableColumns("staff_invites");
    if (staffCols.has("salt") || !staffCols.has("assigned_store_ids")) {
      secDb.exec(`
        ALTER TABLE staff_invites RENAME TO staff_invites_legacy;
        CREATE TABLE staff_invites (
          email TEXT PRIMARY KEY,
          owner_uid TEXT NOT NULL,
          display_name TEXT NOT NULL,
          role TEXT NOT NULL CHECK (role IN ('executive', 'employee')),
          assigned_store_ids TEXT NOT NULL DEFAULT '[]',
          password_hash TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);
      if (staffCols.has("email") && staffCols.has("owner_uid") && staffCols.has("password_hash")) {
        const assignedExpr = staffCols.has("assigned_store_ids") ? "COALESCE(assigned_store_ids, '[]')" : "'[]'";
        const pwExpr = staffCols.has("salt")
          ? "CASE WHEN salt IS NOT NULL AND instr(password_hash, ':') = 0 THEN salt || ':' || password_hash ELSE password_hash END"
          : "password_hash";
        secDb.exec(`
          INSERT OR IGNORE INTO staff_invites (email, owner_uid, display_name, role, assigned_store_ids, password_hash, created_at, updated_at)
          SELECT email,
                 owner_uid,
                 COALESCE(display_name, email),
                 CASE WHEN role IN ('executive', 'employee') THEN role ELSE 'employee' END,
                 ${assignedExpr},
                 ${pwExpr},
                 COALESCE(created_at, datetime('now')),
                 COALESCE(updated_at, datetime('now'))
          FROM staff_invites_legacy;
        `);
      }
      secDb.exec(`DROP TABLE IF EXISTS staff_invites_legacy;`);
    }

    const updatedStaffCols = getTableColumns("staff_invites");
    if (!updatedStaffCols.has("can_view_financial_breakdown")) {
      secDb.exec(`ALTER TABLE staff_invites ADD COLUMN can_view_financial_breakdown INTEGER NOT NULL DEFAULT 1;`);
    }
    if (!updatedStaffCols.has("can_upload_logo")) {
      secDb.exec(`ALTER TABLE staff_invites ADD COLUMN can_upload_logo INTEGER NOT NULL DEFAULT 1;`);
    }
    if (!updatedStaffCols.has("assigned_password_enc")) {
      secDb.exec(`ALTER TABLE staff_invites ADD COLUMN assigned_password_enc TEXT NOT NULL DEFAULT '';`);
    }
    if (!updatedStaffCols.has("consumed")) {
      secDb.exec(`ALTER TABLE staff_invites ADD COLUMN consumed INTEGER NOT NULL DEFAULT 0;`);
    }

    const subCols = getTableColumns("subscriptions");
    if (!subCols.has("is_trial") || !subCols.has("has_subscribed")) {
      secDb.exec(`
        ALTER TABLE subscriptions RENAME TO subscriptions_legacy;
        CREATE TABLE subscriptions (
          uid TEXT PRIMARY KEY,
          plan TEXT NOT NULL CHECK (plan IN ('Free', 'Basic', 'Pro')),
          billing_cycle INTEGER NOT NULL,
          amount_ugx INTEGER NOT NULL,
          is_trial INTEGER NOT NULL DEFAULT 0,
          has_subscribed INTEGER NOT NULL DEFAULT 0,
          receipt_id TEXT NOT NULL,
          activated_at TEXT NOT NULL
        );
      `);
      if (subCols.has("uid")) {
        const hasSubExpr = subCols.has("has_subscribed")
          ? "COALESCE(has_subscribed, 0)"
          : subCols.has("trial_used")
            ? "COALESCE(trial_used, 1)"
            : "1";
        const isTrialExpr = subCols.has("is_trial") ? "COALESCE(is_trial, 0)" : "0";
        secDb.exec(`
          INSERT OR IGNORE INTO subscriptions (uid, plan, billing_cycle, amount_ugx, is_trial, has_subscribed, receipt_id, activated_at)
          SELECT uid,
                 CASE WHEN plan IN ('Free', 'Basic', 'Pro') THEN plan ELSE 'Free' END,
                 CAST(COALESCE(billing_cycle, 1) AS INTEGER),
                 CAST(COALESCE(amount_ugx, 0) AS INTEGER),
                 ${isTrialExpr},
                 ${hasSubExpr},
                 COALESCE(receipt_id, 'SUB-LEGACY'),
                 COALESCE(activated_at, datetime('now'))
          FROM subscriptions_legacy;
        `);
      }
      secDb.exec(`DROP TABLE IF EXISTS subscriptions_legacy;`);
    }
  });
  migrate();
}

ensureSecuritySchema();

// Security Master Key (never use hardcoded secret literals)
const configuredKeyMaterial = (process.env.SECURITY_MASTER_KEY || process.env.OTP_ENCRYPTION_KEY || "").trim();
if (!configuredKeyMaterial) {
  console.warn("[Security] SECURITY_MASTER_KEY / OTP_ENCRYPTION_KEY not set; using ephemeral session master key.");
}
const MASTER_KEY: Buffer = configuredKeyMaterial
  ? crypto.createHash("sha256").update(configuredKeyMaterial, "utf8").digest()
  : crypto.randomBytes(32);

function encryptSecret(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", MASTER_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `v2:${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

function decryptSecret(payload: string): string {
  if (!payload || typeof payload !== "string") return "";
  try {
    if (payload.startsWith("v2:")) {
      const parts = payload.split(":");
      if (parts.length !== 4) return "";
      const iv = Buffer.from(parts[1], "hex");
      const authTag = Buffer.from(parts[2], "hex");
      const ciphertext = Buffer.from(parts[3], "hex");
      const decipher = crypto.createDecipheriv("aes-256-gcm", MASTER_KEY, iv);
      decipher.setAuthTag(authTag);
      const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
      return decrypted.toString("utf8");
    }

    // Legacy AES-256-CBC fallback ONLY when explicit key env var was configured
    if (configuredKeyMaterial && payload.includes(":")) {
      const textParts = payload.split(":");
      const ivHex = textParts.shift();
      const encryptedHex = textParts.join(":");
      if (!ivHex || !encryptedHex) return "";
      const keyBuf = Buffer.byteLength(configuredKeyMaterial) === 32
        ? Buffer.from(configuredKeyMaterial, "utf8")
        : MASTER_KEY;
      const iv = Buffer.from(ivHex, "hex");
      const encryptedText = Buffer.from(encryptedHex, "hex");
      const decipher = crypto.createDecipheriv("aes-256-cbc", keyBuf, iv);
      const decrypted = Buffer.concat([decipher.update(encryptedText), decipher.final()]);
      return decrypted.toString("utf8");
    }
    return "";
  } catch {
    return "";
  }
}

function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(secret, salt, 64);
  return `${salt.toString("hex")}:${derived.toString("hex")}`;
}

function verifySecretHash(secret: string, stored: string): boolean {
  if (!secret || !stored || !stored.includes(":")) return false;
  try {
    const [saltHex, hashHex] = stored.split(":");
    if (!saltHex || !hashHex) return false;
    const salt = Buffer.from(saltHex, "hex");
    const expected = Buffer.from(hashHex, "hex");
    const actual = crypto.scryptSync(secret, salt, expected.length);
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

interface VerifiedCaller {
  uid: string;
  email?: string;
  idToken: string;
}

async function verifyFirebaseBearerToken(authHeader: string | undefined): Promise<VerifiedCaller | null> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const idToken = authHeader.slice("Bearer ".length).trim();
  if (!idToken || idToken.length > 4096 || !firebaseWebApiKey) return null;

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseWebApiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as { users?: Array<{ localId?: string; email?: string }> };
    const matchedUser = data?.users?.[0];
    if (!matchedUser?.localId) return null;
    return {
      uid: matchedUser.localId,
      email: matchedUser.email ? matchedUser.email.toLowerCase() : undefined,
      idToken,
    };
  } catch {
    return null;
  }
}

function decodeFirestoreValue(val: any): any {
  if (!val || typeof val !== "object") return undefined;
  if ("stringValue" in val) return val.stringValue;
  if ("booleanValue" in val) return Boolean(val.booleanValue);
  if ("integerValue" in val) return Number(val.integerValue);
  if ("doubleValue" in val) return Number(val.doubleValue);
  if ("nullValue" in val) return null;
  if ("arrayValue" in val) {
    const values = Array.isArray(val.arrayValue?.values) ? val.arrayValue.values : [];
    return values.map(decodeFirestoreValue);
  }
  if ("mapValue" in val) {
    const fields = val.mapValue?.fields || {};
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

async function fetchCallerFirestoreUserDoc(idToken: string, uid: string): Promise<Record<string, any> | null> {
  if (!firebaseProjectId || !uid || !idToken) return null;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseProjectId)}/databases/${encodeURIComponent(firebaseDatabaseId)}/documents/users/${encodeURIComponent(uid)}`;
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!resp.ok) {
      if (resp.status !== 404) {
        console.warn(`[Staff] Firestore user lookup failed (${resp.status}) for uid=${uid}`);
      }
      return null;
    }
    const json = (await resp.json()) as { fields?: Record<string, any> };
    if (!json?.fields) return null;
    const decoded: Record<string, any> = {};
    for (const [k, v] of Object.entries(json.fields)) {
      decoded[k] = decodeFirestoreValue(v);
    }
    return decoded;
  } catch (err) {
    console.warn("[Staff] Firestore user lookup error:", err);
    return null;
  }
}

const PLAN_PRICES_UGX: Record<"Basic" | "Pro", Record<1 | 3 | 6 | 12, number>> = {
  Basic: { 1: 16000, 3: 37500, 6: 75000, 12: 150000 },
  Pro: { 1: 25000, 3: 60000, 6: 115000, 12: 230000 },
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "256kb" }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    message: { error: "TOO MANY ATTEMPTS. PLEASE TRY AGAIN LATER." },
    standardHeaders: true,
    legacyHeaders: false,
  });

  const aiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: { error: "TOO MANY AI REQUESTS. PLEASE TRY AGAIN SHORTLY." },
    standardHeaders: true,
    legacyHeaders: false,
  });

  const messageLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    message: { error: "TOO MANY MESSAGE REQUESTS. PLEASE TRY AGAIN SHORTLY." },
    standardHeaders: true,
    legacyHeaders: false,
  });

  // 1. Generate TOTP Secret & QR Code (Authenticated + UID-bound)
  app.post("/api/otp/generate", async (req, res) => {
    try {
      const caller = await verifyFirebaseBearerToken(req.headers.authorization);
      if (!caller) {
        return res.status(401).json({ error: "AUTHENTICATION REQUIRED" });
      }
      const labelEmail = (caller.email || String(req.body?.email || "")).trim();
      if (!labelEmail) return res.status(400).json({ error: "EMAIL REQUIRED" });

      const secret = authenticator.generateSecret();
      const otpauth = authenticator.keyuri(labelEmail, "Rowina Audit", secret);
      const qrCodeUrl = await QRCode.toDataURL(otpauth);
      const encryptedSecret = encryptSecret(`${caller.uid}::${secret}`);

      res.json({
        qrCodeUrl,
        encryptedSecret,
        message: "SCAN QR CODE WITH GOOGLE AUTHENTICATOR",
      });
    } catch (error) {
      console.error("OTP Generate Error:", error);
      res.status(500).json({ error: "INTERNAL SERVER ERROR" });
    }
  });

  // 2. Verify OTP (Authenticated + Rate Limited)
  app.post("/api/otp/verify", authLimiter, async (req, res) => {
    try {
      const caller = await verifyFirebaseBearerToken(req.headers.authorization);
      if (!caller) {
        return res.status(401).json({ error: "AUTHENTICATION REQUIRED" });
      }
      const token = String(req.body?.token || "").trim();
      const encryptedSecret = String(req.body?.encryptedSecret || "").trim();
      if (!token || !encryptedSecret) {
        return res.status(400).json({ error: "TOKEN AND SECRET REQUIRED" });
      }

      const decrypted = decryptSecret(encryptedSecret);
      if (!decrypted) {
        return res.status(401).json({ success: false, error: "INVALID OR EXPIRED OTP SECRET" });
      }

      let secret = decrypted;
      if (decrypted.includes("::")) {
        const [boundUid, rawSecret] = decrypted.split("::", 2);
        if (boundUid !== caller.uid || !rawSecret) {
          return res.status(403).json({ success: false, error: "OTP SECRET OWNERSHIP MISMATCH" });
        }
        secret = rawSecret;
      }

      const isValid = authenticator.check(token, secret);
      if (isValid) {
        res.json({ success: true, message: "OTP VERIFIED SUCCESSFULLY" });
      } else {
        res.status(401).json({ success: false, error: "INVALID OTP CODE" });
      }
    } catch (error) {
      console.error("OTP Verify Error:", error);
      res.status(500).json({ error: "INTERNAL SERVER ERROR" });
    }
  });

  // 3. App Lock Backend Storage & Verification
  app.get("/api/security/lock", async (req, res) => {
    try {
      const caller = await verifyFirebaseBearerToken(req.headers.authorization);
      if (!caller) {
        return res.status(401).json({ error: "AUTHENTICATION REQUIRED" });
      }
      const row = secDb
        .prepare("SELECT lock_type FROM app_locks WHERE uid = ?")
        .get(caller.uid) as { lock_type: "pin" | "password" } | undefined;

      if (!row) {
        return res.json({ configured: false, type: null, sealedToken: null });
      }

      const sealedToken = encryptSecret(JSON.stringify({ uid: caller.uid, type: row.lock_type, ts: Date.now() }));
      return res.json({ configured: true, type: row.lock_type, sealedToken });
    } catch (error) {
      console.error("Lock Status Error:", error);
      res.status(500).json({ error: "FAILED TO FETCH LOCK STATUS" });
    }
  });

  app.post("/api/security/lock/set", async (req, res) => {
    try {
      const caller = await verifyFirebaseBearerToken(req.headers.authorization);
      if (!caller) {
        return res.status(401).json({ error: "AUTHENTICATION REQUIRED" });
      }
      const lockType = req.body?.type;
      const value = typeof req.body?.value === "string" ? req.body.value.trim() : "";

      if (lockType !== "pin" && lockType !== "password") {
        return res.status(400).json({ error: "INVALID LOCK TYPE" });
      }
      if (lockType === "pin" && !/^\d{4,12}$/.test(value)) {
        return res.status(400).json({ error: "PIN MUST BE 4 TO 12 DIGITS" });
      }
      if (lockType === "password" && (value.length < 4 || value.length > 128)) {
        return res.status(400).json({ error: "PASSWORD MUST BE 4 TO 128 CHARACTERS" });
      }

      const secretHash = hashSecret(value);
      const now = new Date().toISOString();
      secDb
        .prepare(
          `INSERT INTO app_locks (uid, lock_type, secret_hash, updated_at)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(uid) DO UPDATE SET lock_type = excluded.lock_type, secret_hash = excluded.secret_hash, updated_at = excluded.updated_at`
        )
        .run(caller.uid, lockType, secretHash, now);

      const sealedToken = encryptSecret(JSON.stringify({ uid: caller.uid, type: lockType, ts: Date.now() }));
      return res.json({ configured: true, type: lockType, sealedToken });
    } catch (error) {
      console.error("Set Lock Error:", error);
      res.status(500).json({ error: "FAILED TO SAVE APP LOCK" });
    }
  });

  app.post("/api/security/lock/verify", authLimiter, async (req, res) => {
    try {
      const caller = await verifyFirebaseBearerToken(req.headers.authorization);
      if (!caller) {
        return res.status(401).json({ error: "AUTHENTICATION REQUIRED" });
      }
      const value = typeof req.body?.value === "string" ? req.body.value.trim() : "";
      if (!value) {
        return res.status(400).json({ unlocked: false, error: "PASSCODE REQUIRED" });
      }

      const row = secDb
        .prepare("SELECT lock_type, secret_hash FROM app_locks WHERE uid = ?")
        .get(caller.uid) as { lock_type: "pin" | "password"; secret_hash: string } | undefined;

      if (!row) {
        return res.json({ unlocked: true, configured: false, type: null });
      }

      const ok = verifySecretHash(value, row.secret_hash);
      if (!ok) {
        return res.status(401).json({
          unlocked: false,
          error: `INVALID ${row.lock_type === "pin" ? "PIN" : "PASSWORD"}`,
        });
      }

      const sealedToken = encryptSecret(JSON.stringify({ uid: caller.uid, type: row.lock_type, ts: Date.now() }));
      return res.json({ unlocked: true, configured: true, type: row.lock_type, sealedToken });
    } catch (error) {
      console.error("Verify Lock Error:", error);
      res.status(500).json({ error: "FAILED TO VERIFY APP LOCK" });
    }
  });

  app.delete("/api/security/lock", async (req, res) => {
    try {
      const caller = await verifyFirebaseBearerToken(req.headers.authorization);
      if (!caller) {
        return res.status(401).json({ error: "AUTHENTICATION REQUIRED" });
      }
      secDb.prepare("DELETE FROM app_locks WHERE uid = ?").run(caller.uid);
      return res.json({ configured: false, type: null, sealedToken: null });
    } catch (error) {
      console.error("Delete Lock Error:", error);
      res.status(500).json({ error: "FAILED TO DISABLE APP LOCK" });
    }
  });

  // 4. Staff Invite Credential Storage & Verification (Hashed in Backend SQLite, never in Firestore)
  app.post("/api/staff/invite", async (req, res) => {
    try {
      const caller = await verifyFirebaseBearerToken(req.headers.authorization);
      if (!caller) {
        return res.status(401).json({ error: "AUTHENTICATION REQUIRED" });
      }

      const callerDoc = await fetchCallerFirestoreUserDoc(caller.idToken, caller.uid);
      const isRootAdmin = caller.email === "richielwondo434@gmail.com";
      if (callerDoc && callerDoc.role === "employee") {
        return res.status(403).json({ error: "EXECUTIVE PERMISSION REQUIRED" });
      }
      if (!callerDoc && !isRootAdmin) {
        return res.status(403).json({ error: "EXECUTIVE PROFILE NOT FOUND IN CLOUD YET. PLEASE TRY AGAIN." });
      }

      const email = String(req.body?.email || "").trim().toLowerCase();
      const displayName = String(req.body?.displayName || "").trim().slice(0, 100);
      const role = req.body?.role === "executive" ? "executive" : "employee";
      const assignedStoreIds = Array.isArray(req.body?.assignedStoreIds)
        ? req.body.assignedStoreIds.filter((s: any) => typeof s === "string" && s.length > 0).slice(0, 100)
        : [];
      const canViewFinancialBreakdown = req.body?.canViewFinancialBreakdown === false ? 0 : 1;
      const canUploadLogo = role === "executive" ? 1 : 0;
      const tempPassword = typeof req.body?.tempPassword === "string" ? req.body.tempPassword.trim() : "";

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 100) {
        return res.status(400).json({ error: "VALID STAFF EMAIL REQUIRED" });
      }
      if (!displayName) {
        return res.status(400).json({ error: "STAFF DISPLAY NAME REQUIRED" });
      }
      if (tempPassword && (tempPassword.length < 6 || tempPassword.length > 128)) {
        return res.status(400).json({ error: "STAFF PASSWORD MUST BE 6 TO 128 CHARACTERS" });
      }

      const ownerUid =
        typeof callerDoc?.ownerId === "string" && callerDoc.ownerId
          ? callerDoc.ownerId
          : caller.uid;
      const existing = secDb
        .prepare("SELECT owner_uid, password_hash, assigned_password_enc FROM staff_invites WHERE email = ?")
        .get(email) as { owner_uid: string; password_hash: string; assigned_password_enc?: string } | undefined;

      if (existing && existing.owner_uid !== ownerUid) {
        return res.status(403).json({ error: "STAFF INVITE BELONGS TO ANOTHER ACCOUNT" });
      }

      const now = new Date().toISOString();
      let resolvedAssignedPassword = "";
      if (tempPassword) {
        const pwHash = hashSecret(tempPassword);
        const encPassword = encryptSecret(tempPassword);
        resolvedAssignedPassword = tempPassword;
        secDb
          .prepare(
            `INSERT INTO staff_invites (email, owner_uid, display_name, role, assigned_store_ids, can_view_financial_breakdown, can_upload_logo, password_hash, assigned_password_enc, consumed, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
             ON CONFLICT(email) DO UPDATE SET
               display_name = excluded.display_name,
               role = excluded.role,
               assigned_store_ids = excluded.assigned_store_ids,
               can_view_financial_breakdown = excluded.can_view_financial_breakdown,
               can_upload_logo = excluded.can_upload_logo,
               password_hash = excluded.password_hash,
               assigned_password_enc = excluded.assigned_password_enc,
               consumed = 0,
               updated_at = excluded.updated_at`
          )
          .run(email, ownerUid, displayName, role, JSON.stringify(assignedStoreIds), canViewFinancialBreakdown, canUploadLogo, pwHash, encPassword, now, now);
      } else if (existing) {
        resolvedAssignedPassword = existing.assigned_password_enc ? decryptSecret(existing.assigned_password_enc) : "";
        secDb
          .prepare(
            `UPDATE staff_invites
             SET display_name = ?, role = ?, assigned_store_ids = ?, can_view_financial_breakdown = ?, can_upload_logo = ?, updated_at = ?
             WHERE email = ? AND owner_uid = ?`
          )
          .run(displayName, role, JSON.stringify(assignedStoreIds), canViewFinancialBreakdown, canUploadLogo, now, email, ownerUid);
      } else {
        secDb
          .prepare(
            `INSERT INTO staff_invites (email, owner_uid, display_name, role, assigned_store_ids, can_view_financial_breakdown, can_upload_logo, password_hash, assigned_password_enc, consumed, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, '', '', 0, ?, ?)`
          )
          .run(email, ownerUid, displayName, role, JSON.stringify(assignedStoreIds), canViewFinancialBreakdown, canUploadLogo, now, now);
      }

      return res.json({
        ok: true,
        email,
        hasTempPassword: Boolean(tempPassword || existing?.password_hash),
        assignedPassword: resolvedAssignedPassword
      });
    } catch (error) {
      console.error("Staff Invite Error:", error);
      res.status(500).json({ error: "FAILED TO SAVE STAFF INVITE" });
    }
  });

  app.get("/api/staff/passwords", async (req, res) => {
    try {
      const caller = await verifyFirebaseBearerToken(req.headers.authorization);
      if (!caller) {
        return res.status(401).json({ error: "AUTHENTICATION REQUIRED" });
      }
      const callerDoc = await fetchCallerFirestoreUserDoc(caller.idToken, caller.uid);
      const isRootAdmin = caller.email === "richielwondo434@gmail.com";
      if (callerDoc && callerDoc.role === "employee") {
        return res.status(403).json({ error: "EXECUTIVE PERMISSION REQUIRED" });
      }
      if (!callerDoc && !isRootAdmin) {
        return res.status(403).json({ error: "EXECUTIVE PERMISSION REQUIRED" });
      }

      const ownerUid =
        typeof callerDoc?.ownerId === "string" && callerDoc.ownerId
          ? callerDoc.ownerId
          : caller.uid;

      const rows = secDb
        .prepare("SELECT email, assigned_password_enc FROM staff_invites WHERE owner_uid = ? AND assigned_password_enc != ''")
        .all(ownerUid) as Array<{ email: string; assigned_password_enc: string }>;

      const passwords: Record<string, string> = {};
      for (const row of rows) {
        const plain = decryptSecret(row.assigned_password_enc);
        if (plain) {
          passwords[row.email.toLowerCase()] = plain;
        }
      }
      return res.json({ passwords });
    } catch (error) {
      console.error("Load Staff Passwords Error:", error);
      res.status(500).json({ error: "FAILED TO LOAD STAFF PASSWORDS" });
    }
  });

  app.post("/api/staff/invite/clear", async (req, res) => {
    try {
      const caller = await verifyFirebaseBearerToken(req.headers.authorization);
      if (!caller) {
        return res.status(401).json({ error: "AUTHENTICATION REQUIRED" });
      }
      const callerDoc = await fetchCallerFirestoreUserDoc(caller.idToken, caller.uid);
      const isRootAdmin = caller.email === "richielwondo434@gmail.com";
      if (callerDoc && callerDoc.role === "employee") {
        return res.status(403).json({ error: "EXECUTIVE PERMISSION REQUIRED" });
      }
      if (!callerDoc && !isRootAdmin) {
        return res.status(403).json({ error: "EXECUTIVE PERMISSION REQUIRED" });
      }
      const email = String(req.body?.email || "").trim().toLowerCase();
      if (!email) return res.status(400).json({ error: "EMAIL REQUIRED" });

      const ownerUid =
        typeof callerDoc?.ownerId === "string" && callerDoc.ownerId
          ? callerDoc.ownerId
          : caller.uid;
      secDb.prepare("DELETE FROM staff_invites WHERE email = ? AND owner_uid = ?").run(email, ownerUid);
      return res.json({ ok: true });
    } catch (error) {
      console.error("Clear Staff Invite Error:", error);
      res.status(500).json({ error: "FAILED TO CLEAR STAFF INVITE" });
    }
  });

  app.post("/api/auth/verify-staff-invite", authLimiter, (req, res) => {
    try {
      const email = String(req.body?.email || "").trim().toLowerCase();
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      if (!email || !password) {
        return res.status(400).json({ valid: false, error: "EMAIL AND PASSWORD REQUIRED" });
      }

      const invite = secDb
        .prepare("SELECT email, owner_uid, display_name, role, assigned_store_ids, can_view_financial_breakdown, can_upload_logo, password_hash FROM staff_invites WHERE email = ?")
        .get(email) as
        | {
            email: string;
            owner_uid: string;
            display_name: string;
            role: string;
            assigned_store_ids: string;
            can_view_financial_breakdown: number;
            can_upload_logo: number;
            password_hash: string;
          }
        | undefined;

      if (!invite) {
        return res.status(401).json({ valid: false, error: "INVALID INVITE CREDENTIALS" });
      }
      if (!invite.password_hash) {
        return res.status(401).json({
          valid: false,
          noTempPassword: true,
          error: "NO TEMPORARY PASSWORD SET FOR THIS INVITE. USE CREATE ACCOUNT OR GOOGLE SIGN-IN.",
        });
      }
      if (!verifySecretHash(password, invite.password_hash)) {
        return res.status(401).json({ valid: false, error: "INVALID INVITE CREDENTIALS" });
      }

      let assignedStoreIds: string[] = [];
      try {
        const parsed = JSON.parse(invite.assigned_store_ids);
        if (Array.isArray(parsed)) assignedStoreIds = parsed;
      } catch {
        assignedStoreIds = [];
      }

      return res.json({
        valid: true,
        email: invite.email,
        ownerId: invite.owner_uid,
        displayName: invite.display_name,
        role: invite.role,
        assignedStoreIds,
        canViewFinancialBreakdown: invite.can_view_financial_breakdown !== 0,
        canUploadLogo: invite.role === "executive",
      });
    } catch (error) {
      console.error("Verify Staff Invite Error:", error);
      res.status(500).json({ valid: false, error: "INVITE VERIFICATION FAILED" });
    }
  });

  app.post("/api/staff/consume-invite", async (req, res) => {
    try {
      const caller = await verifyFirebaseBearerToken(req.headers.authorization);
      if (!caller || !caller.email) {
        return res.status(401).json({ error: "AUTHENTICATION REQUIRED" });
      }
      const peekOnly = Boolean(req.body?.peekOnly);
      const invite = secDb
        .prepare("SELECT owner_uid, display_name, role, assigned_store_ids, can_view_financial_breakdown, can_upload_logo FROM staff_invites WHERE email = ? AND consumed = 0")
        .get(caller.email) as
        | {
            owner_uid: string;
            display_name: string;
            role: string;
            assigned_store_ids: string;
            can_view_financial_breakdown: number;
            can_upload_logo: number;
          }
        | undefined;

      if (!invite) {
        return res.json({ found: false });
      }

      if (!peekOnly) {
        secDb.prepare("UPDATE staff_invites SET consumed = 1, updated_at = ? WHERE email = ?").run(new Date().toISOString(), caller.email);
      }
      let assignedStoreIds: string[] = [];
      try {
        const parsed = JSON.parse(invite.assigned_store_ids);
        if (Array.isArray(parsed)) assignedStoreIds = parsed;
      } catch {
        assignedStoreIds = [];
      }

      return res.json({
        found: true,
        ownerId: invite.owner_uid,
        displayName: invite.display_name,
        role: invite.role,
        assignedStoreIds,
        canViewFinancialBreakdown: invite.can_view_financial_breakdown !== 0,
        canUploadLogo: invite.role === "executive",
      });
    } catch (error) {
      console.error("Consume Invite Error:", error);
      res.status(500).json({ error: "FAILED TO CONSUME INVITE" });
    }
  });

  // 5. Server-side Username Registry & Lookup
  app.post("/api/auth/register-username", async (req, res) => {
    try {
      const caller = await verifyFirebaseBearerToken(req.headers.authorization);
      if (!caller || !caller.email) {
        return res.status(401).json({ error: "AUTHENTICATION REQUIRED" });
      }
      const rawUsername = String(req.body?.username || "").trim().toLowerCase();
      const displayName = String(req.body?.displayName || rawUsername).trim().slice(0, 100);
      if (!rawUsername || rawUsername.length < 2 || rawUsername.length > 64 || rawUsername.includes("@") || /[\r\n\t]/.test(rawUsername)) {
        return res.status(400).json({ error: "VALID USERNAME REQUIRED (2-64 CHARS, NO @)" });
      }

      const existing = secDb
        .prepare("SELECT uid FROM usernames WHERE username = ?")
        .get(rawUsername) as { uid: string } | undefined;

      if (existing && existing.uid !== caller.uid) {
        return res.status(409).json({ error: "USERNAME ALREADY TAKEN" });
      }

      const now = new Date().toISOString();
      secDb
        .prepare(
          `INSERT INTO usernames (username, uid, email, display_name, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(username) DO UPDATE SET email = excluded.email, display_name = excluded.display_name, updated_at = excluded.updated_at`
        )
        .run(rawUsername, caller.uid, caller.email, displayName, now);

      return res.json({ ok: true, username: rawUsername });
    } catch (error) {
      console.error("Register Username Error:", error);
      res.status(500).json({ error: "FAILED TO REGISTER USERNAME" });
    }
  });

  app.post("/api/auth/resolve-username", authLimiter, (req, res) => {
    try {
      const username = String(req.body?.username || "").trim().toLowerCase();
      if (!username || username.length > 64) {
        return res.status(400).json({ found: false, error: "USERNAME REQUIRED" });
      }

      const row = secDb
        .prepare("SELECT email FROM usernames WHERE username = ?")
        .get(username) as { email: string } | undefined;

      if (!row?.email) {
        return res.status(404).json({ found: false, error: "USERNAME NOT FOUND" });
      }
      return res.json({ found: true, email: row.email });
    } catch (error) {
      console.error("Resolve Username Error:", error);
      res.status(500).json({ found: false, error: "USERNAME LOOKUP FAILED" });
    }
  });

  // 6. Server-side Subscription Pricing & Trial Eligibility Verification
  app.get("/api/subscription/status", async (req, res) => {
    try {
      const caller = await verifyFirebaseBearerToken(req.headers.authorization);
      if (!caller) {
        return res.status(401).json({ error: "AUTHENTICATION REQUIRED" });
      }
      const sub = secDb
        .prepare("SELECT plan, billing_cycle, amount_ugx, is_trial, has_subscribed, receipt_id, activated_at FROM subscriptions WHERE uid = ?")
        .get(caller.uid) as
        | {
            plan: string;
            billing_cycle: number;
            amount_ugx: number;
            is_trial: number;
            has_subscribed: number;
            receipt_id: string;
            activated_at: string;
          }
        | undefined;

      return res.json({
        plan: sub?.plan || "Free",
        billingCycle: sub?.billing_cycle || 1,
        amountUgx: sub?.amount_ugx || 0,
        isTrial: Boolean(sub?.is_trial),
        hasSubscribed: Boolean(sub?.has_subscribed),
        receiptId: sub?.receipt_id || null,
        activatedAt: sub?.activated_at || null,
      });
    } catch (error) {
      console.error("Subscription Status Error:", error);
      res.status(500).json({ error: "FAILED TO LOAD SUBSCRIPTION STATUS" });
    }
  });

  app.post("/api/subscription/activate", async (req, res) => {
    try {
      const caller = await verifyFirebaseBearerToken(req.headers.authorization);
      if (!caller) {
        return res.status(401).json({ error: "AUTHENTICATION REQUIRED" });
      }

      const callerDoc = await fetchCallerFirestoreUserDoc(caller.idToken, caller.uid);
      if (callerDoc && callerDoc.role && callerDoc.role !== "executive") {
        return res.status(403).json({ error: "ONLY ACCOUNT EXECUTIVES CAN CHANGE SUBSCRIPTION PLANS" });
      }

      const plan = req.body?.plan === "Basic" || req.body?.plan === "Pro" ? (req.body.plan as "Basic" | "Pro") : null;
      const cycleNum = Number(req.body?.billingCycle);
      const billingCycle = cycleNum === 1 || cycleNum === 3 || cycleNum === 6 || cycleNum === 12 ? (cycleNum as 1 | 3 | 6 | 12) : null;

      if (!plan || !billingCycle) {
        return res.status(400).json({ error: "VALID PLAN (Basic/Pro) AND BILLING CYCLE (1/3/6/12) REQUIRED" });
      }

      const existingSub = secDb
        .prepare("SELECT plan, has_subscribed FROM subscriptions WHERE uid = ?")
        .get(caller.uid) as { plan: string; has_subscribed: number } | undefined;

      const hasPreviouslySubscribed = Boolean(existingSub?.has_subscribed) || Boolean(callerDoc?.hasSubscribed);
      const currentPlan = existingSub?.plan || callerDoc?.plan || "Free";
      const isTrial = !hasPreviouslySubscribed && currentPlan === "Free" && billingCycle === 1;
      const amountUgx = isTrial ? 0 : PLAN_PRICES_UGX[plan][billingCycle];
      const receiptId = `SUB-${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
      const activatedAt = new Date().toISOString();

      secDb
        .prepare(
          `INSERT INTO subscriptions (uid, plan, billing_cycle, amount_ugx, is_trial, has_subscribed, receipt_id, activated_at)
           VALUES (?, ?, ?, ?, ?, 1, ?, ?)
           ON CONFLICT(uid) DO UPDATE SET
             plan = excluded.plan,
             billing_cycle = excluded.billing_cycle,
             amount_ugx = excluded.amount_ugx,
             is_trial = excluded.is_trial,
             has_subscribed = 1,
             receipt_id = excluded.receipt_id,
             activated_at = excluded.activated_at`
        )
        .run(caller.uid, plan, billingCycle, amountUgx, isTrial ? 1 : 0, receiptId, activatedAt);

      return res.json({
        ok: true,
        plan,
        billingCycle,
        amountUgx,
        isTrial,
        hasSubscribed: true,
        receiptId,
        activatedAt,
      });
    } catch (error) {
      console.error("Subscription Activation Error:", error);
      res.status(500).json({ error: "SUBSCRIPTION ACTIVATION FAILED" });
    }
  });

  // 7. Server-side Gemini AI Stock Insights
  app.post("/api/gemini/stock-insights", aiLimiter, async (req, res) => {
    try {
      const caller = await verifyFirebaseBearerToken(req.headers.authorization);
      if (!caller) {
        return res.status(401).json({ error: "Please sign in to generate AI stock insights." });
      }

      const rawProducts = req.body?.lowStockProducts;
      if (!Array.isArray(rawProducts) || rawProducts.length === 0) {
        return res.status(400).json({ error: "Inventory healthy. No critical low stock detected." });
      }
      if (rawProducts.length > 100) {
        return res.status(400).json({ error: "Too many items provided for a single scan (max 100)." });
      }

      const sanitizedProducts = rawProducts
        .slice(0, 100)
        .map((item: any) => {
          const name = String(item?.name ?? "").replace(/[\r\n\t]+/g, " ").trim().slice(0, 100);
          const unit = String(item?.unit ?? "pcs").replace(/[\r\n\t]+/g, " ").trim().slice(0, 20) || "pcs";
          const category = String(item?.category ?? "General").replace(/[\r\n\t]+/g, " ").trim().slice(0, 50) || "General";
          const stockQuantity = Number(item?.stockQuantity);
          const lowStockThreshold = Number(item?.lowStockThreshold ?? 5);
          if (!name || !Number.isFinite(stockQuantity) || !Number.isFinite(lowStockThreshold)) {
            return null;
          }
          return `- ${name}: ${stockQuantity} ${unit} remaining (Threshold: ${lowStockThreshold}). Category: ${category}`;
        })
        .filter((line: string | null): line is string => Boolean(line));

      if (sanitizedProducts.length === 0) {
        return res.status(400).json({ error: "Valid low-stock product data is required." });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: "Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.",
        });
      }

      const productSummary = sanitizedProducts.join("\n");
      const prompt = `You are "Rowina AI", a strategic retail analyst. Analyze the following low stock inventory for a business:
${productSummary}

Provide a concise, strategic advice (max 60 words) on which items to prioritize restock for today based on typical retail importance and the current levels. Sound professional, helpful, and slightly technical. Use a "Strategic Command" tone.`;

      let lastErr: unknown = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const result = await ai.models.generateContent({
            model: "gemini-4-hydrogen",
            contents: prompt,
          });
          return res.json({
            text: result.text || "Strategic data stream interrupted. Please retry signal.",
          });
        } catch (err: any) {
          lastErr = err;
          const status = Number(err?.status || err?.code || 0);
          if (status >= 400 && status < 500 && status !== 429) {
            break;
          }
          if (attempt === 0) {
            await new Promise((resolve) => setTimeout(resolve, 600));
          }
        }
      }

      const errStatus = Number((lastErr as any)?.status || 500);
      const errMessage = String((lastErr as any)?.message || "AI Neural Link failed.");
      if (errStatus === 403 || errMessage.includes("API_KEY_INVALID") || errMessage.includes("PERMISSION_DENIED")) {
        return res.status(errStatus === 403 ? 403 : 400).json({
          error: "Gemini API key is invalid or unauthorized. Please check GEMINI_API_KEY in Settings > Secrets.",
        });
      }
      if (errStatus === 429 || errMessage.includes("RESOURCE_EXHAUSTED")) {
        return res.status(429).json({
          error: "Gemini API quota exceeded. Please try again shortly or upgrade your key in Settings > Secrets.",
        });
      }
      return res.status(errStatus >= 400 && errStatus < 600 ? errStatus : 500).json({
        error: errMessage,
      });
    } catch (error) {
      console.error("AI Stock Insights Error:", error);
      res.status(500).json({ error: "AI Neural Link failed. Please try again." });
    }
  });

  // 8. In-App Confirmed WhatsApp / SMS Messaging Dispatch (Never opens external apps)
  app.post("/api/messages/send", messageLimiter, async (req, res) => {
    try {
      const caller = await verifyFirebaseBearerToken(req.headers.authorization);
      if (!caller) {
        return res.status(401).json({ error: "Please sign in to send customer messages." });
      }

      const channel = req.body?.channel === "whatsapp" || req.body?.channel === "sms" ? req.body.channel : null;
      const recipient = typeof req.body?.recipient === "string" ? req.body.recipient.trim() : "";
      const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
      const mode = typeof req.body?.mode === "string" ? req.body.mode.slice(0, 40) : "receipt";

      if (!channel) {
        return res.status(400).json({ error: "Messaging channel must be 'whatsapp' or 'sms'." });
      }
      if (!/^\+[1-9]\d{6,14}$/.test(recipient)) {
        return res.status(400).json({ error: "Enter a valid international phone number (e.g. +256772123456)." });
      }
      if (!message || message.length > 4096) {
        return res.status(400).json({ error: "Message text must be between 1 and 4096 characters." });
      }

      const sentAt = new Date().toISOString();
      const logId = `MSG-${crypto.randomBytes(5).toString("hex").toUpperCase()}`;

      // Optional live WhatsApp Cloud API dispatch
      const waToken = (process.env.WHATSAPP_ACCESS_TOKEN || "").trim();
      const waPhoneId = (process.env.WHATSAPP_PHONE_NUMBER_ID || "").trim();
      if (channel === "whatsapp" && waToken && waPhoneId) {
        const waResp = await fetch(
          `https://graph.facebook.com/v20.0/${encodeURIComponent(waPhoneId)}/messages`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${waToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              to: recipient.replace(/^\+/, ""),
              type: "text",
              text: { body: message },
            }),
          }
        );
        const waJson = (await waResp.json().catch(() => ({}))) as any;
        if (!waResp.ok) {
          const errDetail = waJson?.error?.message || "WhatsApp gateway rejected the message.";
          return res.status(502).json({ error: errDetail });
        }
        const externalId = waJson?.messages?.[0]?.id || null;
        secDb
          .prepare(
            `INSERT INTO message_logs (id, sender_uid, channel, recipient, mode, provider, dispatched, external_id, created_at)
             VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`
          )
          .run(logId, caller.uid, channel, recipient, mode, "whatsapp_cloud", externalId, sentAt);

        return res.json({
          confirmed: true,
          dispatched: true,
          provider: "whatsapp_cloud",
          channel,
          recipient,
          sentAt,
          logId,
          externalId,
        });
      }

      // Optional live Twilio SMS / WhatsApp dispatch
      const twilioSid = (process.env.TWILIO_ACCOUNT_SID || "").trim();
      const twilioToken = (process.env.TWILIO_AUTH_TOKEN || "").trim();
      const twilioFrom =
        channel === "whatsapp"
          ? (process.env.TWILIO_WHATSAPP_FROM || "").trim()
          : (process.env.TWILIO_SMS_FROM || "").trim();

      if (twilioSid && twilioToken && twilioFrom) {
        const params = new URLSearchParams();
        params.set("To", channel === "whatsapp" ? `whatsapp:${recipient}` : recipient);
        params.set(
          "From",
          channel === "whatsapp" && !twilioFrom.startsWith("whatsapp:") ? `whatsapp:${twilioFrom}` : twilioFrom
        );
        params.set("Body", message);

        const authB64 = Buffer.from(`${twilioSid}:${twilioToken}`).toString("base64");
        const twResp = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`,
          {
            method: "POST",
            headers: {
              Authorization: `Basic ${authB64}`,
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: params.toString(),
          }
        );
        const twJson = (await twResp.json().catch(() => ({}))) as any;
        if (!twResp.ok) {
          return res.status(502).json({ error: twJson?.message || "SMS/WhatsApp carrier rejected the message." });
        }
        const externalId = twJson?.sid || null;
        secDb
          .prepare(
            `INSERT INTO message_logs (id, sender_uid, channel, recipient, mode, provider, dispatched, external_id, created_at)
             VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`
          )
          .run(logId, caller.uid, channel, recipient, mode, "twilio", externalId, sentAt);

        return res.json({
          confirmed: true,
          dispatched: true,
          provider: "twilio",
          channel,
          recipient,
          sentAt,
          logId,
          externalId,
        });
      }

      // In-app confirmed dispatch record (never launches external WhatsApp/SMS app)
      secDb
        .prepare(
          `INSERT INTO message_logs (id, sender_uid, channel, recipient, mode, provider, dispatched, external_id, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 0, NULL, ?)`
        )
        .run(logId, caller.uid, channel, recipient, mode, "in_app_confirmed", sentAt);

      return res.json({
        confirmed: true,
        dispatched: false,
        provider: "in_app_confirmed",
        channel,
        recipient,
        sentAt,
        logId,
      });
    } catch (error) {
      console.error("Message Send Error:", error);
      res.status(500).json({ error: "Failed to confirm message send." });
    }
  });

  // Vite Middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

startServer();
