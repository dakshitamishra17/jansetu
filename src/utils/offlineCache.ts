import type {
  CitizenTimelineEvent,
  ComplaintRecord,
  DashboardResponse,
  UserProfile,
} from '../types';

const USER_KEY = 'jansetu_offline_last_user';
const DASH_PREFIX = 'jansetu_offline_dashboard_';
const COMPLAINT_PREFIX = 'jansetu_offline_complaint_';

export function saveOfflineLastUser(user: UserProfile): void {
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // ignore storage quota failures
  }
}

export function loadOfflineLastUser(): UserProfile | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile;
    return parsed?.id ? parsed : null;
  } catch {
    return null;
  }
}

export function clearOfflineLastUser(): void {
  try {
    localStorage.removeItem(USER_KEY);
  } catch {
    // ignore
  }
}

export function saveOfflineDashboard(userId: string, data: DashboardResponse): void {
  try {
    localStorage.setItem(
      `${DASH_PREFIX}${userId}`,
      JSON.stringify({ savedAt: new Date().toISOString(), data })
    );
  } catch {
    // ignore storage quota failures
  }
}

export function loadOfflineDashboard(
  userId: string
): { savedAt: string; data: DashboardResponse } | null {
  try {
    const raw = localStorage.getItem(`${DASH_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt: string; data: DashboardResponse };
    return parsed?.data ? parsed : null;
  } catch {
    return null;
  }
}

export function saveOfflineComplaintDetail(
  userId: string,
  complaint: ComplaintRecord,
  timeline: CitizenTimelineEvent[]
): void {
  try {
    localStorage.setItem(
      `${COMPLAINT_PREFIX}${userId}_${complaint.id}`,
      JSON.stringify({ savedAt: new Date().toISOString(), complaint, timeline })
    );
  } catch {
    // ignore
  }
}

export function loadOfflineComplaintDetail(
  userId: string,
  complaintId: string
): { savedAt: string; complaint: ComplaintRecord; timeline: CitizenTimelineEvent[] } | null {
  try {
    const raw = localStorage.getItem(`${COMPLAINT_PREFIX}${userId}_${complaintId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      savedAt: string;
      complaint: ComplaintRecord;
      timeline: CitizenTimelineEvent[];
    };
    return parsed?.complaint ? parsed : null;
  } catch {
    return null;
  }
}
