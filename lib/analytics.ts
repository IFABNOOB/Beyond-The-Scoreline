import {
  PRODUCTION_STATUSES,
  type IdeaCategory,
  type VideoIdea,
  type YouTubeChannelAnalytics
} from "@/lib/types";

export function getAnalyticsSummary(
  ideas: VideoIdea[],
  youtubeChannel?: YouTubeChannelAnalytics
) {
  const published = getPublishedIdeas(ideas);
  const localMatchedViews = published.reduce(
    (sum, idea) => sum + idea.metrics.views,
    0
  );
  const totalWatchTime = published.reduce(
    (sum, idea) => sum + idea.metrics.watchTimeHours,
    0
  );
  const averageCtr =
    published.length === 0
      ? 0
      : published.reduce((sum, idea) => sum + idea.metrics.ctr, 0) /
        published.length;
  const averageViewDurationSeconds =
    published.length === 0
      ? 0
      : published.reduce(
          (sum, idea) => sum + idea.metrics.averageViewDurationSeconds,
          0
        ) / published.length;
  const now = new Date();
  const uploadedThisMonth = published.filter((idea) => {
    if (!idea.publishedAt) {
      return false;
    }

    const publishedAt = new Date(idea.publishedAt);
    return (
      publishedAt.getUTCFullYear() === now.getUTCFullYear() &&
      publishedAt.getUTCMonth() === now.getUTCMonth()
    );
  }).length;
  const uploadedLast30Days = published.filter((idea) => {
    if (!idea.publishedAt) {
      return false;
    }

    const publishedAt = new Date(idea.publishedAt);
    const daysSincePublished =
      (now.getTime() - publishedAt.getTime()) / (1000 * 60 * 60 * 24);

    return daysSincePublished >= 0 && daysSincePublished <= 30;
  }).length;
  const uploadsPerWeek = uploadedLast30Days / (30 / 7);
  const latestUploadAt = published
    .map((idea) => idea.publishedAt)
    .filter((value): value is string => Boolean(value))
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];
  const bestPerformingVideo = published
    .slice()
    .sort((a, b) => b.metrics.views - a.metrics.views)[0];
  const latestPublishedVideo = published
    .slice()
    .sort(
      (a, b) =>
        new Date(b.publishedAt ?? 0).getTime() -
        new Date(a.publishedAt ?? 0).getTime()
    )[0];

  return {
    totalSubscribers: youtubeChannel?.subscriberCount ?? 0,
    totalViews: youtubeChannel?.totalViews ?? localMatchedViews,
    localMatchedViews,
    totalWatchTime,
    averageCtr,
    averageViewDurationSeconds,
    uploadedThisMonth,
    uploadedLast30Days,
    uploadsPerWeek,
    latestUploadAt,
    publishedCount: published.length,
    bestPerformingVideo,
    latestPublishedVideo,
    lastSyncedAt: youtubeChannel?.lastSyncedAt,
    viewsOverTime: youtubeChannel?.dailyViews ?? buildManualViewsOverTime(published),
    manualMetricCount: published.filter((idea) => idea.metrics.source === "manual").length,
    syncedMetricCount: published.filter((idea) => idea.metrics.source === "youtube").length
  };
}

export function getStatusCounts(ideas: VideoIdea[]) {
  return PRODUCTION_STATUSES.map((status) => ({
    status,
    count: ideas.filter((idea) => idea.status === status).length
  }));
}

export function getCategoryPerformance(ideas: VideoIdea[]) {
  const categoryMap = new Map<IdeaCategory, { views: number; count: number }>();

  for (const idea of getPublishedIdeas(ideas)) {
    const current = categoryMap.get(idea.category) ?? { views: 0, count: 0 };
    categoryMap.set(idea.category, {
      views: current.views + idea.metrics.views,
      count: current.count + 1
    });
  }

  return Array.from(categoryMap.entries())
    .map(([category, stats]) => ({
      category,
      views: stats.views,
      count: stats.count
    }))
    .sort((a, b) => b.views - a.views);
}

export function getPublishedIdeas(ideas: VideoIdea[]) {
  return ideas.filter(
    (idea) => idea.status === "Published" || Boolean(idea.publishedAt)
  );
}

function buildManualViewsOverTime(ideas: VideoIdea[]) {
  const viewsByDate = new Map<string, number>();

  for (const idea of ideas) {
    if (!idea.publishedAt) {
      continue;
    }

    const date = idea.publishedAt.slice(0, 10);
    viewsByDate.set(date, (viewsByDate.get(date) ?? 0) + idea.metrics.views);
  }

  return Array.from(viewsByDate.entries())
    .map(([date, views]) => ({ date, views }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
