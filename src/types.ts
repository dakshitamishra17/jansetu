import type { EligibilityEvaluation, SchemeDefinition } from '../shared/schemeRules';
import type { DueReminderItem } from '../shared/reminders';

export type Language = 'en' | 'hi' | 'mr' | 'kn';

export type ComplaintStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Assigned'
  | 'In Progress'
  | 'Resolved'
  | 'Reopened';

export type UserRole = 'citizen' | 'officer' | 'super_admin';
export type UserStatus = 'active' | 'pending' | 'suspended' | 'rejected';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  status: UserStatus;
  phone: string;
  ward: string;
  city: string;
  state?: string | null;
  designation?: string;
  employeeId?: string;
  preferredLanguage: Language;
  reducedMotion: boolean;
  createdAt: string;
}

export interface ComplaintRecord {
  id: string;
  referenceNo: string;
  citizenName?: string;
  citizenEmail?: string;
  title: string;
  description: string;
  category: string;
  department: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  status: ComplaintStatus;
  locationText: string;
  generalArea: string;
  lat: number | null;
  lng: number | null;
  hasPhoto: boolean;
  assignedTo: string | null;
  resolutionNotes: string;
  feedbackRating: number | null;
  feedbackComment?: string;
  reopenReason: string;
  isPrototype: boolean;
  slaHours?: number;
  slaDeadlineAt?: string | null;
  isOverdue?: boolean;
  escalatedAt?: string | null;
  escalatedTo?: string | null;
  upvotesCount?: number;
  userHasUpvoted?: boolean;
  duplicateGroupId?: string | null;
  mergedIntoId?: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string | null;
}

export interface CitizenTimelineEvent {
  id: string;
  eventType: string;
  status: ComplaintStatus;
  publicNote: string;
  createdAt: string;
}

export interface AdminAuditEvent {
  id: string;
  eventType: string;
  fromStatus: string;
  status: ComplaintStatus;
  publicNote: string;
  internalNote: string;
  auditSummary: string;
  actorName: string;
  actorRole: string;
  createdAt: string;
}

export interface CivicMapPin {
  id: string;
  referenceNo: string;
  title: string;
  category: string;
  department: string;
  status: ComplaintStatus;
  generalArea: string;
  lat: number;
  lng: number;
  isPrototype: boolean;
  isOverdue?: boolean;
  createdAt: string;
}

export interface CivicMapHotspot {
  area: string;
  lat: number;
  lng: number;
  openCount: number;
  overdueCount: number;
  topCategory: string;
}

export interface DuplicateComplaintCandidate {
  id: string;
  referenceNo: string;
  title: string;
  category: string;
  department: string;
  status: ComplaintStatus;
  generalArea: string;
  distanceMeters: number;
  similarityPercent: number;
  upvotesCount: number;
  userHasUpvoted: boolean;
  duplicateGroupId: string | null;
  createdAt: string;
}

export interface AdminDuplicatePeer {
  id: string;
  referenceNo: string;
  title: string;
  category: string;
  department: string;
  status: ComplaintStatus;
  generalArea: string;
  distanceMeters: number | null;
  similarityPercent: number;
  upvotesCount: number;
  duplicateGroupId: string | null;
  mergedIntoId: string | null;
  createdAt: string;
}

export interface AssistantSourceItem {
  sourceKey: string;
  kind: 'complaint' | 'bill' | 'document' | 'comparison' | 'saved_scheme' | 'scheme';
  id: string;
  label: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  uncertain?: boolean;
  sourcesUsed?: AssistantSourceItem[];
  disclaimer?: string;
}

export interface TrackComplaintResult {
  referenceNo: string;
  title: string;
  category: string;
  department: string;
  priority: string;
  status: ComplaintStatus;
  generalArea: string;
  assignedTo: string | null;
  resolutionNotes?: string;
  isPrototype: boolean;
  createdAt: string;
  updatedAt: string;
  timeline: Array<{
    id: string;
    status: ComplaintStatus;
    note: string;
    createdAt: string;
  }>;
}

export interface BillInterpretationResult {
  billType: 'electricity' | 'water' | 'property_tax';
  issuer: string;
  maskedAccountRef: string;
  billingPeriod: string;
  dueDate: string;
  consumption: string;
  consumptionNumeric: number | null;
  fixedCharges: string;
  taxesAndSurcharges: string;
  outstandingBalance: string;
  totalPayable: string;
  totalPayableNumeric: number | null;
  lineItems: Array<{ label: string; amount: string; explanation: string }>;
  plainLanguageSummary: string;
  worthChecking: string[];
  unreadableOrUncertainFields: string[];
}

export interface DocumentAnalysisResult {
  documentType: string;
  issuingAuthority: string;
  purpose: string;
  plainLanguageSummary: string;
  requiredActions: Array<{ action: string; sourceReference: string }>;
  mandatoryFields: Array<{ fieldName: string; guidance: string; sourceReference: string }>;
  supportingDocuments: Array<{ documentName: string; notes: string; sourceReference: string }>;
  submissionInstructions: string;
  deadlines: Array<{ label: string; dateText: string; isReadable: boolean; sourceReference: string }>;
  missingOrUnreadableNotes: string[];
}

export interface ChecklistItem {
  id: string;
  text: string;
  sourceRef?: string;
  completed: boolean;
}

export interface SavedAnalysisRecord {
  id: string;
  kind: 'bill' | 'document' | 'comparison';
  billType: string;
  title: string;
  issuer: string;
  amountDisplay: string;
  dueDate: string;
  statusFlag: string;
  summary: Record<string, unknown> | null;
  checklist: ChecklistItem[];
  deadlines: Array<{ label: string; dateText: string; isReadable: boolean; sourceReference: string }>;
  createdAt: string;
  updatedAt: string;
}

export type SchemeItem = SchemeDefinition;

export interface SavedSchemeChecklistItem {
  id: string;
  labelEn: string;
  labelHi: string;
  completed: boolean;
}

export interface SavedSchemeRecord {
  id: string;
  schemeId: string;
  matchStatus: string;
  checklist: SavedSchemeChecklistItem[];
  createdAt: string;
  scheme: SchemeItem | null;
}

export interface SchemeEvaluationResultItem {
  scheme: SchemeItem;
  evaluation: EligibilityEvaluation;
}

export interface NotificationRecord {
  id: string;
  title: string;
  body: string;
  linkPath: string;
  isRead: boolean;
  createdAt: string;
}

export interface HelplineItem {
  id: string;
  departmentEn: string;
  departmentHi: string;
  serviceEn: string;
  serviceHi: string;
  number: string;
  hoursEn: string;
  hoursHi: string;
  isPrototypeReference: boolean;
}

export interface AdminAnalyticsResponse {
  totalComplaints: number;
  byStatus: Record<string, number>;
  byCategory: Record<string, number>;
  byDepartment: Record<string, number>;
  resolvedCount: number;
  averageResolutionHours: number | null;
}

export interface CivicAreaSummary {
  area: string;
  areaKey: string;
  lat: number;
  lng: number;
  openCount: number;
  overdueCount: number;
  resolvedCount: number;
  totalCount: number;
  byCategory: Record<string, number>;
}

export interface AdminMapAreasResponse {
  areas: CivicAreaSummary[];
  availableCategories: string[];
  scope: 'all' | 'department';
  department: string | null;
}

export interface OfficerOverviewSummary {
  assignedToMeCount: number;
  openCount: number;
  overdueCount: number;
  resolvedTodayCount: number;
  averageResolutionHours: number | null;
  totalDepartmentComplaints: number;
}

export interface OfficerCategoryBreakdownItem {
  category: string;
  count: number;
  openCount: number;
}

export interface OfficerPriorityQueueItem {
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
}

export interface OfficerRecentActivityItem {
  id: string;
  complaintId: string;
  referenceNo: string;
  complaintTitle: string;
  eventType: string;
  fromStatus: string;
  status: ComplaintStatus;
  publicNote: string;
  auditSummary: string;
  actorName: string;
  actorRole: string;
  createdAt: string;
}

export interface OfficerOverviewResponse {
  department: string;
  todayIso: string;
  summary: OfficerOverviewSummary;
  byCategory: OfficerCategoryBreakdownItem[];
  priorityQueue: OfficerPriorityQueueItem[];
  recentActivity: OfficerRecentActivityItem[];
}

export interface OfficerAccessRequestRecord {
  id: string;
  name: string;
  email: string;
  department: string;
  designation: string;
  employeeId: string;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  rejectionReason: string;
  reviewedByName: string | null;
  reviewedAt: string | null;
  userId: string | null;
  createdAt: string;
}

export interface OfficerAccountRecord {
  id: string;
  name: string;
  email: string;
  department: string;
  designation: string;
  employeeId: string;
  status: 'active' | 'suspended';
  createdAt: string;
}

export interface OfficerAuditLogRecord {
  id: string;
  action: 'approved' | 'rejected' | 'suspended' | 'reactivated';
  targetUserId: string | null;
  requestId: string | null;
  targetName: string;
  targetEmail: string;
  department: string;
  reason: string;
  actorName: string;
  actorRole: string;
  createdAt: string;
}

export interface DashboardResponse {
  stats: {
    activeComplaints: number;
    resolvedComplaints: number;
    totalComplaints: number;
    savedSchemes: number;
    savedAnalyses: number;
    unreadNotifications: number;
  };
  complaints: ComplaintRecord[];
  savedAnalyses: SavedAnalysisRecord[];
  savedSchemes: SavedSchemeRecord[];
  reminders?: DueReminderItem[];
  notifications: NotificationRecord[];
}
