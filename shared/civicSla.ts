export const SLA_HOURS_BY_CATEGORY: Record<string, number> = {
  'Solid Waste & Sanitation': 24,
  'Drainage & Flooding': 36,
  'Water Supply & Leakage': 48,
  'Streetlights & Electrical': 48,
  'Road Damage & Potholes': 72,
  'Other Civic Issue': 72,
  'Public Parks & Encroachment': 96,
};

export const SLA_ESCALATION_TARGET_BY_DEPARTMENT: Record<string, { en: string; hi: string }> = {
  'Water Supply & Sewerage': {
    en: 'Executive Engineer (Water Supply)',
    hi: 'कार्यपालक अभियंता (जल आपूर्ति)',
  },
  'Roads & Public Works': {
    en: 'Executive Engineer (Roads & Works)',
    hi: 'कार्यपालक अभियंता (सड़क एवं निर्माण)',
  },
  'Electrical & Streetlighting': {
    en: 'Superintending Engineer (Electrical)',
    hi: 'अधीक्षण अभियंता (विद्युत)',
  },
  'Solid Waste & Health': {
    en: 'Chief Health Officer (Sanitation)',
    hi: 'मुख्य स्वास्थ्य अधिकारी (स्वच्छता)',
  },
  'Stormwater Drainage': {
    en: 'Executive Engineer (Stormwater Drainage)',
    hi: 'कार्यपालक अभियंता (जल निकासी)',
  },
  'General Municipal Desk': {
    en: 'Deputy Municipal Commissioner',
    hi: 'उप नगर आयुक्त',
  },
};

export function getSlaHoursForCategory(category: string): number {
  return SLA_HOURS_BY_CATEGORY[category] ?? 72;
}

export function getEscalationTargetForDepartment(department: string): { en: string; hi: string } {
  return (
    SLA_ESCALATION_TARGET_BY_DEPARTMENT[department] ?? {
      en: 'Senior Department Officer',
      hi: 'वरिष्ठ विभाग अधिकारी',
    }
  );
}

export function computeSlaDeadlineIso(createdAt: string, category: string, slaHoursOverride?: number): string {
  const hours =
    typeof slaHoursOverride === 'number' && Number.isFinite(slaHoursOverride) && slaHoursOverride > 0
      ? slaHoursOverride
      : getSlaHoursForCategory(category);
  const createdMs = new Date(createdAt).getTime();
  const baseMs = Number.isFinite(createdMs) ? createdMs : Date.now();
  return new Date(baseMs + hours * 60 * 60 * 1000).toISOString();
}

export interface ComputedSlaState {
  slaHours: number;
  deadlineAt: string;
  remainingMs: number;
  overdueByMs: number;
  isOverdue: boolean;
  escalationTargetEn: string;
  escalationTargetHi: string;
  countdownLabelEn: string;
  countdownLabelHi: string;
}

export function formatDurationCompact(ms: number, lang: 'en' | 'hi'): string {
  const safeMs = Math.max(0, ms);
  const totalMinutes = Math.floor(safeMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  const seconds = Math.floor((safeMs % 60000) / 1000);

  if (days > 0) {
    return lang === 'hi' ? `${days} दि ${hours} घं ${minutes} मि` : `${days}d ${hours}h ${minutes}m`;
  }
  if (hours > 0) {
    return lang === 'hi' ? `${hours} घं ${minutes} मि` : `${hours}h ${minutes}m`;
  }
  return lang === 'hi' ? `${minutes} मि ${seconds} से` : `${minutes}m ${seconds}s`;
}

export function computeSlaState(params: {
  createdAt: string;
  category: string;
  department: string;
  status: string;
  slaHours?: number | null;
  slaDeadlineAt?: string | null;
  escalatedTo?: string | null;
  nowMs?: number;
}): ComputedSlaState {
  const slaHours =
    typeof params.slaHours === 'number' && Number.isFinite(params.slaHours) && params.slaHours > 0
      ? params.slaHours
      : getSlaHoursForCategory(params.category);

  const deadlineAt =
    params.slaDeadlineAt && !Number.isNaN(new Date(params.slaDeadlineAt).getTime())
      ? params.slaDeadlineAt
      : computeSlaDeadlineIso(params.createdAt, params.category, slaHours);

  const deadlineMs = new Date(deadlineAt).getTime();
  const nowMs = typeof params.nowMs === 'number' ? params.nowMs : Date.now();
  const diffMs = deadlineMs - nowMs;

  const target = getEscalationTargetForDepartment(params.department);
  const escalationTargetEn = params.escalatedTo?.trim() || target.en;
  const escalationTargetHi = target.hi;

  const isClosed = params.status === 'Resolved';
  if (isClosed) {
    return {
      slaHours,
      deadlineAt,
      remainingMs: 0,
      overdueByMs: 0,
      isOverdue: false,
      escalationTargetEn,
      escalationTargetHi,
      countdownLabelEn: `Closed (${slaHours}h SLA)`,
      countdownLabelHi: `निस्तारित (${slaHours} घंटे SLA)`,
    };
  }

  if (diffMs <= 0) {
    const overdueByMs = Math.abs(diffMs);
    return {
      slaHours,
      deadlineAt,
      remainingMs: 0,
      overdueByMs,
      isOverdue: true,
      escalationTargetEn,
      escalationTargetHi,
      countdownLabelEn: `Overdue by ${formatDurationCompact(overdueByMs, 'en')}`,
      countdownLabelHi: `${formatDurationCompact(overdueByMs, 'hi')} विलंबित`,
    };
  }

  return {
    slaHours,
    deadlineAt,
    remainingMs: diffMs,
    overdueByMs: 0,
    isOverdue: false,
    escalationTargetEn,
    escalationTargetHi,
    countdownLabelEn: `${formatDurationCompact(diffMs, 'en')} remaining`,
    countdownLabelHi: `${formatDurationCompact(diffMs, 'hi')} शेष`,
  };
}
