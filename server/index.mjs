import express from "express";
import cors from "cors";
import multer from "multer";
import XLSX from "xlsx";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { promises as fs } from "fs";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const app = express();
const upload = multer({ storage: multer.memoryStorage() });
const PORT = process.env.PORT || 4000;
const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/vote_matrix";
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || "";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, "..", "data");
const FALLBACK_DB_FILE = path.join(DATA_DIR, "elections.json");
let storageMode = "mongo";

app.use(cors());
app.use(express.json());

const candidateSchema = new mongoose.Schema(
  {
    name: { type: String, default: "" },
    party: { type: String, default: "" },
    voteShare: { type: Number, default: 0 },
  },
  { _id: false },
);

const electionRecordSchema = new mongoose.Schema(
  {
    constituency: { type: String, required: true, index: true },
    zone: { type: String, default: "North" },
    confidence: { type: String, default: "Lean" },
    winnerParty: { type: String, default: "" },
    summary: { type: String, default: "" },
    candidates: { type: [candidateSchema], default: [] },
  },
  { timestamps: true },
);

const ElectionRecord = mongoose.model("ElectionRecord", electionRecordSchema);

const ensureFallbackFile = async () => {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(FALLBACK_DB_FILE);
  } catch {
    await fs.writeFile(FALLBACK_DB_FILE, "[]", "utf8");
  }
};

const readFallbackRecords = async () => {
  await ensureFallbackFile();
  const content = await fs.readFile(FALLBACK_DB_FILE, "utf8");
  const parsed = JSON.parse(content);
  return Array.isArray(parsed) ? parsed : [];
};

const writeFallbackRecords = async (records) => {
  await ensureFallbackFile();
  await fs.writeFile(FALLBACK_DB_FILE, JSON.stringify(records, null, 2), "utf8");
};

const keyByPattern = (row, patterns) => {
  const keys = Object.keys(row);
  const key = keys.find((item) =>
    patterns.some((pattern) => item.toLowerCase().includes(pattern)),
  );
  return key ? row[key] : "";
};

const parseNumeric = (value, fallback = 0) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

const parseCandidates = (row) => {
  const keys = Object.keys(row);
  const indexSet = new Set();

  keys.forEach((key) => {
    const match = key.match(/candidate\s*(\d+)/i);
    if (match?.[1]) indexSet.add(match[1]);
  });

  const parsed = [];
  indexSet.forEach((idx) => {
    const name = String(
      keyByPattern(row, [`candidate${idx}_name`, `candidate${idx} name`]),
    ).trim();
    const party = String(
      keyByPattern(row, [`candidate${idx}_party`, `candidate${idx} party`]),
    ).trim();
    const voteShare = parseNumeric(
      keyByPattern(row, [
        `candidate${idx}_vote_share`,
        `candidate${idx} vote share`,
        `candidate${idx}_votes`,
      ]),
    );

    if (name) {
      parsed.push({ name, party, voteShare });
    }
  });

  return parsed;
};

const normalizeRow = (row) => {
  const constituency = String(
    keyByPattern(row, ["constituency", "seat", "segment", "district"]),
  ).trim();
  if (!constituency) return null;

  const zone =
    String(keyByPattern(row, ["zone", "region", "belt"])).trim() || "North";
  const confidence =
    String(keyByPattern(row, ["confidence", "bucket", "status"])).trim() ||
    "Lean";
  const winnerParty =
    String(keyByPattern(row, ["winner_party", "winner", "party"])).trim() ||
    "DMK+";
  const summary =
    String(keyByPattern(row, ["summary", "note", "analysis", "comment"])).trim() ||
    "Predicted from uploaded dataset.";
  const candidates = parseCandidates(row);

  if (!candidates.length) {
    candidates.push({
      name: String(keyByPattern(row, ["candidate", "leader"])).trim() || "TBD",
      party: winnerParty,
      voteShare: parseNumeric(keyByPattern(row, ["vote_share", "votes"]), 42),
    });
  }

  return { constituency, zone, confidence, winnerParty, summary, candidates };
};

const adminOnly = (req, res, next) => {
  const token = req.header("x-admin-token");
  if (!ADMIN_TOKEN || token !== ADMIN_TOKEN) {
    return res.status(403).json({ message: "Forbidden: admin only." });
  }
  next();
};

app.get("/api/elections", async (_req, res) => {
  try {
    if (storageMode === "mongo") {
      const records = await ElectionRecord.find().sort({ constituency: 1 }).lean();
      return res.json(records);
    }
    const records = await readFallbackRecords();
    return res.json(records);
  } catch {
    return res.status(500).json({ message: "Failed to load election records." });
  }
});

app.get("/api/health", (_req, res) => {
  return res.json({ ok: true, storageMode });
});

app.post("/api/admin/upload", adminOnly, upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "File is required." });
    }

    const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return res.status(400).json({ message: "No worksheet found in file." });
    }

    const sheet = workbook.Sheets[firstSheetName];
    const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
    const normalized = rows.map(normalizeRow).filter(Boolean);

    if (!normalized.length) {
      return res.status(400).json({ message: "No valid rows found in file." });
    }

    if (storageMode === "mongo") {
      await ElectionRecord.deleteMany({});
      await ElectionRecord.insertMany(normalized);
    } else {
      await writeFallbackRecords(normalized);
    }

    return res.json({
      message: `Upload complete. Stored ${normalized.length} records.`,
    });
  } catch {
    return res.status(500).json({ message: "Upload failed." });
  }
});

const bootstrap = async () => {
  try {
    await mongoose.connect(MONGODB_URI);
    storageMode = "mongo";
    console.log("Connected to MongoDB.");
  } catch (error) {
    storageMode = "file";
    await ensureFallbackFile();
    console.warn(
      "MongoDB unavailable. Using file fallback at data/elections.json.",
      error?.message ?? "",
    );
  }
  app.listen(PORT, () => {
    console.log(`API running on http://localhost:${PORT} (storage: ${storageMode})`);
  });
};

bootstrap().catch((error) => {
  console.error("Failed to start server", error);
  process.exit(1);
});
