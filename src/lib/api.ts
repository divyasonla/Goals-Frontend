const rawApiUrl = (import.meta.env.VITE_API_URL || "http://localhost:5001").replace(/\/+$/, "");
const BACKEND_URL = `${rawApiUrl}/api/auth`;

function getStoredToken() {
  return localStorage.getItem("goal_tracker_token") || sessionStorage.getItem("goal_tracker_token");
}

function handleUnauthorizedResponse(status: number, authenticated: boolean) {
  if (authenticated && status === 401 && typeof window !== "undefined") {
    window.dispatchEvent(new Event("goal-tracker:unauthorized"));
  }
}

async function callBackend(endpoint: string, body: Record<string, unknown>, authenticated = false) {
  const token = authenticated ? getStoredToken() : null;
  const res = await fetch(`${BACKEND_URL}/${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    handleUnauthorizedResponse(res.status, authenticated);
    const errorData = await res.json().catch(() => ({ error: "Unknown error" }));
    const errorMessage =
      errorData.error ||
      errorData.message ||
      (errorData.details ? `${errorData.error || "Error"}: ${errorData.details}` : null) ||
      `Request failed with status ${res.status}`;
    const error = new Error(errorMessage);
    (error as any).code = errorData.code;
    (error as any).status = res.status;
    throw error;
  }

  return res.json();
}

// Auth
export const login = (email: string, password: string, teacherAccessCode?: string) =>
  callBackend("login", { email, password, teacherAccessCode });

export const signup = (username: string, email: string, password: string, role: string, confirmPassword?: string, teacherAccessCode?: string) =>
  callBackend("signup", { name: username, email, password, role, confirmPassword, teacherAccessCode });

// Forgot Password
export const forgotPassword = (email: string) =>
  callBackend("forgot-password", { email });

// Reset Password
export const resetPassword = (token: string, newPassword: string) =>
  callBackend("reset-password", { token, newPassword });


// Daily Goals
export interface GoalAnalysis {
  score: number;
  isSpecific: boolean;
  isMeasurable: boolean;
  isClear: boolean;
  isAchievable: boolean;
  isTimeBound: boolean;
  reason: string;
  improvedGoal: string;
}

export const analyzeGoal = (goal: string, timeframe: "daily" | "weekly"): Promise<{ success: true; analysis: GoalAnalysis }> =>
  callBackend("analyze-goal", { goal, timeframe }, true) as Promise<{ success: true; analysis: GoalAnalysis }>;

export interface ReflectionAnalysis {
  score: number;
  strengths: string[];
  challenges: string[];
  suggestions: string[];
  nextAction: string;
  summary: string;
}

export interface ReflectionInput {
  reflection: string;
  wentWell: string;
  challenges: string;
  left: string;
}

export const analyzeReflection = (reflection: ReflectionInput): Promise<{ success: true; analysis: ReflectionAnalysis }> =>
  callBackend("analyze-reflection", { ...reflection }, true) as Promise<{ success: true; analysis: ReflectionAnalysis }>;

export type GoalTask = {
  _id?: string;
  title: string;
  description: string;
  order: number;
  status?: "Pending" | "In Progress" | "Completed";
  source?: "ai" | "student" | "admin";
  sourceTaskId?: string | null;
};

export type GoalTaskBreakdown = {
  _id?: string;
  id?: string;
  goal: string;
  timeframe: "daily" | "weekly";
  tasks: GoalTask[];
  accepted?: boolean;
  studentName?: string;
  studentEmail?: string;
  createdAt?: string;
};

async function callAuthenticatedApi(path: string, method = "POST", body?: Record<string, unknown>) {
  const token = getStoredToken();
  const response = await fetch(`${BACKEND_URL}/${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json().catch(() => ({ error: "Unknown error" }));
  if (!response.ok) {
    handleUnauthorizedResponse(response.status, true);
    const errorMessage =
      data.error ||
      data.message ||
      (data.details ? `${data.error || "Error"}: ${data.details}` : null) ||
      `Request failed with status ${response.status}`;
    const error = new Error(errorMessage);
    (error as any).code = data.code;
    (error as any).status = response.status;
    throw error;
  }
  return data;
}

export const breakdownGoal = (goal: string, timeframe: "daily" | "weekly") =>
  callAuthenticatedApi("breakdown-goal", "POST", { goal, timeframe }) as Promise<{ success: true; breakdown: GoalTaskBreakdown }>;

export const fetchMyTaskBreakdowns = (goal: string, timeframe: "daily" | "weekly") =>
  callAuthenticatedApi("task-breakdowns/mine", "POST", { goal, timeframe }) as Promise<{ success: true; breakdowns: GoalTaskBreakdown[] }>;

export const acceptTaskBreakdown = (breakdownId: string, tasks: GoalTask[]) =>
  callAuthenticatedApi(`task-breakdowns/${encodeURIComponent(breakdownId)}/accept`, "POST", { tasks }) as Promise<{ success: true; breakdown: GoalTaskBreakdown }>;

export const fetchAdminStudents = () =>
  callAuthenticatedApi("admin/students", "GET") as Promise<{ success: true; students: Array<{ _id: string; name: string; email: string }> }>;

export interface TeacherOverviewStudent {
  id: string;
  name: string;
  email: string;
  goals: number;
  dailyGoals: number;
  completedGoals: number;
  completionPercent: number | null;
  reflections: number;
  reflectionCoverage: number | null;
  tasksCompleted: number;
  tasksRemaining: number;
  lastActivity: string | null;
  active: boolean;
}

export interface TeacherDashboardOverview {
  period: { startDate: string; endDate: string };
  today: {
    date: string;
    totalStudents: number;
    submittedStudents: number;
    notSubmittedStudents: number;
    goalSubmissions: number;
    submittedList?: Array<{ id: string; name: string; email: string }>;
    notSubmittedList?: Array<{ id: string; name: string; email: string }>;
  };
  page: number;
  limit: number;
  totalStudents: number;
  overview: {
    activeStudents: number;
    goalsCreated: number;
    goalsCompleted: number;
    completionPercent: number | null;
    reflectionCoverage: number | null;
    reflectionGoals: number;
    dailyGoals: number;
    tasksCompleted: number;
    tasksRemaining: number;
    taskScope: string;
  };
  students: TeacherOverviewStudent[];
  commonChallenges: Array<{ text: string; count: number }>;
  limitations: { phaseAvailable: boolean; challengeCounting: string };
}

export const fetchTeacherDashboardOverview = (params: { search?: string; page?: number; limit?: number; days?: number }) => {
  const query = new URLSearchParams();
  if (params.search) query.set("search", params.search);
  query.set("page", String(params.page || 1));
  query.set("limit", String(params.limit || 20));
  query.set("days", String(params.days || 7));
  return callAuthenticatedApi(`admin/dashboard/overview?${query.toString()}`, "GET") as Promise<{
    success: true;
    data: TeacherDashboardOverview;
  }>;
};

export const fetchAdminStudentGoals = (studentId: string) =>
  callAuthenticatedApi(`admin/students/${encodeURIComponent(studentId)}/goals`, "GET") as Promise<{
    success: true;
    student: { _id: string; name: string; email: string };
    goals: { daily: Array<{ goal: string; timeframe: string; date: string; status: string; reflection?: string; wentWell?: string; challenges?: string; left?: string }>; weekly: Array<{ goal: string; timeframe: string; date: string; status: string; reflection?: string; wentWell?: string; challenges?: string; left?: string }> };
    breakdowns: GoalTaskBreakdown[];
  }>;

export const approveAdminWeeklyGoal = (studentId: string, goalId: string) =>
  callAuthenticatedApi(`admin/students/${encodeURIComponent(studentId)}/weekly-goals/${encodeURIComponent(goalId)}/approve`, "PATCH", {}) as Promise<{
    success: true;
    message: string;
    goal: { id: string; status: "Approved" };
  }>;

export const rejectAdminWeeklyGoal = (studentId: string, goalId: string, reason: string) =>
  callAuthenticatedApi(`admin/students/${encodeURIComponent(studentId)}/weekly-goals/${encodeURIComponent(goalId)}/reject`, "PATCH", { reason }) as Promise<{
    success: true;
    message: string;
    goal: { id: string; status: "Rejected" };
  }>;

export const requestChangesAdminWeeklyGoal = (studentId: string, goalId: string, comment: string) =>
  callAuthenticatedApi(`admin/students/${encodeURIComponent(studentId)}/weekly-goals/${encodeURIComponent(goalId)}/request-changes`, "PATCH", { comment }) as Promise<{
    success: true;
    message: string;
    goal: { id: string; status: "Changes Requested" };
  }>;

export type StudentAccountStatus = "active" | "inactive" | "dropout";

export interface ManagedStudentRow {
  id: string;
  name: string;
  email: string;
  currentPhase: string | null;
  phaseStartDate: string | null;
  studentStatus: StudentAccountStatus;
  joinedAt: string | null;
}

export interface StudentProfileData {
  student: ManagedStudentRow & { timezone: string };
  summary: {
    totalDailyGoals: number;
    completedDailyGoals: number;
    dailyReflectionsCount: number;
    totalWeeklyGoals: number;
    approvedWeeklyGoals: number;
    pendingWeeklyGoals: number;
    feedbackCount: number;
  };
  dailyGoals: Array<{ id: string; rowIndex: number; goal: string; timeframe: "daily"; date: string; status: string; reflection?: string; wentWell?: string; challenges?: string; left?: string; phase?: string }>;
  weeklyGoals: Array<{ id: string; rowIndex: number; goal: string; timeframe: "weekly"; date: string; status: string; reflection?: string; wentWell?: string; challenges?: string; left?: string; phase?: string }>;
  breakdowns: GoalTaskBreakdown[];
  feedbacks: FeedbackItem[];
  auditLogs: AuditLogEntry[];
}

export const fetchManagedStudents = (params: { search?: string; status?: string; phase?: string; page?: number; limit?: number } = {}) => {
  const query = new URLSearchParams();
  if (params.search) query.set("search", params.search);
  if (params.status && params.status !== "all") query.set("status", params.status);
  if (params.phase && params.phase !== "all") query.set("phase", params.phase);
  query.set("page", String(params.page || 1));
  query.set("limit", String(params.limit || 20));
  return callAuthenticatedApi(`admin/students/manage?${query.toString()}`, "GET") as Promise<{
    success: true;
    data: {
      students: ManagedStudentRow[];
      summary: { total: number; active: number; inactive: number; dropout: number };
      phases: string[];
      page: number;
      limit: number;
      total: number;
    };
  }>;
};

export const fetchStudentProfile = (studentId: string) =>
  callAuthenticatedApi(`admin/students/${encodeURIComponent(studentId)}/profile`, "GET") as Promise<{
    success: true;
    data: StudentProfileData;
  }>;

export const updateStudentStatus = (studentId: string, status: StudentAccountStatus, reason = "") =>
  callAuthenticatedApi(`admin/students/${encodeURIComponent(studentId)}/status`, "PATCH", { status, reason }) as Promise<{
    success: true;
    message: string;
    student: { id: string; studentStatus: StudentAccountStatus };
  }>;

export interface FeedbackItem {
  _id: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  authorId: string;
  authorName: string;
  authorEmail: string;
  targetType: "daily_goal" | "weekly_goal" | "reflection";
  relatedGoalId: string;
  goalTextSnapshot?: string;
  reflectionSnapshot?: string;
  comment: string;
  suggestions?: string;
  isReadByStudent: boolean;
  readAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export const addAdminFeedback = (payload: {
  studentId: string;
  targetType: "daily_goal" | "weekly_goal" | "reflection";
  relatedGoalId: string;
  goalTextSnapshot?: string;
  reflectionSnapshot?: string;
  comment: string;
  suggestions?: string;
}) => callAuthenticatedApi("admin/feedback", "POST", payload as unknown as Record<string, unknown>) as Promise<{ success: true; feedback: FeedbackItem }>;

export const updateAdminFeedback = (feedbackId: string, payload: { comment: string; suggestions?: string }) =>
  callAuthenticatedApi(`admin/feedback/${encodeURIComponent(feedbackId)}`, "PATCH", payload as unknown as Record<string, unknown>) as Promise<{ success: true; feedback: FeedbackItem }>;

export const fetchAdminFeedback = (params: { studentId?: string; targetType?: string; page?: number; limit?: number } = {}) => {
  const query = new URLSearchParams();
  if (params.studentId) query.set("studentId", params.studentId);
  if (params.targetType && params.targetType !== "all") query.set("targetType", params.targetType);
  query.set("page", String(params.page || 1));
  query.set("limit", String(params.limit || 25));
  return callAuthenticatedApi(`admin/feedback?${query.toString()}`, "GET") as Promise<{
    success: true;
    data: { feedbacks: FeedbackItem[]; total: number; page: number; limit: number };
  }>;
};

export const fetchMyFeedback = () =>
  callAuthenticatedApi("feedback/mine", "GET") as Promise<{
    success: true;
    data: { feedbacks: FeedbackItem[]; unreadCount: number };
  }>;

export const markFeedbackRead = (feedbackId: string) =>
  callAuthenticatedApi(`feedback/${encodeURIComponent(feedbackId)}/read`, "PATCH", {}) as Promise<{ success: true; feedback: FeedbackItem }>;

export interface AppNotification {
  _id: string;
  recipientId: string;
  recipientRole: string;
  type: string;
  title: string;
  message: string;
  studentId?: string | null;
  actorId?: string | null;
  relatedRecordId?: string;
  relatedType?: string;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

export const fetchNotifications = (limit = 40) =>
  callAuthenticatedApi(`notifications?limit=${limit}`, "GET") as Promise<{
    success: true;
    data: { notifications: AppNotification[]; unreadCount: number };
  }>;

export const markNotificationRead = (notificationId: string) =>
  callAuthenticatedApi(`notifications/${encodeURIComponent(notificationId)}/read`, "PATCH", {}) as Promise<{ success: true; notification: AppNotification }>;

export const markAllNotificationsRead = () =>
  callAuthenticatedApi("notifications/read-all", "PATCH", {}) as Promise<{ success: true; message: string }>;

export interface AuditLogEntry {
  id: string;
  action: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  performedById: string;
  performedByName: string;
  performedByEmail: string;
  performedByRole: string;
  goalId: string;
  timeframe: string;
  actionDescription: string;
  previousValue: unknown;
  updatedValue: unknown;
  details: Record<string, unknown>;
  performedAt: string;
}

export const fetchAdminAuditLogs = (params: { studentId?: string; teacherId?: string; action?: string; startDate?: string; endDate?: string; page?: number; limit?: number } = {}) => {
  const query = new URLSearchParams();
  if (params.studentId) query.set("studentId", params.studentId);
  if (params.teacherId) query.set("teacherId", params.teacherId);
  if (params.action && params.action !== "all") query.set("action", params.action);
  if (params.startDate) query.set("startDate", params.startDate);
  if (params.endDate) query.set("endDate", params.endDate);
  query.set("page", String(params.page || 1));
  query.set("limit", String(params.limit || 30));
  return callAuthenticatedApi(`admin/audit-logs?${query.toString()}`, "GET") as Promise<{
    success: true;
    data: { logs: AuditLogEntry[]; total: number; page: number; limit: number };
  }>;
};

export interface ReportsAnalyticsData {
  filters: {
    date: string;
    weekStart: string;
    weekEnd: string;
    month: string;
    regularMinPercent: number;
    irregularMinPercent: number;
  };
  daily: {
    date: string;
    totalActiveStudents: number;
    goalsSubmittedCount: number;
    goalsNotSubmittedCount: number;
    reflectionsSubmittedCount: number;
    reflectionsNotSubmittedCount: number;
    goalsSubmittedStudents: Array<{ id: string; name: string; email: string; phase: string; goalsCount: number; hasReflection: boolean; feedbackGiven: boolean }>;
    goalsNotSubmittedStudents: Array<{ id: string; name: string; email: string; phase: string }>;
    reflectionsSubmittedStudents: Array<{ id: string; name: string; email: string; phase: string }>;
    reflectionsNotSubmittedStudents: Array<{ id: string; name: string; email: string; phase: string }>;
  };
  weekly: {
    startDate: string;
    endDate: string;
    totalStudents: number;
    regularCount: number;
    irregularCount: number;
    atRiskCount: number;
    regularStudents: Array<{ id: string; name: string; email: string; phase: string; daysSubmitted: number; totalDays: number; submissionPercent: number; category: string }>;
    irregularStudents: Array<{ id: string; name: string; email: string; phase: string; daysSubmitted: number; totalDays: number; submissionPercent: number; category: string }>;
    atRiskStudents: Array<{ id: string; name: string; email: string; phase: string; daysSubmitted: number; totalDays: number; submissionPercent: number; category: string }>;
    approvalStats: { total: number; approved: number; pending: number; changesRequested: number; rejected: number };
    studentStats: Array<{ id: string; name: string; email: string; phase: string; studentStatus: string; daysSubmitted: number; totalDays: number; reflectionDays: number; submissionPercent: number; category: string }>;
  };
  monthly: {
    month: string;
    startDate: string;
    endDate: string;
    trends: Array<{ date: string; goalsSubmitted: number; reflectionsSubmitted: number }>;
    studentPerformance: Array<{ id: string; name: string; email: string; phase: string; studentStatus: string; daysSubmitted: number; reflectionDays: number; submissionPercent: number; firstHalfDays: number; secondHalfDays: number; consistencyTrend: string }>;
    improvingStudents: Array<{ id: string; name: string; email: string; firstHalfDays: number; secondHalfDays: number }>;
    decliningStudents: Array<{ id: string; name: string; email: string; firstHalfDays: number; secondHalfDays: number }>;
  };
}

export const fetchReportsAnalytics = (params: { date?: string; weekStart?: string; weekEnd?: string; month?: string; regularMinPercent?: number; irregularMinPercent?: number; studentId?: string; phase?: string; status?: string } = {}) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "" && value !== "all") {
      query.set(key, String(value));
    }
  });
  return callAuthenticatedApi(`admin/reports/analytics?${query.toString()}`, "GET") as Promise<{
    success: true;
    data: ReportsAnalyticsData;
  }>;
};

export async function downloadReportExport(params: {
  type: "daily_goals" | "daily_reflections" | "weekly_submission" | "monthly_submission" | "student_complete" | "weekly_approval";
  format: "csv" | "xlsx";
  date?: string;
  weekStart?: string;
  weekEnd?: string;
  month?: string;
  studentId?: string;
  phase?: string;
  status?: string;
}) {
  const token = getStoredToken();
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "" && value !== "all") {
      query.set(key, String(value));
    }
  });
  const response = await fetch(`${BACKEND_URL}/admin/reports/export?${query.toString()}`, {
    method: "GET",
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  if (!response.ok) {
    handleUnauthorizedResponse(response.status, true);
    const err = await response.json().catch(() => ({ error: "Export failed" }));
    throw new Error(err.error || `Export failed with status ${response.status}`);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${params.type}-${params.date || new Date().toISOString().slice(0, 10)}.${params.format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const updateAdminTask = (taskId: string, task: GoalTask) =>
  callAuthenticatedApi(`admin/tasks/${encodeURIComponent(taskId)}`, "PATCH", task as unknown as Record<string, unknown>);

export const deleteAdminTask = (taskId: string) =>
  callAuthenticatedApi(`admin/tasks/${encodeURIComponent(taskId)}`, "DELETE");

export const fetchGeminiKeySettings = () =>
  callAuthenticatedApi("settings/gemini-key", "GET") as Promise<{ success: true; configured: boolean; updatedAt: string | null }>;

export const saveGeminiApiKey = (apiKey: string) =>
  callAuthenticatedApi("settings/gemini-key", "PUT", { apiKey }) as Promise<{ success: true; configured: true; message: string }>;

export const removeGeminiApiKey = () =>
  callAuthenticatedApi("settings/gemini-key", "DELETE") as Promise<{ success: true; configured: false; message: string }>;

export interface GrowthPeriodMetrics {
  period: { startDate: string; endDate: string };
  dailyGoals: { total: number; completed: number; inProgress: number; unfinished: number; completionPercent: number | null };
  weeklyGoals: { total: number; completed: number; inProgress: number; unfinished: number; completionPercent: number | null };
  reflectionCoverage: { count: number; totalDailyGoals: number; percent: number | null };
  reflectionCount: number;
}

export interface GrowthInsightsData {
  period: { startDate: string; endDate: string };
  metrics: {
    current: GrowthPeriodMetrics;
    previous: GrowthPeriodMetrics;
    taskCompletion: { scope: string; total: number; completed: number };
  };
  observed: string[];
  insights: {
    summary: string;
    strengths: string[];
    improvements: string[];
    repeatedChallenges: string[];
    unfinishedPatterns: string[];
    nextActions: string[];
    confidence: "low" | "medium" | "high";
  } | null;
  aiStatus: "ready" | "generated" | "missing_key" | "insufficient_data" | "unavailable";
  aiMessage: string | null;
  dataSufficient: boolean;
  keyConfigured: boolean | null;
}

export const fetchGrowthInsights = () =>
  callAuthenticatedApi("growth-insights", "GET") as Promise<{ success: true; data: GrowthInsightsData }>;

export interface PhaseProgress {
  configured: boolean;
  phase: string | null;
  phaseDetails?: CurriculumPhase | null;
  phaseStartDate: string | null;
  status: "NOT_CONFIGURED" | "NOT_STARTED" | "ON_TRACK" | "BEHIND" | "DUE_SOON" | "OVERDUE" | "COMPLETED";
  requiredLearningDays?: number;
  learningDaysCompleted?: number;
  remainingLearningDays?: number;
  progressPercent?: number;
  learningDates?: string[];
  baselineDeadline?: string;
  currentDeadline?: string;
  completedOn?: string | null;
  overdueDays?: number;
  extensionDays?: number;
  extensionReasons?: string[];
  timezone?: string;
  message?: string;
  deadlineNote?: string;
  holidays?: Array<{ date: string; name: string }>;
  phaseHistory?: PhaseHistoryEntry[];
  phaseChangeRequests?: PhaseChangeRequest[];
  curriculum?: { source: string; phases: CurriculumPhase[]; induction: { name: string; durationDays: number; learningTopics: string[] }; context: Record<string, unknown> };
}

export interface CurriculumPhase {
  name: string;
  durationDays: number;
  learningTopics: string[];
  outcomes: string[];
  prerequisites: string[] | null;
  problemSolvingTrack?: string | null;
}

export interface PhaseChangeRequest {
  _id: string;
  currentPhase: string;
  requestedPhase: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  requestedAt: string;
  reviewedAt?: string | null;
  reviewedBy?: string | null;
  reviewComment?: string;
  newPhaseStartDate?: string | null;
}

export interface PhaseHistoryEntry {
  phase: string;
  phaseStartDate: string;
  phaseEndDate: string;
  requiredLearningDays: number;
  learningDaysCompleted: number;
  learningDates?: string[];
  remainingLearningDays: number;
  progressPercent: number;
  baselineDeadline: string;
  currentDeadline: string;
  status: string;
  completedOn?: string | null;
}

export interface PhaseChangeReviewRow {
  student: { id: string; name: string; email: string };
  request: PhaseChangeRequest;
  progress: PhaseProgress;
  phaseHistory: PhaseHistoryEntry[];
  requestedPhaseCurriculum: CurriculumPhase | null;
}

export const fetchMyPhaseProgress = () =>
  callAuthenticatedApi("phase-progress", "GET") as Promise<{ success: true; data: PhaseProgress }>;

export interface AdminPhaseProgressRow {
  student: { id: string; name: string; email: string };
  progress: PhaseProgress;
}

export const fetchAdminPhaseProgress = (params: { page?: number; limit?: number; phase?: string; status?: string; search?: string }) => {
  const query = new URLSearchParams();
  query.set("page", String(params.page || 1));
  query.set("limit", String(params.limit || 20));
  if (params.phase && params.phase !== "all") query.set("phase", params.phase);
  if (params.status && params.status !== "all") query.set("status", params.status);
  if (params.search) query.set("search", params.search);
  return callAuthenticatedApi(`admin/phase-progress?${query.toString()}`, "GET") as Promise<{
    success: true;
    data: { students: AdminPhaseProgressRow[]; page: number; limit: number; total: number; phases: string[]; statusOptions: string[]; curriculum: CurriculumPhase[] };
  }>;
};

export const fetchAdminStudentPhaseProgress = (studentId: string) =>
  callAuthenticatedApi(`admin/students/${encodeURIComponent(studentId)}/phase-progress`, "GET") as Promise<{
    success: true;
    student: { id: string; name: string; email: string };
    data: PhaseProgress;
  }>;

export const assignStudentPhase = (studentId: string, data: { phase: string; phaseStartDate: string; timezone?: string }) =>
  callAuthenticatedApi(`admin/students/${encodeURIComponent(studentId)}/phase`, "PATCH", data as unknown as Record<string, unknown>);

export const fetchAdminPhaseConfig = () =>
  callAuthenticatedApi("admin/phase-config", "GET") as Promise<{ success: true; phaseDurations: Record<string, number>; phases: CurriculumPhase[]; induction: { name: string; durationDays: number; learningTopics: string[] }; curriculumContext: Record<string, unknown>; dueSoonWorkingDays: number }>;

export const updateAdminPhaseConfig = (phaseDurations: Record<string, number>) =>
  callAuthenticatedApi("admin/phase-config", "PATCH", { phaseDurations });

export const createPhaseChangeRequest = (requestedPhase: string, reason: string) =>
  callAuthenticatedApi("phase-change-requests", "POST", { requestedPhase, reason }) as Promise<{ success: true; request: PhaseChangeRequest }>;

export const fetchMyPhaseChangeRequests = () =>
  callAuthenticatedApi("phase-change-requests/mine", "GET") as Promise<{ success: true; currentPhase: string | null; phaseStartDate: string | null; requests: PhaseChangeRequest[]; history: PhaseHistoryEntry[] }>;

export const fetchAdminPhaseChangeRequests = (status: "PENDING" | "APPROVED" | "REJECTED" | "ALL" = "PENDING") =>
  callAuthenticatedApi(`admin/phase-change-requests?status=${status}`, "GET") as Promise<{ success: true; requests: PhaseChangeReviewRow[]; curriculum: CurriculumPhase[] }>;

export const reviewAdminPhaseChangeRequest = (requestId: string, decision: "approve" | "reject", reviewComment = "") =>
  callAuthenticatedApi(`admin/phase-change-requests/${encodeURIComponent(requestId)}`, "PATCH", { decision, reviewComment });

export const fetchAdminHolidays = () =>
  callAuthenticatedApi("admin/holidays", "GET") as Promise<{ success: true; holidays: Array<{ _id: string; date: string; name: string }> }>;

export const addAdminHoliday = (date: string, name: string) =>
  callAuthenticatedApi("admin/holidays", "POST", { date, name });

export const deleteAdminHoliday = (holidayId: string) =>
  callAuthenticatedApi(`admin/holidays/${encodeURIComponent(holidayId)}`, "DELETE");

export const askStudentMentor = (message: string, history: Array<{ question: string; answer: string }> = []) =>
  callAuthenticatedApi("student-mentor", "POST", { message, history }) as Promise<{
    success: true;
    data: { answer: string; suggestedActions: string[] };
  }>;

export interface AdminStudentGrowthData {
  student: { id: string; name: string };
  period: { startDate: string; endDate: string };
  metrics: {
    current: GrowthPeriodMetrics;
    previous: GrowthPeriodMetrics;
    taskCompletion: { scope: string; total: number; completed: number };
  };
  observedEvidence: string[];
  aiInsights: Array<{
    period?: { startDate: string; endDate: string; timezone?: string };
    insights: { summary: string; strengths: string[]; learning: string[]; challenges: string[]; unfinished: string[]; nextActions: string[] };
    evidence: string;
  }>;
}

export const fetchAdminStudentGrowth = (studentId: string) =>
  callAuthenticatedApi(`admin/students/${encodeURIComponent(studentId)}/growth-insights`, "GET") as Promise<{
    success: true;
    data: AdminStudentGrowthData;
  }>;

export const fetchDailyGoals = (email?: string) =>
  callBackend("daily-goals", { action: "fetch", email }, true);

export const addDailyGoal = (data: {
  username: string; email: string; dailyGoal: string;
  reflection?: string; wentWell?: string; challenges?: string; left?: string; status?: string;
}) => callBackend("daily-goals", { action: "add", ...data }, true);

export const updateDailyGoal = (data: {
  rowIndex: number; username: string; email: string; dailyGoal: string;
  reflection?: string; wentWell?: string; challenges?: string; left?: string; date: string; status?: string;
}) => callBackend("daily-goals", { action: "update", ...data }, true);

export const deleteDailyGoal = (rowIndex: number, email: string) =>
  callBackend("daily-goals", { action: "delete", rowIndex, email }, true);

// Weekly Goals
export const fetchWeeklyGoals = (email?: string) =>
  callBackend("weekly-goals", { action: "fetch", email }, true);

export const addWeeklyGoal = (data: {
  username: string; email: string; weeklyGoal: string;
  reflection?: string; wentWell?: string; challenges?: string; left?: string; status?: string;
}) => callBackend("weekly-goals", { action: "add", ...data }, true);

export const updateWeeklyGoal = (data: {
  rowIndex: number; username: string; email: string; weeklyGoal: string;
  reflection?: string; wentWell?: string; challenges?: string; left?: string; week: string; status?: string;
}) => callBackend("weekly-goals", { action: "update", ...data }, true);

export const deleteWeeklyGoal = (rowIndex: number, email: string) =>
  callBackend("weekly-goals", { action: "delete", rowIndex, email }, true);

// Reports
export const generateReport = (email: string, username: string, reportingTimezone?: string) =>
  callBackend("generate-report", { email, username, reportingTimezone }, true);

export const fetchReports = (email?: string) =>
  callBackend("fetch-reports", { email }, true);
