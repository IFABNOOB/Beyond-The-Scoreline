import {
  DEFAULT_VIDEO_DURATION_MINUTES
} from "@/lib/duration";
import {
  PRODUCTION_STATUSES,
  type IdeaCategory,
  type Priority,
  type ProductionEvent,
  type ProductionStatus,
  type VideoIdea,
  type VideoMetrics
} from "@/lib/types";

export interface NewIdeaState {
  title: string;
  category: IdeaCategory;
  premise: string;
  angle: string;
  researchNotes: string;
  researchSources: string[];
  priority: Priority;
}

export type IdeaUpdateResult = {
  nextIdea: VideoIdea;
  statusEvent: ProductionEvent | null;
};

export const emptyNewIdea: NewIdeaState = {
  title: "",
  category: "Club Stories",
  premise: "",
  angle: "",
  researchNotes: "",
  researchSources: [],
  priority: "Medium"
};

const statusRank = new Map(
  PRODUCTION_STATUSES.map((status, index) => [status, index])
);

const emptyMetrics: VideoMetrics = {
  views: 0,
  likes: 0,
  comments: 0,
  watchTimeHours: 0,
  ctr: 0,
  averageViewDurationSeconds: 0,
  impressions: 0,
  subscribersGained: 0,
  source: "manual"
};

export function filterIdeas({
  categoryFilter,
  ideas,
  searchTerm,
  statusFilter
}: {
  categoryFilter: IdeaCategory | "All";
  ideas: VideoIdea[];
  searchTerm: string;
  statusFilter: ProductionStatus | "All";
}) {
  const query = searchTerm.trim().toLowerCase();

  return ideas.filter((idea) => {
    const matchesSearch =
      query.length === 0 ||
      [
        idea.title,
        idea.category,
        idea.status,
        idea.premise,
        idea.angle,
        idea.researchNotes ?? "",
        idea.researchSources?.join(" ") ?? ""
      ]
        .join(" ")
        .toLowerCase()
        .includes(query);
    const matchesCategory =
      categoryFilter === "All" || idea.category === categoryFilter;
    const matchesStatus = statusFilter === "All" || idea.status === statusFilter;

    return matchesSearch && matchesCategory && matchesStatus;
  });
}

export function createLocalVideoIdea(
  input: NewIdeaState,
  options: { id: string; timestamp: string }
): VideoIdea | null {
  const title = input.title.trim();

  if (!title) {
    return null;
  }

  return {
    id: options.id,
    title,
    category: input.category,
    status: "Idea",
    premise: input.premise.trim(),
    angle: input.angle.trim(),
    researchNotes: input.researchNotes.trim(),
    researchSources: input.researchSources,
    priority: input.priority,
    targetDurationMinutes: DEFAULT_VIDEO_DURATION_MINUTES,
    createdAt: options.timestamp,
    updatedAt: options.timestamp,
    metrics: emptyMetrics,
    titleOptions: [],
    thumbnailConcepts: []
  };
}

export function elevateStatus(
  current: ProductionStatus,
  target: ProductionStatus
): ProductionStatus {
  const currentRank = statusRank.get(current) ?? 0;
  const targetRank = statusRank.get(target) ?? 0;

  return currentRank < targetRank ? target : current;
}

export function getNextStatus(status: ProductionStatus): ProductionStatus {
  const index = PRODUCTION_STATUSES.indexOf(status);
  return PRODUCTION_STATUSES[Math.min(index + 1, PRODUCTION_STATUSES.length - 1)];
}

export function createProductionEvent({
  createdAt,
  fromStatus,
  id,
  note,
  toStatus
}: {
  createdAt: string;
  fromStatus: ProductionStatus | undefined;
  id: string;
  note: string;
  toStatus: ProductionStatus;
}): ProductionEvent {
  return {
    id,
    fromStatus,
    toStatus,
    note,
    createdAt
  };
}

export function applyProductionTransition(
  previousIdea: VideoIdea,
  updatedIdea: VideoIdea,
  statusNote?: string,
  options?: { eventId?: string; timestamp?: string }
): IdeaUpdateResult {
  if (previousIdea.status === updatedIdea.status) {
    return { nextIdea: updatedIdea, statusEvent: null };
  }

  const timestamp = options?.timestamp ?? new Date().toISOString();
  const statusEvent = createProductionEvent({
    createdAt: timestamp,
    fromStatus: previousIdea.status,
    id: options?.eventId ?? `event-${timestamp}`,
    note: statusNote ?? `Moved from ${previousIdea.status} to ${updatedIdea.status}`,
    toStatus: updatedIdea.status
  });

  return {
    nextIdea: {
      ...updatedIdea,
      publishedAt:
        updatedIdea.status === "Published" && !updatedIdea.publishedAt
          ? timestamp
          : updatedIdea.publishedAt,
      uploadedAt:
        updatedIdea.status === "Uploaded" && !updatedIdea.uploadedAt
          ? timestamp
          : updatedIdea.uploadedAt,
      productionEvents: [
        statusEvent,
        ...(updatedIdea.productionEvents ?? previousIdea.productionEvents ?? [])
      ]
    },
    statusEvent
  };
}

export function parseSourceLines(value: string) {
  return Array.from(
    new Set(
      value
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
    )
  );
}

export function sanitizeMetrics(metrics: VideoMetrics): VideoMetrics {
  return {
    views: Math.max(0, Math.round(normalizeMetric(metrics.views))),
    likes: Math.max(0, Math.round(normalizeMetric(metrics.likes))),
    comments: Math.max(0, Math.round(normalizeMetric(metrics.comments))),
    watchTimeHours: roundTo(normalizeMetric(metrics.watchTimeHours), 2),
    ctr: roundTo(normalizeMetric(metrics.ctr), 2),
    averageViewDurationSeconds: Math.max(
      0,
      Math.round(normalizeMetric(metrics.averageViewDurationSeconds))
    ),
    impressions: Math.max(0, Math.round(normalizeMetric(metrics.impressions))),
    subscribersGained: Math.max(0, Math.round(normalizeMetric(metrics.subscribersGained))),
    source: "manual",
    updatedAt: new Date().toISOString()
  };
}

function normalizeMetric(value: number) {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

function roundTo(value: number, digits: number) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
