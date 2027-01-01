"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const root = __dirname;
const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(root, "data");
const electionFile = path.join(dataDir, "election.json");
const chatFile = path.join(dataDir, "chat.json");
const sessions = new Map();

fs.mkdirSync(dataDir, { recursive: true });

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

function writeJson(file, value) {
  const temporary = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(value, null, 2), "utf8");
  fs.renameSync(temporary, file);
}

let election = readJson(electionFile, null);
let chat = readJson(chatFile, []);
if (!election) {
  const defaultNames = [
    "President", "Vice President", "Secretary General", "Assistant Secretary General",
    "Director of Information", "Assistant Director of Information",
    "Director of Welfare", "Assistant Director of Welfare",
    "Director of Socials", "Assistant Director of Socials",
    "Treasurer", "Director of Sports", "Assistant Director of Sports",
    "Director of Academics", "Assistant Director of Academics",
    "Financial Secretary", "Assistant Financial Secretary",
    "Chief Librarian", "Assistant Chief Librarian"
  ];
  election = {
    positions: defaultNames.map(name => ({ id: crypto.randomUUID(), name })),
    candidates: [], eligibleMatricNumbers: [], qualifiedStudents: [], disqualifiedStudents: [],
    ballots: [], voters: [], electionOpen: false, electionDurationHours: 2, electionEndsAt: "",
    brandingImage: "", adminPasswordHash: "", adminSalt: ""
  };
  writeJson(electionFile, election);
}
if (!Number.isFinite(election.electionDurationHours)) election.electionDurationHours = 2;
if (typeof election.electionEndsAt !== "string") election.electionEndsAt = "";
if (election.electionOpen && !election.electionEndsAt) {
  election.electionEndsAt = new Date(Date.now() + election.electionDurationHours * 60 * 60 * 1000).toISOString();
  writeJson(electionFile, election);
}

function closeElectionIfExpired() {
  const endTime = Date.parse(election.electionEndsAt || "");
  if (election.electionOpen && Number.isFinite(endTime) && endTime <= Date.now()) {
    election.electionOpen = false;
    election.electionEndsAt = "";
    writeJson(electionFile, election);
  }
}

function hashPassword(password, salt) {
  const useSalt = salt || crypto.randomBytes(16).toString("hex");
  const digest = crypto.pbkdf2Sync(password, useSalt, 120000, 32, "sha256").toString("hex");
  return { salt: useSalt, hash: digest };
}

function send(res, status, value, extraHeaders = {}) {
  const body = JSON.stringify(value);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extraHeaders });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > 30 * 1024 * 1024) {
        reject(new Error("Request body is too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try { resolve(body ? JSON.parse(body) : {}); } catch { reject(new Error("Invalid JSON")); }
    });
  });
}

function authorized(req) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  return Boolean(token && sessions.get(token)?.role === "admin");
}

function studentSession(req) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const session = token && sessions.get(token);
  return session?.role === "student" ? session : null;
}

function publicElection() {
  const voteCounts = {};
  for (const ballot of election.ballots) voteCounts[ballot.candidateId] = (voteCounts[ballot.candidateId] || 0) + 1;
  return {
    positions: election.positions,
    candidates: election.candidates,
    qualifiedStudents: election.qualifiedStudents || [],
    disqualifiedStudents: election.disqualifiedStudents || [],
    electionOpen: election.electionOpen,
    electionDurationHours: election.electionDurationHours,
    electionEndsAt: election.electionEndsAt,
    brandingImage: election.brandingImage || "",
    voteCounts,
    voterCount: new Set(election.voters || []).size,
    eligibleStudentCount: (election.eligibleMatricNumbers || []).length
  };
}

function adminElection() {
  const { adminPasswordHash, adminSalt, ...publicData } = election;
  return publicData;
}

const mimeTypes = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml"
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  try {
    if (req.method === "GET" && url.pathname === "/api/election") {
      closeElectionIfExpired();
      return send(res, 200, authorized(req) ? adminElection() : publicElection());
    }
    if (req.method === "GET" && url.pathname === "/api/health") {
      return send(res, 200, { status: "ok" });
    }
    if (req.method === "GET" && url.pathname === "/api/admin/status") {
      return send(res, 200, { configured: Boolean(election.adminPasswordHash && election.adminSalt) });
    }
    if (req.method === "POST" && url.pathname === "/api/admin/setup") {
      const body = await readBody(req);
      if (election.adminPasswordHash) return send(res, 409, { error: "An administrator password is already configured." });
      if (typeof body.password !== "string" || body.password.length < 10) return send(res, 400, { error: "Choose a password with at least 10 characters." });
      const result = hashPassword(body.password);
      election.adminSalt = result.salt;
      election.adminPasswordHash = result.hash;
      writeJson(electionFile, election);
      const token = crypto.randomBytes(32).toString("hex");
      sessions.set(token, { role: "admin" });
      return send(res, 200, { token });
    }
    if (req.method === "POST" && url.pathname === "/api/admin/login") {
      const body = await readBody(req);
      if (!election.adminPasswordHash || !election.adminSalt) return send(res, 409, { error: "Create the administrator password first." });
      const check = hashPassword(String(body.password || ""), election.adminSalt);
      if (!crypto.timingSafeEqual(Buffer.from(check.hash), Buffer.from(election.adminPasswordHash))) return send(res, 401, { error: "Incorrect administrator password." });
      const token = crypto.randomBytes(32).toString("hex");
      sessions.set(token, { role: "admin" });
      return send(res, 200, { token });
    }
    if (req.method === "POST" && url.pathname === "/api/student/login") {
      const body = await readBody(req);
      const matric = String(body.matric || "").trim().toUpperCase();
      if (!matric || !(election.eligibleMatricNumbers || []).includes(matric)) {
        return send(res, 403, { error: "This matriculation number is not on the approved voter roster." });
      }
      const token = crypto.randomBytes(32).toString("hex");
      sessions.set(token, { role: "student", matric });
      return send(res, 200, { token, alreadyVoted: (election.voters || []).includes(matric) });
    }
    if (req.method === "POST" && url.pathname === "/api/student/ballot") {
      const session = studentSession(req);
      if (!session) return send(res, 401, { error: "Sign in with an approved matriculation number before voting." });
      const body = await readBody(req);
      closeElectionIfExpired();
      if (!election.electionOpen) return send(res, 409, { error: "Voting is not currently open." });
      if ((election.voters || []).includes(session.matric)) return send(res, 409, { error: "A ballot has already been submitted for this number." });
      const choices = body.choices;
      if (!Array.isArray(choices) || choices.length !== election.positions.length) {
        return send(res, 400, { error: "Select one candidate for every position." });
      }
      const positionIds = new Set(choices.map(choice => choice.positionId));
      if (positionIds.size !== election.positions.length || election.positions.some(position => !positionIds.has(position.id))) {
        return send(res, 400, { error: "Each position must have exactly one selection." });
      }
      const validatedChoices = [];
      for (const choice of choices) {
        const candidate = election.candidates.find(item => item.id === choice.candidateId && item.positionId === choice.positionId);
        if (!candidate) return send(res, 400, { error: "A selected candidate does not match that position." });
        validatedChoices.push({ positionId: choice.positionId, candidateId: candidate.id, matric: session.matric });
      }
      election.ballots.push(...validatedChoices);
      election.voters.push(session.matric);
      writeJson(electionFile, election);
      return send(res, 200, { ok: true, voterCount: new Set(election.voters).size });
    }
    if (req.method === "POST" && url.pathname === "/api/admin/password") {
      if (!authorized(req)) return send(res, 401, { error: "Administrator session required." });
      const body = await readBody(req);
      if (typeof body.password !== "string" || body.password.length < 10) return send(res, 400, { error: "Choose a password with at least 10 characters." });
      if (body.password !== body.confirm) return send(res, 400, { error: "The password entries do not match." });
      const result = hashPassword(body.password);
      election.adminSalt = result.salt;
      election.adminPasswordHash = result.hash;
      writeJson(electionFile, election);
      return send(res, 200, { ok: true });
    }
    if (req.method === "PUT" && url.pathname === "/api/election") {
      if (!authorized(req)) return send(res, 401, { error: "Administrator session required." });
      const body = await readBody(req);
      const passwordHash = election.adminPasswordHash;
      const adminSalt = election.adminSalt;
      const ballots = election.ballots || [];
      const voters = election.voters || [];
      if (body.electionOpen && (!Number.isFinite(Date.parse(body.electionEndsAt || "")) || Date.parse(body.electionEndsAt) <= Date.now())) {
        return send(res, 400, { error: "An active election requires a future closing time." });
      }
      election = { ...body, ballots, voters, adminPasswordHash: passwordHash, adminSalt };
      writeJson(electionFile, election);
      return send(res, 200, { ok: true });
    }
    if (req.method === "POST" && url.pathname === "/api/admin/reset") {
      if (!authorized(req)) return send(res, 401, { error: "Administrator session required." });
      const body = await readBody(req);
      if (!body.initialData) return send(res, 400, { error: "Reset data is missing." });
      const passwordHash = election.adminPasswordHash;
      const adminSalt = election.adminSalt;
      election = { ...body.initialData, adminPasswordHash: passwordHash, adminSalt };
      writeJson(electionFile, election);
      return send(res, 200, { ok: true });
    }
    if (req.method === "GET" && url.pathname === "/api/chat") {
      if (authorized(req)) return send(res, 200, chat);
      const threadId = (url.searchParams.get("threadId") || "").toUpperCase();
      if (!threadId) return send(res, 200, []);
      return send(res, 200, chat.filter(message => message.threadId === threadId));
    }
    if (req.method === "POST" && url.pathname === "/api/chat") {
      const body = await readBody(req);
      if (!body.threadId || !body.text) return send(res, 400, { error: "Message is incomplete." });
      chat.push({ id: crypto.randomUUID(), threadId: body.threadId, sender: body.sender === "admin" && authorized(req) ? "admin" : "student", text: body.text.slice(0, 500), createdAt: new Date().toISOString() });
      writeJson(chatFile, chat);
      return send(res, 200, chat);
    }

    const relative = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
    const filePath = path.resolve(root, `.${relative}`);
    const assetsPath = `${path.join(root, "assets")}${path.sep}`;
    if (filePath !== path.join(root, "index.html") && !filePath.startsWith(assetsPath)) return send(res, 404, { error: "Not found" });
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) return send(res, 404, { error: "Not found" });
    res.writeHead(200, { "Content-Type": mimeTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream" });
    fs.createReadStream(filePath).pipe(res);
  } catch (error) {
    send(res, 500, { error: error.message || "Server error" });
  }
});

const port = Number(process.env.PORT || 8000);
server.listen(port, "0.0.0.0", () => console.log(`SOSSA voting portal listening on port ${port}`));
