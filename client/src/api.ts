import type {
  AnswerPayload,
  AttemptDto,
  AttemptResultsDto,
  AttemptViewDto,
  HistoryPointDto,
  SectionId,
  TaskType,
  Topic,
} from "@mockband/shared";

const BASE = "/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = body as { error?: string; code?: string };
    throw new ApiError(err.error ?? `Request failed (${res.status})`, res.status, err.code);
  }
  return body as T;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
  }
}

export interface UserDto {
  id: string;
  email: string;
  name: string | null;
}

export interface BankStatusDto {
  totalActive: number;
  totalReported: number;
  providers: Array<{ name: string; configured: boolean }>;
  whisperConfigured: boolean;
  breakdown: Array<{
    taskType: string;
    modulePath: string | null;
    source: string;
    active: boolean;
    reported: boolean;
    count: number;
  }>;
  openReports: Array<{
    id: string;
    questionId: string;
    reason: string;
    details: string | null;
    createdAt: string;
    question: { id: string; taskType: string; topic: string; difficulty: number; source: string };
  }>;
}

export const api = {
  // Auth
  register: (email: string, password: string, name?: string) =>
    request<{ user: UserDto }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, name }),
    }),
  login: (email: string, password: string) =>
    request<{ user: UserDto }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  logout: () => request<{ ok: boolean }>("/auth/logout", { method: "POST" }),
  me: () => request<{ user: UserDto | null }>("/auth/me"),

  // Attempts & Exam engine
  startAttempt: (input: {
    mode: "exam" | "practice";
    practiceSection?: SectionId;
    practiceTaskType?: TaskType;
    keepAudio?: boolean;
  }) =>
    request<{ view: AttemptViewDto; attempt: AttemptDto }>("/attempts", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  listAttempts: () =>
    request<{ attempts: AttemptDto[]; history: HistoryPointDto[] }>("/attempts"),
  getAttemptView: (id: string, explain = false) =>
    request<{ view: AttemptViewDto; attempt: AttemptDto }>(
      `/attempts/${id}${explain ? "?explain=1" : ""}`,
    ),
  saveAnswer: (
    attemptId: string,
    payload: {
      attemptItemId: string;
      answer: AnswerPayload;
      timeUsedMs?: number;
      flagged?: boolean;
    },
  ) =>
    request<{ saved: true; serverNowMs: number }>(`/attempts/${attemptId}/answer`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  advanceAttempt: (
    attemptId: string,
    opts?: { forceAdvanceModule?: boolean; keepAudio?: boolean },
  ) =>
    request<{ view: AttemptViewDto }>(`/attempts/${attemptId}/advance`, {
      method: "POST",
      body: JSON.stringify(opts ?? {}),
    }),
  navigateAttempt: (attemptId: string, targetIndex: number) =>
    request<{ view: AttemptViewDto }>(`/attempts/${attemptId}/navigate`, {
      method: "POST",
      body: JSON.stringify({ targetIndex }),
    }),
  toggleFlag: (attemptId: string, attemptItemId: string) =>
    request<{ flagged: boolean }>(`/attempts/${attemptId}/flag`, {
      method: "POST",
      body: JSON.stringify({ attemptItemId }),
    }),
  togglePause: (attemptId: string) =>
    request<{ view: AttemptViewDto }>(`/attempts/${attemptId}/pause`, {
      method: "POST",
    }),
  checkExplanation: (attemptId: string) =>
    request<{ view: AttemptViewDto }>(`/attempts/${attemptId}/check-explanation`, {
      method: "POST",
    }),
  getResults: (attemptId: string) =>
    request<AttemptResultsDto>(`/attempts/${attemptId}/results`),
  retryScoring: (attemptId: string) =>
    request<{ status: string; allSectionsScored: boolean }>(
      `/attempts/${attemptId}/retry-scoring`,
      { method: "POST" },
    ),

  // Audio transcription
  transcribeAudio: (payload: { audioBase64: string; mimeType: string; keepAudio?: boolean }) =>
    request<{
      transcript: string;
      wordTimestamps: Array<{ word: string; start: number; end: number }>;
      transcriptSource: "whisper" | "none";
      whisperAvailable: boolean;
      audioId?: string;
      note?: string;
    }>("/audio/transcribe", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Bank & reporting
  getBankStatus: () => request<BankStatusDto>("/bank/status"),
  reportQuestion: (payload: {
    questionId: string;
    attemptId?: string;
    reason: "wrong_answer_key" | "ambiguous" | "typo_grammar" | "audio_issue" | "inappropriate" | "other";
    details?: string;
  }) =>
    request<{ report: { id: string }; removedFromRotation: boolean }>("/bank/report", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  resolveReport: (reportId: string, action: "remove" | "dismiss") =>
    request<{ ok: boolean }>(`/bank/reports/${reportId}/resolve`, {
      method: "POST",
      body: JSON.stringify({ action }),
    }),
  generateQuestions: (payload: {
    taskType: TaskType;
    topic?: Topic;
    difficulty?: number;
    count?: number;
  }) =>
    request<{
      createdCount: number;
      rejectedCount: number;
      provider?: string;
      reasons: string[];
    }>("/bank/generate", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
