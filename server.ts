import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import dotenv from 'dotenv';
import multer from 'multer';
import { db, hashPassword, nextComplaintReference, uploadsDir, verifyPassword } from './server/db.ts';
import { HELPLINES_DATASET, SCHEMES_DATASET } from './server/schemesData.ts';
import {
  analyzeBillDocument,
  analyzeOfficialDocument,
  answerAssistantQuery,
  type AssistantSourceRef,
  CIVIC_CATEGORIES,
  CIVIC_DEPARTMENTS,
  CIVIC_PRIORITIES,
  suggestComplaintFromInput,
} from './server/gemini.ts';
import {
  evaluateSchemeEligibility,
  type CitizenEligibilityProfile,
} from './shared/schemeRules.ts';
import { compareBillsDeterministic } from './shared/billMath.ts';
import {
  computeSlaDeadlineIso,
  computeSlaState,
  getEscalationTargetForDepartment,
  getSlaHoursForCategory,
} from './shared/civicSla.ts';
import { isDuplicateComplaintCandidate } from './shared/geoMath.ts';
import { computeDueRemindersForAnalyses, type DueReminderItem } from './shared/reminders.ts';
import { findIndianState } from './src/constants/indiaLocations.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const SESSION_COOKIE_NAME = 'jansetu_session';
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

type ComplaintStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Assigned'
  | 'In Progress'
  | 'Resolved'
  | 'Reopened';

const ALLOWED_TRANSITIONS: Record<ComplaintStatus, ComplaintStatus[]> = {
  Submitted: ['Under Review'],
  'Under Review': ['Assigned'],
  Assigned: ['In Progress'],
  'In Progress': ['Resolved'],
  Resolved: ['Reopened'],
  Reopened: ['Under Review'],
};

type UserRole = 'citizen' | 'officer' | 'super_admin';
type UserStatus = 'active' | 'pending' | 'suspended' | 'rejected';
type AppLanguage = 'en' | 'hi' | 'mr' | 'kn';

function normalizeLang(val: unknown, fallback: AppLanguage = 'en'): AppLanguage {
  if (val === 'en' || val === 'hi' || val === 'mr' || val === 'kn') {
    return val;
  }
  return fallback;
}

interface TokenPayload {
  sub: string;
  role: UserRole;
  exp: number;
}

interface DbUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  status: UserStatus;
  phone: string;
  ward: string;
  city: string;
  state: string | null;
  designation: string;
  employee_id: string;
  preferred_lang: AppLanguage;
  reduced_motion: number;
  created_at: string;
}

interface AuthenticatedRequest extends Request {
  authUser?: DbUser;
}

// In-memory sliding-window rate limiter
function createRateLimiter(maxRequests: number, windowMs: number, message: string) {
  const buckets = new Map<string, number[]>();
  return (req: Request, res: Response, next: NextFunction) => {
    const key =
      (req as AuthenticatedRequest).authUser?.id ||
      req.ip ||
      req.socket.remoteAddress ||
      'unknown';
    const now = Date.now();
    const hits = (buckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (hits.length >= maxRequests) {
      res.status(429).json({ error: message });
      return;
    }
    hits.push(now);
    buckets.set(key, hits);
    next();
  };
}

const authRateLimit = createRateLimiter(
  50,
  15 * 60 * 1000,
  'Too many authentication attempts. Please wait a few minutes and try again.'
);
const aiRateLimit = createRateLimiter(
  20,
  10 * 60 * 1000,
  'AI analysis rate limit reached. Please wait a few minutes before trying again.'
);

function signToken(payload: TokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!decoded.sub || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function isHttpsRequest(req: Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return req.secure || forwardedProto === 'https';
}

function setSessionCookie(req: Request, res: Response, token: string) {
  const isHttps = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(TOKEN_TTL_MS / 1000)}`,
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response) {
  const isHttps = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function getUserById(userId: string): DbUser | undefined {
  return db
    .prepare(
      `SELECT id, name, email, role, department, status, phone, ward, city, state, designation, employee_id, preferred_lang, reduced_motion, created_at
       FROM users
       WHERE id = ? AND id != 'prototype-public-sample'`
    )
    .get(userId) as DbUser | undefined;
}

function extractRequestToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    if (bearer) return bearer;
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return cookies[SESSION_COOKIE_NAME];
  }
  return null;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = extractRequestToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const payload = verifyToken(token);
  if (!payload) {
    clearSessionCookie(req, res);
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  const user = getUserById(payload.sub);
  if (!user) {
    clearSessionCookie(req, res);
    res.status(401).json({ error: 'Account not found. Please sign in again.' });
    return;
  }
  if (user.status === 'suspended') {
    clearSessionCookie(req, res);
    res.status(403).json({ error: 'Your account has been suspended by a Super Admin.' });
    return;
  }
  if (user.status !== 'active') {
    clearSessionCookie(req, res);
    res.status(403).json({ error: 'Your account is not active.' });
    return;
  }
  // CSRF check for cookie-authenticated mutating requests
  if (
    !req.headers.authorization &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())
  ) {
    const xrw = req.headers['x-requested-with'];
    const origin = req.headers.origin;
    const rawHost = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
    const host = rawHost ? rawHost.split(',')[0].trim() : '';
    let originOk = false;
    if (origin) {
      try {
        const parsedOrigin = new URL(origin);
        if (host && parsedOrigin.host === host) {
          originOk = true;
        } else if (process.env.APP_URL) {
          originOk = parsedOrigin.origin === new URL(process.env.APP_URL).origin;
        }
      } catch {
        originOk = false;
      }
    }
    if (xrw !== 'JANSETU' && !originOk) {
      res.status(403).json({ error: 'Cross-site request blocked.' });
      return;
    }
  }
  req.authUser = user;
  next();
}

function requireOfficerOrSuperAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.authUser || (req.authUser.role !== 'officer' && req.authUser.role !== 'super_admin')) {
    res.status(403).json({ error: 'Department Officer or Super Admin access required.' });
    return;
  }
  next();
}

function requireSuperAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.authUser || req.authUser.role !== 'super_admin') {
    res.status(403).json({ error: 'Super Admin privileges required.' });
    return;
  }
  next();
}

function formatUserResponse(user: DbUser) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    department: user.department,
    status: user.status,
    phone: user.phone,
    ward: user.ward,
    city: user.city,
    state: user.state ?? null,
    designation: user.designation,
    employeeId: user.employee_id,
    preferredLanguage: user.preferred_lang,
    reducedMotion: Boolean(user.reduced_motion),
    createdAt: user.created_at,
  };
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;
}

function isValidOptionalPhone(phone: string): boolean {
  if (!phone) return true;
  return /^[+0-9()\-\s]{7,20}$/.test(phone);
}

// Magic byte validators for uploaded files
function detectMagicMime(buf: Buffer): 'image/jpeg' | 'image/png' | 'application/pdf' | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === '%PDF') {
    return 'application/pdf';
  }
  return null;
}

const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const documentUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

function createNotification(userId: string, title: string, body: string, linkPath: string) {
  db.prepare(
    `INSERT INTO notifications (id, user_id, title, body, link_path, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?)`
  ).run(`notif_${crypto.randomUUID()}`, userId, title, body, linkPath, new Date().toISOString());
}

function syncComplaintSlaBreaches() {
  const nowIso = new Date().toISOString();
  const candidates = db
    .prepare(
      `SELECT id, reference_no, user_id, title, category, department, status, created_at,
              sla_hours, sla_deadline_at, is_overdue, sla_breach_notified
       FROM complaints
       WHERE status != 'Resolved'
         AND merged_into_id IS NULL
         AND sla_deadline_at != ''
         AND sla_deadline_at <= ?`
    )
    .all(nowIso) as Array<{
    id: string;
    reference_no: string;
    user_id: string;
    title: string;
    category: string;
    department: string;
    status: string;
    created_at: string;
    sla_hours: number;
    sla_deadline_at: string;
    is_overdue: number;
    sla_breach_notified: number;
  }>;

  if (candidates.length === 0) return;

  for (const row of candidates) {
    if (row.is_overdue === 1 && row.sla_breach_notified === 1) continue;

    const slaHours =
      typeof row.sla_hours === 'number' && row.sla_hours > 0
        ? row.sla_hours
        : getSlaHoursForCategory(row.category);
    const target = getEscalationTargetForDepartment(row.department);

    db.exec('BEGIN TRANSACTION;');
    try {
      if (row.sla_breach_notified === 0) {
        db.prepare(
          `UPDATE complaints
           SET is_overdue = 1,
               escalated_at = COALESCE(escalated_at, ?),
               escalated_to = CASE WHEN escalated_to = '' THEN ? ELSE escalated_to END,
               sla_breach_notified = 1
           WHERE id = ?`
        ).run(nowIso, target.en, row.id);

        db.prepare(
          `INSERT INTO complaint_events (
            id, complaint_id, event_type, from_status, status, public_note, internal_note, audit_summary, actor_id, actor_name, actor_role, created_at
          ) VALUES (?, ?, 'sla_escalation', ?, ?, ?, ?, ?, 'system_sla_monitor', 'JANSETU SLA Monitor', 'system', ?)`
        ).run(
          `evt_${crypto.randomUUID()}`,
          row.id,
          row.status,
          row.status,
          `SLA (${slaHours}h) breached. Escalated to senior officer: ${target.en}.`,
          `Automated SLA breach monitor escalated overdue complaint after deadline ${row.sla_deadline_at}.`,
          `SLA Overdue (${slaHours}h) — Escalated to ${target.en}`,
          nowIso
        );

        if (row.user_id !== 'prototype-public-sample') {
          createNotification(
            row.user_id,
            `SLA Overdue Escalation: ${row.reference_no}`,
            `Your ${row.category} grievance ("${row.title}") exceeded its ${slaHours}h SLA and has been escalated to ${target.en}.`,
            '/dashboard/complaints'
          );
        }
      } else {
        db.prepare(`UPDATE complaints SET is_overdue = 1 WHERE id = ?`).run(row.id);
      }
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  }
}

function syncDueDateRemindersForUser(userId: string): DueReminderItem[] {
  const rows = db
    .prepare(
      `SELECT id, kind, title, issuer, due_date, deadlines_json
       FROM saved_analyses
       WHERE user_id = ? AND kind IN ('bill', 'document')`
    )
    .all(userId) as Array<{
    id: string;
    kind: 'bill' | 'document';
    title: string;
    issuer: string;
    due_date: string;
    deadlines_json: string;
  }>;

  const parsedInputs = rows.map((r) => {
    let deadlines: Array<{ label: string; dateText: string; isReadable?: boolean }> = [];
    try {
      const parsed = JSON.parse(r.deadlines_json || '[]');
      if (Array.isArray(parsed)) deadlines = parsed;
    } catch {
      deadlines = [];
    }
    return {
      id: r.id,
      kind: r.kind,
      title: r.title,
      issuer: r.issuer,
      dueDate: r.due_date,
      deadlines,
    };
  });

  const reminders = computeDueRemindersForAnalyses(parsedInputs);
  const nowIso = new Date().toISOString();
  const insertDispatch = db.prepare(
    `INSERT OR IGNORE INTO reminder_dispatches (user_id, analysis_id, deadline_key, stage, created_at)
     VALUES (?, ?, ?, ?, ?)`
  );

  for (const rem of reminders) {
    const info = insertDispatch.run(userId, rem.analysisId, rem.deadlineKey, rem.stage, nowIso);
    if (info.changes > 0) {
      const stageTag =
        rem.stage === 'overdue'
          ? `Overdue by ${Math.abs(rem.daysRemaining)} day${Math.abs(rem.daysRemaining) === 1 ? '' : 's'}`
          : rem.daysRemaining === 0
          ? 'Due today'
          : rem.daysRemaining === 1
          ? 'Due in 1 day'
          : `Due in ${rem.daysRemaining} days`;
      const kindLabel = rem.kind === 'bill' ? 'Bill Due Reminder' : 'Document Deadline Reminder';
      createNotification(
        userId,
        `${kindLabel} (${stageTag}): ${rem.title}`,
        `${rem.deadlineLabel} on ${rem.dueDateText}${
          rem.issuer ? ` (${rem.issuer})` : ''
        }. In-app reminder only (no email or SMS delivery).`,
        rem.linkPath
      );
    }
  }

  return reminders;
}

function getUserUpvotedComplaintIds(userId?: string): Set<string> {
  if (!userId) return new Set();
  const rows = db
    .prepare('SELECT complaint_id FROM complaint_upvotes WHERE user_id = ?')
    .all(userId) as Array<{ complaint_id: string }>;
  return new Set(rows.map((r) => r.complaint_id));
}

function formatComplaintDto(c: Record<string, unknown>, upvotedSet?: Set<string>) {
  const status = String(c.status || 'Submitted');
  const category = String(c.category || 'Other Civic Issue');
  const department = String(c.department || 'General Municipal Desk');
  const createdAt = String(c.created_at || new Date().toISOString());
  const slaHoursRaw = typeof c.sla_hours === 'number' ? c.sla_hours : null;
  const slaDeadlineRaw = typeof c.sla_deadline_at === 'string' ? c.sla_deadline_at : null;
  const escalatedToRaw = typeof c.escalated_to === 'string' ? c.escalated_to : '';
  const sla = computeSlaState({
    createdAt,
    category,
    department,
    status,
    slaHours: slaHoursRaw,
    slaDeadlineAt: slaDeadlineRaw,
    escalatedTo: escalatedToRaw,
  });

  return {
    id: c.id,
    referenceNo: c.reference_no,
    ...(c.citizen_name !== undefined ? { citizenName: c.citizen_name } : {}),
    ...(c.citizen_email !== undefined ? { citizenEmail: c.citizen_email } : {}),
    title: c.title,
    description: c.description,
    category,
    department,
    priority: c.priority,
    status,
    locationText: c.location_text,
    generalArea: c.general_area,
    lat: c.lat,
    lng: c.lng,
    hasPhoto: Boolean(c.photo_url),
    assignedTo: c.assigned_to,
    resolutionNotes: c.resolution_notes,
    feedbackRating: c.feedback_rating,
    ...(c.feedback_comment !== undefined ? { feedbackComment: c.feedback_comment } : {}),
    reopenReason: c.reopen_reason,
    isPrototype: Boolean(c.is_prototype),
    slaHours: sla.slaHours,
    slaDeadlineAt: sla.deadlineAt,
    isOverdue: status !== 'Resolved' && (Boolean(c.is_overdue) || sla.isOverdue),
    escalatedAt: c.escalated_at ?? null,
    escalatedTo: escalatedToRaw || (sla.isOverdue ? sla.escalationTargetEn : ''),
    upvotesCount: typeof c.upvotes_count === 'number' ? c.upvotes_count : 0,
    userHasUpvoted: upvotedSet ? upvotedSet.has(String(c.id)) : false,
    duplicateGroupId: (c.duplicate_group_id as string | null) ?? null,
    mergedIntoId: (c.merged_into_id as string | null) ?? null,
    createdAt,
    updatedAt: c.updated_at,
    resolvedAt: c.resolved_at,
  };
}

function findDuplicatePeersForComplaint(complaint: Record<string, unknown>) {
  const id = String(complaint.id);
  const category = String(complaint.category || '');
  const title = String(complaint.title || '');
  const description = String(complaint.description || '');
  const lat = typeof complaint.lat === 'number' ? complaint.lat : null;
  const lng = typeof complaint.lng === 'number' ? complaint.lng : null;
  const groupId = typeof complaint.duplicate_group_id === 'string' ? complaint.duplicate_group_id : null;

  const candidates = db
    .prepare(
      `SELECT id, reference_no, title, description, category, department, status, general_area,
              lat, lng, upvotes_count, duplicate_group_id, merged_into_id, created_at
       FROM complaints
       WHERE id != ?
         AND user_id != 'prototype-public-sample'
         AND (
           (? IS NOT NULL AND duplicate_group_id = ?)
           OR (category = ? AND status != 'Resolved' AND merged_into_id IS NULL)
         )
       ORDER BY created_at DESC`
    )
    .all(id, groupId, groupId, category) as Array<Record<string, unknown>>;

  const sourceText = `${title} ${description}`;
  const peers: Array<{
    id: string;
    referenceNo: string;
    title: string;
    category: string;
    department: string;
    status: string;
    generalArea: string;
    distanceMeters: number | null;
    similarityPercent: number;
    upvotesCount: number;
    duplicateGroupId: string | null;
    mergedIntoId: string | null;
    createdAt: string;
  }> = [];

  for (const row of candidates) {
    const rowGroup = typeof row.duplicate_group_id === 'string' ? row.duplicate_group_id : null;
    const sameGroup = Boolean(groupId && rowGroup === groupId);
    const check = isDuplicateComplaintCandidate({
      categoryA: category,
      categoryB: String(row.category || ''),
      latA: lat,
      lngA: lng,
      latB: typeof row.lat === 'number' ? row.lat : null,
      lngB: typeof row.lng === 'number' ? row.lng : null,
      textA: sourceText,
      textB: `${String(row.title || '')} ${String(row.description || '')}`,
      maxDistanceMeters: 200,
    });

    if (sameGroup || check.isCandidate) {
      peers.push({
        id: String(row.id),
        referenceNo: String(row.reference_no),
        title: String(row.title),
        category: String(row.category),
        department: String(row.department),
        status: String(row.status),
        generalArea: String(row.general_area || ''),
        distanceMeters: Number.isFinite(check.distanceMeters) ? check.distanceMeters : null,
        similarityPercent: Math.round(check.similarityScore * 100),
        upvotesCount: typeof row.upvotes_count === 'number' ? row.upvotes_count : 0,
        duplicateGroupId: rowGroup,
        mergedIntoId: (row.merged_into_id as string | null) ?? null,
        createdAt: String(row.created_at),
      });
    }
  }

  return peers;
}

async function startServer() {
  syncComplaintSlaBreaches();
  const slaSweepTimer = setInterval(() => {
    try {
      syncComplaintSlaBreaches();
    } catch {
      // ignore background timer error
    }
  }, 60 * 1000);
  slaSweepTimer.unref();

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'jansetu-api' });
  });

  // --- AUTHENTICATION ---
  // Public registration creates citizen accounts ONLY. Officers and Super Admins can never be created here.
  app.post('/api/auth/register', authRateLimit, (req, res) => {
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 20) : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';
    const consentAccepted = body.consentAccepted === true;
    const ward = typeof body.ward === 'string' ? body.ward.trim().slice(0, 120) : '';
    const cityRaw = typeof body.city === 'string' ? body.city.trim() : '';
    const rawState = typeof body.state === 'string' ? body.state.trim() : '';
    const preferredLang = normalizeLang(body.preferredLanguage, 'en');

    if (cityRaw.length > 80) {
      res.status(400).json({ error: 'City name must be 80 characters or fewer.' });
      return;
    }
    let stateVal: string | null = null;
    if (rawState) {
      const matchedState = findIndianState(rawState);
      if (!matchedState) {
        res.status(400).json({ error: 'Please select a valid Indian state or Union Territory.' });
        return;
      }
      stateVal = matchedState.name;
    }
    const city = cityRaw;

    if (name.length < 2 || name.length > 100) {
      res.status(400).json({ error: 'Please enter your full name (2–100 characters).' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!isValidOptionalPhone(phone)) {
      res.status(400).json({ error: 'Please enter a valid phone number (7–20 digits) or leave blank.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }
    if (!consentAccepted) {
      res.status(400).json({ error: 'You must accept the terms and prototype disclosure to register.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
      return;
    }

    const userId = `usr_${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const passwordHash = hashPassword(password);

    db.prepare(
      `INSERT INTO users (id, name, email, password_hash, role, department, status, phone, ward, city, state, preferred_lang, reduced_motion, consent_accepted, created_at)
       VALUES (?, ?, ?, ?, 'citizen', '', 'active', ?, ?, ?, ?, ?, 0, 1, ?)`
    ).run(userId, name, email, passwordHash, phone, ward, city, stateVal, preferredLang, now);

    const createdUser = getUserById(userId)!;
    const token = signToken({
      sub: createdUser.id,
      role: createdUser.role,
      exp: Date.now() + TOKEN_TTL_MS,
    });
    setSessionCookie(req, res, token);

    res.status(201).json({
      token,
      user: formatUserResponse(createdUser),
    });
  });

  app.post('/api/auth/login', authRateLimit, (req, res) => {
    const body = req.body ?? {};
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const portalType =
      body.portalType === 'officer'
        ? 'officer'
        : body.portalType === 'super_admin' || body.portalType === 'admin'
        ? 'super_admin'
        : 'citizen';
    const selectedDepartment = typeof body.department === 'string' ? body.department.trim() : '';

    if (!isValidEmail(email) || password.length === 0) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    if (portalType === 'officer' && !CIVIC_DEPARTMENTS.includes(selectedDepartment as (typeof CIVIC_DEPARTMENTS)[number])) {
      res.status(400).json({ error: 'Please select your assigned department.' });
      return;
    }

    const row = db
      .prepare(
        `SELECT id, name, email, password_hash, role, department, status, phone, ward, city, designation, employee_id, preferred_lang, reduced_motion, created_at
         FROM users
         WHERE email = ? AND id != 'prototype-public-sample'`
      )
      .get(email) as (DbUser & { password_hash: string }) | undefined;

    if (!row && portalType === 'officer') {
      const pendingReq = db
        .prepare(
          `SELECT status, rejection_reason FROM officer_access_requests WHERE LOWER(email) = ? ORDER BY created_at DESC LIMIT 1`
        )
        .get(email) as { status: string; rejection_reason: string } | undefined;

      if (pendingReq?.status === 'Pending') {
        res.status(403).json({
          error:
            'Your officer access request is still Pending Super Admin approval. You cannot sign in until approved.',
        });
        return;
      }
      if (pendingReq?.status === 'Rejected') {
        res.status(403).json({
          error: `Your officer access request was rejected${
            pendingReq.rejection_reason ? `: ${pendingReq.rejection_reason}` : '.'
          }`,
        });
        return;
      }
    }

    if (!row || !verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (row.status === 'suspended') {
      res.status(403).json({
        error: 'This account has been suspended by a Super Admin. Contact your administrator to reactivate access.',
      });
      return;
    }
    if (row.status !== 'active') {
      res.status(403).json({ error: 'This account is not active.' });
      return;
    }

    if (portalType === 'citizen') {
      if (row.role === 'officer') {
        res.status(403).json({
          error: 'Department Officers must sign in through the Department Officer Portal (/officer/login).',
        });
        return;
      }
      if (row.role === 'super_admin') {
        res.status(403).json({
          error: 'Super Admins must sign in through the Super Admin Portal (/admin/login).',
        });
        return;
      }
    } else if (portalType === 'officer') {
      if (row.role === 'citizen') {
        res.status(403).json({
          error: 'Citizen accounts cannot sign in through the Department Officer Portal.',
        });
        return;
      }
      if (row.role === 'super_admin') {
        res.status(403).json({
          error: 'Super Admin accounts must sign in through the Super Admin Portal (/admin/login).',
        });
        return;
      }
      if (row.department !== selectedDepartment) {
        res.status(403).json({
          error: 'Selected department does not match your assigned officer department.',
        });
        return;
      }
    } else if (portalType === 'super_admin') {
      if (row.role !== 'super_admin') {
        res.status(403).json({
          error: 'This account does not have Super Admin privileges.',
        });
        return;
      }
    }

    const token = signToken({
      sub: row.id,
      role: row.role,
      exp: Date.now() + TOKEN_TTL_MS,
    });
    setSessionCookie(req, res, token);

    res.json({
      token,
      user: formatUserResponse(row),
    });
  });

  // Prototype Citizen Forgot Password Flow
  app.post('/api/auth/forgot-password', authRateLimit, (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const userRow = db
      .prepare(
        `SELECT id, role, status FROM users WHERE email = ? AND id != 'prototype-public-sample'`
      )
      .get(email) as { id: string; role: UserRole; status: UserStatus } | undefined;

    if (!userRow || userRow.role !== 'citizen') {
      res.status(404).json({
        error:
          'No citizen account found for this email. Officers and Super Admins must contact a Super Admin for password assistance.',
      });
      return;
    }

    const resetCode = `JS-RST-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    db.prepare('UPDATE password_resets SET used = 1 WHERE user_id = ? AND used = 0').run(userRow.id);
    db.prepare(
      `INSERT INTO password_resets (id, user_id, email, code_hash, expires_at, used, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?)`
    ).run(`rst_${crypto.randomUUID()}`, userRow.id, email, hashPassword(resetCode), expiresAt, now);

    res.json({
      ok: true,
      prototypeNotice:
        'Prototype Demo Password Reset: No email is sent in prototype mode. Use the generated demo reset code below within 15 minutes.',
      demoResetCode: resetCode,
      expiresAt,
    });
  });

  app.post('/api/auth/reset-password', authRateLimit, (req, res) => {
    const body = req.body ?? {};
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const resetCode = typeof body.resetCode === 'string' ? body.resetCode.trim().toUpperCase() : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
    const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!resetCode) {
      res.status(400).json({ error: 'Please enter the prototype reset code.' });
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      res.status(400).json({ error: 'New password and confirmation do not match.' });
      return;
    }

    const userRow = db
      .prepare(`SELECT id, role FROM users WHERE email = ? AND id != 'prototype-public-sample'`)
      .get(email) as { id: string; role: UserRole } | undefined;

    if (!userRow || userRow.role !== 'citizen') {
      res.status(400).json({ error: 'Invalid email or reset code.' });
      return;
    }

    const resetRow = db
      .prepare(
        `SELECT id, code_hash, expires_at FROM password_resets
         WHERE user_id = ? AND used = 0
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(userRow.id) as { id: string; code_hash: string; expires_at: string } | undefined;

    if (!resetRow || new Date(resetRow.expires_at).getTime() < Date.now()) {
      res.status(400).json({ error: 'Reset code has expired or is invalid. Request a new code.' });
      return;
    }
    if (!verifyPassword(resetCode, resetRow.code_hash)) {
      res.status(400).json({ error: 'Incorrect prototype reset code.' });
      return;
    }

    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
      hashPassword(newPassword),
      userRow.id
    );
    db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(resetRow.id);

    res.json({
      ok: true,
      message: 'Citizen password updated. You can now sign in with your new password.',
    });
  });

  // Public "Request Officer Access" submission (never creates active user until Super Admin approves)
  app.post('/api/officer/request-access', authRateLimit, (req, res) => {
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const department = typeof body.department === 'string' ? body.department.trim() : '';
    const designation = typeof body.designation === 'string' ? body.designation.trim() : '';
    const employeeId = typeof body.employeeId === 'string' ? body.employeeId.trim() : '';
    const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (name.length < 2 || name.length > 100) {
      res.status(400).json({ error: 'Please enter your full name (2–100 characters).' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid official email address.' });
      return;
    }
    if (!CIVIC_DEPARTMENTS.includes(department as (typeof CIVIC_DEPARTMENTS)[number])) {
      res.status(400).json({ error: 'Please select a valid municipal department.' });
      return;
    }
    if (designation.length < 2 || designation.length > 100) {
      res.status(400).json({ error: 'Please enter your designation (2–100 characters).' });
      return;
    }
    if (employeeId.length < 2 || employeeId.length > 60) {
      res.status(400).json({ error: 'Please enter your employee ID (2–60 characters).' });
      return;
    }
    if (reason.length < 10 || reason.length > 500) {
      res.status(400).json({ error: 'Please provide a brief reason for access (10–500 characters).' });
      return;
    }
    if (password && (password.length < 8 || password.length > 128)) {
      res.status(400).json({ error: 'Optional password must be 8–128 characters if provided.' });
      return;
    }

    const existingUser = db.prepare('SELECT id, role FROM users WHERE email = ?').get(email) as
      | { id: string; role: string }
      | undefined;
    if (existingUser) {
      res.status(409).json({ error: 'An account with this email already exists in the system.' });
      return;
    }

    const existingPending = db
      .prepare(
        `SELECT id FROM officer_access_requests WHERE LOWER(email) = ? AND status = 'Pending'`
      )
      .get(email);
    if (existingPending) {
      res.status(409).json({
        error: 'An officer access request for this official email is already Pending Super Admin review.',
      });
      return;
    }

    const requestId = `offreq_${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const passwordHash = password ? hashPassword(password) : '';

    db.prepare(
      `INSERT INTO officer_access_requests (
        id, name, email, department, designation, employee_id, reason, password_hash, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?)`
    ).run(requestId, name, email, department, designation, employeeId, reason, passwordHash, now);

    res.status(201).json({
      ok: true,
      requestId,
      status: 'Pending',
      message:
        'Officer access request submitted as Pending. You cannot sign in until a Super Admin approves your request.',
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: formatUserResponse(req.authUser!) });
  });

  app.patch('/api/auth/location', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const body = req.body ?? {};

    let nextState: string | null = null;
    if (body.state !== null && body.state !== undefined && body.state !== '') {
      if (typeof body.state !== 'string') {
        res.status(400).json({ error: 'Invalid state value.' });
        return;
      }
      const matched = findIndianState(body.state);
      if (!matched) {
        res.status(400).json({ error: 'Please select a valid Indian state or Union Territory.' });
        return;
      }
      nextState = matched.name;
    }

    let nextCity = '';
    if (body.city !== null && body.city !== undefined && body.city !== '') {
      if (typeof body.city !== 'string') {
        res.status(400).json({ error: 'Invalid city value.' });
        return;
      }
      const trimmedCity = body.city.trim();
      if (trimmedCity.length > 80) {
        res.status(400).json({ error: 'City name must be 80 characters or fewer.' });
        return;
      }
      nextCity = trimmedCity;
    }

    db.prepare('UPDATE users SET state = ?, city = ? WHERE id = ?').run(
      nextState,
      nextCity,
      user.id
    );

    const updated = getUserById(user.id)!;
    res.json({ user: formatUserResponse(updated) });
  });

  app.patch('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim() : user.name;
    const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 20) : user.phone;
    const ward = typeof body.ward === 'string' ? body.ward.trim().slice(0, 120) : user.ward;
    const city =
      typeof body.city === 'string' ? body.city.trim().slice(0, 80) : user.city;
    let stateVal: string | null = user.state ?? null;
    if (body.state !== undefined) {
      if (body.state === null || body.state === '') {
        stateVal = null;
      } else if (typeof body.state === 'string') {
        const matched = findIndianState(body.state);
        if (!matched) {
          res.status(400).json({ error: 'Please select a valid Indian state or Union Territory.' });
          return;
        }
        stateVal = matched.name;
      } else {
        res.status(400).json({ error: 'Invalid state value.' });
        return;
      }
    }
    const preferredLang = normalizeLang(body.preferredLanguage, user.preferred_lang);
    const reducedMotion =
      typeof body.reducedMotion === 'boolean' ? (body.reducedMotion ? 1 : 0) : user.reduced_motion;

    if (name.length < 2 || name.length > 100) {
      res.status(400).json({ error: 'Name must be between 2 and 100 characters.' });
      return;
    }
    if (!isValidOptionalPhone(phone)) {
      res.status(400).json({ error: 'Please enter a valid phone number or leave blank.' });
      return;
    }

    db.prepare(
      `UPDATE users
       SET name = ?, phone = ?, ward = ?, city = ?, state = ?, preferred_lang = ?, reduced_motion = ?
       WHERE id = ?`
    ).run(name, phone, ward, city, stateVal, preferredLang, reducedMotion, user.id);

    const updated = getUserById(user.id)!;
    res.json({ user: formatUserResponse(updated) });
  });

  app.delete('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (user.id === 'usr_demo_admin' || user.id === 'usr_demo_super_admin' || user.role === 'super_admin') {
      res.status(403).json({ error: 'Super Admin accounts cannot be deleted via self-service.' });
      return;
    }

    // Delete uploaded photos owned by this user
    const userPhotos = db
      .prepare('SELECT photo_url FROM complaints WHERE user_id = ? AND photo_url IS NOT NULL')
      .all(user.id) as Array<{ photo_url: string }>;
    for (const row of userPhotos) {
      const filename = path.basename(row.photo_url);
      const resolved = path.resolve(uploadsDir, filename);
      if (resolved.startsWith(uploadsDir + path.sep) && fs.existsSync(resolved)) {
        try {
          fs.unlinkSync(resolved);
        } catch {
          // ignore cleanup failure
        }
      }
    }

    db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
    clearSessionCookie(req, res);
    res.json({ deleted: true });
  });

  // --- DASHBOARD ---
  app.get('/api/dashboard', requireAuth, (req: AuthenticatedRequest, res) => {
    syncComplaintSlaBreaches();
    const userId = req.authUser!.id;
    const reminders = syncDueDateRemindersForUser(userId);
    const upvotedSet = getUserUpvotedComplaintIds(userId);

    const complaints = db
      .prepare(
        `SELECT id, reference_no, title, description, category, department, priority, status,
                location_text, general_area, lat, lng, photo_url, assigned_to, resolution_notes,
                feedback_rating, feedback_comment, reopen_reason, is_prototype,
                sla_hours, sla_deadline_at, is_overdue, escalated_at, escalated_to,
                upvotes_count, duplicate_group_id, merged_into_id,
                created_at, updated_at, resolved_at
         FROM complaints
         WHERE user_id = ?
         ORDER BY updated_at DESC`
      )
      .all(userId) as Array<Record<string, unknown>>;

    const savedAnalyses = db
      .prepare(
        `SELECT id, kind, bill_type, title, issuer, amount_display, due_date, status_flag, summary_json, checklist_json, deadlines_json, created_at, updated_at
         FROM saved_analyses
         WHERE user_id = ?
         ORDER BY created_at DESC`
      )
      .all(userId) as Array<Record<string, unknown>>;

    const savedSchemesRows = db
      .prepare(
        `SELECT id, scheme_id, match_status, checklist_json, created_at
         FROM saved_schemes
         WHERE user_id = ?
         ORDER BY created_at DESC`
      )
      .all(userId) as Array<{
      id: string;
      scheme_id: string;
      match_status: string;
      checklist_json: string;
      created_at: string;
    }>;

    const notifications = db
      .prepare(
        `SELECT id, title, body, link_path, is_read, created_at
         FROM notifications
         WHERE user_id = ?
         ORDER BY created_at DESC`
      )
      .all(userId) as Array<{
      id: string;
      title: string;
      body: string;
      link_path: string;
      is_read: number;
      created_at: string;
    }>;

    const activeComplaintsCount = complaints.filter((c) => c.status !== 'Resolved').length;
    const resolvedComplaintsCount = complaints.filter((c) => c.status === 'Resolved').length;
    const unreadNotificationsCount = notifications.filter((n) => n.is_read === 0).length;

    const savedSchemes = savedSchemesRows.map((row) => {
      const scheme = SCHEMES_DATASET.find((s) => s.id === row.scheme_id);
      let checklist: Array<{ id: string; label: string; completed: boolean }> = [];
      try {
        checklist = JSON.parse(row.checklist_json || '[]');
      } catch {
        checklist = [];
      }
      return {
        id: row.id,
        schemeId: row.scheme_id,
        matchStatus: row.match_status,
        checklist,
        createdAt: row.created_at,
        scheme: scheme ?? null,
      };
    });

    res.json({
      stats: {
        activeComplaints: activeComplaintsCount,
        resolvedComplaints: resolvedComplaintsCount,
        totalComplaints: complaints.length,
        savedSchemes: savedSchemes.length,
        savedAnalyses: savedAnalyses.length,
        unreadNotifications: unreadNotificationsCount,
      },
      complaints: complaints.map((c) => formatComplaintDto(c, upvotedSet)),
      savedAnalyses: savedAnalyses.map((a) => {
        let summary = null;
        let checklist = [];
        let deadlines = [];
        try {
          summary = JSON.parse(String(a.summary_json || '{}'));
        } catch {
          summary = null;
        }
        try {
          checklist = JSON.parse(String(a.checklist_json || '[]'));
        } catch {
          checklist = [];
        }
        try {
          deadlines = JSON.parse(String(a.deadlines_json || '[]'));
        } catch {
          deadlines = [];
        }
        return {
          id: a.id,
          kind: a.kind,
          billType: a.bill_type,
          title: a.title,
          issuer: a.issuer,
          amountDisplay: a.amount_display,
          dueDate: a.due_date,
          statusFlag: a.status_flag,
          summary,
          checklist,
          deadlines,
          createdAt: a.created_at,
          updatedAt: a.updated_at,
        };
      }),
      savedSchemes,
      reminders,
      notifications: notifications.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        linkPath: n.link_path,
        isRead: Boolean(n.is_read),
        createdAt: n.created_at,
      })),
    });
  });

  // --- PART 1: CIVIC COMPLAINTS (CITIZEN) ---
  app.post(
    '/api/ai/suggest-complaint',
    requireAuth,
    aiRateLimit,
    photoUpload.single('photo'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
        const locationText = typeof req.body?.locationText === 'string' ? req.body.locationText.trim() : '';
        const language = req.body?.language === 'hi' ? 'hi' : 'en';

        let fileBuffer: Buffer | undefined;
        let mimeType: string | undefined;

        if (req.file) {
          const detected = detectMagicMime(req.file.buffer);
          if (detected !== 'image/jpeg' && detected !== 'image/png') {
            res.status(400).json({ error: 'Only valid JPG or PNG images (max 5 MB) are accepted.' });
            return;
          }
          fileBuffer = req.file.buffer;
          mimeType = detected;
        }

        if (!fileBuffer && description.length < 5) {
          res.status(400).json({
            error: 'Please upload a photo or write a short description before requesting AI suggestions.',
          });
          return;
        }

        const suggestion = await suggestComplaintFromInput({
          description,
          locationText,
          language,
          fileBuffer,
          mimeType,
        });

        res.json({ suggestion });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'AI suggestion failed.';
        res.status(502).json({
          error: `AI classification unavailable: ${msg} You can still complete and submit the form manually.`,
        });
      }
    }
  );

  // Check nearby open duplicate complaints (same category, <= 200 m Haversine, similar text in code)
  app.post('/api/complaints/check-duplicates', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const body = req.body ?? {};
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const latNum = body.lat !== undefined && body.lat !== null && body.lat !== '' ? Number(body.lat) : null;
    const lngNum = body.lng !== undefined && body.lng !== null && body.lng !== '' ? Number(body.lng) : null;

    if (
      !category ||
      latNum === null ||
      lngNum === null ||
      !Number.isFinite(latNum) ||
      !Number.isFinite(lngNum) ||
      `${title} ${description}`.trim().length < 4
    ) {
      res.json({ matches: [] });
      return;
    }

    const openRows = db
      .prepare(
        `SELECT id, reference_no, title, description, category, department, status,
                general_area, lat, lng, upvotes_count, duplicate_group_id, created_at
         FROM complaints
         WHERE category = ?
           AND status != 'Resolved'
           AND merged_into_id IS NULL
           AND user_id != 'prototype-public-sample'
           AND lat IS NOT NULL
           AND lng IS NOT NULL`
      )
      .all(category) as Array<Record<string, unknown>>;

    const upvotedSet = getUserUpvotedComplaintIds(user.id);
    const inputText = `${title} ${description}`.trim();

    const matches = openRows
      .map((row) => {
        const check = isDuplicateComplaintCandidate({
          categoryA: category,
          categoryB: String(row.category || ''),
          latA: latNum,
          lngA: lngNum,
          latB: Number(row.lat),
          lngB: Number(row.lng),
          textA: inputText,
          textB: `${String(row.title || '')} ${String(row.description || '')}`,
          maxDistanceMeters: 200,
        });
        if (!check.isCandidate) return null;
        return {
          id: String(row.id),
          referenceNo: String(row.reference_no),
          title: String(row.title),
          category: String(row.category),
          department: String(row.department),
          status: String(row.status),
          generalArea: String(row.general_area || 'Municipal Ward Area'),
          distanceMeters: check.distanceMeters,
          similarityPercent: Math.round(check.similarityScore * 100),
          upvotesCount: typeof row.upvotes_count === 'number' ? row.upvotes_count : 0,
          userHasUpvoted: upvotedSet.has(String(row.id)),
          duplicateGroupId: (row.duplicate_group_id as string | null) ?? null,
          createdAt: String(row.created_at),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.distanceMeters - b.distanceMeters || b.similarityPercent - a.similarityPercent)
      .slice(0, 5);

    res.json({ matches });
  });

  // Citizen support / upvote on an existing open complaint (toggles upvote per user)
  app.post('/api/complaints/:id/upvote', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const complaint = db
      .prepare(
        `SELECT id, user_id, reference_no, title, status, merged_into_id
         FROM complaints
         WHERE id = ? AND user_id != 'prototype-public-sample'`
      )
      .get(req.params.id) as
      | {
          id: string;
          user_id: string;
          reference_no: string;
          title: string;
          status: string;
          merged_into_id: string | null;
        }
      | undefined;

    if (!complaint) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    if (complaint.status === 'Resolved' || complaint.merged_into_id) {
      res.status(400).json({ error: 'Only open, non-merged complaints can be supported.' });
      return;
    }

    const existingVote = db
      .prepare('SELECT 1 as ok FROM complaint_upvotes WHERE complaint_id = ? AND user_id = ?')
      .get(complaint.id, user.id);

    let userHasUpvoted = false;
    db.exec('BEGIN TRANSACTION;');
    try {
      if (existingVote) {
        db.prepare('DELETE FROM complaint_upvotes WHERE complaint_id = ? AND user_id = ?').run(
          complaint.id,
          user.id
        );
        userHasUpvoted = false;
      } else {
        db.prepare(
          'INSERT INTO complaint_upvotes (complaint_id, user_id, created_at) VALUES (?, ?, ?)'
        ).run(complaint.id, user.id, new Date().toISOString());
        userHasUpvoted = true;
      }
      const cntRow = db
        .prepare('SELECT COUNT(*) as cnt FROM complaint_upvotes WHERE complaint_id = ?')
        .get(complaint.id) as { cnt: number };
      db.prepare('UPDATE complaints SET upvotes_count = ? WHERE id = ?').run(cntRow.cnt, complaint.id);
      db.exec('COMMIT;');

      if (userHasUpvoted && complaint.user_id !== user.id) {
        createNotification(
          complaint.user_id,
          `Community Support on ${complaint.reference_no}`,
          `Another citizen supported your grievance "${complaint.title}" (${cntRow.cnt} total support vote(s)).`,
          '/dashboard/complaints'
        );
      }

      res.json({ upvotesCount: cntRow.cnt, userHasUpvoted });
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  });

  app.post(
    '/api/complaints',
    requireAuth,
    photoUpload.single('photo'),
    (req: AuthenticatedRequest, res) => {
      const user = req.authUser!;
      const body = req.body ?? {};
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const description = typeof body.description === 'string' ? body.description.trim() : '';
      const category = typeof body.category === 'string' ? body.category.trim() : '';
      const department = typeof body.department === 'string' ? body.department.trim() : '';
      const priority = CIVIC_PRIORITIES.includes(body.priority) ? body.priority : 'Medium';
      const locationText = typeof body.locationText === 'string' ? body.locationText.trim() : '';
      const latNum = body.lat !== undefined && body.lat !== '' ? Number(body.lat) : null;
      const lngNum = body.lng !== undefined && body.lng !== '' ? Number(body.lng) : null;

      if (title.length < 4 || title.length > 160) {
        res.status(400).json({ error: 'Please provide a clear complaint title (4–160 characters).' });
        return;
      }
      if (description.length < 10 || description.length > 2000) {
        res.status(400).json({ error: 'Please provide a clear description (10–2000 characters).' });
        return;
      }
      if (!CIVIC_CATEGORIES.includes(category as (typeof CIVIC_CATEGORIES)[number])) {
        res.status(400).json({ error: 'Please select a valid complaint category.' });
        return;
      }
      if (!CIVIC_DEPARTMENTS.includes(department as (typeof CIVIC_DEPARTMENTS)[number])) {
        res.status(400).json({ error: 'Please select a valid department.' });
        return;
      }
      if (locationText.length < 3 && (latNum === null || lngNum === null)) {
        res.status(400).json({ error: 'Please choose a location on the map or enter an address.' });
        return;
      }
      if (latNum !== null && (!Number.isFinite(latNum) || latNum < -90 || latNum > 90)) {
        res.status(400).json({ error: 'Invalid latitude coordinate.' });
        return;
      }
      if (lngNum !== null && (!Number.isFinite(lngNum) || lngNum < -180 || lngNum > 180)) {
        res.status(400).json({ error: 'Invalid longitude coordinate.' });
        return;
      }

      let storedPhotoName: string | null = null;
      if (req.file) {
        const detected = detectMagicMime(req.file.buffer);
        if (detected !== 'image/jpeg' && detected !== 'image/png') {
          res.status(400).json({ error: 'Only valid JPG or PNG images (max 5 MB) are accepted.' });
          return;
        }
        const ext = detected === 'image/png' ? 'png' : 'jpg';
        storedPhotoName = `cmp_${crypto.randomUUID()}.${ext}`;
        const dest = path.resolve(uploadsDir, storedPhotoName);
        if (!dest.startsWith(uploadsDir + path.sep)) {
          res.status(400).json({ error: 'Invalid file destination.' });
          return;
        }
        fs.writeFileSync(dest, req.file.buffer);
      }

      const complaintId = `cmp_${crypto.randomUUID()}`;
      const referenceNo = nextComplaintReference();
      const now = new Date().toISOString();
      const slaHours = getSlaHoursForCategory(category);
      const slaDeadlineAt = computeSlaDeadlineIso(now, category, slaHours);
      const generalArea =
        [user.ward, user.city].filter(Boolean).join(' · ') ||
        (locationText ? locationText.split(',').slice(-2).join(',').trim().slice(0, 80) : 'Civic Ward Area');

      // Detect open duplicates within 200 m + similar text to auto-group for officers
      let duplicateGroupId: string | null = null;
      const peerIdsToGroup: string[] = [];
      if (latNum !== null && lngNum !== null) {
        const openSameCat = db
          .prepare(
            `SELECT id, title, description, category, lat, lng, duplicate_group_id
             FROM complaints
             WHERE category = ?
               AND status != 'Resolved'
               AND merged_into_id IS NULL
               AND user_id != 'prototype-public-sample'
               AND lat IS NOT NULL
               AND lng IS NOT NULL`
          )
          .all(category) as Array<{
          id: string;
          title: string;
          description: string;
          category: string;
          lat: number;
          lng: number;
          duplicate_group_id: string | null;
        }>;

        for (const row of openSameCat) {
          const check = isDuplicateComplaintCandidate({
            categoryA: category,
            categoryB: row.category,
            latA: latNum,
            lngA: lngNum,
            latB: row.lat,
            lngB: row.lng,
            textA: `${title} ${description}`,
            textB: `${row.title} ${row.description}`,
            maxDistanceMeters: 200,
          });
          if (check.isCandidate) {
            if (row.duplicate_group_id && !duplicateGroupId) {
              duplicateGroupId = row.duplicate_group_id;
            }
            peerIdsToGroup.push(row.id);
          }
        }
        if (peerIdsToGroup.length > 0 && !duplicateGroupId) {
          duplicateGroupId = `grp_${crypto.randomUUID().slice(0, 8)}`;
        }
      }

      db.prepare(
        `INSERT INTO complaints (
          id, reference_no, user_id, title, description, category, department, priority, status,
          location_text, general_area, lat, lng, photo_url, is_prototype,
          sla_hours, sla_deadline_at, is_overdue, duplicate_group_id, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Submitted', ?, ?, ?, ?, ?, 0, ?, ?, 0, ?, ?, ?)`
      ).run(
        complaintId,
        referenceNo,
        user.id,
        title,
        description,
        category,
        department,
        priority,
        locationText || `${latNum?.toFixed(4)}, ${lngNum?.toFixed(4)}`,
        generalArea,
        latNum,
        lngNum,
        storedPhotoName,
        slaHours,
        slaDeadlineAt,
        duplicateGroupId,
        now,
        now
      );

      if (duplicateGroupId && peerIdsToGroup.length > 0) {
        const grpStmt = db.prepare(
          `UPDATE complaints SET duplicate_group_id = ? WHERE id = ? AND (duplicate_group_id IS NULL OR duplicate_group_id = '')`
        );
        for (const pid of peerIdsToGroup) {
          grpStmt.run(duplicateGroupId, pid);
        }
      }

      db.prepare(
        `INSERT INTO complaint_events (
          id, complaint_id, event_type, from_status, status, public_note, internal_note, audit_summary, actor_id, actor_name, actor_role, created_at
        ) VALUES (?, ?, 'status_change', '', 'Submitted', ?, '', ?, ?, ?, 'citizen', ?)`
      ).run(
        `evt_${crypto.randomUUID()}`,
        complaintId,
        `Complaint submitted by citizen (Prototype record · ${slaHours}h SLA).`,
        `Complaint ${referenceNo} submitted (${slaHours}h SLA)`,
        user.id,
        user.name,
        now
      );

      createNotification(
        user.id,
        `Complaint Submitted: ${referenceNo}`,
        `Your grievance "${title}" has been recorded with Prototype reference ${referenceNo}.`,
        '/dashboard/complaints'
      );

      res.status(201).json({
        complaint: {
          id: complaintId,
          referenceNo,
          title,
          description,
          category,
          department,
          priority,
          status: 'Submitted',
          locationText,
          generalArea,
          lat: latNum,
          lng: lngNum,
          hasPhoto: Boolean(storedPhotoName),
          isPrototype: false,
          slaHours,
          slaDeadlineAt,
          isOverdue: false,
          upvotesCount: 0,
          userHasUpvoted: false,
          duplicateGroupId,
          createdAt: now,
          updatedAt: now,
        },
      });
    }
  );

  // Sanitized Civic Map endpoint (limited location detail only, no private addresses/emails/photos)
  app.get('/api/complaints/map', (req, res) => {
    syncComplaintSlaBreaches();
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';

    let sql = `
      SELECT id, reference_no, title, category, department, status, general_area, lat, lng, is_prototype, is_overdue, created_at
      FROM complaints
      WHERE lat IS NOT NULL AND lng IS NOT NULL AND merged_into_id IS NULL
    `;
    const params: string[] = [];
    if (category && category !== 'All') {
      sql += ' AND category = ?';
      params.push(category);
    }
    if (status && status !== 'All') {
      sql += ' AND status = ?';
      params.push(status);
    }
    sql += ' ORDER BY updated_at DESC LIMIT 200';

    const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    const pins = rows.map((r) => ({
      id: r.id,
      referenceNo: r.reference_no,
      title: r.title,
      category: r.category,
      department: r.department,
      status: r.status,
      generalArea: r.general_area,
      // Round coordinates slightly for public privacy (~100m neighborhood precision)
      lat: typeof r.lat === 'number' ? Number(r.lat.toFixed(3)) : null,
      lng: typeof r.lng === 'number' ? Number(r.lng.toFixed(3)) : null,
      isPrototype: Boolean(r.is_prototype),
      isOverdue: r.status !== 'Resolved' && Boolean(r.is_overdue),
      createdAt: r.created_at,
    }));

    // Compute hotspots strictly from open complaints using privacy-limited rounded coordinates
    const hotspotAgg = new Map<
      string,
      {
        area: string;
        latSum: number;
        lngSum: number;
        openCount: number;
        overdueCount: number;
        catCounts: Map<string, number>;
      }
    >();

    for (const p of pins) {
      if (p.status === 'Resolved' || p.lat === null || p.lng === null) continue;
      const areaKey = String(p.generalArea || 'Municipal Ward Area').trim() || 'Municipal Ward Area';
      let entry = hotspotAgg.get(areaKey);
      if (!entry) {
        entry = {
          area: areaKey,
          latSum: 0,
          lngSum: 0,
          openCount: 0,
          overdueCount: 0,
          catCounts: new Map(),
        };
        hotspotAgg.set(areaKey, entry);
      }
      entry.latSum += p.lat;
      entry.lngSum += p.lng;
      entry.openCount += 1;
      if (p.isOverdue) entry.overdueCount += 1;
      const cat = String(p.category || 'Other Civic Issue');
      entry.catCounts.set(cat, (entry.catCounts.get(cat) || 0) + 1);
    }

    const hotspots = Array.from(hotspotAgg.values())
      .map((h) => {
        let topCategory = 'Other Civic Issue';
        let topCnt = -1;
        for (const [cat, cnt] of h.catCounts.entries()) {
          if (cnt > topCnt) {
            topCnt = cnt;
            topCategory = cat;
          }
        }
        return {
          area: h.area,
          lat: Number((h.latSum / h.openCount).toFixed(3)),
          lng: Number((h.lngSum / h.openCount).toFixed(3)),
          openCount: h.openCount,
          overdueCount: h.overdueCount,
          topCategory,
        };
      })
      .sort((a, b) => b.openCount - a.openCount || b.overdueCount - a.overdueCount)
      .slice(0, 10);

    res.json({ pins, hotspots });
  });

  // Protected private photo download (owner, same-department officer, or super_admin)
  app.get('/api/complaints/:id/photo', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const complaint = db
      .prepare('SELECT user_id, department, photo_url FROM complaints WHERE id = ?')
      .get(req.params.id) as { user_id: string; department: string; photo_url: string | null } | undefined;

    if (!complaint || !complaint.photo_url) {
      res.status(404).json({ error: 'Photo not found.' });
      return;
    }
    const isOwner = complaint.user_id === user.id;
    const isSuperAdmin = user.role === 'super_admin';
    const isScopedOfficer = user.role === 'officer' && complaint.department === user.department;
    if (!isOwner && !isSuperAdmin && !isScopedOfficer) {
      res.status(403).json({ error: 'You do not have permission to view this evidence photo.' });
      return;
    }

    const safeFile = path.basename(complaint.photo_url);
    const resolved = path.resolve(uploadsDir, safeFile);
    if (!resolved.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Photo file missing.' });
      return;
    }

    const mime = safeFile.endsWith('.png') ? 'image/png' : 'image/jpeg';
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.sendFile(resolved);
  });

  // Citizen complaint detail (strictly omits internal_note and internal audit summaries)
  app.get('/api/complaints/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    syncComplaintSlaBreaches();
    const user = req.authUser!;
    const complaint = db
      .prepare('SELECT * FROM complaints WHERE id = ?')
      .get(req.params.id) as Record<string, unknown> | undefined;

    if (!complaint) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    const isOwner = complaint.user_id === user.id;
    const isSuperAdmin = user.role === 'super_admin';
    const isScopedOfficer = user.role === 'officer' && complaint.department === user.department;
    if (!isOwner && !isSuperAdmin && !isScopedOfficer) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const events = db
      .prepare(
        `SELECT id, event_type, status, public_note, created_at
         FROM complaint_events
         WHERE complaint_id = ? AND event_type != 'internal_note'
         ORDER BY created_at ASC`
      )
      .all(req.params.id) as Array<Record<string, unknown>>;

    const upvotedSet = getUserUpvotedComplaintIds(user.id);

    res.json({
      complaint: formatComplaintDto(complaint, upvotedSet),
      timeline: events.map((e) => ({
        id: e.id,
        eventType: e.event_type,
        status: e.status,
        publicNote: e.public_note,
        createdAt: e.created_at,
      })),
    });
  });

  app.post('/api/complaints/:id/feedback', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const rating = Number(req.body?.rating);
    const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim().slice(0, 500) : '';

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Please select a rating between 1 and 5 stars.' });
      return;
    }

    const complaint = db
      .prepare('SELECT id, user_id, status FROM complaints WHERE id = ?')
      .get(req.params.id) as { id: string; user_id: string; status: string } | undefined;

    if (!complaint) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    if (complaint.user_id !== user.id) {
      res.status(403).json({ error: 'Only the complaint owner can submit feedback.' });
      return;
    }
    if (complaint.status !== 'Resolved') {
      res.status(400).json({ error: 'Feedback can only be submitted after resolution.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE complaints SET feedback_rating = ?, feedback_comment = ?, updated_at = ? WHERE id = ?`
    ).run(rating, comment, now, complaint.id);

    db.prepare(
      `INSERT INTO complaint_events (
        id, complaint_id, event_type, from_status, status, public_note, internal_note, audit_summary, actor_id, actor_name, actor_role, created_at
      ) VALUES (?, ?, 'feedback', 'Resolved', 'Resolved', ?, '', ?, ?, ?, 'citizen', ?)`
    ).run(
      `evt_${crypto.randomUUID()}`,
      complaint.id,
      `Citizen submitted resolution rating (${rating}/5)${comment ? `: ${comment}` : '.'}`,
      `Citizen feedback recorded (${rating}/5)`,
      user.id,
      user.name,
      now
    );

    res.json({ ok: true });
  });

  app.post('/api/complaints/:id/reopen', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 500) : '';
    if (reason.length < 5) {
      res.status(400).json({ error: 'Please provide a brief reason for reopening (at least 5 characters).' });
      return;
    }

    const complaint = db
      .prepare('SELECT id, user_id, reference_no, status FROM complaints WHERE id = ?')
      .get(req.params.id) as
      | { id: string; user_id: string; reference_no: string; status: ComplaintStatus }
      | undefined;

    if (!complaint) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    if (complaint.user_id !== user.id) {
      res.status(403).json({ error: 'Only the complaint owner can request reopening.' });
      return;
    }
    if (!ALLOWED_TRANSITIONS[complaint.status]?.includes('Reopened')) {
      res.status(400).json({ error: 'Only resolved complaints can be reopened.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE complaints SET status = 'Reopened', reopen_reason = ?, updated_at = ? WHERE id = ?`
    ).run(reason, now, complaint.id);

    db.prepare(
      `INSERT INTO complaint_events (
        id, complaint_id, event_type, from_status, status, public_note, internal_note, audit_summary, actor_id, actor_name, actor_role, created_at
      ) VALUES (?, ?, 'reopen_request', 'Resolved', 'Reopened', ?, '', ?, ?, ?, 'citizen', ?)`
    ).run(
      `evt_${crypto.randomUUID()}`,
      complaint.id,
      `Citizen requested reopening: ${reason}`,
      `Citizen reopened complaint: ${reason}`,
      user.id,
      user.name,
      now
    );

    createNotification(
      user.id,
      `Complaint Reopened: ${complaint.reference_no}`,
      `Your request to reopen ${complaint.reference_no} has been logged for officer review.`,
      '/dashboard/complaints'
    );

    res.json({ status: 'Reopened' });
  });

  // --- PART 2: DEPARTMENT OFFICER (SCOPED) & SUPER ADMIN WORKSPACE ---
  function handleListDepartmentOrAdminComplaints(req: AuthenticatedRequest, res: Response) {
    syncComplaintSlaBreaches();
    const user = req.authUser!;
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const requestedDepartment = typeof req.query.department === 'string' ? req.query.department.trim() : '';
    const priority = typeof req.query.priority === 'string' ? req.query.priority.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';

    if (
      user.role === 'officer' &&
      requestedDepartment &&
      requestedDepartment !== 'All' &&
      requestedDepartment !== user.department
    ) {
      res.status(403).json({
        error: 'Access denied: officers can only access complaints in their assigned department.',
      });
      return;
    }

    const department = user.role === 'officer' ? user.department : requestedDepartment;

    let sql = `
      SELECT c.*, u.name as citizen_name, u.email as citizen_email
      FROM complaints c
      JOIN users u ON c.user_id = u.id
      WHERE c.user_id != 'prototype-public-sample'
    `;
    const params: string[] = [];
    if (category && category !== 'All') {
      sql += ' AND c.category = ?';
      params.push(category);
    }
    if (department && department !== 'All') {
      sql += ' AND c.department = ?';
      params.push(department);
    }
    if (priority && priority !== 'All') {
      sql += ' AND c.priority = ?';
      params.push(priority);
    }
    if (status && status !== 'All') {
      sql += ' AND c.status = ?';
      params.push(status);
    }
    sql += `
      ORDER BY
        CASE WHEN c.status != 'Resolved' AND c.is_overdue = 1 THEN 0 ELSE 1 END,
        c.upvotes_count DESC,
        c.updated_at DESC
    `;

    const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    res.json({
      complaints: rows.map((c) => formatComplaintDto(c)),
    });
  }

  function handleGetDepartmentOrAdminComplaintDetail(req: AuthenticatedRequest, res: Response) {
    syncComplaintSlaBreaches();
    const user = req.authUser!;
    const c = db
      .prepare(
        `SELECT c.*, u.name as citizen_name, u.email as citizen_email
         FROM complaints c
         JOIN users u ON c.user_id = u.id
         WHERE c.id = ?`
      )
      .get(req.params.id) as Record<string, unknown> | undefined;

    if (!c) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    if (user.role === 'officer' && c.department !== user.department) {
      res.status(403).json({
        error: 'Access denied: this complaint belongs to another department.',
      });
      return;
    }

    const events = db
      .prepare(
        `SELECT id, event_type, from_status, status, public_note, internal_note, audit_summary, actor_id, actor_name, actor_role, created_at
         FROM complaint_events
         WHERE complaint_id = ?
         ORDER BY created_at DESC`
      )
      .all(req.params.id) as Array<Record<string, unknown>>;

    const duplicatePeers = findDuplicatePeersForComplaint(c).filter(
      (peer) => user.role === 'super_admin' || peer.department === user.department
    );

    res.json({
      complaint: formatComplaintDto(c),
      duplicatePeers,
      auditLog: events.map((e) => ({
        id: e.id,
        eventType: e.event_type,
        fromStatus: e.from_status,
        status: e.status,
        publicNote: e.public_note,
        internalNote: e.internal_note,
        auditSummary: e.audit_summary,
        actorName: e.actor_name,
        actorRole: e.actor_role,
        createdAt: e.created_at,
      })),
    });
  }

  function handleUpdateDepartmentOrAdminComplaint(req: AuthenticatedRequest, res: Response) {
    const actor = req.authUser!;
    const existing = db
      .prepare('SELECT * FROM complaints WHERE id = ?')
      .get(req.params.id) as
      | {
          id: string;
          user_id: string;
          reference_no: string;
          title: string;
          category: string;
          department: string;
          priority: string;
          status: ComplaintStatus;
          assigned_to: string | null;
          resolution_notes: string;
          resolved_at: string | null;
        }
      | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    if (actor.role === 'officer' && existing.department !== actor.department) {
      res.status(403).json({
        error: 'Access denied: officers cannot update complaints belonging to another department.',
      });
      return;
    }

    const body = req.body ?? {};
    const requestedDepartment = typeof body.department === 'string' ? body.department.trim() : '';
    if (
      actor.role === 'officer' &&
      requestedDepartment &&
      requestedDepartment !== actor.department
    ) {
      res.status(403).json({
        error: 'Only a Super Admin can reassign a complaint to another department.',
      });
      return;
    }

    const nextStatus = typeof body.status === 'string' && body.status ? (body.status as ComplaintStatus) : existing.status;
    const nextCategory =
      typeof body.category === 'string' && CIVIC_CATEGORIES.includes(body.category as (typeof CIVIC_CATEGORIES)[number])
        ? body.category
        : existing.category;
    const nextDepartment =
      actor.role === 'super_admin' &&
      requestedDepartment &&
      CIVIC_DEPARTMENTS.includes(requestedDepartment as (typeof CIVIC_DEPARTMENTS)[number])
        ? requestedDepartment
        : existing.department;
    const nextPriority =
      typeof body.priority === 'string' && CIVIC_PRIORITIES.includes(body.priority as (typeof CIVIC_PRIORITIES)[number])
        ? body.priority
        : existing.priority;
    const nextAssignedTo =
      typeof body.assignedTo === 'string' ? body.assignedTo.trim().slice(0, 140) : existing.assigned_to || '';
    const publicNote = typeof body.publicNote === 'string' ? body.publicNote.trim().slice(0, 1000) : '';
    const internalNote = typeof body.internalNote === 'string' ? body.internalNote.trim().slice(0, 1000) : '';
    const resolutionNotes =
      typeof body.resolutionNotes === 'string'
        ? body.resolutionNotes.trim().slice(0, 1500)
        : existing.resolution_notes;

    // Enforce strict state transition matrix
    if (nextStatus !== existing.status) {
      const allowed = ALLOWED_TRANSITIONS[existing.status] || [];
      if (!allowed.includes(nextStatus)) {
        res.status(400).json({
          error: `Invalid status transition: ${existing.status} -> ${nextStatus}. Allowed next: ${allowed.join(', ') || 'None'}.`,
        });
        return;
      }
      if (nextStatus === 'Resolved' && resolutionNotes.length < 5) {
        res.status(400).json({
          error: 'Please enter resolution notes before marking a complaint as Resolved.',
        });
        return;
      }
    }

    const now = new Date().toISOString();
    const resolvedAt = nextStatus === 'Resolved' ? now : nextStatus === 'Reopened' ? null : existing.resolved_at;

    db.prepare(
      `UPDATE complaints
       SET category = ?, department = ?, priority = ?, status = ?, assigned_to = ?, resolution_notes = ?, updated_at = ?, resolved_at = ?
       WHERE id = ?`
    ).run(
      nextCategory,
      nextDepartment,
      nextPriority,
      nextStatus,
      nextAssignedTo || null,
      resolutionNotes,
      now,
      resolvedAt,
      existing.id
    );

    const changes: string[] = [];
    if (nextStatus !== existing.status) changes.push(`Status: ${existing.status} -> ${nextStatus}`);
    if (nextCategory !== existing.category) changes.push(`Category: ${existing.category} -> ${nextCategory}`);
    if (nextDepartment !== existing.department) changes.push(`Department: ${existing.department} -> ${nextDepartment}`);
    if (nextPriority !== existing.priority) changes.push(`Priority: ${existing.priority} -> ${nextPriority}`);
    if (nextAssignedTo && nextAssignedTo !== (existing.assigned_to || '')) {
      changes.push(`Assigned: ${nextAssignedTo}`);
    }
    if (publicNote) changes.push('Added public note');
    if (internalNote) changes.push('Added internal note');

    const eventType =
      nextStatus !== existing.status
        ? 'status_change'
        : nextDepartment !== existing.department || nextAssignedTo !== (existing.assigned_to || '')
        ? 'assignment'
        : internalNote && !publicNote
        ? 'internal_note'
        : 'public_note';

    const effectivePublicNote =
      publicNote ||
      (nextStatus === 'Resolved' ? resolutionNotes : '') ||
      (nextStatus !== existing.status
        ? `Status updated to ${nextStatus}${nextDepartment ? ` (${nextDepartment})` : ''}.`
        : nextDepartment !== existing.department
        ? `Reallocated to ${nextDepartment}.`
        : '');

    db.prepare(
      `INSERT INTO complaint_events (
        id, complaint_id, event_type, from_status, status, public_note, internal_note, audit_summary, actor_id, actor_name, actor_role, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      `evt_${crypto.randomUUID()}`,
      existing.id,
      eventType,
      existing.status,
      nextStatus,
      effectivePublicNote,
      internalNote,
      changes.join(' | ') || 'Officer updated complaint record',
      actor.id,
      actor.name,
      actor.role,
      now
    );

    // Notify citizen if status/assignment/public note changed (never leak internalNote!)
    if (nextStatus !== existing.status || nextDepartment !== existing.department || publicNote) {
      createNotification(
        existing.user_id,
        `Update on ${existing.reference_no}: ${nextStatus}`,
        effectivePublicNote || `Your complaint "${existing.title}" has been updated by ${nextDepartment}.`,
        '/dashboard/complaints'
      );
    }

    res.json({ ok: true, status: nextStatus });
  }

  function handleDepartmentOrAdminAnalytics(req: AuthenticatedRequest, res: Response) {
    const user = req.authUser!;
    let sql = `
      SELECT status, category, department, priority, created_at, resolved_at
      FROM complaints
      WHERE user_id != 'prototype-public-sample'
    `;
    const params: string[] = [];
    if (user.role === 'officer') {
      sql += ' AND department = ?';
      params.push(user.department);
    }

    const rows = db.prepare(sql).all(...params) as Array<{
      status: string;
      category: string;
      department: string;
      priority: string;
      created_at: string;
      resolved_at: string | null;
    }>;

    const byStatus: Record<string, number> = {};
    const byCategory: Record<string, number> = {};
    const byDepartment: Record<string, number> = {};
    let totalResolutionMs = 0;
    let resolvedWithTimestamps = 0;

    for (const r of rows) {
      byStatus[r.status] = (byStatus[r.status] || 0) + 1;
      byCategory[r.category] = (byCategory[r.category] || 0) + 1;
      byDepartment[r.department] = (byDepartment[r.department] || 0) + 1;
      if (r.status === 'Resolved' && r.resolved_at) {
        const diff = new Date(r.resolved_at).getTime() - new Date(r.created_at).getTime();
        if (Number.isFinite(diff) && diff >= 0) {
          totalResolutionMs += diff;
          resolvedWithTimestamps += 1;
        }
      }
    }

    const averageResolutionHours =
      resolvedWithTimestamps > 0
        ? Number((totalResolutionMs / resolvedWithTimestamps / (1000 * 60 * 60)).toFixed(1))
        : null;

    res.json({
      totalComplaints: rows.length,
      byStatus,
      byCategory,
      byDepartment,
      resolvedCount: resolvedWithTimestamps,
      averageResolutionHours,
    });
  }

  function handleDepartmentOrAdminMapAreas(req: AuthenticatedRequest, res: Response) {
    const user = req.authUser!;
    if (user.role === 'officer' && !user.department) {
      res.status(403).json({
        error: 'Department Officer account with an assigned department is required.',
      });
      return;
    }

    const requestedDept = typeof req.query.department === 'string' ? req.query.department.trim() : '';
    if (user.role === 'officer' && requestedDept && requestedDept !== user.department) {
      res.status(403).json({
        error: 'Access denied: officers can only view map areas for their assigned department.',
      });
      return;
    }

    syncComplaintSlaBreaches();

    const baseWhere = ["user_id != 'prototype-public-sample'", 'lat IS NOT NULL', 'lng IS NOT NULL'];
    const baseParams: string[] = [];

    if (user.role === 'officer') {
      baseWhere.push('department = ?');
      baseParams.push(user.department);
    }

    const availableCatRows = db
      .prepare(`SELECT DISTINCT category FROM complaints WHERE ${baseWhere.join(' AND ')}`)
      .all(...baseParams) as Array<{ category: string }>;
    const catSet = new Set(availableCatRows.map((r) => r.category).filter(Boolean));
    const availableCategories = CIVIC_CATEGORIES.filter((cat) => catSet.has(cat));
    for (const extraCat of catSet) {
      if (!availableCategories.includes(extraCat as (typeof CIVIC_CATEGORIES)[number])) {
        availableCategories.push(extraCat as (typeof CIVIC_CATEGORIES)[number]);
      }
    }

    const categoryFilter = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim() : '';

    const whereClauses = [...baseWhere];
    const queryParams = [...baseParams];
    if (categoryFilter && categoryFilter !== 'All') {
      whereClauses.push('category = ?');
      queryParams.push(categoryFilter);
    }
    if (statusFilter && statusFilter !== 'All') {
      whereClauses.push('status = ?');
      queryParams.push(statusFilter);
    }

    const rows = db
      .prepare(
        `SELECT general_area, category, status, lat, lng, is_overdue
         FROM complaints
         WHERE ${whereClauses.join(' AND ')}`
      )
      .all(...queryParams) as Array<{
      general_area: string | null;
      category: string;
      status: string;
      lat: number;
      lng: number;
      is_overdue: number;
    }>;

    const areaMap = new Map<
      string,
      {
        area: string;
        areaKey: string;
        latSum: number;
        lngSum: number;
        openCount: number;
        overdueCount: number;
        resolvedCount: number;
        totalCount: number;
        byCategory: Record<string, number>;
      }
    >();

    for (const r of rows) {
      if (typeof r.lat !== 'number' || typeof r.lng !== 'number' || !Number.isFinite(r.lat) || !Number.isFinite(r.lng)) {
        continue;
      }
      const normalizedAreaName = (typeof r.general_area === 'string' ? r.general_area : '')
        .trim()
        .replace(/\s+/g, ' ');
      const displayArea = normalizedAreaName || 'Municipal Ward Area';
      const areaKey = displayArea.toLowerCase();

      let entry = areaMap.get(areaKey);
      if (!entry) {
        entry = {
          area: displayArea,
          areaKey,
          latSum: 0,
          lngSum: 0,
          openCount: 0,
          overdueCount: 0,
          resolvedCount: 0,
          totalCount: 0,
          byCategory: {},
        };
        areaMap.set(areaKey, entry);
      }

      entry.latSum += r.lat;
      entry.lngSum += r.lng;
      entry.totalCount += 1;
      if (r.status === 'Resolved') {
        entry.resolvedCount += 1;
      } else {
        entry.openCount += 1;
        if (Boolean(r.is_overdue)) {
          entry.overdueCount += 1;
        }
      }
      const catKey = (r.category || 'Other Civic Issue').trim() || 'Other Civic Issue';
      entry.byCategory[catKey] = (entry.byCategory[catKey] || 0) + 1;
    }

    const areas = Array.from(areaMap.values())
      .map((entry) => ({
        area: entry.area,
        areaKey: entry.areaKey,
        lat: Number((entry.latSum / entry.totalCount).toFixed(3)),
        lng: Number((entry.lngSum / entry.totalCount).toFixed(3)),
        openCount: entry.openCount,
        overdueCount: entry.overdueCount,
        resolvedCount: entry.resolvedCount,
        totalCount: entry.totalCount,
        byCategory: entry.byCategory,
      }))
      .sort(
        (a, b) =>
          b.openCount - a.openCount ||
          b.overdueCount - a.overdueCount ||
          b.totalCount - a.totalCount ||
          a.area.localeCompare(b.area)
      );

    res.json({
      areas,
      availableCategories,
      scope: user.role === 'officer' ? 'department' : 'all',
      department: user.role === 'officer' ? user.department : null,
    });
  }

  function handleMergeDuplicateComplaints(req: AuthenticatedRequest, res: Response) {
    const actor = req.authUser!;
    const primary = db
      .prepare('SELECT * FROM complaints WHERE id = ?')
      .get(req.params.id) as
      | {
          id: string;
          reference_no: string;
          user_id: string;
          department: string;
          status: ComplaintStatus;
          duplicate_group_id: string | null;
          merged_into_id: string | null;
        }
      | undefined;

    if (!primary) {
      res.status(404).json({ error: 'Primary complaint not found.' });
      return;
    }
    if (actor.role === 'officer' && primary.department !== actor.department) {
      res.status(403).json({
        error: 'Access denied: officers can only merge complaints within their assigned department.',
      });
      return;
    }
    if (primary.status === 'Resolved' || primary.merged_into_id) {
      res.status(400).json({ error: 'Primary complaint must be open and unmerged.' });
      return;
    }

    const rawIds = Array.isArray(req.body?.duplicateIds) ? req.body.duplicateIds : [];
    const duplicateIds: string[] = Array.from(
      new Set(
        rawIds
          .filter((id: unknown): id is string => typeof id === 'string' && id.trim().length > 0)
          .map((id: string) => id.trim())
          .filter((id: string) => id !== primary.id)
      )
    );

    if (duplicateIds.length === 0) {
      res.status(400).json({ error: 'Select at least one duplicate complaint to merge.' });
      return;
    }

    const placeholders = duplicateIds.map(() => '?').join(',');
    const dupRows = db
      .prepare(
        `SELECT id, reference_no, user_id, title, department, status, merged_into_id, duplicate_group_id
         FROM complaints
         WHERE id IN (${placeholders}) AND user_id != 'prototype-public-sample'`
      )
      .all(...duplicateIds) as Array<{
      id: string;
      reference_no: string;
      user_id: string;
      title: string;
      department: string;
      status: ComplaintStatus;
      merged_into_id: string | null;
      duplicate_group_id: string | null;
    }>;

    if (dupRows.length === 0) {
      res.status(404).json({ error: 'No matching duplicate complaints found.' });
      return;
    }
    if (actor.role === 'officer' && dupRows.some((d) => d.department !== actor.department)) {
      res.status(403).json({
        error: 'Access denied: officers cannot merge complaints from another department.',
      });
      return;
    }

    const groupId = primary.duplicate_group_id || `grp_${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const mergedRefs: string[] = [];

    db.exec('BEGIN TRANSACTION;');
    try {
      db.prepare(`UPDATE complaints SET duplicate_group_id = ?, updated_at = ? WHERE id = ?`).run(
        groupId,
        now,
        primary.id
      );

      for (const dup of dupRows) {
        if (dup.status === 'Resolved' || dup.merged_into_id) continue;
        mergedRefs.push(dup.reference_no);

        // Consolidate unique citizen upvotes onto primary
        const dupVotes = db
          .prepare('SELECT user_id, created_at FROM complaint_upvotes WHERE complaint_id = ?')
          .all(dup.id) as Array<{ user_id: string; created_at: string }>;
        for (const v of dupVotes) {
          db.prepare(
            'INSERT OR IGNORE INTO complaint_upvotes (complaint_id, user_id, created_at) VALUES (?, ?, ?)'
          ).run(primary.id, v.user_id, v.created_at);
        }
        // Also count the duplicate reporter as supporting the primary complaint if distinct
        if (dup.user_id !== primary.user_id) {
          db.prepare(
            'INSERT OR IGNORE INTO complaint_upvotes (complaint_id, user_id, created_at) VALUES (?, ?, ?)'
          ).run(primary.id, dup.user_id, now);
        }

        const dupResolutionNote = `Merged into primary complaint #${primary.reference_no}.`;
        db.prepare(
          `UPDATE complaints
           SET status = 'Resolved',
               merged_into_id = ?,
               duplicate_group_id = ?,
               resolution_notes = ?,
               is_overdue = 0,
               resolved_at = ?,
               updated_at = ?
           WHERE id = ?`
        ).run(primary.id, groupId, dupResolutionNote, now, now, dup.id);

        db.prepare(
          `INSERT INTO complaint_events (
            id, complaint_id, event_type, from_status, status, public_note, internal_note, audit_summary, actor_id, actor_name, actor_role, created_at
          ) VALUES (?, ?, 'merge', ?, 'Resolved', ?, '', ?, ?, ?, ?, ?)`
        ).run(
          `evt_${crypto.randomUUID()}`,
          dup.id,
          dup.status,
          dupResolutionNote,
          `Merged duplicate ${dup.reference_no} into ${primary.reference_no}`,
          actor.id,
          actor.name,
          actor.role,
          now
        );
      }

      if (mergedRefs.length === 0) {
        db.exec('ROLLBACK;');
        res.status(400).json({ error: 'Selected complaints are already resolved or merged.' });
        return;
      }

      const cntRow = db
        .prepare('SELECT COUNT(*) as cnt FROM complaint_upvotes WHERE complaint_id = ?')
        .get(primary.id) as { cnt: number };
      db.prepare('UPDATE complaints SET upvotes_count = ? WHERE id = ?').run(cntRow.cnt, primary.id);

      db.prepare(
        `INSERT INTO complaint_events (
          id, complaint_id, event_type, from_status, status, public_note, internal_note, audit_summary, actor_id, actor_name, actor_role, created_at
        ) VALUES (?, ?, 'merge', ?, ?, ?, '', ?, ?, ?, ?, ?)`
      ).run(
        `evt_${crypto.randomUUID()}`,
        primary.id,
        primary.status,
        primary.status,
        `Consolidated ${mergedRefs.length} nearby duplicate report(s): ${mergedRefs.map((r) => `#${r}`).join(', ')}.`,
        `Merged ${mergedRefs.join(', ')} into ${primary.reference_no}`,
        actor.id,
        actor.name,
        actor.role,
        now
      );

      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    for (const dup of dupRows) {
      if (mergedRefs.includes(dup.reference_no) && dup.user_id !== 'prototype-public-sample') {
        createNotification(
          dup.user_id,
          `Complaint ${dup.reference_no} Merged`,
          `Your complaint "${dup.title}" was grouped with nearby primary grievance #${primary.reference_no} for unified resolution.`,
          '/dashboard/complaints'
        );
      }
    }

    res.json({ ok: true, mergedRefs, duplicateGroupId: groupId });
  }

  app.get('/api/admin/complaints', requireAuth, requireSuperAdmin, handleListDepartmentOrAdminComplaints);
  app.get('/api/officer/complaints', requireAuth, requireOfficerOrSuperAdmin, handleListDepartmentOrAdminComplaints);

  app.get('/api/admin/complaints/:id', requireAuth, requireSuperAdmin, handleGetDepartmentOrAdminComplaintDetail);
  app.get('/api/officer/complaints/:id', requireAuth, requireOfficerOrSuperAdmin, handleGetDepartmentOrAdminComplaintDetail);

  app.patch('/api/admin/complaints/:id', requireAuth, requireSuperAdmin, handleUpdateDepartmentOrAdminComplaint);
  app.patch('/api/officer/complaints/:id', requireAuth, requireOfficerOrSuperAdmin, handleUpdateDepartmentOrAdminComplaint);

  app.post('/api/admin/complaints/:id/merge', requireAuth, requireSuperAdmin, handleMergeDuplicateComplaints);
  app.post('/api/officer/complaints/:id/merge', requireAuth, requireOfficerOrSuperAdmin, handleMergeDuplicateComplaints);

  app.get('/api/admin/analytics', requireAuth, requireSuperAdmin, handleDepartmentOrAdminAnalytics);
  app.get('/api/officer/analytics', requireAuth, requireOfficerOrSuperAdmin, handleDepartmentOrAdminAnalytics);

  app.get('/api/admin/map-areas', requireAuth, requireSuperAdmin, handleDepartmentOrAdminMapAreas);
  app.get('/api/officer/map-areas', requireAuth, requireOfficerOrSuperAdmin, handleDepartmentOrAdminMapAreas);

  // Strictly department-scoped Officer Overview endpoint
  app.get('/api/officer/overview', requireAuth, requireOfficerOrSuperAdmin, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (user.role !== 'officer' || !user.department) {
      res.status(403).json({
        error: 'Department Officer account with an assigned department is required.',
      });
      return;
    }

    syncComplaintSlaBreaches();

    const rows = db
      .prepare(
        `SELECT id, reference_no, title, category, department, priority, status,
                general_area, assigned_to, sla_hours, sla_deadline_at, is_overdue,
                escalated_to, created_at, updated_at, resolved_at, merged_into_id
         FROM complaints
         WHERE department = ? AND user_id != 'prototype-public-sample'`
      )
      .all(user.department) as Array<{
      id: string;
      reference_no: string;
      title: string;
      category: string;
      department: string;
      priority: 'Low' | 'Medium' | 'High' | 'Urgent';
      status: ComplaintStatus;
      general_area: string;
      assigned_to: string | null;
      sla_hours: number;
      sla_deadline_at: string;
      is_overdue: number;
      escalated_to: string;
      created_at: string;
      updated_at: string;
      resolved_at: string | null;
      merged_into_id: string | null;
    }>;

    const nowMs = Date.now();
    const todayUtcPrefix = new Date(nowMs).toISOString().slice(0, 10);
    const shortOfficerName = user.name.replace(/\s*\([^)]*\)\s*/g, '').trim().toLowerCase();
    const fullOfficerName = user.name.trim().toLowerCase();
    const officerEmailLower = user.email.trim().toLowerCase();
    const officerEmpLower = (user.employee_id || '').trim().toLowerCase();

    const isAssignedToCurrentOfficer = (assignedTo: string | null): boolean => {
      if (!assignedTo) return false;
      const norm = assignedTo.trim().toLowerCase();
      if (!norm) return false;
      if (shortOfficerName && norm.includes(shortOfficerName)) return true;
      if (fullOfficerName && norm.includes(fullOfficerName)) return true;
      if (officerEmailLower && norm.includes(officerEmailLower)) return true;
      if (officerEmpLower && norm.includes(officerEmpLower)) return true;
      return false;
    };

    const priorityRank: Record<string, number> = {
      Urgent: 0,
      High: 1,
      Medium: 2,
      Low: 3,
    };

    let openCount = 0;
    let assignedToMeCount = 0;
    let overdueCount = 0;
    let resolvedTodayCount = 0;
    let totalResolutionMs = 0;
    let resolvedWithTimestamps = 0;

    const categoryMap = new Map<string, { count: number; openCount: number }>();
    const openCandidates: Array<{
      id: string;
      referenceNo: string;
      title: string;
      generalArea: string;
      category: string;
      priority: 'Low' | 'Medium' | 'High' | 'Urgent';
      status: ComplaintStatus;
      assignedTo: string | null;
      isOverdue: boolean;
      slaHours: number;
      slaDeadlineAt: string | null;
      createdAt: string;
      deadlineMs: number;
    }> = [];

    for (const r of rows) {
      const catEntry = categoryMap.get(r.category) || { count: 0, openCount: 0 };
      catEntry.count += 1;

      const isResolved = r.status === 'Resolved';
      const isMerged = Boolean(r.merged_into_id);

      if (!isResolved && !isMerged) {
        openCount += 1;
        catEntry.openCount += 1;

        if (isAssignedToCurrentOfficer(r.assigned_to)) {
          assignedToMeCount += 1;
        }

        const sla = computeSlaState({
          createdAt: r.created_at,
          category: r.category,
          department: r.department,
          status: r.status,
          slaHours: r.sla_hours,
          slaDeadlineAt: r.sla_deadline_at,
          escalatedTo: r.escalated_to,
          nowMs,
        });

        if (sla.isOverdue) {
          overdueCount += 1;
        }

        openCandidates.push({
          id: r.id,
          referenceNo: r.reference_no,
          title: r.title,
          generalArea: r.general_area || 'Municipal Ward Area',
          category: r.category,
          priority: r.priority,
          status: r.status,
          assignedTo: r.assigned_to || null,
          isOverdue: sla.isOverdue,
          slaHours: sla.slaHours,
          slaDeadlineAt: r.sla_deadline_at || null,
          createdAt: r.created_at,
          deadlineMs: new Date(sla.deadlineAt).getTime() || nowMs,
        });
      }

      if (isResolved) {
        const closedTimestamp = r.resolved_at || r.updated_at;
        if (closedTimestamp && closedTimestamp.slice(0, 10) === todayUtcPrefix) {
          resolvedTodayCount += 1;
        }
        if (r.resolved_at) {
          const diff = new Date(r.resolved_at).getTime() - new Date(r.created_at).getTime();
          if (Number.isFinite(diff) && diff >= 0) {
            totalResolutionMs += diff;
            resolvedWithTimestamps += 1;
          }
        }
      }

      categoryMap.set(r.category, catEntry);
    }

    const averageResolutionHours =
      resolvedWithTimestamps > 0
        ? Number((totalResolutionMs / resolvedWithTimestamps / (1000 * 60 * 60)).toFixed(1))
        : null;

    const byCategory = Array.from(categoryMap.entries())
      .map(([category, counts]) => ({
        category,
        count: counts.count,
        openCount: counts.openCount,
      }))
      .sort((a, b) => b.count - a.count || b.openCount - a.openCount || a.category.localeCompare(b.category));

    const priorityQueue = openCandidates
      .sort((a, b) => {
        if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
        const pa = priorityRank[a.priority] ?? 9;
        const pb = priorityRank[b.priority] ?? 9;
        if (pa !== pb) return pa - pb;
        if (a.deadlineMs !== b.deadlineMs) return a.deadlineMs - b.deadlineMs;
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      })
      .slice(0, 5)
      .map(({ deadlineMs: _deadlineMs, ...rest }) => rest);

    const recentEventRows = db
      .prepare(
        `SELECT ce.id, ce.complaint_id, c.reference_no, c.title AS complaint_title,
                ce.event_type, ce.from_status, ce.status, ce.public_note,
                ce.audit_summary, ce.actor_name, ce.actor_role, ce.created_at
         FROM complaint_events ce
         INNER JOIN complaints c ON c.id = ce.complaint_id
         WHERE c.department = ? AND c.user_id != 'prototype-public-sample'
         ORDER BY ce.created_at DESC
         LIMIT 8`
      )
      .all(user.department) as Array<{
      id: string;
      complaint_id: string;
      reference_no: string;
      complaint_title: string;
      event_type: string;
      from_status: string;
      status: ComplaintStatus;
      public_note: string;
      audit_summary: string;
      actor_name: string;
      actor_role: string;
      created_at: string;
    }>;

    res.json({
      department: user.department,
      todayIso: new Date(nowMs).toISOString(),
      summary: {
        assignedToMeCount,
        openCount,
        overdueCount,
        resolvedTodayCount,
        averageResolutionHours,
        totalDepartmentComplaints: rows.length,
      },
      byCategory,
      priorityQueue,
      recentActivity: recentEventRows.map((e) => ({
        id: e.id,
        complaintId: e.complaint_id,
        referenceNo: e.reference_no,
        complaintTitle: e.complaint_title,
        eventType: e.event_type,
        fromStatus: e.from_status,
        status: e.status,
        publicNote: e.public_note,
        auditSummary: e.audit_summary,
        actorName: e.actor_name,
        actorRole: e.actor_role,
        createdAt: e.created_at,
      })),
    });
  });

  // --- SUPER ADMIN OFFICER MANAGEMENT (/api/admin/officers*) ---
  app.get('/api/admin/officers', requireAuth, requireSuperAdmin, (_req, res) => {
    const requests = db
      .prepare(
        `SELECT id, name, email, department, designation, employee_id, reason, status, rejection_reason,
                reviewed_by_name, reviewed_at, user_id, created_at
         FROM officer_access_requests
         ORDER BY CASE WHEN status = 'Pending' THEN 0 ELSE 1 END, created_at DESC`
      )
      .all() as Array<Record<string, unknown>>;

    const officers = db
      .prepare(
        `SELECT id, name, email, department, designation, employee_id, status, created_at
         FROM users
         WHERE role = 'officer'
         ORDER BY CASE WHEN status = 'active' THEN 0 ELSE 1 END, created_at DESC`
      )
      .all() as Array<Record<string, unknown>>;

    const auditLog = db
      .prepare(
        `SELECT id, action, target_user_id, request_id, target_name, target_email, department, reason,
                actor_id, actor_name, actor_role, created_at
         FROM officer_audit_logs
         ORDER BY created_at DESC`
      )
      .all() as Array<Record<string, unknown>>;

    res.json({
      requests: requests.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        department: r.department,
        designation: r.designation,
        employeeId: r.employee_id,
        reason: r.reason,
        status: r.status,
        rejectionReason: r.rejection_reason,
        reviewedByName: r.reviewed_by_name,
        reviewedAt: r.reviewed_at,
        userId: r.user_id,
        createdAt: r.created_at,
      })),
      officers: officers.map((o) => ({
        id: o.id,
        name: o.name,
        email: o.email,
        department: o.department,
        designation: o.designation,
        employeeId: o.employee_id,
        status: o.status,
        createdAt: o.created_at,
      })),
      auditLog: auditLog.map((a) => ({
        id: a.id,
        action: a.action,
        targetUserId: a.target_user_id,
        requestId: a.request_id,
        targetName: a.target_name,
        targetEmail: a.target_email,
        department: a.department,
        reason: a.reason,
        actorName: a.actor_name,
        actorRole: a.actor_role,
        createdAt: a.created_at,
      })),
    });
  });

  app.post('/api/admin/officers/requests/:id/approve', requireAuth, requireSuperAdmin, (req: AuthenticatedRequest, res) => {
    const superAdmin = req.authUser!;
    const reqRow = db
      .prepare('SELECT * FROM officer_access_requests WHERE id = ?')
      .get(req.params.id) as
      | {
          id: string;
          name: string;
          email: string;
          department: string;
          designation: string;
          employee_id: string;
          reason: string;
          password_hash: string;
          status: string;
        }
      | undefined;

    if (!reqRow) {
      res.status(404).json({ error: 'Officer access request not found.' });
      return;
    }
    if (reqRow.status !== 'Pending') {
      res.status(400).json({ error: `This request has already been ${reqRow.status.toLowerCase()}.` });
      return;
    }

    const existingUser = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(reqRow.email.toLowerCase());
    if (existingUser) {
      res.status(409).json({ error: 'A user account with this email already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const newOfficerId = `usr_off_${crypto.randomUUID()}`;
    let temporaryPassword: string | null = null;
    let effectiveHash = reqRow.password_hash;
    if (!effectiveHash) {
      temporaryPassword = `JS-${crypto.randomBytes(4).toString('hex').toUpperCase()}!9`;
      effectiveHash = hashPassword(temporaryPassword);
    }

    db.exec('BEGIN TRANSACTION;');
    try {
      db.prepare(
        `INSERT INTO users (
          id, name, email, password_hash, role, department, status, ward, city,
          designation, employee_id, preferred_lang, reduced_motion, consent_accepted, created_at
        ) VALUES (?, ?, ?, ?, 'officer', ?, 'active', ?, 'Bengaluru East', ?, ?, 'en', 0, 1, ?)`
      ).run(
        newOfficerId,
        reqRow.name,
        reqRow.email.toLowerCase(),
        effectiveHash,
        reqRow.department,
        reqRow.department,
        reqRow.designation,
        reqRow.employee_id,
        now
      );

      db.prepare(
        `UPDATE officer_access_requests
         SET status = 'Approved', reviewed_by_id = ?, reviewed_by_name = ?, reviewed_at = ?, user_id = ?
         WHERE id = ?`
      ).run(superAdmin.id, superAdmin.name, now, newOfficerId, reqRow.id);

      db.prepare(
        `INSERT INTO officer_audit_logs (
          id, action, target_user_id, request_id, target_name, target_email, department, reason,
          actor_id, actor_name, actor_role, created_at
        ) VALUES (?, 'approved', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        `offaud_${crypto.randomUUID()}`,
        newOfficerId,
        reqRow.id,
        reqRow.name,
        reqRow.email.toLowerCase(),
        reqRow.department,
        `Approved request (${reqRow.designation}, ${reqRow.employee_id})`,
        superAdmin.id,
        superAdmin.name,
        superAdmin.role,
        now
      );
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    res.json({
      ok: true,
      temporaryPassword,
      officer: {
        id: newOfficerId,
        name: reqRow.name,
        email: reqRow.email.toLowerCase(),
        department: reqRow.department,
        designation: reqRow.designation,
        employeeId: reqRow.employee_id,
        status: 'active',
        createdAt: now,
      },
    });
  });

  app.post('/api/admin/officers/requests/:id/reject', requireAuth, requireSuperAdmin, (req: AuthenticatedRequest, res) => {
    const superAdmin = req.authUser!;
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 500) : '';
    if (reason.length < 5) {
      res.status(400).json({ error: 'Please provide a rejection reason (at least 5 characters).' });
      return;
    }

    const reqRow = db
      .prepare('SELECT id, name, email, department, status FROM officer_access_requests WHERE id = ?')
      .get(req.params.id) as
      | { id: string; name: string; email: string; department: string; status: string }
      | undefined;

    if (!reqRow) {
      res.status(404).json({ error: 'Officer access request not found.' });
      return;
    }
    if (reqRow.status !== 'Pending') {
      res.status(400).json({ error: `This request has already been ${reqRow.status.toLowerCase()}.` });
      return;
    }

    const now = new Date().toISOString();
    db.exec('BEGIN TRANSACTION;');
    try {
      db.prepare(
        `UPDATE officer_access_requests
         SET status = 'Rejected', rejection_reason = ?, reviewed_by_id = ?, reviewed_by_name = ?, reviewed_at = ?
         WHERE id = ?`
      ).run(reason, superAdmin.id, superAdmin.name, now, reqRow.id);

      db.prepare(
        `INSERT INTO officer_audit_logs (
          id, action, target_user_id, request_id, target_name, target_email, department, reason,
          actor_id, actor_name, actor_role, created_at
        ) VALUES (?, 'rejected', NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        `offaud_${crypto.randomUUID()}`,
        reqRow.id,
        reqRow.name,
        reqRow.email.toLowerCase(),
        reqRow.department,
        reason,
        superAdmin.id,
        superAdmin.name,
        superAdmin.role,
        now
      );
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    res.json({ ok: true });
  });

  app.post('/api/admin/officers/:id/suspend', requireAuth, requireSuperAdmin, (req: AuthenticatedRequest, res) => {
    const superAdmin = req.authUser!;
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim().slice(0, 500)
        : 'Suspended by Super Admin';

    const officer = db
      .prepare("SELECT id, name, email, department, status FROM users WHERE id = ? AND role = 'officer'")
      .get(req.params.id) as
      | { id: string; name: string; email: string; department: string; status: string }
      | undefined;

    if (!officer) {
      res.status(404).json({ error: 'Officer account not found.' });
      return;
    }
    if (officer.status === 'suspended') {
      res.status(400).json({ error: 'Officer account is already suspended.' });
      return;
    }

    const now = new Date().toISOString();
    db.exec('BEGIN TRANSACTION;');
    try {
      db.prepare("UPDATE users SET status = 'suspended' WHERE id = ? AND role = 'officer'").run(officer.id);
      db.prepare(
        `INSERT INTO officer_audit_logs (
          id, action, target_user_id, request_id, target_name, target_email, department, reason,
          actor_id, actor_name, actor_role, created_at
        ) VALUES (?, 'suspended', ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        `offaud_${crypto.randomUUID()}`,
        officer.id,
        officer.name,
        officer.email,
        officer.department,
        reason,
        superAdmin.id,
        superAdmin.name,
        superAdmin.role,
        now
      );
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    res.json({ ok: true, status: 'suspended' });
  });

  app.post('/api/admin/officers/:id/reactivate', requireAuth, requireSuperAdmin, (req: AuthenticatedRequest, res) => {
    const superAdmin = req.authUser!;
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim().slice(0, 500)
        : 'Reactivated by Super Admin';

    const officer = db
      .prepare("SELECT id, name, email, department, status FROM users WHERE id = ? AND role = 'officer'")
      .get(req.params.id) as
      | { id: string; name: string; email: string; department: string; status: string }
      | undefined;

    if (!officer) {
      res.status(404).json({ error: 'Officer account not found.' });
      return;
    }
    if (officer.status === 'active') {
      res.status(400).json({ error: 'Officer account is already active.' });
      return;
    }

    const now = new Date().toISOString();
    db.exec('BEGIN TRANSACTION;');
    try {
      db.prepare("UPDATE users SET status = 'active' WHERE id = ? AND role = 'officer'").run(officer.id);
      db.prepare(
        `INSERT INTO officer_audit_logs (
          id, action, target_user_id, request_id, target_name, target_email, department, reason,
          actor_id, actor_name, actor_role, created_at
        ) VALUES (?, 'reactivated', ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        `offaud_${crypto.randomUUID()}`,
        officer.id,
        officer.name,
        officer.email,
        officer.department,
        reason,
        superAdmin.id,
        superAdmin.name,
        superAdmin.role,
        now
      );
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    res.json({ ok: true, status: 'active' });
  });

  // --- PART 3 & 4: SMART BILL INTERPRETER & DOCUMENT ASSISTANT ---
  app.post(
    '/api/ai/analyze-bill',
    requireAuth,
    aiRateLimit,
    documentUpload.single('file'),
    async (req: AuthenticatedRequest, res) => {
      try {
        if (!req.file) {
          res.status(400).json({ error: 'Please upload a PDF, JPG, or PNG bill (max 10 MB).' });
          return;
        }
        const detected = detectMagicMime(req.file.buffer);
        if (!detected) {
          res.status(400).json({ error: 'Unsupported file format. Upload a valid PDF, JPG, or PNG file.' });
          return;
        }
        const billType =
          req.body?.billType === 'water' || req.body?.billType === 'property_tax'
            ? req.body.billType
            : 'electricity';
        const language = req.body?.language === 'hi' ? 'hi' : 'en';

        const analysis = await analyzeBillDocument({
          billType,
          fileBuffer: req.file.buffer,
          mimeType: detected,
          language,
        });

        res.json({ analysis });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Bill interpretation failed.';
        res.status(502).json({ error: `Unable to analyze bill right now: ${msg}` });
      }
    }
  );

  app.post('/api/bills/compare', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const prevId = typeof req.body?.previousId === 'string' ? req.body.previousId : '';
    const currId = typeof req.body?.currentId === 'string' ? req.body.currentId : '';

    if (!prevId || !currId || prevId === currId) {
      res.status(400).json({ error: 'Please select two distinct saved bills of the same type.' });
      return;
    }

    const prevRow = db
      .prepare("SELECT * FROM saved_analyses WHERE id = ? AND user_id = ? AND kind = 'bill'")
      .get(prevId, user.id) as Record<string, unknown> | undefined;
    const currRow = db
      .prepare("SELECT * FROM saved_analyses WHERE id = ? AND user_id = ? AND kind = 'bill'")
      .get(currId, user.id) as Record<string, unknown> | undefined;

    if (!prevRow || !currRow) {
      res.status(404).json({ error: 'One or both saved bills were not found.' });
      return;
    }
    if (prevRow.bill_type !== currRow.bill_type) {
      res.status(400).json({ error: 'Please compare two bills of the same utility category.' });
      return;
    }

    const prevSummary = JSON.parse(String(prevRow.summary_json || '{}'));
    const currSummary = JSON.parse(String(currRow.summary_json || '{}'));

    const prevAmount =
      typeof prevSummary.totalPayableNumeric === 'number'
        ? prevSummary.totalPayableNumeric
        : Number(String(prevRow.amount_display || '0').replace(/[^0-9.]/g, '')) || 0;
    const currAmount =
      typeof currSummary.totalPayableNumeric === 'number'
        ? currSummary.totalPayableNumeric
        : Number(String(currRow.amount_display || '0').replace(/[^0-9.]/g, '')) || 0;

    const comparison = compareBillsDeterministic({
      previousAmount: prevAmount,
      currentAmount: currAmount,
      previousConsumption:
        typeof prevSummary.consumptionNumeric === 'number' ? prevSummary.consumptionNumeric : null,
      currentConsumption:
        typeof currSummary.consumptionNumeric === 'number' ? currSummary.consumptionNumeric : null,
    });

    res.json({
      billType: prevRow.bill_type,
      previousBill: { id: prevRow.id, title: prevRow.title, billingPeriod: prevSummary.billingPeriod },
      currentBill: { id: currRow.id, title: currRow.title, billingPeriod: currSummary.billingPeriod },
      comparison,
    });
  });

  app.post(
    '/api/ai/analyze-document',
    requireAuth,
    aiRateLimit,
    documentUpload.single('file'),
    async (req: AuthenticatedRequest, res) => {
      try {
        if (!req.file) {
          res.status(400).json({ error: 'Please upload a PDF, JPG, or PNG document (max 10 MB).' });
          return;
        }
        const detected = detectMagicMime(req.file.buffer);
        if (!detected) {
          res.status(400).json({ error: 'Unsupported file format. Upload a valid PDF, JPG, or PNG file.' });
          return;
        }
        const language = req.body?.language === 'hi' ? 'hi' : 'en';

        const analysis = await analyzeOfficialDocument({
          fileBuffer: req.file.buffer,
          mimeType: detected,
          language,
        });

        res.json({ analysis });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Document analysis failed.';
        res.status(502).json({ error: `Unable to analyze document right now: ${msg}` });
      }
    }
  );

  app.post('/api/analyses', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const body = req.body ?? {};
    const kind =
      body.kind === 'bill' || body.kind === 'document' || body.kind === 'comparison'
        ? body.kind
        : null;
    if (!kind) {
      res.status(400).json({ error: 'Invalid analysis type.' });
      return;
    }

    const title = typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 160) : 'Saved Analysis';
    const billType = typeof body.billType === 'string' ? body.billType.trim().slice(0, 40) : '';
    const issuer = typeof body.issuer === 'string' ? body.issuer.trim().slice(0, 140) : '';
    const amountDisplay = typeof body.amountDisplay === 'string' ? body.amountDisplay.trim().slice(0, 60) : '';
    const dueDate = typeof body.dueDate === 'string' ? body.dueDate.trim().slice(0, 80) : '';
    const statusFlag = typeof body.statusFlag === 'string' ? body.statusFlag.trim().slice(0, 120) : '';
    const summaryJson = JSON.stringify(body.summary ?? {});
    const checklistJson = JSON.stringify(Array.isArray(body.checklist) ? body.checklist : []);
    const deadlinesJson = JSON.stringify(Array.isArray(body.deadlines) ? body.deadlines : []);

    const id = `ana_${crypto.randomUUID()}`;
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO saved_analyses (
        id, user_id, kind, bill_type, title, issuer, amount_display, due_date, status_flag,
        summary_json, checklist_json, deadlines_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      user.id,
      kind,
      billType,
      title,
      issuer,
      amountDisplay,
      dueDate,
      statusFlag,
      summaryJson,
      checklistJson,
      deadlinesJson,
      now,
      now
    );

    syncDueDateRemindersForUser(user.id);
    res.status(201).json({ id, createdAt: now });
  });

  app.patch('/api/analyses/:id/checklist', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const checklist = Array.isArray(req.body?.checklist) ? req.body.checklist : null;
    if (!checklist) {
      res.status(400).json({ error: 'Checklist array is required.' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM saved_analyses WHERE id = ? AND user_id = ?')
      .get(req.params.id, user.id);
    if (!existing) {
      res.status(404).json({ error: 'Saved analysis not found.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE saved_analyses SET checklist_json = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(
      JSON.stringify(checklist),
      now,
      req.params.id,
      user.id
    );
    res.json({ ok: true });
  });

  app.delete('/api/analyses/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const result = db
      .prepare('DELETE FROM saved_analyses WHERE id = ? AND user_id = ?')
      .run(req.params.id, req.authUser!.id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Saved analysis not found.' });
      return;
    }
    res.json({ deleted: true });
  });

  // --- PART 5: SCHEME ELIGIBILITY NAVIGATOR ---
  app.get('/api/schemes', (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const level = typeof req.query.level === 'string' ? req.query.level.trim() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    let results = SCHEMES_DATASET;
    if (category && category !== 'All') {
      results = results.filter((s) => s.category === category);
    }
    if (level && level !== 'All') {
      results = results.filter((s) => s.level === level);
    }
    if (q) {
      results = results.filter(
        (s) =>
          s.titleEn.toLowerCase().includes(q) ||
          s.titleHi.toLowerCase().includes(q) ||
          s.ministryEn.toLowerCase().includes(q) ||
          s.benefitEn.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q)
      );
    }

    res.json({
      prototypeLabel: 'Prototype',
      schemes: results,
    });
  });

  app.post('/api/schemes/evaluate', (req, res) => {
    const profile: CitizenEligibilityProfile = {
      age:
        req.body?.age !== undefined && req.body?.age !== '' && req.body?.age !== null
          ? Number(req.body.age)
          : null,
      state: typeof req.body?.state === 'string' ? req.body.state.trim() : '',
      district: typeof req.body?.district === 'string' ? req.body.district.trim() : '',
      occupation: typeof req.body?.occupation === 'string' ? req.body.occupation.trim() : '',
      incomeRange: typeof req.body?.incomeRange === 'string' ? req.body.incomeRange : '',
      education: typeof req.body?.education === 'string' ? req.body.education : '',
      residence:
        req.body?.residence === 'Rural' || req.body?.residence === 'Urban'
          ? req.body.residence
          : '',
      gender:
        req.body?.gender === 'Female' || req.body?.gender === 'Male' || req.body?.gender === 'Other'
          ? req.body.gender
          : '',
      hasRationOrBpl:
        req.body?.hasRationOrBpl === 'yes' || req.body?.hasRationOrBpl === 'no'
          ? req.body.hasRationOrBpl
          : '',
    };

    const evaluations = SCHEMES_DATASET.map((scheme) => ({
      scheme,
      evaluation: evaluateSchemeEligibility(scheme, profile),
    }));

    const order: Record<string, number> = {
      'Likely Eligible': 0,
      'More Information Required': 1,
      'Likely Not Eligible': 2,
    };
    evaluations.sort((a, b) => order[a.evaluation.status] - order[b.evaluation.status]);

    res.json({
      prototypeLabel: 'Prototype',
      disclaimer:
        'A match is not official approval. Official authorities decide eligibility. Verify details on official portals.',
      results: evaluations,
    });
  });

  app.post('/api/saved-schemes', requireAuth, (req: AuthenticatedRequest, res) => {
    const schemeId = typeof req.body?.schemeId === 'string' ? req.body.schemeId.trim() : '';
    const matchStatus = typeof req.body?.matchStatus === 'string' ? req.body.matchStatus.trim() : 'Saved';
    const scheme = SCHEMES_DATASET.find((s) => s.id === schemeId);
    if (!scheme) {
      res.status(404).json({ error: 'Scheme not found.' });
      return;
    }

    const defaultChecklist = scheme.documentsRequiredEn.map((docName, idx) => ({
      id: `chk_${idx}`,
      labelEn: docName,
      labelHi: scheme.documentsRequiredHi[idx] || docName,
      completed: false,
    }));

    const existing = db
      .prepare('SELECT id FROM saved_schemes WHERE user_id = ? AND scheme_id = ?')
      .get(req.authUser!.id, schemeId);

    if (!existing) {
      db.prepare(
        `INSERT INTO saved_schemes (id, user_id, scheme_id, match_status, checklist_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(
        `ss_${crypto.randomUUID()}`,
        req.authUser!.id,
        schemeId,
        matchStatus,
        JSON.stringify(defaultChecklist),
        new Date().toISOString()
      );
    }

    res.status(201).json({ saved: true, schemeId });
  });

  app.patch('/api/saved-schemes/:schemeId/checklist', requireAuth, (req: AuthenticatedRequest, res) => {
    const checklist = Array.isArray(req.body?.checklist) ? req.body.checklist : null;
    if (!checklist) {
      res.status(400).json({ error: 'Checklist array is required.' });
      return;
    }
    const result = db
      .prepare('UPDATE saved_schemes SET checklist_json = ? WHERE user_id = ? AND scheme_id = ?')
      .run(JSON.stringify(checklist), req.authUser!.id, req.params.schemeId);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Saved scheme not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.delete('/api/saved-schemes/:schemeId', requireAuth, (req: AuthenticatedRequest, res) => {
    const schemeId = typeof req.params.schemeId === 'string' ? req.params.schemeId.trim() : '';
    db.prepare('DELETE FROM saved_schemes WHERE user_id = ? AND scheme_id = ?').run(
      req.authUser!.id,
      schemeId
    );
    res.json({ saved: false, schemeId });
  });

  // --- JANSETU GROUNDED ASSISTANT ---
  app.post('/api/assistant/chat', requireAuth, aiRateLimit, async (req: AuthenticatedRequest, res) => {
    try {
      syncComplaintSlaBreaches();
      const user = req.authUser!;
      const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
      const language = normalizeLang(req.body?.language, 'en');
      const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
      const history = rawHistory
        .filter(
          (m: unknown): m is { role: 'user' | 'assistant'; text: string } =>
            typeof m === 'object' &&
            m !== null &&
            ((m as { role?: unknown }).role === 'user' || (m as { role?: unknown }).role === 'assistant') &&
            typeof (m as { text?: unknown }).text === 'string'
        )
        .slice(-6)
        .map((m: { role: 'user' | 'assistant'; text: string }) => ({
          role: m.role,
          text: m.text.slice(0, 600),
        }));

      if (question.length < 2 || question.length > 1000) {
        res.status(400).json({ error: 'Please enter a question between 2 and 1000 characters.' });
        return;
      }

      const sourceCatalog = new Map<string, AssistantSourceRef>();

      const complaints = db
        .prepare(
          `SELECT id, reference_no, title, description, category, department, priority, status,
                  general_area, assigned_to, resolution_notes, sla_hours, sla_deadline_at,
                  is_overdue, escalated_to, upvotes_count, created_at, updated_at, resolved_at
           FROM complaints
           WHERE user_id = ?
           ORDER BY updated_at DESC`
        )
        .all(user.id) as Array<Record<string, unknown>>;

      const userComplaints = complaints.map((c) => {
        const ref = String(c.reference_no);
        const sourceKey = `complaint:${ref}`;
        const sla = computeSlaState({
          createdAt: String(c.created_at),
          category: String(c.category),
          department: String(c.department),
          status: String(c.status),
          slaHours: typeof c.sla_hours === 'number' ? c.sla_hours : null,
          slaDeadlineAt: typeof c.sla_deadline_at === 'string' ? c.sla_deadline_at : null,
          escalatedTo: typeof c.escalated_to === 'string' ? c.escalated_to : '',
        });
        sourceCatalog.set(sourceKey, {
          sourceKey,
          kind: 'complaint',
          id: String(c.id),
          label: `#${ref} · ${String(c.title).slice(0, 48)}`,
        });
        return {
          sourceKey,
          referenceNo: ref,
          title: c.title,
          description: c.description,
          category: c.category,
          department: c.department,
          priority: c.priority,
          status: c.status,
          generalArea: c.general_area,
          assignedTo: c.assigned_to,
          resolutionNotes: c.resolution_notes,
          slaHours: sla.slaHours,
          slaDeadlineAt: sla.deadlineAt,
          isOverdue: sla.isOverdue,
          slaCountdown: sla.countdownLabelEn,
          escalatedTo: sla.isOverdue ? sla.escalationTargetEn : null,
          upvotesCount: c.upvotes_count ?? 0,
          createdAt: c.created_at,
          updatedAt: c.updated_at,
          resolvedAt: c.resolved_at,
        };
      });

      const analyses = db
        .prepare(
          `SELECT id, kind, bill_type, title, issuer, amount_display, due_date, status_flag,
                  summary_json, checklist_json, deadlines_json, created_at
           FROM saved_analyses
           WHERE user_id = ?
           ORDER BY created_at DESC`
        )
        .all(user.id) as Array<Record<string, unknown>>;

      const userBillsAndDocuments = analyses.map((a) => {
        const id = String(a.id);
        const kind = (a.kind as 'bill' | 'document' | 'comparison') || 'bill';
        const sourceKey = `analysis:${id}`;
        let summaryObj: Record<string, unknown> = {};
        let checklistArr: Array<{ text?: string; completed?: boolean }> = [];
        let deadlinesArr: Array<Record<string, unknown>> = [];
        try {
          summaryObj = JSON.parse(String(a.summary_json || '{}'));
        } catch {
          summaryObj = {};
        }
        try {
          checklistArr = JSON.parse(String(a.checklist_json || '[]'));
        } catch {
          checklistArr = [];
        }
        try {
          deadlinesArr = JSON.parse(String(a.deadlines_json || '[]'));
        } catch {
          deadlinesArr = [];
        }

        sourceCatalog.set(sourceKey, {
          sourceKey,
          kind,
          id,
          label: `${String(a.title).slice(0, 50)}`,
        });

        return {
          sourceKey,
          kind,
          billType: a.bill_type,
          title: a.title,
          issuer: a.issuer,
          amountDisplay: a.amount_display,
          dueDate: a.due_date,
          statusFlag: a.status_flag,
          plainLanguageSummary: summaryObj.plainLanguageSummary || summaryObj.purpose || null,
          consumption: summaryObj.consumption || null,
          fixedCharges: summaryObj.fixedCharges || null,
          taxesAndSurcharges: summaryObj.taxesAndSurcharges || null,
          worthChecking: summaryObj.worthChecking || null,
          deadlines: deadlinesArr,
          checklist: checklistArr.map((item) => ({
            text: item.text,
            completed: Boolean(item.completed),
          })),
          createdAt: a.created_at,
        };
      });

      const savedSchemeRows = db
        .prepare(
          `SELECT id, scheme_id, match_status, checklist_json, created_at
           FROM saved_schemes
           WHERE user_id = ?
           ORDER BY created_at DESC`
        )
        .all(user.id) as Array<{
        id: string;
        scheme_id: string;
        match_status: string;
        checklist_json: string;
        created_at: string;
      }>;

      const userSavedSchemes = savedSchemeRows.map((row) => {
        const scheme = SCHEMES_DATASET.find((s) => s.id === row.scheme_id);
        const sourceKey = `saved_scheme:${row.scheme_id}`;
        let checklist: Array<{ labelEn?: string; labelHi?: string; completed?: boolean }> = [];
        try {
          checklist = JSON.parse(row.checklist_json || '[]');
        } catch {
          checklist = [];
        }
        sourceCatalog.set(sourceKey, {
          sourceKey,
          kind: 'saved_scheme',
          id: row.scheme_id,
          label: scheme ? (language === 'hi' ? scheme.titleHi : scheme.titleEn) : row.scheme_id,
        });
        return {
          sourceKey,
          schemeId: row.scheme_id,
          titleEn: scheme?.titleEn || row.scheme_id,
          titleHi: scheme?.titleHi || row.scheme_id,
          matchStatus: row.match_status,
          checklist: checklist.map((c) => ({
            labelEn: c.labelEn,
            labelHi: c.labelHi,
            completed: Boolean(c.completed),
          })),
          savedAt: row.created_at,
        };
      });

      const officialSchemeDataset16 = SCHEMES_DATASET.map((s) => {
        const sourceKey = `scheme:${s.id}`;
        sourceCatalog.set(sourceKey, {
          sourceKey,
          kind: 'scheme',
          id: s.id,
          label: language === 'hi' ? s.titleHi : s.titleEn,
        });
        return {
          sourceKey,
          id: s.id,
          level: s.level,
          category: s.category,
          titleEn: s.titleEn,
          titleHi: s.titleHi,
          ministryEn: s.ministryEn,
          ministryHi: s.ministryHi,
          benefitEn: s.benefitEn,
          benefitHi: s.benefitHi,
          eligibilitySummaryEn: s.eligibilitySummaryEn,
          eligibilitySummaryHi: s.eligibilitySummaryHi,
          documentsRequiredEn: s.documentsRequiredEn,
          documentsRequiredHi: s.documentsRequiredHi,
          applicationStepsEn: s.applicationStepsEn,
          applicationStepsHi: s.applicationStepsHi,
          officialUrl: s.officialUrl,
          lastVerified: s.lastVerified,
        };
      });

      const contextJson = JSON.stringify({
        userProfile: {
          name: user.name,
          ward: user.ward,
          city: user.city,
        },
        userComplaints,
        userBillsAndDocuments,
        userSavedSchemes,
        officialSchemeDataset16,
      });

      const reply = await answerAssistantQuery({
        question,
        language,
        history,
        contextJson,
        sourceCatalog,
      });

      res.json({
        ...reply,
        disclaimer: 'AI suggestion, verify before use',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Assistant request failed.';
      res.status(502).json({ error: `JANSETU Assistant unavailable: ${msg}` });
    }
  });

  // --- NOTIFICATIONS ---
  app.patch('/api/notifications/:id/read', requireAuth, (req: AuthenticatedRequest, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(
      req.params.id,
      req.authUser!.id
    );
    res.json({ ok: true });
  });

  app.post('/api/notifications/read-all', requireAuth, (req: AuthenticatedRequest, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.authUser!.id);
    res.json({ ok: true });
  });

  // --- PUBLIC TRACKING & HELPLINES ---
  app.get('/api/complaints/track/:referenceNo', (req, res) => {
    const rawRef = typeof req.params.referenceNo === 'string' ? req.params.referenceNo : '';
    const normalizedRef = rawRef.trim().replace(/^#/, '').toUpperCase();

    if (!normalizedRef || normalizedRef.length > 64 || !/^[A-Z0-9-]+$/.test(normalizedRef)) {
      res.status(400).json({ error: 'Please enter a valid complaint reference number (e.g. JS-2026-0001).' });
      return;
    }

    const complaint = db
      .prepare(
        `SELECT id, reference_no, title, category, department, priority, status,
                general_area, assigned_to, resolution_notes, is_prototype, created_at, updated_at
         FROM complaints
         WHERE UPPER(reference_no) = ?`
      )
      .get(normalizedRef) as
      | {
          id: string;
          reference_no: string;
          title: string;
          category: string;
          department: string;
          priority: string;
          status: string;
          general_area: string;
          assigned_to: string | null;
          resolution_notes: string;
          is_prototype: number;
          created_at: string;
          updated_at: string;
        }
      | undefined;

    if (!complaint) {
      res.status(404).json({ error: `No grievance record found for reference #${normalizedRef}.` });
      return;
    }

    const events = db
      .prepare(
        `SELECT id, status, public_note, created_at
         FROM complaint_events
         WHERE complaint_id = ? AND event_type != 'internal_note'
         ORDER BY created_at ASC`
      )
      .all(complaint.id) as Array<{
      id: string;
      status: string;
      public_note: string;
      created_at: string;
    }>;

    res.json({
      referenceNo: complaint.reference_no,
      title: complaint.title,
      category: complaint.category,
      department: complaint.department,
      priority: complaint.priority,
      status: complaint.status,
      generalArea: complaint.general_area || 'Municipal Ward Area',
      assignedTo: complaint.assigned_to || null,
      resolutionNotes: complaint.resolution_notes || '',
      isPrototype: Boolean(complaint.is_prototype),
      createdAt: complaint.created_at,
      updatedAt: complaint.updated_at,
      timeline: events.map((e) => ({
        id: e.id,
        status: e.status,
        note: e.public_note,
        createdAt: e.created_at,
      })),
    });
  });

  app.get('/api/helplines', (_req, res) => {
    res.json({
      prototypeLabel: 'Prototype',
      helplines: HELPLINES_DATASET,
    });
  });

  // Multer error handler
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object' && 'code' in err && (err as { code: string }).code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({ error: 'Uploaded file exceeds the maximum allowed size.' });
      return;
    }
    next(err);
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`JANSETU server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start JANSETU server:', err);
  process.exit(1);
});
