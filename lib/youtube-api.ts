import { getOAuthConfig, getValidAccessToken, hasStoredToken } from "@/lib/youtube-oauth";
import type {
  YouTubeConnectionStatus,
  YouTubeSyncResponse,
  YouTubeSyncedVideo
} from "@/lib/types";

const DATA_API_BASE = "https://www.googleapis.com/youtube/v3";
const ANALYTICS_API_BASE = "https://youtubeanalytics.googleapis.com/v2/reports";
const DEFAULT_ANALYTICS_START_DATE = "2020-01-01";
const MAX_SYNCED_UPLOADS = 200;

interface ChannelsListResponse {
  items?: Array<{
    id: string;
    snippet?: {
      title?: string;
    };
    statistics?: {
      subscriberCount?: string;
      viewCount?: string;
      videoCount?: string;
    };
    contentDetails?: {
      relatedPlaylists?: {
        uploads?: string;
      };
    };
  }>;
}

interface PlaylistItemsResponse {
  nextPageToken?: string;
  items?: Array<{
    contentDetails?: {
      videoId?: string;
    };
  }>;
}

interface VideosListResponse {
  items?: Array<{
    id: string;
    snippet?: {
      title?: string;
      publishedAt?: string;
    };
    statistics?: {
      viewCount?: string;
      likeCount?: string;
      commentCount?: string;
    };
  }>;
}

interface AnalyticsReportResponse {
  columnHeaders?: Array<{
    name: string;
  }>;
  rows?: Array<Array<number | string>>;
}

interface VideoDetail {
  videoId: string;
  title: string;
  publishedAt?: string;
  views: number;
  likes: number;
  comments: number;
}

export async function getYouTubeConnectionStatus(
  requestUrl: string
): Promise<YouTubeConnectionStatus> {
  const config = getOAuthConfig(requestUrl);

  return {
    configured: config.configured,
    connected: config.configured ? await hasStoredToken() : false
  };
}

export async function syncYouTubeAnalytics(
  requestUrl: string
): Promise<YouTubeSyncResponse> {
  const status = await getYouTubeConnectionStatus(requestUrl);

  if (!status.configured) {
    return {
      ...status,
      videos: [],
      error: "Google OAuth is not configured."
    };
  }

  const accessToken = await getValidAccessToken(requestUrl);
  const lastSyncedAt = new Date().toISOString();
  const channelResponse = await youtubeFetch<ChannelsListResponse>(
    `${DATA_API_BASE}/channels?${new URLSearchParams({
      mine: "true",
      part: "snippet,statistics,contentDetails"
    })}`,
    accessToken
  );
  const channelItem = channelResponse.items?.[0];

  if (!channelItem) {
    throw new Error("No YouTube channel was found for this Google account.");
  }

  const uploadPlaylistId = channelItem.contentDetails?.relatedPlaylists?.uploads;
  const videoIds = uploadPlaylistId
    ? await fetchUploadVideoIds(uploadPlaylistId, accessToken)
    : [];
  const videoDetails = await fetchVideoDetails(videoIds, accessToken);
  const [videoReport, dailyViews] = await Promise.all([
    fetchVideoAnalytics(accessToken),
    fetchDailyViews(accessToken)
  ]);
  const analyticsByVideo = mapVideoAnalytics(videoReport);
  const videos = videoDetails.map((detail) =>
    mergeVideoAnalytics(detail, analyticsByVideo.get(detail.videoId))
  );

  return {
    configured: true,
    connected: true,
    channel: {
      channelId: channelItem.id,
      title: channelItem.snippet?.title,
      subscriberCount: parseCount(channelItem.statistics?.subscriberCount),
      totalViews: parseCount(channelItem.statistics?.viewCount),
      videoCount: parseCount(channelItem.statistics?.videoCount),
      lastSyncedAt,
      dailyViews
    },
    videos,
    lastSyncedAt
  };
}

async function fetchUploadVideoIds(playlistId: string, accessToken: string) {
  const ids: string[] = [];
  let pageToken: string | undefined;

  do {
    const params = new URLSearchParams({
      part: "contentDetails",
      playlistId,
      maxResults: "50"
    });

    if (pageToken) {
      params.set("pageToken", pageToken);
    }

    const response = await youtubeFetch<PlaylistItemsResponse>(
      `${DATA_API_BASE}/playlistItems?${params}`,
      accessToken
    );

    for (const item of response.items ?? []) {
      const videoId = item.contentDetails?.videoId;
      if (videoId) {
        ids.push(videoId);
      }
    }

    pageToken = response.nextPageToken;
  } while (pageToken && ids.length < MAX_SYNCED_UPLOADS);

  return ids.slice(0, MAX_SYNCED_UPLOADS);
}

async function fetchVideoDetails(videoIds: string[], accessToken: string) {
  const details: VideoDetail[] = [];

  for (let index = 0; index < videoIds.length; index += 50) {
    const chunk = videoIds.slice(index, index + 50);
    const params = new URLSearchParams({
      part: "snippet,statistics",
      id: chunk.join(","),
      maxResults: "50"
    });
    const response = await youtubeFetch<VideosListResponse>(
      `${DATA_API_BASE}/videos?${params}`,
      accessToken
    );

    for (const item of response.items ?? []) {
      details.push({
        videoId: item.id,
        title: item.snippet?.title ?? "Untitled YouTube video",
        publishedAt: item.snippet?.publishedAt,
        views: parseCount(item.statistics?.viewCount),
        likes: parseCount(item.statistics?.likeCount),
        comments: parseCount(item.statistics?.commentCount)
      });
    }
  }

  return details;
}

async function fetchVideoAnalytics(accessToken: string) {
  const dimensions = "video";
  const baseMetrics = [
    "views",
    "estimatedMinutesWatched",
    "averageViewDuration",
    "likes",
    "comments",
    "subscribersGained"
  ];
  const fullMetrics = [
    ...baseMetrics,
    "impressions",
    "impressionsClickThroughRate"
  ];

  try {
    return await fetchAnalyticsReport(accessToken, {
      dimensions,
      metrics: fullMetrics.join(","),
      sort: "-views"
    });
  } catch {
    return fetchAnalyticsReport(accessToken, {
      dimensions,
      metrics: baseMetrics.join(","),
      sort: "-views"
    });
  }
}

async function fetchDailyViews(accessToken: string) {
  const report = await fetchAnalyticsReport(accessToken, {
    dimensions: "day",
    metrics: "views",
    sort: "day"
  });
  const index = getColumnIndex(report);

  return (report.rows ?? [])
    .map((row) => ({
      date: String(row[index.day] ?? ""),
      views: parseCount(row[index.views])
    }))
    .filter((item) => item.date);
}

async function fetchAnalyticsReport(
  accessToken: string,
  options: {
    dimensions: string;
    metrics: string;
    sort: string;
  }
) {
  const params = new URLSearchParams({
    ids: "channel==MINE",
    startDate: getAnalyticsStartDate(),
    endDate: getTodayForAnalytics(),
    metrics: options.metrics,
    dimensions: options.dimensions,
    sort: options.sort,
    maxResults: String(MAX_SYNCED_UPLOADS)
  });

  return youtubeFetch<AnalyticsReportResponse>(
    `${ANALYTICS_API_BASE}?${params}`,
    accessToken
  );
}

async function youtubeFetch<T>(url: string, accessToken: string): Promise<T> {
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`YouTube API request failed: ${body}`);
  }

  return (await response.json()) as T;
}

function mapVideoAnalytics(report: AnalyticsReportResponse) {
  const index = getColumnIndex(report);
  const rows = new Map<string, Partial<YouTubeSyncedVideo>>();

  for (const row of report.rows ?? []) {
    const videoId = String(row[index.video] ?? "");
    if (!videoId) {
      continue;
    }

    rows.set(videoId, {
      views: parseCount(row[index.views]),
      likes: parseCount(row[index.likes]),
      comments: parseCount(row[index.comments]),
      watchTimeHours: roundTo(
        parseCount(row[index.estimatedMinutesWatched]) / 60,
        2
      ),
      averageViewDurationSeconds: Math.round(
        parseCount(row[index.averageViewDuration])
      ),
      impressions: parseCount(row[index.impressions]),
      ctr: roundTo(parseCount(row[index.impressionsClickThroughRate]), 2),
      subscribersGained: parseCount(row[index.subscribersGained])
    });
  }

  return rows;
}

function mergeVideoAnalytics(
  detail: VideoDetail,
  analytics: Partial<YouTubeSyncedVideo> | undefined
): YouTubeSyncedVideo {
  return {
    videoId: detail.videoId,
    title: detail.title,
    publishedAt: detail.publishedAt,
    url: `https://www.youtube.com/watch?v=${detail.videoId}`,
    views: analytics?.views ?? detail.views,
    likes: analytics?.likes ?? detail.likes,
    comments: analytics?.comments ?? detail.comments,
    watchTimeHours: analytics?.watchTimeHours ?? 0,
    averageViewDurationSeconds: analytics?.averageViewDurationSeconds ?? 0,
    impressions: analytics?.impressions ?? 0,
    ctr: analytics?.ctr ?? 0,
    subscribersGained: analytics?.subscribersGained ?? 0
  };
}

function getColumnIndex(report: AnalyticsReportResponse) {
  return Object.fromEntries(
    (report.columnHeaders ?? []).map((header, index) => [header.name, index])
  ) as Record<string, number>;
}

function parseCount(value: unknown) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? Math.max(0, Math.round(parsed)) : 0;
}

function roundTo(value: number, digits: number) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function getAnalyticsStartDate() {
  const configuredDate = process.env.YOUTUBE_ANALYTICS_START_DATE;

  if (configuredDate && /^\d{4}-\d{2}-\d{2}$/.test(configuredDate)) {
    return configuredDate;
  }

  return DEFAULT_ANALYTICS_START_DATE;
}

function getTodayForAnalytics() {
  return new Date().toISOString().slice(0, 10);
}
