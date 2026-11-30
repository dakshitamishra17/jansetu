export type ReminderStage = '3d' | '1d' | 'overdue';

export interface DueReminderItem {
  id: string;
  analysisId: string;
  deadlineKey: string;
  kind: 'bill' | 'document';
  title: string;
  issuer: string;
  deadlineLabel: string;
  dueDateText: string;
  parsedDateIso: string;
  daysRemaining: number;
  stage: ReminderStage;
  linkPath: string;
}

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function makeUtcDay(year: number, monthIndex: number, day: number): Date | null {
  if (year < 2000 || year > 2100 || monthIndex < 0 || monthIndex > 11 || day < 1 || day > 31) {
    return null;
  }
  const dt = new Date(Date.UTC(year, monthIndex, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== monthIndex ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt;
}

/**
 * Parses common Indian civic bill/document date formats into a normalized UTC midnight Date.
 * Returns null for unreadable/non-date strings.
 */
export function parseFlexibleDueDate(rawText: string): Date | null {
  const text = (rawText || '').trim();
  if (!text) return null;
  if (/unreadable|not stated|not specified|unknown|n\/a|none|pending|tbd/i.test(text)) {
    return null;
  }

  // 1. YYYY-MM-DD or YYYY/MM/DD (optionally with trailing ISO time)
  const isoMatch = text.match(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/);
  if (isoMatch) {
    return makeUtcDay(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
  }

  // 2. DD/MM/YYYY or DD-MM-YYYY (Indian standard DMY)
  const dmyMatch = text.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})\b/);
  if (dmyMatch) {
    const first = Number(dmyMatch[1]);
    const second = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    // Treat as DD/MM/YYYY unless second > 12 (MM/DD/YYYY)
    if (second <= 12) {
      return makeUtcDay(year, second - 1, first);
    }
    return makeUtcDay(year, first - 1, second);
  }

  // 3. "2 Dec 2026" or "02 December, 2026"
  const dMonthY = text.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+),?\s+(\d{4})\b/i);
  if (dMonthY) {
    const mIdx = MONTH_MAP[dMonthY[2].toLowerCase()];
    if (mIdx !== undefined) {
      return makeUtcDay(Number(dMonthY[3]), mIdx, Number(dMonthY[1]));
    }
  }

  // 4. "Dec 2, 2026" or "December 02 2026"
  const monthDY = text.match(/\b([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/i);
  if (monthDY) {
    const mIdx = MONTH_MAP[monthDY[1].toLowerCase()];
    if (mIdx !== undefined) {
      return makeUtcDay(Number(monthDY[3]), mIdx, Number(monthDY[2]));
    }
  }

  return null;
}

export function getUtcTodayMidnight(nowDate: Date = new Date()): Date {
  return new Date(
    Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth(), nowDate.getUTCDate())
  );
}

export function classifyReminderStage(daysRemaining: number): ReminderStage | null {
  if (daysRemaining < 0) return 'overdue';
  if (daysRemaining <= 1) return '1d';
  if (daysRemaining <= 3) return '3d';
  return null;
}

export interface AnalysisReminderInput {
  id: string;
  kind: 'bill' | 'document' | 'comparison';
  title: string;
  issuer: string;
  dueDate: string;
  deadlines?: Array<{
    label: string;
    dateText: string;
    isReadable?: boolean;
  }>;
}

export function computeDueRemindersForAnalyses(
  analyses: AnalysisReminderInput[],
  nowDate: Date = new Date()
): DueReminderItem[] {
  const todayUtc = getUtcTodayMidnight(nowDate);
  const reminders: DueReminderItem[] = [];

  for (const analysis of analyses) {
    if (analysis.kind === 'comparison') continue;

    if (analysis.kind === 'bill') {
      const parsed = parseFlexibleDueDate(analysis.dueDate);
      if (!parsed) continue;
      const daysRemaining = Math.round((parsed.getTime() - todayUtc.getTime()) / 86400000);
      const stage = classifyReminderStage(daysRemaining);
      if (!stage) continue;

      reminders.push({
        id: `rem_${analysis.id}_bill_due`,
        analysisId: analysis.id,
        deadlineKey: 'bill_due_date',
        kind: 'bill',
        title: analysis.title,
        issuer: analysis.issuer,
        deadlineLabel: 'Bill Due Date',
        dueDateText: analysis.dueDate,
        parsedDateIso: parsed.toISOString().slice(0, 10),
        daysRemaining,
        stage,
        linkPath: `/dashboard/bills?id=${encodeURIComponent(analysis.id)}`,
      });
      continue;
    }

    // kind === 'document'
    const deadlines = Array.isArray(analysis.deadlines) ? analysis.deadlines : [];
    let foundDeadlineItem = false;

    deadlines.forEach((dl, idx) => {
      if (dl.isReadable === false) return;
      const parsed = parseFlexibleDueDate(dl.dateText);
      if (!parsed) return;
      foundDeadlineItem = true;
      const daysRemaining = Math.round((parsed.getTime() - todayUtc.getTime()) / 86400000);
      const stage = classifyReminderStage(daysRemaining);
      if (!stage) return;

      const labelClean = (dl.label || `Deadline ${idx + 1}`).trim();
      const deadlineKey = `doc_dl_${idx}_${labelClean.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 40)}`;
      reminders.push({
        id: `rem_${analysis.id}_${deadlineKey}`,
        analysisId: analysis.id,
        deadlineKey,
        kind: 'document',
        title: analysis.title,
        issuer: analysis.issuer,
        deadlineLabel: labelClean,
        dueDateText: dl.dateText,
        parsedDateIso: parsed.toISOString().slice(0, 10),
        daysRemaining,
        stage,
        linkPath: `/dashboard/documents?id=${encodeURIComponent(analysis.id)}`,
      });
    });

    // Fallback to top-level dueDate on document if deadlines array had no parseable dates
    if (!foundDeadlineItem && analysis.dueDate) {
      const parsed = parseFlexibleDueDate(analysis.dueDate);
      if (parsed) {
        const daysRemaining = Math.round((parsed.getTime() - todayUtc.getTime()) / 86400000);
        const stage = classifyReminderStage(daysRemaining);
        if (stage) {
          reminders.push({
            id: `rem_${analysis.id}_doc_due`,
            analysisId: analysis.id,
            deadlineKey: 'doc_due_date',
            kind: 'document',
            title: analysis.title,
            issuer: analysis.issuer,
            deadlineLabel: 'Submission Deadline',
            dueDateText: analysis.dueDate,
            parsedDateIso: parsed.toISOString().slice(0, 10),
            daysRemaining,
            stage,
            linkPath: `/dashboard/documents?id=${encodeURIComponent(analysis.id)}`,
          });
        }
      }
    }
  }

  return reminders.sort((a, b) => a.daysRemaining - b.daysRemaining);
}
