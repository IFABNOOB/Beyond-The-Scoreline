import { seedIdeas } from "@/lib/seed-data";
import type {
  VideoIdea,
  VideoMetrics,
  WorkspaceState,
  YouTubeChannelAnalytics
} from "@/lib/types";

const STORAGE_KEY = "bts-workspace-v1";
const BACKUP_SCHEMA_VERSION = 1;
const BACKUP_APP_NAME = "Beyond The Scoreline";

export interface WorkspaceBackup {
  appName: typeof BACKUP_APP_NAME;
  schemaVersion: typeof BACKUP_SCHEMA_VERSION;
  exportedAt: string;
  ideas: VideoIdea[];
  youtubeChannel?: YouTubeChannelAnalytics;
}

export function loadWorkspaceState(): WorkspaceState {
  if (typeof window === "undefined") {
    return { ideas: seedIdeas };
  }

  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (!stored) {
    return { ideas: seedIdeas };
  }

  try {
    const parsed = JSON.parse(stored) as Partial<WorkspaceState>;
    if (!Array.isArray(parsed.ideas)) {
      return { ideas: seedIdeas };
    }

    return normalizeWorkspaceState(parsed);
  } catch {
    return { ideas: seedIdeas };
  }
}

export function saveWorkspaceState(state: WorkspaceState) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function createWorkspaceBackup(
  ideas: VideoIdea[],
  youtubeChannel?: YouTubeChannelAnalytics
): WorkspaceBackup {
  return {
    appName: BACKUP_APP_NAME,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    ideas,
    youtubeChannel
  };
}

export function serializeWorkspaceBackup(state: WorkspaceState | VideoIdea[]) {
  const workspaceState = Array.isArray(state) ? { ideas: state } : state;
  return JSON.stringify(
    createWorkspaceBackup(workspaceState.ideas, workspaceState.youtubeChannel),
    null,
    2
  );
}

export function parseWorkspaceBackup(rawBackup: string): WorkspaceState {
  let parsed: unknown;

  try {
    parsed = JSON.parse(rawBackup);
  } catch {
    throw new Error("Choose a valid Beyond The Scoreline JSON backup.");
  }

  const ideas = getBackupIdeas(parsed);

  if (!ideas.every(isVideoIdeaLike)) {
    throw new Error("Backup file is missing required video idea data.");
  }

  return normalizeWorkspaceState({
    ideas,
    youtubeChannel: isRecord(parsed)
      ? (parsed.youtubeChannel as YouTubeChannelAnalytics | undefined)
      : undefined
  });
}

export function resetWorkspaceState() {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(STORAGE_KEY);
}

function getBackupIdeas(parsed: unknown) {
  if (Array.isArray(parsed)) {
    return parsed as VideoIdea[];
  }

  if (!isRecord(parsed)) {
    throw new Error("Choose a valid Beyond The Scoreline JSON backup.");
  }

  if (parsed.appName && parsed.appName !== BACKUP_APP_NAME) {
    throw new Error("This JSON file is not a Beyond The Scoreline backup.");
  }

  if (parsed.schemaVersion && parsed.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    throw new Error("This backup version is not supported yet.");
  }

  if (!Array.isArray(parsed.ideas)) {
    throw new Error("Backup file does not contain a video idea list.");
  }

  return parsed.ideas as VideoIdea[];
}

function isVideoIdeaLike(value: unknown): value is VideoIdea {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.category === "string" &&
    typeof value.status === "string" &&
    typeof value.premise === "string" &&
    typeof value.angle === "string" &&
    Array.isArray(value.researchSources) &&
    typeof value.targetDurationMinutes === "number" &&
    isRecord(value.metrics) &&
    Array.isArray(value.titleOptions) &&
    Array.isArray(value.thumbnailConcepts)
  );
}

function normalizeWorkspaceState(state: Partial<WorkspaceState>): WorkspaceState {
  return {
    ideas: Array.isArray(state.ideas) ? state.ideas.map(normalizeVideoIdea) : seedIdeas,
    youtubeChannel: state.youtubeChannel
      ? normalizeYouTubeChannel(state.youtubeChannel)
      : undefined
  };
}

function normalizeVideoIdea(idea: VideoIdea): VideoIdea {
  return {
    ...idea,
    metrics: normalizeMetrics(idea.metrics)
  };
}

function normalizeMetrics(metrics: Partial<VideoMetrics> | undefined): VideoMetrics {
  return {
    views: Math.max(0, Math.round(Number(metrics?.views ?? 0))),
    likes: Math.max(0, Math.round(Number(metrics?.likes ?? 0))),
    comments: Math.max(0, Math.round(Number(metrics?.comments ?? 0))),
    watchTimeHours: Math.max(0, Number(metrics?.watchTimeHours ?? 0)),
    ctr: Math.max(0, Number(metrics?.ctr ?? 0)),
    averageViewDurationSeconds: Math.max(
      0,
      Math.round(Number(metrics?.averageViewDurationSeconds ?? 0))
    ),
    impressions: Math.max(0, Math.round(Number(metrics?.impressions ?? 0))),
    subscribersGained: Math.max(0, Math.round(Number(metrics?.subscribersGained ?? 0))),
    source: metrics?.source === "youtube" ? "youtube" : "manual",
    updatedAt: metrics?.updatedAt
  };
}

function normalizeYouTubeChannel(
  channel: Partial<YouTubeChannelAnalytics>
): YouTubeChannelAnalytics {
  return {
    channelId: channel.channelId,
    title: channel.title,
    subscriberCount: Math.max(0, Math.round(Number(channel.subscriberCount ?? 0))),
    totalViews: Math.max(0, Math.round(Number(channel.totalViews ?? 0))),
    videoCount: Math.max(0, Math.round(Number(channel.videoCount ?? 0))),
    lastSyncedAt: channel.lastSyncedAt,
    dailyViews: Array.isArray(channel.dailyViews)
      ? channel.dailyViews.map((item) => ({
          date: item.date,
          views: Math.max(0, Math.round(Number(item.views ?? 0)))
        }))
      : []
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
