import express from "express";
import { createServer as createViteServer } from "vite";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { authenticator } = require("otplib");
import QRCode from "qrcode";
import crypto from "crypto";
import rateLimit from "express-rate-limit";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read public Firebase web config for token verification
let firebaseWebApiKey = "";
try {
  const fbConfigRaw = fs.readFileSync(path.join(__dirname, "firebase-applet-config.json"), "utf8");
  const fbConfig = JSON.parse(fbConfigRaw);
  firebaseWebApiKey = typeof fbConfig?.apiKey === "string" ? fbConfig.apiKey : "";
} catch (err) {
  console.warn("Could not read firebase-applet-config.json:", err);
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

async function verifyFirebaseBearerToken(authHeader: string | undefined): Promise<{ uid: string; email?: string } | null> {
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
    return { uid: matchedUser.localId, email: matchedUser.email };
  } catch {
    return null;
  }
}

// Security Configurations
const ENCRYPTION_KEY = process.env.OTP_ENCRYPTION_KEY || "fallback_32_byte_key_for_demo_!!!!"; // Must be 32 bytes
const IV_LENGTH = 16;

/**
 * Encrypts a secret key before storage
 */
function encrypt(text: string) {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv("aes-256-cbc", Buffer.from(ENCRYPTION_KEY), iv);
  let encrypted = cipher.update(text);
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  return iv.toString("hex") + ":" + encrypted.toString("hex");
}

/**
 * Decrypts a secret key for verification
 */
function decrypt(text: string) {
  if (!text || typeof text !== 'string' || !text.includes(":")) return "";
  try {
    const textParts = text.split(":");
    const ivHex = textParts.shift();
    const encryptedHex = textParts.join(":");
    
    if (!ivHex || !encryptedHex) return "";
    
    const iv = Buffer.from(ivHex, "hex");
    const encryptedText = Buffer.from(encryptedHex, "hex");
    const decipher = crypto.createDecipheriv("aes-256-cbc", Buffer.from(ENCRYPTION_KEY), iv);
    let decrypted = decipher.update(encryptedText);
    decrypted = Buffer.concat([decrypted, decipher.final()]);
    return decrypted.toString();
  } catch (err) {
    console.error("Decryption Error:", err);
    return "";
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "256kb" }));

  // Rate Limiting: 10 attempts per 15 minutes for OTP verification
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: { error: "TOO MANY ATTEMPTS. PLEASE TRY AGAIN LATER." },
    standardHeaders: true,
    legacyHeaders: false,
  });

  // Rate Limiting: 30 requests per 15 minutes for AI insights
  const aiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: { error: "TOO MANY AI REQUESTS. PLEASE TRY AGAIN SHORTLY." },
    standardHeaders: true,
    legacyHeaders: false,
  });

  // API Routes
  
  // 1. Generate TOTP Secret & QR Code
  app.post("/api/otp/generate", async (req, res) => {
    try {
      const { email } = req.body;
      if (!email) return res.status(400).json({ error: "EMAIL REQUIRED" });

      const secret = authenticator.generateSecret();
      const otpauth = authenticator.keyuri(email, "Rowina Finance", secret);
      const qrCodeUrl = await QRCode.toDataURL(otpauth);
      
      // We return the encrypted secret to the client to store in their profile
      // In a pure backend-auth system, we would store this directly in the DB
      const encryptedSecret = encrypt(secret);

      res.json({ 
        qrCodeUrl, 
        encryptedSecret,
        message: "SCAN QR CODE WITH GOOGLE AUTHENTICATOR" 
      });
    } catch (error) {
      console.error("OTP Generate Error:", error);
      res.status(500).json({ error: "INTERNAL SERVER ERROR" });
    }
  });

  // 2. Verify OTP (Setup or Login)
  app.post("/api/otp/verify", authLimiter, async (req, res) => {
    try {
      const { token, encryptedSecret } = req.body;
      if (!token || !encryptedSecret) return res.status(400).json({ error: "TOKEN AND SECRET REQUIRED" });

      const secret = decrypt(encryptedSecret);
      const isValid = authenticator.check(token, secret);

      if (isValid) {
        res.json({ success: true, message: "OTP VERIFIED SUCCESSFULLY" });
      } else {
        console.warn(`Suspicious login attempt: Invalid OTP token for secret.`);
        res.status(401).json({ success: false, error: "INVALID OTP CODE" });
      }
    } catch (error) {
      console.error("OTP Verify Error:", error);
      res.status(500).json({ error: "INTERNAL SERVER ERROR" });
    }
  });

  // 3. Server-side Gemini AI Stock Insights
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
