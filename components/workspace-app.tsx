"use client";

import {
  BarChart3,
  CheckCircle2,
  Circle,
  ClipboardList,
  Database,
  Download,
  Filter,
  Gauge,
  ImageIcon,
  Lightbulb,
  ListChecks,
  PenLine,
  Plus,
  RefreshCcw,
  Save,
  Search,
  Sparkles,
  Target,
  Type,
  Upload,
  Youtube
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  getAnalyticsSummary,
  getCategoryPerformance,
  getStatusCounts
} from "@/lib/analytics";
import {
  clampVideoDuration,
  MAX_VIDEO_DURATION_MINUTES,
  MIN_VIDEO_DURATION_MINUTES
} from "@/lib/duration";
import {
  generateScriptDraft,
  generateThumbnailConcepts,
  generateTitleOptions
} from "@/lib/generators";
import { seedIdeas } from "@/lib/seed-data";
import {
  IDEA_CATEGORIES,
  PRIORITIES,
  PRODUCTION_STATUSES,
  type ActiveView,
  type IdeaCategory,
  type Priority,
  type ProductionEvent,
  type ProductionStatus,
  type VideoIdea,
  type VideoMetrics
} from "@/lib/types";
import {
  applyProductionTransition,
  createLocalVideoIdea,
  elevateStatus,
  emptyNewIdea,
  filterIdeas,
  getNextStatus,
  parseSourceLines,
  sanitizeMetrics,
  type IdeaUpdateResult,
  type NewIdeaState
} from "@/lib/workspace";
import {
  parseWorkspaceBackup,
  serializeWorkspaceBackup,
  loadWorkspaceState,
  resetWorkspaceState,
  saveWorkspaceState
} from "@/lib/storage";

const navItems: Array<{ id: ActiveView; label: string; icon: LucideIcon }> = [
  { id: "ideas", label: "Ideas", icon: Lightbulb },
  { id: "scripts", label: "Scripts", icon: PenLine },
  { id: "titles", label: "Titles", icon: Type },
  { id: "thumbnails", label: "Thumbnails", icon: ImageIcon },
  { id: "tracker", label: "Tracker", icon: ListChecks },
  { id: "analytics", label: "Analytics", icon: BarChart3 }
];

const statusTone: Record<ProductionStatus, string> = {
  Idea: "bg-white text-ink-700 border-line",
  Research: "bg-pitch-100 text-pitch-700 border-pitch-100",
  Script: "bg-signal-100 text-[#8a5a00] border-signal-100",
  Voiceover: "bg-[#eef1ff] text-[#3442a5] border-[#dfe4ff]",
  Editing: "bg-[#fff0ed] text-[#a13b27] border-[#ffd9d0]",
  Thumbnail: "bg-[#f1edff] text-[#6140a8] border-[#e4dafd]",
  Published: "bg-[#e7f8ed] text-[#126144] border-[#cfeedd]"
};

const priorityTone: Record<Priority, string> = {
  Low: "text-ink-500",
  Medium: "text-[#8a5a00]",
  High: "text-[#a13b27]"
};

export function WorkspaceApp() {
  const [hydrated, setHydrated] = useState(false);
  const [ideas, setIdeas] = useState<VideoIdea[]>(seedIdeas);
  const [selectedIdeaId, setSelectedIdeaId] = useState(seedIdeas[0]?.id ?? "");
  const [activeView, setActiveView] = useState<ActiveView>("ideas");
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<IdeaCategory | "All">("All");
  const [statusFilter, setStatusFilter] = useState<ProductionStatus | "All">("All");
  const [newIdea, setNewIdea] = useState<NewIdeaState>(emptyNewIdea);
  const [dataMessage, setDataMessage] = useState(
    "Local data autosaves in this browser."
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const state = loadWorkspaceState();
      setIdeas(state.ideas);
      setSelectedIdeaId(state.ideas[0]?.id ?? "");
      setDataMessage("Local data ready. Backup any time.");
      setHydrated(true);
    }, 0);

    return () => window.clearTimeout(timer);
    // The workspace should initialize once on mount; later local saves are state-driven.
  }, []);

  useEffect(() => {
    if (hydrated) {
      saveWorkspaceState({ ideas });
    }
  }, [hydrated, ideas]);

  const selectedIdea = useMemo(
    () => ideas.find((idea) => idea.id === selectedIdeaId) ?? ideas[0],
    [ideas, selectedIdeaId]
  );

  const filteredIdeas = useMemo(
    () => filterIdeas({ categoryFilter, ideas, searchTerm, statusFilter }),
    [categoryFilter, ideas, searchTerm, statusFilter]
  );

  const analyticsSummary = useMemo(() => getAnalyticsSummary(ideas), [ideas]);
  const statusCounts = useMemo(() => getStatusCounts(ideas), [ideas]);
  const categoryPerformance = useMemo(
    () => getCategoryPerformance(ideas),
    [ideas]
  );

  function updateIdea(
    ideaId: string,
    updater: (idea: VideoIdea) => VideoIdea,
    statusNote?: string
  ): IdeaUpdateResult | null {
    const timestamp = new Date().toISOString();
    const currentIdea = ideas.find((idea) => idea.id === ideaId);
    const updatedIdea = currentIdea
      ? { ...updater(currentIdea), updatedAt: timestamp }
      : null;

    if (!currentIdea || !updatedIdea) {
      return null;
    }

    const { nextIdea, statusEvent } = applyProductionTransition(
      currentIdea,
      updatedIdea,
      statusNote,
      { eventId: `event-${crypto.randomUUID()}`, timestamp }
    );

    setIdeas((currentIdeas) =>
      currentIdeas.map((idea) => (idea.id === ideaId ? nextIdea : idea))
    );

    return { nextIdea, statusEvent };
  }

  function handleAddIdea(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const createdIdea = createLocalVideoIdea(newIdea, {
      id: `idea-${crypto.randomUUID()}`,
      timestamp: new Date().toISOString()
    });

    if (!createdIdea) {
      return;
    }

    setIdeas((currentIdeas) => [createdIdea, ...currentIdeas]);
    setSelectedIdeaId(createdIdea.id);
    setNewIdea(emptyNewIdea);
  }

  function handleGenerateScript() {
    if (!selectedIdea) {
      return;
    }

    const draft = generateScriptDraft(
      selectedIdea.title,
      selectedIdea.category,
      selectedIdea.angle,
      selectedIdea.targetDurationMinutes,
      selectedIdea.researchNotes,
      selectedIdea.researchSources
    );
    const nextStatus = elevateStatus(selectedIdea.status, "Script");
    updateIdea(selectedIdea.id, (idea) => ({
      ...idea,
      status: nextStatus,
      scriptDraft: draft
    }), "Script draft generated");
  }

  function handleGenerateTitles() {
    if (!selectedIdea) {
      return;
    }

    const titleOptions = generateTitleOptions(selectedIdea.title);
    updateIdea(selectedIdea.id, (idea) => ({
      ...idea,
      titleOptions
    }));
  }

  function handleGenerateThumbnails() {
    if (!selectedIdea) {
      return;
    }

    const concepts = generateThumbnailConcepts(
      selectedIdea.title,
      selectedIdea.category
    );
    const nextStatus = elevateStatus(selectedIdea.status, "Thumbnail");
    updateIdea(selectedIdea.id, (idea) => ({
      ...idea,
      status: nextStatus,
      thumbnailConcepts: concepts
    }), "Thumbnail concepts generated");
  }

  function toggleTitleSelection(optionId: string) {
    if (!selectedIdea) {
      return;
    }

    const nextOption = selectedIdea.titleOptions.find(
      (option) => option.id === optionId
    );
    const nextSelected = !nextOption?.selected;

    updateIdea(selectedIdea.id, (idea) => ({
      ...idea,
      titleOptions: idea.titleOptions.map((option) =>
        option.id === optionId
          ? { ...option, selected: nextSelected }
          : option
      )
    }));
  }

  function toggleThumbnailSaved(conceptId: string) {
    if (!selectedIdea) {
      return;
    }

    const nextConcept = selectedIdea.thumbnailConcepts.find(
      (concept) => concept.id === conceptId
    );
    const nextSaved = !nextConcept?.saved;

    updateIdea(selectedIdea.id, (idea) => ({
      ...idea,
      thumbnailConcepts: idea.thumbnailConcepts.map((concept) =>
        concept.id === conceptId
          ? { ...concept, saved: nextSaved }
          : concept
      )
    }));
  }

  function handleStatusChange(ideaId: string, status: ProductionStatus) {
    const currentIdea = ideas.find((idea) => idea.id === ideaId);
    if (!currentIdea || currentIdea.status === status) {
      return;
    }

    updateIdea(
      ideaId,
      (idea) => ({
        ...idea,
        status
      }),
      `Moved from ${currentIdea.status} to ${status}`
    );
  }

  function handleMetricsSave(ideaId: string, metrics: VideoMetrics) {
    updateIdea(ideaId, (idea) => ({
      ...idea,
      metrics
    }));
  }

  function handlePublishingChange(
    ideaId: string,
    details: { publishedUrl?: string; publishedAt?: string }
  ) {
    const currentIdea = ideas.find((idea) => idea.id === ideaId);
    if (!currentIdea) {
      return;
    }

    const shouldMarkPublished = Boolean(details.publishedAt);
    const nextStatus = shouldMarkPublished ? "Published" : currentIdea.status;
    updateIdea(
      ideaId,
      (idea) => ({
        ...idea,
        status: nextStatus,
        publishedUrl: details.publishedUrl,
        publishedAt: details.publishedAt
      }),
      "Publishing details saved"
    );
  }

  function handleResetDemo() {
    resetWorkspaceState();
    setIdeas(seedIdeas);
    setSelectedIdeaId(seedIdeas[0]?.id ?? "");
    setSearchTerm("");
    setCategoryFilter("All");
    setStatusFilter("All");
    setDataMessage("Demo data restored locally.");
  }

  function handleBackupData() {
    const backupJson = serializeWorkspaceBackup(ideas);
    const backupUrl = URL.createObjectURL(
      new Blob([backupJson], { type: "application/json" })
    );
    const anchor = document.createElement("a");
    const dateStamp = new Date().toISOString().slice(0, 10);

    anchor.href = backupUrl;
    anchor.download = `beyond-the-scoreline-backup-${dateStamp}.json`;
    anchor.style.display = "none";
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(backupUrl), 0);
    setDataMessage(`Backup created for ${ideas.length} ideas.`);
  }

  async function handleRestoreData(file: File) {
    try {
      const backup = parseWorkspaceBackup(await file.text());
      setIdeas(backup.ideas);
      setSelectedIdeaId(backup.ideas[0]?.id ?? "");
      saveWorkspaceState(backup);
      setDataMessage(`Restored ${backup.ideas.length} ideas from backup.`);
    } catch (error) {
      setDataMessage(getErrorMessage(error));
    }
  }

  return (
    <div className="min-h-screen overflow-x-hidden px-3 py-3 sm:px-5 sm:py-5 lg:px-8">
      <div className="mx-auto flex w-full min-w-0 max-w-[1540px] flex-col gap-4 lg:flex-row lg:gap-6">
        <Sidebar
          activeView={activeView}
          analyticsSummary={analyticsSummary}
          dataMessage={dataMessage}
          ideaCount={ideas.length}
          onBackupData={handleBackupData}
          onReset={handleResetDemo}
          onRestoreData={handleRestoreData}
          onViewChange={setActiveView}
        />

        <main className="min-w-0 flex-1">
          <CommandBar
            categoryFilter={categoryFilter}
            searchTerm={searchTerm}
            statusFilter={statusFilter}
            totalIdeas={ideas.length}
            onCategoryFilterChange={setCategoryFilter}
            onSearchTermChange={setSearchTerm}
            onStatusFilterChange={setStatusFilter}
          />

          <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="min-w-0 space-y-4">
              <OverviewBand
                analyticsSummary={analyticsSummary}
                filteredCount={filteredIdeas.length}
                statusCounts={statusCounts}
              />

              {activeView === "ideas" && (
                <IdeaDatabaseView
                  filteredIdeas={filteredIdeas}
                  newIdea={newIdea}
                  selectedIdeaId={selectedIdea?.id ?? ""}
                  onAddIdea={handleAddIdea}
                  onNewIdeaChange={setNewIdea}
                  onSelectIdea={setSelectedIdeaId}
                  onStatusChange={handleStatusChange}
                />
              )}

              {activeView === "scripts" && selectedIdea && (
                <ScriptGeneratorView
                  idea={selectedIdea}
                  onGenerateScript={handleGenerateScript}
                />
              )}

              {activeView === "titles" && selectedIdea && (
                <TitleGeneratorView
                  idea={selectedIdea}
                  onGenerateTitles={handleGenerateTitles}
                  onToggleSelection={toggleTitleSelection}
                />
              )}

              {activeView === "thumbnails" && selectedIdea && (
                <ThumbnailPlannerView
                  idea={selectedIdea}
                  onGenerateThumbnails={handleGenerateThumbnails}
                  onToggleSaved={toggleThumbnailSaved}
                />
              )}

              {activeView === "tracker" && (
                <ProductionTrackerView
                  ideas={ideas}
                  selectedIdeaId={selectedIdea?.id ?? ""}
                  onSelectIdea={setSelectedIdeaId}
                  onStatusChange={handleStatusChange}
                />
              )}

              {activeView === "analytics" && (
                <AnalyticsDashboardView
                  categoryPerformance={categoryPerformance}
                  ideas={ideas}
                  summary={analyticsSummary}
                />
              )}
            </div>

            {selectedIdea && (
              <SelectedIdeaPanel
                idea={selectedIdea}
                onIdeaChange={(updater, statusNote) =>
                  updateIdea(selectedIdea.id, updater, statusNote)
                }
                onMetricsSave={(metrics) =>
                  handleMetricsSave(selectedIdea.id, metrics)
                }
                onPublishingChange={(details) =>
                  handlePublishingChange(selectedIdea.id, details)
                }
                onStatusChange={(status) => handleStatusChange(selectedIdea.id, status)}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

function Sidebar({
  activeView,
  analyticsSummary,
  dataMessage,
  ideaCount,
  onBackupData,
  onReset,
  onRestoreData,
  onViewChange
}: {
  activeView: ActiveView;
  analyticsSummary: ReturnType<typeof getAnalyticsSummary>;
  dataMessage: string;
  ideaCount: number;
  onBackupData: () => void;
  onReset: () => void;
  onRestoreData: (file: File) => void;
  onViewChange: (view: ActiveView) => void;
}) {
  return (
    <aside className="w-full min-w-0 lg:sticky lg:top-5 lg:h-[calc(100vh-2.5rem)] lg:w-72 lg:shrink-0">
      <div className="flex h-full min-w-0 flex-col rounded-lg border border-line bg-white/92 p-3 shadow-panel backdrop-blur">
        <div className="flex items-center gap-3 border-b border-line pb-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-ink-950 text-white">
            <Youtube className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink-950">Beyond The Scoreline</p>
            <p className="text-xs text-ink-500">Football content desk</p>
          </div>
        </div>

        <nav className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:flex lg:flex-col">
          {navItems.map((item) => (
            <button
              key={item.id}
              data-testid={`nav-${item.id}`}
              className={cn(
                "flex h-10 min-w-0 items-center gap-3 rounded-md px-3 text-sm font-medium transition",
                activeView === item.id
                  ? "bg-ink-950 text-white"
                  : "text-ink-700 hover:bg-[#edf3ee]"
              )}
              type="button"
              onClick={() => onViewChange(item.id)}
            >
              <item.icon className="h-4 w-4" aria-hidden="true" />
              {item.label}
            </button>
          ))}
        </nav>

        <div className="mt-4 hidden flex-1 rounded-lg bg-[#f6f8f5] p-3 lg:block">
          <div className="h-28 rounded-md border border-[#d5e3dc] bg-[url('/pitch-grid.svg')] bg-cover bg-center" />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <MetricBlock label="Views" value={formatCompact(analyticsSummary.totalViews)} />
            <MetricBlock label="Videos" value={String(analyticsSummary.publishedCount)} />
            <MetricBlock
              label="Watch"
              value={`${Math.round(analyticsSummary.totalWatchTime)}h`}
            />
            <MetricBlock label="CTR" value={`${analyticsSummary.averageCtr.toFixed(1)}%`} />
          </div>
        </div>

        <LocalDataPanel
          dataMessage={dataMessage}
          ideaCount={ideaCount}
          onBackupData={onBackupData}
          onRestoreData={onRestoreData}
        />

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
          <div className="flex items-center gap-2 text-xs text-ink-500">
            <Database className="h-4 w-4" aria-hidden="true" />
            Reset demo
          </div>
          <button
            className="flex h-9 w-9 items-center justify-center rounded-md border border-line text-ink-500 hover:bg-[#edf3ee]"
            type="button"
            aria-label="Reset demo data"
            title="Reset demo data"
            onClick={onReset}
          >
            <RefreshCcw className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}

function LocalDataPanel({
  dataMessage,
  ideaCount,
  onBackupData,
  onRestoreData
}: {
  dataMessage: string;
  ideaCount: number;
  onBackupData: () => void;
  onRestoreData: (file: File) => void;
}) {
  const restoreInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="mt-3 min-w-0 overflow-hidden rounded-lg border border-line bg-white p-3">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-pitch-100 text-pitch-700">
          <Database className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-ink-950">Local workspace</p>
          <p className="mt-1 text-xs leading-5 text-ink-500">{dataMessage}</p>
        </div>
      </div>

      <div className="mt-3 min-w-0 whitespace-normal break-words rounded-md bg-[#f6f8f5] px-2 py-2 text-xs leading-5 text-ink-500 [overflow-wrap:anywhere]">
        {ideaCount} ideas saved locally in this browser.
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          className="flex h-9 items-center justify-center gap-2 rounded-md bg-ink-950 px-2 text-xs font-semibold text-white hover:bg-ink-900"
          data-testid="backup-data-button"
          type="button"
          onClick={onBackupData}
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Backup Data
        </button>
        <button
          className="flex h-9 items-center justify-center gap-2 rounded-md border border-line bg-white px-2 text-xs font-semibold text-ink-700 hover:bg-[#f8faf7]"
          data-testid="restore-data-button"
          type="button"
          onClick={() => restoreInputRef.current?.click()}
        >
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          Restore Data
        </button>
        <input
          ref={restoreInputRef}
          className="sr-only"
          data-testid="restore-data-input"
          type="file"
          accept="application/json,.json"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) {
              void onRestoreData(file);
              event.target.value = "";
            }
          }}
        />
      </div>
    </div>
  );
}

function CommandBar({
  categoryFilter,
  searchTerm,
  statusFilter,
  totalIdeas,
  onCategoryFilterChange,
  onSearchTermChange,
  onStatusFilterChange
}: {
  categoryFilter: IdeaCategory | "All";
  searchTerm: string;
  statusFilter: ProductionStatus | "All";
  totalIdeas: number;
  onCategoryFilterChange: (value: IdeaCategory | "All") => void;
  onSearchTermChange: (value: string) => void;
  onStatusFilterChange: (value: ProductionStatus | "All") => void;
}) {
  return (
    <header className="rounded-lg border border-line bg-white/92 p-3 shadow-panel backdrop-blur">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold leading-tight text-ink-950 sm:text-3xl">
            Production System
          </h1>
          <p className="mt-1 text-sm text-ink-500">{totalIdeas} video ideas in the slate</p>
        </div>

        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_160px_150px] lg:w-[680px]">
          <label className="relative block">
            <span className="sr-only">Search ideas</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
            <input
              data-testid="idea-search-input"
              className="h-10 w-full rounded-md border border-line bg-white pl-9 pr-3 text-sm text-ink-950"
              placeholder="Search ideas, clubs, players"
              type="search"
              value={searchTerm}
              onChange={(event) => onSearchTermChange(event.target.value)}
            />
          </label>

          <SelectBox
            ariaLabel="Filter by category"
            testId="category-filter-select"
            icon={Filter}
            value={categoryFilter}
            onChange={(value) => onCategoryFilterChange(value as IdeaCategory | "All")}
          >
            <option value="All">All categories</option>
            {IDEA_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </SelectBox>

          <SelectBox
            ariaLabel="Filter by status"
            testId="status-filter-select"
            icon={Gauge}
            value={statusFilter}
            onChange={(value) => onStatusFilterChange(value as ProductionStatus | "All")}
          >
            <option value="All">All stages</option>
            {PRODUCTION_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </SelectBox>
        </div>
      </div>
    </header>
  );
}

function OverviewBand({
  analyticsSummary,
  filteredCount,
  statusCounts
}: {
  analyticsSummary: ReturnType<typeof getAnalyticsSummary>;
  filteredCount: number;
  statusCounts: ReturnType<typeof getStatusCounts>;
}) {
  return (
    <section className="min-w-0 overflow-hidden rounded-lg border border-line bg-ink-950 text-white shadow-panel">
      <div className="grid min-w-0 gap-0 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2 text-sm text-[#b7c7c0]">
            <Sparkles className="h-4 w-4 text-signal-500" aria-hidden="true" />
            <span className="min-w-0 break-words">
              <span className="block">Football history, business, tactics,</span>
              <span className="block">and player storytelling</span>
            </span>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <MetricCard
              icon={Lightbulb}
              label="Filtered ideas"
              value={String(filteredCount)}
            />
            <MetricCard
              icon={Youtube}
              label="Published"
              value={String(analyticsSummary.publishedCount)}
            />
            <MetricCard
              icon={BarChart3}
              label="Total views"
              value={formatCompact(analyticsSummary.totalViews)}
            />
            <MetricCard
              icon={Target}
              label="Average CTR"
              value={`${analyticsSummary.averageCtr.toFixed(1)}%`}
            />
          </div>
        </div>
        <div className="min-w-0 border-t border-white/10 bg-[url('/pitch-grid.svg')] bg-cover bg-center p-4 lg:border-l lg:border-t-0">
          <div className="rounded-lg bg-white/88 p-3 text-ink-950 backdrop-blur">
            <p className="text-sm font-semibold">Pipeline</p>
            <div className="mt-3 space-y-2">
              {statusCounts.map((item) => (
                <div key={item.status} className="grid grid-cols-[82px_1fr_24px] items-center gap-2">
                  <span className="text-xs text-ink-500">{item.status}</span>
                  <div className="h-2 overflow-hidden rounded-full bg-[#dfe8e2]">
                    <div
                      className="h-full rounded-full bg-pitch-600"
                      style={{
                        width: `${Math.max(8, Math.min(100, item.count * 18))}%`
                      }}
                    />
                  </div>
                  <span className="text-right text-xs font-semibold text-ink-700">
                    {item.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function IdeaDatabaseView({
  filteredIdeas,
  newIdea,
  selectedIdeaId,
  onAddIdea,
  onNewIdeaChange,
  onSelectIdea,
  onStatusChange
}: {
  filteredIdeas: VideoIdea[];
  newIdea: NewIdeaState;
  selectedIdeaId: string;
  onAddIdea: (event: React.FormEvent<HTMLFormElement>) => void;
  onNewIdeaChange: (value: NewIdeaState) => void;
  onSelectIdea: (ideaId: string) => void;
  onStatusChange: (ideaId: string, status: ProductionStatus) => void;
}) {
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <Panel>
        <PanelHeader
          icon={ClipboardList}
          title="Video Idea Database"
          value={`${filteredIdeas.length} results`}
        />
        <div className="mt-4 overflow-hidden rounded-lg border border-line">
          <div className="hidden grid-cols-[minmax(260px,1fr)_150px_140px_100px] border-b border-line bg-[#f6f8f5] px-3 py-2 text-xs font-semibold text-ink-500 md:grid">
            <span>Topic</span>
            <span>Category</span>
            <span>Stage</span>
            <span>Priority</span>
          </div>
          <div className="max-h-[620px] overflow-y-auto scrollbar-soft">
            {filteredIdeas.map((idea) => (
              <IdeaRow
                key={idea.id}
                idea={idea}
                selected={idea.id === selectedIdeaId}
                onSelect={() => onSelectIdea(idea.id)}
                onStatusChange={(status) => onStatusChange(idea.id, status)}
              />
            ))}
          </div>
        </div>
      </Panel>

      <Panel>
        <PanelHeader icon={Plus} title="New Idea" />
        <form className="mt-4 space-y-3" data-testid="new-idea-form" onSubmit={onAddIdea}>
          <TextField
            label="Topic"
            placeholder="Why Inter Miami changed MLS"
            value={newIdea.title}
            onChange={(value) => onNewIdeaChange({ ...newIdea, title: value })}
          />

          <FieldLabel label="Category">
            <select
              data-testid="new-idea-category-select"
              className="h-10 w-full rounded-md border border-line bg-white px-3 text-sm"
              value={newIdea.category}
              onChange={(event) =>
                onNewIdeaChange({
                  ...newIdea,
                  category: event.target.value as IdeaCategory
                })
              }
            >
              {IDEA_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </FieldLabel>

          <FieldLabel label="Priority">
            <select
              className="h-10 w-full rounded-md border border-line bg-white px-3 text-sm"
              value={newIdea.priority}
              onChange={(event) =>
                onNewIdeaChange({
                  ...newIdea,
                  priority: event.target.value as Priority
                })
              }
            >
              {PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {priority}
                </option>
              ))}
            </select>
          </FieldLabel>

          <TextAreaField
            label="Premise"
            placeholder="The central story in one or two sentences"
            value={newIdea.premise}
            onChange={(value) => onNewIdeaChange({ ...newIdea, premise: value })}
          />

          <TextAreaField
            label="Angle"
            placeholder="The specific editorial point of view"
            value={newIdea.angle}
            onChange={(value) => onNewIdeaChange({ ...newIdea, angle: value })}
          />

          <button
            data-testid="add-idea-button"
            className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-ink-950 px-3 text-sm font-semibold text-white hover:bg-ink-900"
            type="submit"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Idea
          </button>
        </form>
      </Panel>
    </div>
  );
}

function ScriptGeneratorView({
  idea,
  onGenerateScript
}: {
  idea: VideoIdea;
  onGenerateScript: () => void;
}) {
  return (
    <Panel>
      <PanelHeader
        icon={PenLine}
        title="Script Generator"
        value={`${idea.targetDurationMinutes} minute target`}
      />
      <div className="mt-4 grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="rounded-lg border border-line bg-[#f8faf7] p-4">
          <p className="text-sm font-semibold text-ink-950">{idea.title}</p>
          <p className="mt-2 text-sm leading-6 text-ink-500">{idea.angle || idea.premise}</p>
          <button
            data-testid="generate-script-button"
            className="mt-4 flex h-10 w-full items-center justify-center gap-2 rounded-md bg-pitch-700 px-3 text-sm font-semibold text-white hover:bg-pitch-600"
            type="button"
            onClick={onGenerateScript}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Generate Script
          </button>
        </div>

        <div className="min-w-0 rounded-lg border border-line bg-white p-4">
          {idea.scriptDraft ? (
            <div className="space-y-4">
              <ScriptSection title="Hook" body={idea.scriptDraft.hook} />
              <ScriptSection title="Introduction" body={idea.scriptDraft.introduction} />
              <div>
                <h3 className="text-sm font-semibold text-ink-950">Body</h3>
                <div className="mt-2 space-y-2">
                  {idea.scriptDraft.body.map((beat) => (
                    <p
                      key={beat}
                      className="rounded-md border border-line bg-[#f8faf7] px-3 py-2 text-sm leading-6 text-ink-700"
                    >
                      {beat}
                    </p>
                  ))}
                </div>
              </div>
              <ScriptSection title="Conclusion" body={idea.scriptDraft.conclusion} />
            </div>
          ) : (
            <EmptyState
              icon={PenLine}
              title="No draft yet"
              body="Select a topic and generate a first script structure."
            />
          )}
        </div>
      </div>
    </Panel>
  );
}

function TitleGeneratorView({
  idea,
  onGenerateTitles,
  onToggleSelection
}: {
  idea: VideoIdea;
  onGenerateTitles: () => void;
  onToggleSelection: (optionId: string) => void;
}) {
  return (
    <Panel>
      <PanelHeader icon={Type} title="Title Generator" value="20 options" />
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-ink-950">{idea.title}</p>
          <p className="mt-1 text-sm text-ink-500">CTR-focused without misleading the viewer</p>
        </div>
        <button
          data-testid="generate-titles-button"
          className="flex h-10 items-center justify-center gap-2 rounded-md bg-pitch-700 px-4 text-sm font-semibold text-white hover:bg-pitch-600"
          type="button"
          onClick={onGenerateTitles}
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          Generate Titles
        </button>
      </div>

      <div className="mt-4 grid gap-2">
        {idea.titleOptions.length > 0 ? (
          idea.titleOptions.map((option, index) => (
            <button
              key={option.id}
              data-testid="title-option"
              data-selected={String(option.selected)}
              className={cn(
                "grid gap-3 rounded-lg border px-3 py-3 text-left transition sm:grid-cols-[34px_minmax(0,1fr)_70px]",
                option.selected
                  ? "border-pitch-600 bg-pitch-100"
                  : "border-line bg-white hover:bg-[#f8faf7]"
              )}
              type="button"
              onClick={() => onToggleSelection(option.id)}
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-ink-950 text-xs font-semibold text-white">
                {index + 1}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-ink-950">
                  {option.title}
                </span>
                <span className="mt-1 block text-xs leading-5 text-ink-500">
                  {option.rationale}
                </span>
              </span>
              <span className="text-sm font-semibold text-pitch-700">{option.score}</span>
            </button>
          ))
        ) : (
          <EmptyState
            icon={Type}
            title="No titles yet"
            body="Generate a full title bank for the selected story."
          />
        )}
      </div>
    </Panel>
  );
}

function ThumbnailPlannerView({
  idea,
  onGenerateThumbnails,
  onToggleSaved
}: {
  idea: VideoIdea;
  onGenerateThumbnails: () => void;
  onToggleSaved: (conceptId: string) => void;
}) {
  return (
    <Panel>
      <PanelHeader icon={ImageIcon} title="Thumbnail Planner" />
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-ink-950">{idea.title}</p>
          <p className="mt-1 text-sm text-ink-500">Concept, emotion, and text direction</p>
        </div>
        <button
          data-testid="generate-thumbnails-button"
          className="flex h-10 items-center justify-center gap-2 rounded-md bg-pitch-700 px-4 text-sm font-semibold text-white hover:bg-pitch-600"
          type="button"
          onClick={onGenerateThumbnails}
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          Generate Concepts
        </button>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-3">
        {idea.thumbnailConcepts.length > 0 ? (
          idea.thumbnailConcepts.map((concept) => (
            <article
              key={concept.id}
              data-testid="thumbnail-concept"
              data-saved={String(concept.saved)}
              className={cn(
                "rounded-lg border p-3",
                concept.saved ? "border-pitch-600 bg-pitch-100" : "border-line bg-white"
              )}
            >
              <div className="h-28 overflow-hidden rounded-md border border-white/40 bg-[url('/pitch-grid.svg')] bg-cover bg-center">
                <div className="flex h-full items-end bg-gradient-to-t from-ink-950/78 to-transparent p-3">
                  <span className="text-sm font-semibold text-white">
                    {concept.textOptions[0]}
                  </span>
                </div>
              </div>
              <h3 className="mt-3 text-sm font-semibold text-ink-950">
                {concept.concept}
              </h3>
              <p className="mt-2 text-sm leading-6 text-ink-500">
                {concept.visualDirection}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {concept.textOptions.map((text) => (
                  <span
                    key={text}
                    className="rounded-md border border-line bg-white px-2 py-1 text-xs font-semibold text-ink-700"
                  >
                    {text}
                  </span>
                ))}
              </div>
              <button
                data-testid="thumbnail-save-button"
                className="mt-3 flex h-9 w-full items-center justify-center gap-2 rounded-md border border-line bg-white text-sm font-semibold text-ink-700 hover:bg-[#f8faf7]"
                type="button"
                onClick={() => onToggleSaved(concept.id)}
              >
                {concept.saved ? (
                  <CheckCircle2 className="h-4 w-4 text-pitch-700" aria-hidden="true" />
                ) : (
                  <Circle className="h-4 w-4" aria-hidden="true" />
                )}
                {concept.saved ? "Saved" : "Save"}
              </button>
            </article>
          ))
        ) : (
          <div className="lg:col-span-3">
            <EmptyState
              icon={ImageIcon}
              title="No concepts yet"
              body="Generate thumbnail routes for the selected idea."
            />
          </div>
        )}
      </div>
    </Panel>
  );
}

function ProductionTrackerView({
  ideas,
  selectedIdeaId,
  onSelectIdea,
  onStatusChange
}: {
  ideas: VideoIdea[];
  selectedIdeaId: string;
  onSelectIdea: (ideaId: string) => void;
  onStatusChange: (ideaId: string, status: ProductionStatus) => void;
}) {
  return (
    <Panel>
      <PanelHeader icon={ListChecks} title="Production Tracker" />
      <div className="mt-4 overflow-x-auto pb-2 scrollbar-soft">
        <div className="grid min-w-[980px] grid-cols-7 gap-3">
          {PRODUCTION_STATUSES.map((status) => {
            const stageIdeas = ideas.filter((idea) => idea.status === status);
            return (
              <section key={status} className="rounded-lg border border-line bg-[#f8faf7]">
                <div className="border-b border-line px-3 py-2">
                  <p className="text-sm font-semibold text-ink-950">{status}</p>
                  <p className="text-xs text-ink-500">{stageIdeas.length} videos</p>
                </div>
                <div className="space-y-2 p-2">
                  {stageIdeas.map((idea) => (
                    <article
                      key={idea.id}
                      data-testid="tracker-card"
                      data-status={idea.status}
                      className={cn(
                        "w-full rounded-md border bg-white p-2 text-left text-sm transition",
                        idea.id === selectedIdeaId
                          ? "border-pitch-600"
                          : "border-line hover:border-pitch-600"
                      )}
                    >
                      <button
                        className="block w-full text-left font-semibold leading-5 text-ink-950"
                        data-testid="tracker-select-button"
                        type="button"
                        onClick={() => onSelectIdea(idea.id)}
                      >
                        {idea.title}
                      </button>
                      <span className="mt-2 flex items-center justify-between text-xs">
                        <span className={priorityTone[idea.priority]}>
                          {idea.priority}
                        </span>
                        <button
                          className="h-7 rounded-md border border-line px-2 text-ink-500 hover:bg-[#edf3ee]"
                          data-testid="tracker-move-button"
                          type="button"
                          onClick={() => onStatusChange(idea.id, getNextStatus(idea.status))}
                        >
                          Move
                        </button>
                      </span>
                    </article>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </Panel>
  );
}

function AnalyticsDashboardView({
  categoryPerformance,
  ideas,
  summary
}: {
  categoryPerformance: ReturnType<typeof getCategoryPerformance>;
  ideas: VideoIdea[];
  summary: ReturnType<typeof getAnalyticsSummary>;
}) {
  const published = ideas
    .filter((idea) => idea.status === "Published")
    .sort(
      (a, b) =>
        new Date(b.publishedAt ?? 0).getTime() -
        new Date(a.publishedAt ?? 0).getTime()
    );

  return (
    <Panel>
      <PanelHeader icon={BarChart3} title="Analytics Dashboard" />
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatTile
          label="Views"
          testId="analytics-views-stat"
          value={formatCompact(summary.totalViews)}
        />
        <StatTile
          label="Watch time"
          testId="analytics-watch-time-stat"
          value={`${Math.round(summary.totalWatchTime)}h`}
        />
        <StatTile
          label="CTR"
          testId="analytics-ctr-stat"
          value={`${summary.averageCtr.toFixed(1)}%`}
        />
        <StatTile
          label="Uploads/month"
          testId="analytics-uploads-month-stat"
          value={String(summary.uploadedThisMonth)}
        />
        <StatTile
          label="Uploads/week"
          testId="analytics-uploads-week-stat"
          value={summary.uploadsPerWeek.toFixed(1)}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-line bg-[#f8faf7] p-4">
          <h3 className="text-sm font-semibold text-ink-950">Upload Frequency</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <MetricBlock
              label="Last 30 days"
              value={String(summary.uploadedLast30Days)}
            />
            <MetricBlock
              label="Weekly pace"
              value={`${summary.uploadsPerWeek.toFixed(1)}/wk`}
            />
            <MetricBlock
              label="Latest"
              value={summary.latestUploadAt ? formatShortDate(summary.latestUploadAt) : "-"}
            />
          </div>
        </div>

        <div className="rounded-lg border border-line bg-[#f8faf7] p-4">
          <h3 className="text-sm font-semibold text-ink-950">Category Performance</h3>
          <div className="mt-3 space-y-3">
            {categoryPerformance.map((item) => (
              <div key={item.category}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="font-medium text-ink-700">{item.category}</span>
                  <span className="text-ink-500">{formatCompact(item.views)}</span>
                </div>
                <div className="h-2 rounded-full bg-[#dfe8e2]">
                  <div
                    className="h-full rounded-full bg-pitch-600"
                    style={{
                      width: `${Math.max(8, Math.min(100, item.views / 450))}%`
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-line bg-[#f8faf7] p-4">
          <h3 className="text-sm font-semibold text-ink-950">Published Videos</h3>
          <div className="mt-3 space-y-2">
            {published.map((idea) => (
              <div
                key={idea.id}
                className="grid gap-2 rounded-md border border-line bg-white p-3 sm:grid-cols-[minmax(0,1fr)_78px_80px_70px]"
              >
                <p className="min-w-0 text-sm font-semibold text-ink-950">
                  {idea.title}
                </p>
                <p className="text-sm text-ink-500">
                  {idea.publishedAt ? formatShortDate(idea.publishedAt) : "-"}
                </p>
                <p className="text-sm text-ink-500">{formatCompact(idea.metrics.views)}</p>
                <p className="text-sm text-pitch-700">{idea.metrics.ctr.toFixed(1)}%</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Panel>
  );
}

function SelectedIdeaPanel({
  idea,
  onIdeaChange,
  onMetricsSave,
  onPublishingChange,
  onStatusChange
}: {
  idea: VideoIdea;
  onIdeaChange: (
    updater: (idea: VideoIdea) => VideoIdea,
    statusNote?: string
  ) => void;
  onMetricsSave: (metrics: VideoMetrics) => void;
  onPublishingChange: (details: {
    publishedUrl?: string;
    publishedAt?: string;
  }) => void;
  onStatusChange: (status: ProductionStatus) => void;
}) {
  return (
    <aside
      className="h-fit rounded-lg border border-line bg-white/92 p-4 shadow-panel backdrop-blur xl:sticky xl:top-5"
      data-testid="selected-idea-panel"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase text-pitch-700">{idea.category}</p>
          <h2 className="mt-1 text-lg font-semibold leading-6 text-ink-950">
            {idea.title}
          </h2>
        </div>
        <span className={cn("shrink-0 rounded-md border px-2 py-1 text-xs font-semibold", statusTone[idea.status])}>
          {idea.status}
        </span>
      </div>

      <div className="mt-4 grid gap-3">
        <FieldLabel label="Stage">
          <select
            data-testid="selected-stage-select"
            className="h-10 w-full rounded-md border border-line bg-white px-3 text-sm"
            value={idea.status}
            onChange={(event) => onStatusChange(event.target.value as ProductionStatus)}
          >
            {PRODUCTION_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </FieldLabel>

        <FieldLabel label="Category">
          <select
            className="h-10 w-full rounded-md border border-line bg-white px-3 text-sm"
            value={idea.category}
            onChange={(event) =>
              onIdeaChange((current) => ({
                ...current,
                category: event.target.value as IdeaCategory
              }))
            }
          >
            {IDEA_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </FieldLabel>

        <FieldLabel label="Priority">
          <select
            className="h-10 w-full rounded-md border border-line bg-white px-3 text-sm"
            value={idea.priority}
            onChange={(event) =>
              onIdeaChange((current) => ({
                ...current,
                priority: event.target.value as Priority
              }))
            }
          >
            {PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {priority}
              </option>
            ))}
          </select>
        </FieldLabel>

        <FieldLabel label="Duration">
          <input
            className="h-10 w-full rounded-md border border-line bg-white px-3 text-sm"
            max={MAX_VIDEO_DURATION_MINUTES}
            min={MIN_VIDEO_DURATION_MINUTES}
            step={0.5}
            type="number"
            value={idea.targetDurationMinutes}
            onChange={(event) =>
              onIdeaChange((current) => ({
                ...current,
                targetDurationMinutes: clampVideoDuration(Number(event.target.value))
              }))
            }
          />
        </FieldLabel>

        <TextAreaField
          label="Premise"
          value={idea.premise}
          onChange={(value) =>
            onIdeaChange((current) => ({
              ...current,
              premise: value
            }))
          }
        />

        <TextAreaField
          label="Angle"
          value={idea.angle}
          onChange={(value) =>
            onIdeaChange((current) => ({
              ...current,
              angle: value
            }))
          }
        />

        <TextAreaField
          label="Research Notes"
          value={idea.researchNotes ?? ""}
          onChange={(value) =>
            onIdeaChange(
              (current) => ({
                ...current,
                researchNotes: value,
                status: elevateStatus(current.status, "Research")
              }),
              "Research notes updated"
            )
          }
        />

        <TextAreaField
          label="Sources"
          placeholder="One source, URL, report, or reference per line"
          value={(idea.researchSources ?? []).join("\n")}
          onChange={(value) =>
            onIdeaChange(
              (current) => ({
                ...current,
                researchSources: parseSourceLines(value),
                status: elevateStatus(current.status, "Research")
              }),
              "Research sources updated"
            )
          }
        />
      </div>

      <AnalyticsInput
        key={idea.id}
        metrics={idea.metrics}
        onSave={onMetricsSave}
      />

      <PublishingInput
        key={`${idea.id}-publishing`}
        publishedAt={idea.publishedAt}
        publishedUrl={idea.publishedUrl}
        onSave={onPublishingChange}
      />

      <ProductionHistory events={idea.productionEvents ?? []} />

      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-4">
        <MetricBlock label="Titles" value={String(idea.titleOptions.length)} />
        <MetricBlock label="Thumbs" value={String(idea.thumbnailConcepts.length)} />
        <MetricBlock label="Views" value={formatCompact(idea.metrics.views)} />
      </div>
    </aside>
  );
}

function PublishingInput({
  onSave,
  publishedAt,
  publishedUrl
}: {
  onSave: (details: { publishedUrl?: string; publishedAt?: string }) => void;
  publishedAt?: string;
  publishedUrl?: string;
}) {
  const [urlDraft, setUrlDraft] = useState(publishedUrl ?? "");
  const [dateDraft, setDateDraft] = useState(formatDateInput(publishedAt));

  return (
    <div className="mt-4 border-t border-line pt-4" data-testid="publishing-input">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink-950">Publishing Details</h3>
        <button
          data-testid="publishing-save-button"
          className="flex h-8 items-center justify-center gap-2 rounded-md bg-pitch-700 px-3 text-xs font-semibold text-white hover:bg-pitch-600"
          type="button"
          onClick={() =>
            onSave({
              publishedUrl: urlDraft.trim() || undefined,
              publishedAt: dateInputToIso(dateDraft)
            })
          }
        >
          <Save className="h-3.5 w-3.5" aria-hidden="true" />
          Save
        </button>
      </div>
      <div className="mt-3 grid gap-2">
        <FieldLabel label="Published URL">
          <input
            data-testid="published-url-input"
            className="h-10 w-full rounded-md border border-line bg-white px-3 text-sm"
            placeholder="https://youtube.com/watch?v=..."
            type="url"
            value={urlDraft}
            onChange={(event) => setUrlDraft(event.target.value)}
          />
        </FieldLabel>
        <FieldLabel label="Published Date">
          <input
            data-testid="published-date-input"
            className="h-10 w-full rounded-md border border-line bg-white px-3 text-sm"
            type="date"
            value={dateDraft}
            onChange={(event) => setDateDraft(event.target.value)}
          />
        </FieldLabel>
      </div>
    </div>
  );
}

function ProductionHistory({ events }: { events: ProductionEvent[] }) {
  const latestEvents = events.slice(0, 5);

  return (
    <div className="mt-4 border-t border-line pt-4" data-testid="analytics-input">
      <h3 className="text-sm font-semibold text-ink-950">Production History</h3>
      {latestEvents.length > 0 ? (
        <div className="mt-3 space-y-2">
          {latestEvents.map((event) => (
            <div
              key={event.id}
              className="rounded-md border border-line bg-[#f8faf7] px-3 py-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink-950">
                  {event.fromStatus ? `${event.fromStatus} -> ` : ""}
                  {event.toStatus}
                </span>
                <span className="shrink-0 text-[11px] text-ink-500">
                  {formatShortDate(event.createdAt)}
                </span>
              </div>
              <p className="mt-1 text-xs leading-5 text-ink-500">{event.note}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-2 rounded-md border border-dashed border-line bg-[#f8faf7] px-3 py-2 text-xs leading-5 text-ink-500">
          Stage changes will appear here.
        </p>
      )}
    </div>
  );
}

function AnalyticsInput({
  metrics,
  onSave
}: {
  metrics: VideoMetrics;
  onSave: (metrics: VideoMetrics) => void;
}) {
  const [metricsDraft, setMetricsDraft] = useState(metrics);

  return (
    <div className="mt-4 border-t border-line pt-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink-950">Analytics Input</h3>
        <button
          data-testid="analytics-save-button"
          className="flex h-8 items-center justify-center gap-2 rounded-md bg-pitch-700 px-3 text-xs font-semibold text-white hover:bg-pitch-600"
          type="button"
          onClick={() => onSave(sanitizeMetrics(metricsDraft))}
        >
          <Save className="h-3.5 w-3.5" aria-hidden="true" />
          Save
        </button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <MetricInput
          label="Views"
          min={0}
          step={1}
          testId="metric-views-input"
          value={metricsDraft.views}
          onChange={(value) =>
            setMetricsDraft((current) => ({ ...current, views: value }))
          }
        />
        <MetricInput
          label="Watch hours"
          min={0}
          step={0.25}
          testId="metric-watch-hours-input"
          value={metricsDraft.watchTimeHours}
          onChange={(value) =>
            setMetricsDraft((current) => ({
              ...current,
              watchTimeHours: value
            }))
          }
        />
        <MetricInput
          label="CTR %"
          min={0}
          step={0.1}
          testId="metric-ctr-input"
          value={metricsDraft.ctr}
          onChange={(value) =>
            setMetricsDraft((current) => ({ ...current, ctr: value }))
          }
        />
        <MetricInput
          label="Avg view sec"
          min={0}
          step={1}
          testId="metric-average-view-duration-input"
          value={metricsDraft.averageViewDurationSeconds}
          onChange={(value) =>
            setMetricsDraft((current) => ({
              ...current,
              averageViewDurationSeconds: value
            }))
          }
        />
      </div>
    </div>
  );
}

function MetricInput({
  label,
  min,
  onChange,
  step,
  testId,
  value
}: {
  label: string;
  min: number;
  onChange: (value: number) => void;
  step: number;
  testId?: string;
  value: number;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold text-ink-500">
        {label}
      </span>
      <input
        data-testid={testId}
        className="h-9 w-full rounded-md border border-line bg-white px-2 text-sm text-ink-950"
        min={min}
        step={step}
        type="number"
        value={Number.isFinite(value) ? value : 0}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

function IdeaRow({
  idea,
  selected,
  onSelect,
  onStatusChange
}: {
  idea: VideoIdea;
  selected: boolean;
  onSelect: () => void;
  onStatusChange: (status: ProductionStatus) => void;
}) {
  return (
    <button
      data-testid="idea-row"
      data-category={idea.category}
      data-status={idea.status}
      className={cn(
        "grid w-full gap-3 border-b border-line px-3 py-3 text-left transition last:border-b-0 md:grid-cols-[minmax(260px,1fr)_150px_140px_100px]",
        selected ? "bg-pitch-100" : "bg-white hover:bg-[#f8faf7]"
      )}
      type="button"
      onClick={onSelect}
    >
      <span className="min-w-0">
        <span className="block text-sm font-semibold leading-5 text-ink-950">
          {idea.title}
        </span>
        <span className="mt-1 block text-xs leading-5 text-ink-500">
          {idea.premise}
        </span>
      </span>
      <span className="text-sm text-ink-700">{idea.category}</span>
      <span onClick={(event) => event.stopPropagation()}>
        <select
          className={cn(
            "h-9 w-full rounded-md border px-2 text-xs font-semibold",
            statusTone[idea.status]
          )}
          value={idea.status}
          onChange={(event) => onStatusChange(event.target.value as ProductionStatus)}
        >
          {PRODUCTION_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </span>
      <span className={cn("text-sm font-semibold", priorityTone[idea.priority])}>
        {idea.priority}
      </span>
    </button>
  );
}

function Panel({
  children,
  className
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("min-w-0 rounded-lg border border-line bg-white/92 p-4 shadow-panel backdrop-blur", className)}>
      {children}
    </section>
  );
}

function PanelHeader({
  icon: Icon,
  title,
  value
}: {
  icon: LucideIcon;
  title: string;
  value?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-md bg-ink-950 text-white">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <h2 className="min-w-0 text-lg font-semibold text-ink-950">{title}</h2>
      </div>
      {value ? <span className="text-sm font-medium text-ink-500">{value}</span> : null}
    </div>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-white/10 bg-white/8 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 text-sm text-[#b7c7c0]">{label}</p>
        <Icon className="h-4 w-4 text-signal-500" aria-hidden="true" />
      </div>
      <p className="mt-2 text-2xl font-semibold text-white">{value}</p>
    </div>
  );
}

function MetricBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-line bg-white px-2 py-2">
      <p className="text-[11px] font-medium text-ink-500">{label}</p>
      <p className="mt-1 text-sm font-semibold text-ink-950">{value}</p>
    </div>
  );
}

function StatTile({
  label,
  testId,
  value
}: {
  label: string;
  testId?: string;
  value: string;
}) {
  return (
    <div
      className="rounded-lg border border-line bg-[#f8faf7] p-4"
      data-testid={testId}
    >
      <p className="text-sm text-ink-500">{label}</p>
      <p className="mt-2 text-3xl font-semibold text-ink-950">{value}</p>
    </div>
  );
}

function ScriptSection({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-ink-950">{title}</h3>
      <p className="mt-2 rounded-md border border-line bg-[#f8faf7] px-3 py-2 text-sm leading-6 text-ink-700">
        {body}
      </p>
    </div>
  );
}

function EmptyState({
  body,
  icon: Icon,
  title
}: {
  body: string;
  icon: LucideIcon;
  title: string;
}) {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center rounded-lg border border-dashed border-line bg-[#f8faf7] p-6 text-center">
      <Icon className="h-8 w-8 text-ink-500" aria-hidden="true" />
      <h3 className="mt-3 text-sm font-semibold text-ink-950">{title}</h3>
      <p className="mt-1 max-w-sm text-sm leading-6 text-ink-500">{body}</p>
    </div>
  );
}

function SelectBox({
  ariaLabel,
  children,
  icon: Icon,
  onChange,
  testId,
  value
}: {
  ariaLabel: string;
  children: React.ReactNode;
  icon: LucideIcon;
  onChange: (value: string) => void;
  testId?: string;
  value: string;
}) {
  return (
    <label className="relative block">
      <span className="sr-only">{ariaLabel}</span>
      <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
      <select
        aria-label={ariaLabel}
        data-testid={testId}
        className="h-10 w-full rounded-md border border-line bg-white pl-9 pr-3 text-sm text-ink-950"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {children}
      </select>
    </label>
  );
}

function FieldLabel({
  children,
  label
}: {
  children: React.ReactNode;
  label: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-ink-500">{label}</span>
      {children}
    </label>
  );
}

function TextField({
  label,
  onChange,
  placeholder,
  value
}: {
  label: string;
  onChange: (value: string) => void;
  placeholder?: string;
  value: string;
}) {
  return (
    <FieldLabel label={label}>
      <input
        className="h-10 w-full rounded-md border border-line bg-white px-3 text-sm"
        placeholder={placeholder}
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </FieldLabel>
  );
}

function TextAreaField({
  label,
  onChange,
  placeholder,
  value
}: {
  label: string;
  onChange: (value: string) => void;
  placeholder?: string;
  value: string;
}) {
  return (
    <FieldLabel label={label}>
      <textarea
        className="min-h-24 w-full resize-y rounded-md border border-line bg-white px-3 py-2 text-sm leading-6"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </FieldLabel>
  );
}

function formatCompact(value: number) {
  return new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1
  }).format(value);
}

function formatShortDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric"
  }).format(new Date(value));
}

function formatDateInput(value?: string) {
  if (!value) {
    return "";
  }

  return value.slice(0, 10);
}

function dateInputToIso(value: string) {
  if (!value) {
    return undefined;
  }

  return `${value}T12:00:00.000Z`;
}

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === "string") {
    return error;
  }

  return "Something went wrong while working with local data.";
}
