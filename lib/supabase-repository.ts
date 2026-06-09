import { seedIdeas } from "@/lib/seed-data";
import { getSupabaseClient, type SupabaseUser } from "@/lib/supabase";
import { clampVideoDuration } from "@/lib/duration";
import type {
  IdeaCategory,
  Priority,
  ProductionEvent,
  ProductionStatus,
  ScriptDraft,
  ThumbnailConcept,
  TitleOption,
  VideoIdea,
  VideoMetrics
} from "@/lib/types";

interface VideoIdeaRow {
  id: number;
  title: string;
  category: string;
  status: string;
  premise: string;
  angle: string;
  research_notes: string;
  research_sources: string[] | null;
  priority: string;
  target_duration_minutes: number | string;
  published_url: string | null;
  published_at: string | null;
  uploaded_at: string | null;
  youtube_video_id: string | null;
  youtube_title: string | null;
  created_at: string;
  updated_at: string;
}

interface ScriptDraftRow {
  id: number;
  idea_id: number;
  target_duration_minutes: number | string;
  hook: string;
  introduction: string;
  body: unknown;
  conclusion: string;
  created_at: string;
}

interface TitleOptionRow {
  id: number;
  idea_id: number;
  title: string;
  rationale: string;
  score: number;
  selected: boolean;
}

interface ThumbnailConceptRow {
  id: number;
  idea_id: number;
  concept: string;
  visual_direction: string;
  emotional_angle: string;
  text_options: string[] | null;
  saved: boolean;
}

interface AnalyticsSnapshotRow {
  idea_id: number;
  views: number;
  likes: number | null;
  comments: number | null;
  watch_time_hours: number | string;
  ctr: number | string;
  average_view_duration_seconds: number;
  impressions: number | null;
  subscribers_gained: number | null;
  source: string | null;
  recorded_at: string;
}

interface ProductionEventRow {
  id: number;
  idea_id: number;
  from_status: string | null;
  to_status: string;
  note: string;
  created_at: string;
}

interface AnalyticsInsertRow {
  user_id: string;
  idea_id: number;
  views: number;
  likes: number;
  comments: number;
  watch_time_hours: number;
  ctr: number;
  average_view_duration_seconds: number;
  impressions: number;
  subscribers_gained: number;
  source: "manual" | "youtube";
}

export async function getCurrentUser() {
  const supabase = await getRequiredSupabaseClient();
  const { data, error } = await supabase.auth.getUser();

  if (error) {
    throw error;
  }

  return data.user;
}

export async function signInWithPassword(email: string, password: string) {
  const supabase = await getRequiredSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    throw error;
  }

  return data.user;
}

export async function signUpWithPassword(email: string, password: string) {
  const supabase = await getRequiredSupabaseClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password
  });

  if (error) {
    throw error;
  }

  return data.session?.user ?? null;
}

export async function signOut() {
  const supabase = await getRequiredSupabaseClient();
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw error;
  }
}

export async function fetchWorkspace(userId: string) {
  const supabase = await getRequiredSupabaseClient();
  const [
    ideasResult,
    scriptsResult,
    titlesResult,
    thumbnailsResult,
    analyticsResult,
    eventsResult
  ] = await Promise.all([
    supabase
      .from("video_ideas")
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false }),
    supabase
      .from("script_drafts")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("title_options")
      .select("*")
      .eq("user_id", userId)
      .order("score", { ascending: false }),
    supabase
      .from("thumbnail_concepts")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("analytics_snapshots")
      .select("*")
      .eq("user_id", userId)
      .order("recorded_at", { ascending: false }),
    supabase
      .from("production_events")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
  ]);

  assertSupabaseResult(ideasResult.error);
  assertSupabaseResult(scriptsResult.error);
  assertSupabaseResult(titlesResult.error);
  assertSupabaseResult(thumbnailsResult.error);
  assertSupabaseResult(analyticsResult.error);
  assertSupabaseResult(eventsResult.error);

  return mapWorkspaceRows({
    ideas: (ideasResult.data ?? []) as VideoIdeaRow[],
    scripts: (scriptsResult.data ?? []) as ScriptDraftRow[],
    titles: (titlesResult.data ?? []) as TitleOptionRow[],
    thumbnails: (thumbnailsResult.data ?? []) as ThumbnailConceptRow[],
    analytics: (analyticsResult.data ?? []) as AnalyticsSnapshotRow[],
    events: (eventsResult.data ?? []) as ProductionEventRow[]
  });
}

export async function seedStarterWorkspace(userId: string) {
  const existingIdeas = await fetchWorkspace(userId);
  if (existingIdeas.length > 0) {
    return existingIdeas;
  }

  const supabase = await getRequiredSupabaseClient();
  const { data: insertedIdeas, error } = await supabase
    .from("video_ideas")
    .insert(
      seedIdeas.map((idea) => ({
        user_id: userId,
        title: idea.title,
        category: idea.category,
        status: idea.status,
        premise: idea.premise,
        angle: idea.angle,
        research_notes: idea.researchNotes,
        research_sources: idea.researchSources,
        priority: idea.priority,
        target_duration_minutes: idea.targetDurationMinutes,
        published_url: idea.publishedUrl ?? null,
        published_at: idea.publishedAt ?? null,
        uploaded_at: idea.uploadedAt ?? null,
        youtube_video_id: idea.youtubeVideoId ?? null,
        youtube_title: idea.youtubeTitle ?? null
      }))
    )
    .select("*");

  assertSupabaseResult(error);

  const analyticsRows: AnalyticsInsertRow[] = ((insertedIdeas ?? []) as VideoIdeaRow[])
    .map((row) => {
      const source = seedIdeas.find((idea) => idea.title === row.title);
      if (!source || source.metrics.views === 0) {
        return null;
      }

      return {
        user_id: userId,
        idea_id: row.id,
        views: source.metrics.views,
        likes: source.metrics.likes,
        comments: source.metrics.comments,
        watch_time_hours: source.metrics.watchTimeHours,
        ctr: source.metrics.ctr,
        average_view_duration_seconds: source.metrics.averageViewDurationSeconds,
        impressions: source.metrics.impressions,
        subscribers_gained: source.metrics.subscribersGained,
        source: source.metrics.source
      };
    })
    .filter((row): row is AnalyticsInsertRow => row !== null);

  if (analyticsRows.length > 0) {
    const { error: analyticsError } = await supabase
      .from("analytics_snapshots")
      .insert(analyticsRows);
    assertSupabaseResult(analyticsError);
  }

  return fetchWorkspace(userId);
}

export async function createRemoteIdea(
  userId: string,
  idea: Pick<
    VideoIdea,
    | "title"
    | "category"
    | "premise"
    | "angle"
    | "researchNotes"
    | "researchSources"
    | "priority"
    | "targetDurationMinutes"
  >
) {
  const supabase = await getRequiredSupabaseClient();
  const { data, error } = await supabase
    .from("video_ideas")
    .insert({
      user_id: userId,
      title: idea.title,
      category: idea.category,
      premise: idea.premise,
      angle: idea.angle,
      research_notes: idea.researchNotes,
      research_sources: idea.researchSources,
      priority: idea.priority,
      target_duration_minutes: idea.targetDurationMinutes
    })
    .select("*")
    .single();

  assertSupabaseResult(error);

  return mapIdeaRow(data as VideoIdeaRow, {
    scriptDraft: undefined,
    titleOptions: [],
    thumbnailConcepts: [],
    productionEvents: [],
    metrics: emptyMetrics
  });
}

export async function updateRemoteIdea(userId: string, idea: VideoIdea) {
  const ideaId = parseRemoteId(idea.id);
  if (!ideaId) {
    return;
  }

  const supabase = await getRequiredSupabaseClient();
  const { error } = await supabase
    .from("video_ideas")
    .update({
      title: idea.title,
      category: idea.category,
      status: idea.status,
      premise: idea.premise,
      angle: idea.angle,
      research_notes: idea.researchNotes,
      research_sources: idea.researchSources,
      priority: idea.priority,
      target_duration_minutes: idea.targetDurationMinutes,
      published_url: idea.publishedUrl ?? null,
      published_at: idea.publishedAt ?? null,
      uploaded_at: idea.uploadedAt ?? null,
      youtube_video_id: idea.youtubeVideoId ?? null,
      youtube_title: idea.youtubeTitle ?? null
    })
    .eq("user_id", userId)
    .eq("id", ideaId);

  assertSupabaseResult(error);
}

export async function saveRemoteScriptDraft(
  userId: string,
  ideaId: string,
  draft: ScriptDraft
) {
  const remoteIdeaId = parseRemoteId(ideaId);
  if (!remoteIdeaId) {
    return draft;
  }

  const supabase = await getRequiredSupabaseClient();
  const { data, error } = await supabase
    .from("script_drafts")
    .insert({
      user_id: userId,
      idea_id: remoteIdeaId,
      target_duration_minutes: draft.targetDurationMinutes,
      hook: draft.hook,
      introduction: draft.introduction,
      body: draft.body,
      conclusion: draft.conclusion
    })
    .select("*")
    .single();

  assertSupabaseResult(error);

  return mapScriptDraft(data as ScriptDraftRow);
}

export async function replaceRemoteTitleOptions(
  userId: string,
  ideaId: string,
  options: TitleOption[]
) {
  const remoteIdeaId = parseRemoteId(ideaId);
  if (!remoteIdeaId) {
    return options;
  }

  const supabase = await getRequiredSupabaseClient();
  const { error: deleteError } = await supabase
    .from("title_options")
    .delete()
    .eq("user_id", userId)
    .eq("idea_id", remoteIdeaId);

  assertSupabaseResult(deleteError);

  const { data, error } = await supabase
    .from("title_options")
    .insert(
      options.map((option) => ({
        user_id: userId,
        idea_id: remoteIdeaId,
        title: option.title,
        rationale: option.rationale,
        score: option.score,
        selected: option.selected
      }))
    )
    .select("*")
    .order("score", { ascending: false });

  assertSupabaseResult(error);

  return ((data ?? []) as TitleOptionRow[]).map(mapTitleOption);
}

export async function updateRemoteTitleSelection(
  userId: string,
  optionId: string,
  selected: boolean
) {
  const remoteOptionId = parseRemoteId(optionId);
  if (!remoteOptionId) {
    return;
  }

  const supabase = await getRequiredSupabaseClient();
  const { error } = await supabase
    .from("title_options")
    .update({ selected })
    .eq("user_id", userId)
    .eq("id", remoteOptionId);

  assertSupabaseResult(error);
}

export async function replaceRemoteThumbnailConcepts(
  userId: string,
  ideaId: string,
  concepts: ThumbnailConcept[]
) {
  const remoteIdeaId = parseRemoteId(ideaId);
  if (!remoteIdeaId) {
    return concepts;
  }

  const supabase = await getRequiredSupabaseClient();
  const { error: deleteError } = await supabase
    .from("thumbnail_concepts")
    .delete()
    .eq("user_id", userId)
    .eq("idea_id", remoteIdeaId);

  assertSupabaseResult(deleteError);

  const { data, error } = await supabase
    .from("thumbnail_concepts")
    .insert(
      concepts.map((concept) => ({
        user_id: userId,
        idea_id: remoteIdeaId,
        concept: concept.concept,
        visual_direction: concept.visualDirection,
        emotional_angle: concept.emotionalAngle,
        text_options: concept.textOptions,
        saved: concept.saved
      }))
    )
    .select("*")
    .order("created_at", { ascending: false });

  assertSupabaseResult(error);

  return ((data ?? []) as ThumbnailConceptRow[]).map(mapThumbnailConcept);
}

export async function updateRemoteThumbnailSaved(
  userId: string,
  conceptId: string,
  saved: boolean
) {
  const remoteConceptId = parseRemoteId(conceptId);
  if (!remoteConceptId) {
    return;
  }

  const supabase = await getRequiredSupabaseClient();
  const { error } = await supabase
    .from("thumbnail_concepts")
    .update({ saved })
    .eq("user_id", userId)
    .eq("id", remoteConceptId);

  assertSupabaseResult(error);
}

export async function saveRemoteProductionEvent(
  userId: string,
  ideaId: string,
  event: ProductionEvent
) {
  const remoteIdeaId = parseRemoteId(ideaId);
  if (!remoteIdeaId) {
    return event;
  }

  const supabase = await getRequiredSupabaseClient();
  const { data, error } = await supabase
    .from("production_events")
    .insert({
      user_id: userId,
      idea_id: remoteIdeaId,
      from_status: event.fromStatus ?? null,
      to_status: event.toStatus,
      note: event.note
    })
    .select("*")
    .single();

  assertSupabaseResult(error);

  return mapProductionEvent(data as ProductionEventRow);
}

export async function saveRemoteAnalyticsSnapshot(
  userId: string,
  ideaId: string,
  metrics: VideoMetrics
) {
  const remoteIdeaId = parseRemoteId(ideaId);
  if (!remoteIdeaId) {
    return metrics;
  }

  const supabase = await getRequiredSupabaseClient();
  const { data, error } = await supabase
    .from("analytics_snapshots")
    .insert({
      user_id: userId,
      idea_id: remoteIdeaId,
      views: metrics.views,
      likes: metrics.likes,
      comments: metrics.comments,
      watch_time_hours: metrics.watchTimeHours,
      ctr: metrics.ctr,
      average_view_duration_seconds: metrics.averageViewDurationSeconds,
      impressions: metrics.impressions,
      subscribers_gained: metrics.subscribersGained,
      source: metrics.source
    })
    .select("*")
    .single();

  assertSupabaseResult(error);

  return mapMetrics(data as AnalyticsSnapshotRow);
}

async function getRequiredSupabaseClient() {
  const supabase = await getSupabaseClient();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  return supabase;
}

function mapWorkspaceRows(rows: {
  ideas: VideoIdeaRow[];
  scripts: ScriptDraftRow[];
  titles: TitleOptionRow[];
  thumbnails: ThumbnailConceptRow[];
  analytics: AnalyticsSnapshotRow[];
  events: ProductionEventRow[];
}) {
  return rows.ideas.map((idea) => {
    const scriptDraft = rows.scripts.find((script) => script.idea_id === idea.id);
    const latestAnalytics = rows.analytics.find(
      (snapshot) => snapshot.idea_id === idea.id
    );

    return mapIdeaRow(idea, {
      scriptDraft: scriptDraft ? mapScriptDraft(scriptDraft) : undefined,
      titleOptions: rows.titles
        .filter((option) => option.idea_id === idea.id)
        .map(mapTitleOption),
      thumbnailConcepts: rows.thumbnails
        .filter((concept) => concept.idea_id === idea.id)
        .map(mapThumbnailConcept),
      productionEvents: rows.events
        .filter((event) => event.idea_id === idea.id)
        .map(mapProductionEvent),
      metrics: latestAnalytics ? mapMetrics(latestAnalytics) : emptyMetrics
    });
  });
}

function mapIdeaRow(
  row: VideoIdeaRow,
  nested: {
    scriptDraft?: ScriptDraft;
    titleOptions: TitleOption[];
    thumbnailConcepts: ThumbnailConcept[];
    productionEvents: ProductionEvent[];
    metrics: VideoMetrics;
  }
): VideoIdea {
  return {
    id: String(row.id),
    title: row.title,
    category: row.category as IdeaCategory,
    status: row.status as ProductionStatus,
    premise: row.premise,
    angle: row.angle,
    researchNotes: row.research_notes ?? "",
    researchSources: row.research_sources ?? [],
    priority: row.priority as Priority,
    targetDurationMinutes: clampVideoDuration(Number(row.target_duration_minutes)),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    publishedAt: row.published_at ?? undefined,
    publishedUrl: row.published_url ?? undefined,
    uploadedAt: row.uploaded_at ?? undefined,
    youtubeVideoId: row.youtube_video_id ?? undefined,
    youtubeTitle: row.youtube_title ?? undefined,
    metrics: nested.metrics,
    scriptDraft: nested.scriptDraft,
    titleOptions: nested.titleOptions,
    thumbnailConcepts: nested.thumbnailConcepts,
    productionEvents: nested.productionEvents
  };
}

function mapScriptDraft(row: ScriptDraftRow): ScriptDraft {
  return {
    hook: row.hook,
    introduction: row.introduction,
    body: Array.isArray(row.body) ? row.body.map(String) : [],
    conclusion: row.conclusion,
    targetDurationMinutes: clampVideoDuration(Number(row.target_duration_minutes)),
    createdAt: row.created_at
  };
}

function mapTitleOption(row: TitleOptionRow): TitleOption {
  return {
    id: String(row.id),
    title: row.title,
    rationale: row.rationale,
    score: row.score,
    selected: row.selected
  };
}

function mapThumbnailConcept(row: ThumbnailConceptRow): ThumbnailConcept {
  return {
    id: String(row.id),
    concept: row.concept,
    visualDirection: row.visual_direction,
    emotionalAngle: row.emotional_angle,
    textOptions: row.text_options ?? [],
    saved: row.saved
  };
}

function mapMetrics(row: AnalyticsSnapshotRow): VideoMetrics {
  return {
    views: row.views,
    likes: row.likes ?? 0,
    comments: row.comments ?? 0,
    watchTimeHours: Number(row.watch_time_hours),
    ctr: Number(row.ctr),
    averageViewDurationSeconds: row.average_view_duration_seconds,
    impressions: row.impressions ?? 0,
    subscribersGained: row.subscribers_gained ?? 0,
    source: row.source === "youtube" ? "youtube" : "manual",
    updatedAt: row.recorded_at
  };
}

function mapProductionEvent(row: ProductionEventRow): ProductionEvent {
  return {
    id: String(row.id),
    fromStatus: row.from_status ? (row.from_status as ProductionStatus) : undefined,
    toStatus: row.to_status as ProductionStatus,
    note: row.note,
    createdAt: row.created_at
  };
}

function parseRemoteId(id: string) {
  if (!/^\d+$/.test(id)) {
    return null;
  }

  return Number(id);
}

function assertSupabaseResult(error: unknown) {
  if (error) {
    throw error;
  }
}

export function getUserLabel(user: SupabaseUser | null) {
  return user?.email ?? "Signed in";
}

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
