export const PRODUCTION_STATUSES = [
  "Idea",
  "Research",
  "Script",
  "Voiceover",
  "Editing",
  "Thumbnail",
  "Uploaded",
  "Published"
] as const;

export const IDEA_CATEGORIES = [
  "Club Stories",
  "Player Stories",
  "Football Business",
  "Tactics",
  "Historical Moments",
  "Transfers",
  "Controversies"
] as const;

export const PRIORITIES = ["Low", "Medium", "High"] as const;

export type ProductionStatus = (typeof PRODUCTION_STATUSES)[number];
export type IdeaCategory = (typeof IDEA_CATEGORIES)[number];
export type Priority = (typeof PRIORITIES)[number];

export type ActiveView =
  | "ideas"
  | "scripts"
  | "titles"
  | "thumbnails"
  | "tracker"
  | "analytics";

export interface ScriptDraft {
  hook: string;
  introduction: string;
  body: string[];
  conclusion: string;
  targetDurationMinutes: number;
  createdAt: string;
}

export interface TitleOption {
  id: string;
  title: string;
  rationale: string;
  score: number;
  selected: boolean;
}

export interface ThumbnailConcept {
  id: string;
  concept: string;
  visualDirection: string;
  emotionalAngle: string;
  textOptions: string[];
  saved: boolean;
}

export interface VideoMetrics {
  views: number;
  likes: number;
  comments: number;
  watchTimeHours: number;
  ctr: number;
  averageViewDurationSeconds: number;
  impressions: number;
  subscribersGained: number;
  source: "manual" | "youtube";
  updatedAt?: string;
}

export interface YouTubeChannelAnalytics {
  channelId?: string;
  title?: string;
  subscriberCount: number;
  totalViews: number;
  videoCount: number;
  lastSyncedAt?: string;
  dailyViews: Array<{
    date: string;
    views: number;
  }>;
}

export interface YouTubeSyncedVideo {
  videoId: string;
  title: string;
  publishedAt?: string;
  url: string;
  views: number;
  likes: number;
  comments: number;
  watchTimeHours: number;
  averageViewDurationSeconds: number;
  impressions: number;
  ctr: number;
  subscribersGained: number;
}

export interface YouTubeConnectionStatus {
  configured: boolean;
  connected: boolean;
}

export interface YouTubeSyncResponse extends YouTubeConnectionStatus {
  channel?: YouTubeChannelAnalytics;
  videos: YouTubeSyncedVideo[];
  lastSyncedAt?: string;
  error?: string;
}

export interface ProductionEvent {
  id: string;
  fromStatus?: ProductionStatus;
  toStatus: ProductionStatus;
  note: string;
  createdAt: string;
}

export interface VideoIdea {
  id: string;
  title: string;
  category: IdeaCategory;
  status: ProductionStatus;
  premise: string;
  angle: string;
  researchNotes: string;
  researchSources: string[];
  priority: Priority;
  targetDurationMinutes: number;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  publishedUrl?: string;
  uploadedAt?: string;
  youtubeVideoId?: string;
  youtubeTitle?: string;
  metrics: VideoMetrics;
  scriptDraft?: ScriptDraft;
  titleOptions: TitleOption[];
  thumbnailConcepts: ThumbnailConcept[];
  productionEvents?: ProductionEvent[];
}

export interface WorkspaceState {
  ideas: VideoIdea[];
  youtubeChannel?: YouTubeChannelAnalytics;
}
