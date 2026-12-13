import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { computeSlaDeadlineIso, getSlaHoursForCategory } from '../shared/civicSla.ts';

const dataDir = path.resolve(process.cwd(), 'data');
export const uploadsDir = path.join(dataDir, 'uploads');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'jansetu.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'officer', 'super_admin')),
    department TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending', 'suspended', 'rejected')),
    phone TEXT NOT NULL DEFAULT '',
    ward TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL DEFAULT '',
    state TEXT,
    designation TEXT NOT NULL DEFAULT '',
    employee_id TEXT NOT NULL DEFAULT '',
    preferred_lang TEXT NOT NULL DEFAULT 'en' CHECK (preferred_lang IN ('en', 'hi', 'mr', 'kn')),
    reduced_motion INTEGER NOT NULL DEFAULT 0,
    consent_accepted INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS counters (
    name TEXT PRIMARY KEY,
    val INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS complaints (
    id TEXT PRIMARY KEY,
    reference_no TEXT NOT NULL UNIQUE,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL,
    department TEXT NOT NULL,
    priority TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High', 'Urgent')),
    status TEXT NOT NULL DEFAULT 'Submitted' CHECK (status IN ('Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved', 'Reopened')),
    location_text TEXT NOT NULL DEFAULT '',
    general_area TEXT NOT NULL DEFAULT '',
    lat REAL,
    lng REAL,
    photo_url TEXT,
    assigned_to TEXT,
    resolution_notes TEXT NOT NULL DEFAULT '',
    feedback_rating INTEGER,
    feedback_comment TEXT NOT NULL DEFAULT '',
    reopen_reason TEXT NOT NULL DEFAULT '',
    is_prototype INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    resolved_at TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS complaint_events (
    id TEXT PRIMARY KEY,
    complaint_id TEXT NOT NULL,
    event_type TEXT NOT NULL DEFAULT 'status_change',
    from_status TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL,
    public_note TEXT NOT NULL DEFAULT '',
    internal_note TEXT NOT NULL DEFAULT '',
    audit_summary TEXT NOT NULL DEFAULT '',
    actor_id TEXT NOT NULL,
    actor_name TEXT NOT NULL DEFAULT '',
    actor_role TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS saved_analyses (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('bill', 'document', 'comparison')),
    bill_type TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL,
    issuer TEXT NOT NULL DEFAULT '',
    amount_display TEXT NOT NULL DEFAULT '',
    due_date TEXT NOT NULL DEFAULT '',
    status_flag TEXT NOT NULL DEFAULT '',
    summary_json TEXT NOT NULL,
    checklist_json TEXT NOT NULL DEFAULT '[]',
    deadlines_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT '',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS saved_schemes (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    scheme_id TEXT NOT NULL,
    match_status TEXT NOT NULL DEFAULT 'Saved',
    checklist_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    UNIQUE(user_id, scheme_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    link_path TEXT NOT NULL DEFAULT '/dashboard',
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS officer_access_requests (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    department TEXT NOT NULL,
    designation TEXT NOT NULL,
    employee_id TEXT NOT NULL,
    reason TEXT NOT NULL,
    password_hash TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected')),
    rejection_reason TEXT NOT NULL DEFAULT '',
    reviewed_by_id TEXT,
    reviewed_by_name TEXT,
    reviewed_at TEXT,
    user_id TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS officer_audit_logs (
    id TEXT PRIMARY KEY,
    action TEXT NOT NULL CHECK (action IN ('approved', 'rejected', 'suspended', 'reactivated')),
    target_user_id TEXT,
    request_id TEXT,
    target_name TEXT NOT NULL,
    target_email TEXT NOT NULL,
    department TEXT NOT NULL DEFAULT '',
    reason TEXT NOT NULL DEFAULT '',
    actor_id TEXT NOT NULL,
    actor_name TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS password_resets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    email TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS complaint_upvotes (
    complaint_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (complaint_id, user_id),
    FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS reminder_dispatches (
    user_id TEXT NOT NULL,
    analysis_id TEXT NOT NULL,
    deadline_key TEXT NOT NULL,
    stage TEXT NOT NULL CHECK (stage IN ('3d', '1d', 'overdue')),
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, analysis_id, deadline_key, stage),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

function ensureColumn(table: string, column: string, definition: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

// Upgrade legacy users table CHECK constraint (citizen/admin -> citizen/officer/super_admin) safely
function migrateUsersRoleSchema() {
  const tableRow = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'")
    .get() as { sql?: string } | undefined;
  const tableSql = tableRow?.sql || '';
  if (tableSql && (!tableSql.includes("'super_admin'") || !tableSql.includes("'kn'"))) {
    const existingCols = (db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>).map(
      (c) => c.name
    );
    const hasCol = (name: string) => existingCols.includes(name);

    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN TRANSACTION;');
    try {
      db.exec(`
        CREATE TABLE users_migrated (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'officer', 'super_admin')),
          department TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending', 'suspended', 'rejected')),
          phone TEXT NOT NULL DEFAULT '',
          ward TEXT NOT NULL DEFAULT '',
          city TEXT NOT NULL DEFAULT '',
          state TEXT,
          designation TEXT NOT NULL DEFAULT '',
          employee_id TEXT NOT NULL DEFAULT '',
          preferred_lang TEXT NOT NULL DEFAULT 'en' CHECK (preferred_lang IN ('en', 'hi', 'mr', 'kn')),
          reduced_motion INTEGER NOT NULL DEFAULT 0,
          consent_accepted INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL
        );
      `);
      db.exec(`
        INSERT INTO users_migrated (
          id, name, email, password_hash, role, department, status, phone, ward, city, state,
          designation, employee_id, preferred_lang, reduced_motion, consent_accepted, created_at
        )
        SELECT
          id,
          name,
          email,
          password_hash,
          CASE WHEN role = 'admin' THEN 'super_admin' ELSE role END,
          ${hasCol('department') ? 'department' : "''"},
          ${hasCol('status') ? 'status' : "'active'"},
          ${hasCol('phone') ? 'phone' : "''"},
          ward,
          city,
          ${hasCol('state') ? 'state' : 'NULL'},
          ${hasCol('designation') ? 'designation' : "''"},
          ${hasCol('employee_id') ? 'employee_id' : "''"},
          preferred_lang,
          ${hasCol('reduced_motion') ? 'reduced_motion' : '0'},
          consent_accepted,
          created_at
        FROM users;
      `);
      db.exec('DROP TABLE users;');
      db.exec('ALTER TABLE users_migrated RENAME TO users;');
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }
}

migrateUsersRoleSchema();

// Backward-compatible schema migrations for existing SQLite files
ensureColumn('users', 'department', "TEXT NOT NULL DEFAULT ''");
ensureColumn('users', 'status', "TEXT NOT NULL DEFAULT 'active'");
ensureColumn('users', 'phone', "TEXT NOT NULL DEFAULT ''");
ensureColumn('users', 'designation', "TEXT NOT NULL DEFAULT ''");
ensureColumn('users', 'employee_id', "TEXT NOT NULL DEFAULT ''");
ensureColumn('users', 'reduced_motion', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('users', 'state', 'TEXT');
ensureColumn('users', 'city', 'TEXT');
ensureColumn('complaints', 'resolution_notes', "TEXT NOT NULL DEFAULT ''");
ensureColumn('complaints', 'feedback_rating', 'INTEGER');
ensureColumn('complaints', 'feedback_comment', "TEXT NOT NULL DEFAULT ''");
ensureColumn('complaints', 'reopen_reason', "TEXT NOT NULL DEFAULT ''");
ensureColumn('complaints', 'resolved_at', 'TEXT');
ensureColumn('complaints', 'sla_hours', 'INTEGER NOT NULL DEFAULT 48');
ensureColumn('complaints', 'sla_deadline_at', "TEXT NOT NULL DEFAULT ''");
ensureColumn('complaints', 'is_overdue', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('complaints', 'escalated_at', 'TEXT');
ensureColumn('complaints', 'escalated_to', "TEXT NOT NULL DEFAULT ''");
ensureColumn('complaints', 'sla_breach_notified', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('complaints', 'upvotes_count', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('complaints', 'duplicate_group_id', 'TEXT');
ensureColumn('complaints', 'merged_into_id', 'TEXT');
ensureColumn('complaint_events', 'event_type', "TEXT NOT NULL DEFAULT 'status_change'");
ensureColumn('complaint_events', 'from_status', "TEXT NOT NULL DEFAULT ''");
ensureColumn('complaint_events', 'audit_summary', "TEXT NOT NULL DEFAULT ''");
ensureColumn('complaint_events', 'actor_name', "TEXT NOT NULL DEFAULT ''");
ensureColumn('saved_analyses', 'bill_type', "TEXT NOT NULL DEFAULT ''");
ensureColumn('saved_analyses', 'checklist_json', "TEXT NOT NULL DEFAULT '[]'");
ensureColumn('saved_analyses', 'deadlines_json', "TEXT NOT NULL DEFAULT '[]'");
ensureColumn('saved_analyses', 'updated_at', "TEXT NOT NULL DEFAULT ''");

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function nextComplaintReference(): string {
  db.prepare(`INSERT OR IGNORE INTO counters (name, val) VALUES ('complaint_seq', 0)`).run();
  db.prepare(`UPDATE counters SET val = val + 1 WHERE name = 'complaint_seq'`).run();
  const row = db.prepare(`SELECT val FROM counters WHERE name = 'complaint_seq'`).get() as { val: number };
  const padded = String(row.val).padStart(4, '0');
  return `JS-2026-${padded}`;
}

function seedDemoAndPrototypeData() {
  const now = '2026-11-26T09:30:00.000Z';

  // 1. Seed Demo Super Admin (super_admin role assigned strictly in DB, never via public sign-up)
  const superAdminEmail = 'superadmin.demo@jansetu.prototype';
  const existingSuperAdmin = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(superAdminEmail) as { id: string } | undefined;
  if (!existingSuperAdmin) {
    db.prepare(
      `INSERT INTO users (id, name, email, password_hash, role, department, status, ward, city, designation, employee_id, preferred_lang, reduced_motion, consent_accepted, created_at)
       VALUES (?, ?, ?, ?, 'super_admin', '', 'active', ?, ?, ?, ?, 'en', 0, 1, ?)`
    ).run(
      'usr_demo_super_admin',
      'K. Venkatesh (Prototype Super Admin)',
      superAdminEmail,
      hashPassword('SuperAdminDemo@2026'),
      'Municipal Command',
      'Bengaluru East',
      'Chief Municipal Administrator',
      'JS-SA-001',
      now
    );
  }

  // Keep legacy demo admin account upgraded as super_admin if already seeded in existing DB
  db.prepare(`UPDATE users SET role = 'super_admin' WHERE id = 'usr_demo_admin' AND role != 'super_admin'`).run();

  // 1b. Seed Two Demo Department Officers (Water Supply & Sewerage, Roads & Public Works)
  const demoOfficers = [
    {
      id: 'usr_demo_officer_water',
      name: 'S. Patil (Prototype Water Officer)',
      email: 'water.officer@jansetu.prototype',
      password: 'WaterOfficer@2026',
      department: 'Water Supply & Sewerage',
      designation: 'Assistant Executive Engineer',
      employeeId: 'JS-OFF-WTR-104',
      ward: 'Indiranagar Water Sub-Division',
    },
    {
      id: 'usr_demo_officer_roads',
      name: 'R. Nair (Prototype Roads Officer)',
      email: 'roads.officer@jansetu.prototype',
      password: 'RoadsOfficer@2026',
      department: 'Roads & Public Works',
      designation: 'Junior Engineer (Roads)',
      employeeId: 'JS-OFF-RDS-208',
      ward: 'East Zone Public Works',
    },
  ];

  for (const off of demoOfficers) {
    const existingOff = db.prepare('SELECT id FROM users WHERE email = ?').get(off.email) as
      | { id: string }
      | undefined;
    if (!existingOff) {
      db.prepare(
        `INSERT INTO users (id, name, email, password_hash, role, department, status, ward, city, designation, employee_id, preferred_lang, reduced_motion, consent_accepted, created_at)
         VALUES (?, ?, ?, ?, 'officer', ?, 'active', ?, 'Bengaluru East', ?, ?, 'en', 0, 1, ?)`
      ).run(
        off.id,
        off.name,
        off.email,
        hashPassword(off.password),
        off.department,
        off.ward,
        off.designation,
        off.employeeId,
        now
      );
    }
  }

  // Seed initial Prototype pending officer request & approval audit entries if none exist yet
  const reqCount = db.prepare('SELECT COUNT(*) as cnt FROM officer_access_requests').get() as {
    cnt: number;
  };
  if (reqCount.cnt === 0) {
    db.prepare(
      `INSERT INTO officer_access_requests (
        id, name, email, department, designation, employee_id, reason, password_hash, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?)`
    ).run(
      'offreq_proto_1',
      'Meera Deshmukh (Prototype Request)',
      'electrical.applicant@jansetu.prototype',
      'Electrical & Streetlighting',
      'Assistant Engineer (Streetlighting)',
      'JS-APP-ELC-312',
      'Assigned to Ward 42–48 LED streetlighting maintenance queue (Prototype sample access request).',
      hashPassword('ApplicantDemo@2026'),
      '2026-11-28T10:15:00.000Z'
    );
  }

  const offAuditCount = db.prepare('SELECT COUNT(*) as cnt FROM officer_audit_logs').get() as {
    cnt: number;
  };
  if (offAuditCount.cnt === 0) {
    const insertOffAudit = db.prepare(
      `INSERT INTO officer_audit_logs (
        id, action, target_user_id, request_id, target_name, target_email, department, reason, actor_id, actor_name, actor_role, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertOffAudit.run(
      'offaud_proto_1',
      'approved',
      'usr_demo_officer_water',
      null,
      'S. Patil (Prototype Water Officer)',
      'water.officer@jansetu.prototype',
      'Water Supply & Sewerage',
      'Seeded Prototype Demo Water Department Officer.',
      'usr_demo_super_admin',
      'K. Venkatesh (Prototype Super Admin)',
      'super_admin',
      now
    );
    insertOffAudit.run(
      'offaud_proto_2',
      'approved',
      'usr_demo_officer_roads',
      null,
      'R. Nair (Prototype Roads Officer)',
      'roads.officer@jansetu.prototype',
      'Roads & Public Works',
      'Seeded Prototype Demo Roads Department Officer.',
      'usr_demo_super_admin',
      'K. Venkatesh (Prototype Super Admin)',
      'super_admin',
      now
    );
  }

  // 2. Seed Demo Citizen account (clearly labelled Prototype Demo)
  const demoCitizenEmail = 'citizen.demo@jansetu.prototype';
  const existingDemoCitizen = db.prepare('SELECT id FROM users WHERE email = ?').get(demoCitizenEmail) as
    | { id: string }
    | undefined;
  if (!existingDemoCitizen) {
    db.prepare(
      `INSERT INTO users (id, name, email, password_hash, role, ward, city, preferred_lang, reduced_motion, consent_accepted, created_at)
       VALUES (?, ?, ?, ?, 'citizen', ?, ?, 'en', 0, 1, ?)`
    ).run(
      'usr_demo_citizen',
      'Aarav Sharma (Prototype Demo)',
      demoCitizenEmail,
      hashPassword('CitizenDemo@2026'),
      'Ward 42, Indiranagar',
      'Bengaluru East',
      now
    );
  }

  // 3. Seed prototype sample complaints under the demo citizen (only if not yet seeded)
  const existingDemoCount = db
    .prepare('SELECT COUNT(*) as cnt FROM complaints WHERE user_id = ?')
    .get('usr_demo_citizen') as { cnt: number };

  if (existingDemoCount.cnt === 0) {
    db.prepare(`INSERT OR IGNORE INTO counters (name, val) VALUES ('complaint_seq', 0)`).run();

    const samples = [
      {
        id: 'cmp_proto_1',
        ref: 'JS-2026-0001',
        title: 'Broken Main Water Supply Line & Low Pressure (Prototype)',
        description:
          'Prototype sample: 600mm feeder line leak near 14th Main junction causing street pooling and low domestic pressure.',
        category: 'Water Supply & Leakage',
        department: 'Water Supply & Sewerage',
        priority: 'High',
        status: 'In Progress',
        location: '14th Main Junction, Indiranagar, Bengaluru East (Prototype Sample)',
        area: 'Ward 42, Indiranagar · Bengaluru East',
        lat: 12.9784,
        lng: 77.6408,
        assignedTo: 'Water Supply & Sewerage — AE S. Patil',
        resolutionNotes: '',
        createdAt: '2026-11-26T09:30:00.000Z',
        updatedAt: '2026-11-28T14:15:00.000Z',
        resolvedAt: null,
        events: [
          {
            id: 'evt_p1_1',
            type: 'status_change',
            from: '',
            to: 'Submitted',
            pub: 'Prototype complaint submitted by citizen with map pin.',
            priv: 'Initial intake verified via prototype queue.',
            summary: 'Complaint JS-2026-0001 submitted',
            actorId: 'usr_demo_citizen',
            actorName: 'Aarav Sharma (Prototype Demo)',
            actorRole: 'citizen',
            at: '2026-11-26T09:30:00.000Z',
          },
          {
            id: 'evt_p1_2',
            type: 'status_change',
            from: 'Submitted',
            to: 'Under Review',
            pub: 'Ward Control Desk reviewed location and evidence.',
            priv: 'Verified junction photo; escalated to Water Supply Sub-division.',
            summary: 'Status changed Submitted -> Under Review',
            actorId: 'usr_demo_admin',
            actorName: 'K. Venkatesh (Prototype Officer)',
            actorRole: 'admin',
            at: '2026-11-26T15:10:00.000Z',
          },
          {
            id: 'evt_p1_3',
            type: 'assignment',
            from: 'Under Review',
            to: 'Assigned',
            pub: 'Assigned to Water Supply & Sewerage department.',
            priv: 'Internal note: Check isolation valve #V-14 before excavation.',
            summary: 'Assigned to Water Supply & Sewerage; status -> Assigned',
            actorId: 'usr_demo_admin',
            actorName: 'K. Venkatesh (Prototype Officer)',
            actorRole: 'admin',
            at: '2026-11-27T10:00:00.000Z',
          },
          {
            id: 'evt_p1_4',
            type: 'status_change',
            from: 'Assigned',
            to: 'In Progress',
            pub: 'Field inspection completed; repair crew dispatched to junction.',
            priv: 'Internal note: Spare collar gasket issued from Indiranagar store.',
            summary: 'Status changed Assigned -> In Progress',
            actorId: 'usr_demo_admin',
            actorName: 'K. Venkatesh (Prototype Officer)',
            actorRole: 'admin',
            at: '2026-11-28T14:15:00.000Z',
          },
        ],
      },
      {
        id: 'cmp_proto_2',
        ref: 'JS-2026-0002',
        title: 'Defective LED Streetlight Cluster on 8th Main (Prototype)',
        description:
          'Prototype sample: Total blackout across 4 consecutive streetlight poles creating poor night visibility.',
        category: 'Streetlights & Electrical',
        department: 'Electrical & Streetlighting',
        priority: 'Medium',
        status: 'Resolved',
        location: '8th Main Crossroad, HAL 2nd Stage, Bengaluru (Prototype Sample)',
        area: 'Ward 42, HAL 2nd Stage · Bengaluru East',
        lat: 12.9718,
        lng: 77.6382,
        assignedTo: 'Electrical & Streetlighting — Ward Maintenance Team',
        resolutionNotes: 'Replaced faulty timer relay and 2 LED driver modules; all 4 poles verified illuminated.',
        createdAt: '2026-11-18T18:20:00.000Z',
        updatedAt: '2026-11-20T14:20:00.000Z',
        resolvedAt: '2026-11-20T14:20:00.000Z',
        events: [
          {
            id: 'evt_p2_1',
            type: 'status_change',
            from: '',
            to: 'Submitted',
            pub: 'Prototype streetlight grievance created.',
            priv: '',
            summary: 'Complaint JS-2026-0002 submitted',
            actorId: 'usr_demo_citizen',
            actorName: 'Aarav Sharma (Prototype Demo)',
            actorRole: 'citizen',
            at: '2026-11-18T18:20:00.000Z',
          },
          {
            id: 'evt_p2_2',
            type: 'status_change',
            from: 'In Progress',
            to: 'Resolved',
            pub: 'Replaced faulty timer relay and 2 LED driver modules; all 4 poles verified illuminated.',
            priv: 'Internal note: Closure verified with night patrol check.',
            summary: 'Status changed In Progress -> Resolved',
            actorId: 'usr_demo_admin',
            actorName: 'K. Venkatesh (Prototype Officer)',
            actorRole: 'admin',
            at: '2026-11-20T14:20:00.000Z',
          },
        ],
      },
      {
        id: 'cmp_proto_3',
        ref: 'JS-2026-0003',
        title: 'Road Surface Pothole Cluster near 12th Main Park (Prototype)',
        description:
          'Prototype sample: Deep water-filled potholes along bus stop approach road causing traffic slowdown.',
        category: 'Road Damage & Potholes',
        department: 'Roads & Public Works',
        priority: 'High',
        status: 'Under Review',
        location: '12th Main Road near Park Gate, Indiranagar (Prototype Sample)',
        area: 'Ward 42, Indiranagar · Bengaluru East',
        lat: 12.9749,
        lng: 77.6441,
        assignedTo: null,
        resolutionNotes: '',
        createdAt: '2026-11-28T08:45:00.000Z',
        updatedAt: '2026-11-28T11:30:00.000Z',
        resolvedAt: null,
        events: [
          {
            id: 'evt_p3_1',
            type: 'status_change',
            from: '',
            to: 'Submitted',
            pub: 'Prototype pothole complaint submitted.',
            priv: '',
            summary: 'Complaint JS-2026-0003 submitted',
            actorId: 'usr_demo_citizen',
            actorName: 'Aarav Sharma (Prototype Demo)',
            actorRole: 'citizen',
            at: '2026-11-28T08:45:00.000Z',
          },
          {
            id: 'evt_p3_2',
            type: 'status_change',
            from: 'Submitted',
            to: 'Under Review',
            pub: 'Queued for Roads & Public Works assessment.',
            priv: 'Internal note: Schedule hot-mix patching batch.',
            summary: 'Status changed Submitted -> Under Review',
            actorId: 'usr_demo_admin',
            actorName: 'K. Venkatesh (Prototype Officer)',
            actorRole: 'admin',
            at: '2026-11-28T11:30:00.000Z',
          },
        ],
      },
    ];

    const insertCmp = db.prepare(`
      INSERT INTO complaints (
        id, reference_no, user_id, title, description, category, department, priority, status,
        location_text, general_area, lat, lng, assigned_to, resolution_notes, is_prototype, created_at, updated_at, resolved_at
      ) VALUES (?, ?, 'usr_demo_citizen', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
    `);

    const insertEvt = db.prepare(`
      INSERT INTO complaint_events (
        id, complaint_id, event_type, from_status, status, public_note, internal_note, audit_summary, actor_id, actor_name, actor_role, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const s of samples) {
      insertCmp.run(
        s.id,
        s.ref,
        s.title,
        s.description,
        s.category,
        s.department,
        s.priority,
        s.status,
        s.location,
        s.area,
        s.lat,
        s.lng,
        s.assignedTo,
        s.resolutionNotes,
        s.createdAt,
        s.updatedAt,
        s.resolvedAt
      );
      for (const e of s.events) {
        insertEvt.run(
          e.id,
          s.id,
          e.type,
          e.from,
          e.to,
          e.pub,
          e.priv,
          e.summary,
          e.actorId,
          e.actorName,
          e.actorRole,
          e.at
        );
      }
    }

    // Ensure sequential counter is at least 3 so next user filing is JS-2026-0004
    db.prepare(`UPDATE counters SET val = MAX(val, 3) WHERE name = 'complaint_seq'`).run();

    // Seed prototype notification for Demo Citizen
    db.prepare(
      `INSERT OR IGNORE INTO notifications (id, user_id, title, body, link_path, is_read, created_at)
       VALUES (?, 'usr_demo_citizen', ?, ?, '/dashboard/complaints', 0, ?)`
    ).run(
      'notif_proto_1',
      'Prototype Update: JS-2026-0001 In Progress',
      'Field inspection completed for Broken Main Water Supply Line (Prototype Demo Record).',
      '2026-11-28T14:15:00.000Z'
    );
  }

  // Seed 2 clearly labelled Prototype saved analyses for Demo Citizen (for Bill Due & Document Deadline reminders + Offline read preview)
  const existingDemoAnalyses = db
    .prepare("SELECT COUNT(*) as cnt FROM saved_analyses WHERE user_id = 'usr_demo_citizen'")
    .get() as { cnt: number };

  if (existingDemoAnalyses.cnt === 0) {
    const dayOffsetIso = (offsetDays: number) => {
      const d = new Date(Date.now() + offsetDays * 86400000);
      return d.toISOString().slice(0, 10);
    };
    const billDueIn2Days = dayOffsetIso(2);
    const docDueTomorrow = dayOffsetIso(1);
    const docOverdue2Days = dayOffsetIso(-2);
    const createdIso = new Date().toISOString();

    const billSummary = {
      billType: 'electricity',
      issuer: 'BESCOM Bengaluru East (Prototype Sample)',
      maskedAccountRef: '****8012',
      billingPeriod: 'Nov 2026',
      dueDate: billDueIn2Days,
      consumption: '240 kWh',
      consumptionNumeric: 240,
      fixedCharges: 'Rs. 220',
      taxesAndSurcharges: 'Rs. 195',
      outstandingBalance: 'Rs. 0',
      totalPayable: 'Rs. 2,140',
      totalPayableNumeric: 2140,
      lineItems: [
        { label: 'Energy Charges (240 kWh)', amount: 'Rs. 1,725', explanation: 'Domestic slab tariff charges for 240 units.' },
        { label: 'Fixed Load Charge', amount: 'Rs. 220', explanation: 'Sanctioned 3 kW connection monthly base fee.' },
        { label: 'Electricity Duty & FAC', amount: 'Rs. 195', explanation: 'State duty and fuel adjustment surcharge.' },
      ],
      plainLanguageSummary:
        'Prototype electricity bill summary for Demo Citizen: total Rs. 2,140 due within 3 days.',
      worthChecking: ['Prototype note: Fuel Adjustment Charge (FAC) increased slightly from last cycle.'],
      unreadableOrUncertainFields: [],
    };

    const docSummary = {
      documentType: 'Municipal Property Khata Verification Notice (Prototype)',
      issuingAuthority: 'Ward 42 Revenue Office (Prototype Sample)',
      purpose: 'Annual property record verification and self-assessment rebate confirmation.',
      plainLanguageSummary:
        'Prototype official notice requiring document submission before the ward verification deadline.',
      requiredActions: [
        { action: 'Upload tax paid receipt copy at ward counter', sourceReference: 'Section 2, Para 1' },
        { action: 'Submit signed owner declaration form', sourceReference: 'Section 3, Checklist' },
      ],
      mandatoryFields: [
        { fieldName: 'Property PID Number', guidance: 'Enter 10-digit PID from last receipt', sourceReference: 'Box A' },
      ],
      supportingDocuments: [
        { documentName: 'Previous Property Tax Receipt', notes: 'Self-attested photocopy', sourceReference: 'Item 1' },
      ],
      submissionInstructions: 'Submit online or at Ward 42 Citizen Desk during working hours (Prototype).',
      deadlines: [
        {
          label: 'Early Assessment Rebate Window',
          dateText: docOverdue2Days,
          isReadable: true,
          sourceReference: 'Clause 4(a)',
        },
        {
          label: 'Mandatory Verification Submission',
          dateText: docDueTomorrow,
          isReadable: true,
          sourceReference: 'Clause 4(b)',
        },
      ],
      missingOrUnreadableNotes: [],
    };

    const docChecklist = [
      { id: 'chk_demo_1', text: 'Upload tax paid receipt copy at ward counter', sourceRef: 'Section 2, Para 1', completed: true },
      { id: 'chk_demo_2', text: 'Submit signed owner declaration form', sourceRef: 'Section 3, Checklist', completed: false },
    ];

    db.prepare(
      `INSERT OR IGNORE INTO saved_analyses (
        id, user_id, kind, bill_type, title, issuer, amount_display, due_date, status_flag,
        summary_json, checklist_json, deadlines_json, created_at, updated_at
      ) VALUES (?, 'usr_demo_citizen', 'bill', 'electricity', ?, ?, 'Rs. 2,140', ?, ?, ?, '[]', '[]', ?, ?)`
    ).run(
      'ana_proto_bill_1',
      'BESCOM Electricity Bill (Prototype)',
      'BESCOM Bengaluru East (Prototype Sample)',
      billDueIn2Days,
      'FAC note worth checking',
      JSON.stringify(billSummary),
      createdIso,
      createdIso
    );

    db.prepare(
      `INSERT OR IGNORE INTO saved_analyses (
        id, user_id, kind, bill_type, title, issuer, amount_display, due_date, status_flag,
        summary_json, checklist_json, deadlines_json, created_at, updated_at
      ) VALUES (?, 'usr_demo_citizen', 'document', '', ?, ?, '', ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      'ana_proto_doc_1',
      'Ward 42 Property Khata Notice (Prototype)',
      'Ward 42 Revenue Office (Prototype Sample)',
      docDueTomorrow,
      '2 deadlines tracked',
      JSON.stringify(docSummary),
      JSON.stringify(docChecklist),
      JSON.stringify(docSummary.deadlines),
      createdIso,
      createdIso
    );
  }

  // Keep backward-compatible public lookup alias #KA-BLR-2024-8821 pointing to prototype system record if needed
  const existingLegacySample = db
    .prepare('SELECT id FROM complaints WHERE reference_no = ?')
    .get('KA-BLR-2024-8821') as { id: string } | undefined;

  if (!existingLegacySample) {
    const existingProtoUser = db
      .prepare('SELECT id FROM users WHERE id = ?')
      .get('prototype-public-sample') as { id: string } | undefined;
    if (!existingProtoUser) {
      db.prepare(
        `INSERT INTO users (id, name, email, password_hash, role, ward, city, preferred_lang, reduced_motion, consent_accepted, created_at)
         VALUES ('prototype-public-sample', 'Prototype System Sample', 'prototype-sample@jansetu.invalid', ?, 'citizen', 'Ward 42', 'Bengaluru East', 'en', 0, 1, ?)`
      ).run(hashPassword(crypto.randomBytes(24).toString('hex')), now);
    }

    db.prepare(
      `INSERT INTO complaints (
        id, reference_no, user_id, title, description, category, department, priority, status,
        location_text, general_area, lat, lng, assigned_to, is_prototype, created_at, updated_at
      ) VALUES (
        'proto-cmp-8821', 'KA-BLR-2024-8821', 'prototype-public-sample',
        'Broken Main Water Supply Line & Severe Low Pressure',
        'Prototype demonstration record: 600mm feeder line leak reported near main junction.',
        'Water Supply & Leakage', 'Water Supply & Sewerage', 'High', 'In Progress',
        '14th Main Junction, Ward 42 (Prototype Sample)', 'Ward 42, Indiranagar · Bengaluru East',
        12.9784, 77.6408, 'Water Supply Sub-division (Prototype)', 1, '2026-11-26T09:30:00.000Z', '2026-11-28T14:15:00.000Z'
      )`
    ).run();

    db.prepare(
      `INSERT INTO complaint_events (
        id, complaint_id, event_type, from_status, status, public_note, internal_note, audit_summary, actor_id, actor_name, actor_role, created_at
      ) VALUES
      ('proto-evt-1', 'proto-cmp-8821', 'status_change', '', 'Submitted', 'Prototype grievance record created.', '', 'Submitted', 'prototype-public-sample', 'Prototype Citizen', 'citizen', '2026-11-26T09:30:00.000Z'),
      ('proto-evt-2', 'proto-cmp-8821', 'status_change', 'Submitted', 'Under Review', 'Reviewed by Ward Control Desk.', '', 'Under Review', 'usr_demo_admin', 'Prototype Officer', 'admin', '2026-11-26T15:10:00.000Z'),
      ('proto-evt-3', 'proto-cmp-8821', 'assignment', 'Under Review', 'Assigned', 'Allocated to Water Supply Sub-division.', '', 'Assigned', 'usr_demo_admin', 'Prototype Officer', 'admin', '2026-11-27T10:00:00.000Z'),
      ('proto-evt-4', 'proto-cmp-8821', 'status_change', 'Assigned', 'In Progress', 'Inspection completed; valve repair crew dispatched.', '', 'In Progress', 'usr_demo_admin', 'Prototype Officer', 'admin', '2026-11-28T14:15:00.000Z')`
    ).run();
  }
}

seedDemoAndPrototypeData();

function backfillComplaintSlaMetadata() {
  const rows = db
    .prepare(
      `SELECT id, category, created_at, sla_hours, sla_deadline_at
       FROM complaints
       WHERE sla_deadline_at = '' OR sla_deadline_at IS NULL`
    )
    .all() as Array<{
    id: string;
    category: string;
    created_at: string;
    sla_hours: number;
    sla_deadline_at: string;
  }>;

  const stmt = db.prepare(
    `UPDATE complaints SET sla_hours = ?, sla_deadline_at = ? WHERE id = ?`
  );
  for (const r of rows) {
    const slaHours = getSlaHoursForCategory(r.category);
    const deadlineAt = computeSlaDeadlineIso(r.created_at, r.category, slaHours);
    stmt.run(slaHours, deadlineAt, r.id);
  }
}

backfillComplaintSlaMetadata();
