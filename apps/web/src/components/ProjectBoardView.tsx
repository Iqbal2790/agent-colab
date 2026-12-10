import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react';
import {
  Calendar,
  Check,
  ChevronRight,
  Edit3,
  FileText,
  Kanban,
  Lock,
  MessageSquare,
  MoreVertical,
  Plus,
  RefreshCw,
  Save,
  Shield,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  CodingAccessMode,
  ConnectedAgent,
  HandoffNote,
  ProjectContext,
  ProjectSummary,
  TaskItem,
} from '../api';
import { pillColorFor } from './ShellLayout';

type WorkspaceTab = 'board' | 'context' | 'handoffs';
type KanbanColumnId = 'todo' | 'in_progress' | 'handoff' | 'done';

interface ProjectBoardViewProps {
  isLoading: boolean;
  project: ProjectSummary | undefined;
  projectDetail: ProjectContext | null;
  projectTasks: TaskItem[];
  projectNotes: HandoffNote[];
  connectedAgents: ConnectedAgent[];
  onOpenNewProject: () => void;
  onRefresh: () => void;
  // Task creation & status
  newTaskTitle: string;
  onChangeNewTaskTitle: (v: string) => void;
  onCreateTask: (e: FormEvent, targetStatus?: TaskItem['status']) => void;
  onTaskStatus: (task: TaskItem, status: TaskItem['status']) => void;
  // Context editor
  contextDraft: string;
  onChangeContextDraft: (v: string) => void;
  repoPathDraft: string;
  onChangeRepoPathDraft: (v: string) => void;
  codingAccessDraft: CodingAccessMode;
  onChangeCodingAccessDraft: (v: CodingAccessMode) => void;
  onSaveProject: () => void;
  // Handoff notes
  newNoteAgent: string;
  onChangeNewNoteAgent: (v: string) => void;
  newNoteTitle: string;
  onChangeNewNoteTitle: (v: string) => void;
  newNoteSummary: string;
  onChangeNewNoteSummary: (v: string) => void;
  newNoteNext: string;
  onChangeNewNoteNext: (v: string) => void;
  onCreateNote: (e: FormEvent) => void;
  requestedTab?: { tab: WorkspaceTab; key: number };
}

const STATUS_OPTIONS: ReadonlyArray<{ value: TaskItem['status']; label: string }> = [
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'handoff', label: 'In Review' },
  { value: 'blocked', label: 'Blocked (In Progress)' },
  { value: 'done', label: 'Done' },
];

const BOARD_COLUMNS: ReadonlyArray<{
  id: KanbanColumnId;
  title: string;
  matches: (status: TaskItem['status']) => boolean;
}> = [
  { id: 'todo', title: 'To Do', matches: (status) => status === 'todo' },
  {
    id: 'in_progress',
    title: 'In Progress',
    matches: (status) => status === 'in_progress' || status === 'blocked',
  },
  { id: 'handoff', title: 'In Review', matches: (status) => status === 'handoff' },
  { id: 'done', title: 'Done', matches: (status) => status === 'done' },
];

function priorityStyle(priority: TaskItem['priority']): { bg: string; label: string } {
  if (priority === 'high') {
    return { bg: 'bg-[#3b3638] text-[#f09b9b]', label: 'High' };
  }
  if (priority === 'low') {
    return { bg: 'bg-[#383e37] text-[#a5d99e]', label: 'Low' };
  }
  return { bg: 'bg-[#3a3d35] text-[#e5d88a]', label: 'Medium' };
}

function formatShortDate(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
}

function formatLastUpdate(iso?: string): string {
  if (!iso) return 'No updates recorded';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function agentInitials(name: string): string {
  const clean = name.replace(/[^a-zA-Z0-9]/g, ' ').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase() || 'AG';
}

function cleanExcerpt(text: string): string {
  return text
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function ProjectBoardView({
  isLoading,
  project,
  projectDetail,
  projectTasks,
  projectNotes,
  connectedAgents,
  onOpenNewProject,
  onRefresh,
  newTaskTitle,
  onChangeNewTaskTitle,
  onCreateTask,
  onTaskStatus,
  contextDraft,
  onChangeContextDraft,
  repoPathDraft,
  onChangeRepoPathDraft,
  codingAccessDraft,
  onChangeCodingAccessDraft,
  onSaveProject,
  newNoteAgent,
  onChangeNewNoteAgent,
  newNoteTitle,
  onChangeNewNoteTitle,
  newNoteSummary,
  onChangeNewNoteSummary,
  newNoteNext,
  onChangeNewNoteNext,
  onCreateNote,
  requestedTab,
}: ProjectBoardViewProps) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('board');
  const [addingInCol, setAddingInCol] = useState<KanbanColumnId | null>(null);
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [openMenuTaskId, setOpenMenuTaskId] = useState<string | null>(null);
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<KanbanColumnId | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuTaskId(null);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpenMenuTaskId(null);
        setAddingInCol(null);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (requestedTab) {
      setActiveTab(requestedTab.tab);
    }
  }, [requestedTab?.key, requestedTab?.tab]);

  useEffect(() => {
    setPriorityFilter('all');
    setAddingInCol(null);
    setOpenMenuTaskId(null);
    setExpandedTaskId(null);
  }, [project?.slug]);

  const columns = useMemo(
    () =>
      BOARD_COLUMNS.map((col) => {
        const columnTasks = projectTasks.filter((t) => col.matches(t.status));
        const tasks =
          priorityFilter === 'all'
            ? columnTasks
            : columnTasks.filter((t) => t.priority === priorityFilter);
        return {
          id: col.id,
          title: col.title,
          tasks,
          unfilteredCount: columnTasks.length,
        };
      }),
    [projectTasks, priorityFilter]
  );

  function handleDragStart(e: DragEvent<HTMLElement>, task: TaskItem) {
    setDraggedTaskId(task.id);
    e.dataTransfer.setData('text/plain', task.id);
    e.dataTransfer.effectAllowed = 'move';
  }

  function handleDragEnd() {
    setDraggedTaskId(null);
    setDragOverCol(null);
  }

  function handleDrop(e: DragEvent<HTMLElement>, targetCol: KanbanColumnId) {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId;
    setDraggedTaskId(null);
    setDragOverCol(null);
    if (!taskId) return;
    const task = projectTasks.find((t) => t.id === taskId);
    if (!task) return;
    const currentCol: KanbanColumnId =
      task.status === 'blocked' ? 'in_progress' : (task.status as KanbanColumnId);
    if (currentCol !== targetCol) {
      onTaskStatus(task, targetCol);
    }
  }

  if (isLoading && !project) {
    return (
      <div role="status" aria-live="polite" className="space-y-5">
        <div className="flex items-center justify-between">
          <div className="h-4 w-44 rounded bg-[#1a1c1e]" />
          <div className="h-4 w-36 rounded bg-[#1a1c1e]" />
        </div>
        <div className="space-y-2">
          <div className="h-7 w-64 rounded bg-[#26282c]" />
          <p className="text-xs text-[#a1a7b0]">Loading vault projects and tasks...</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {[0, 1, 2, 3].map((col) => (
            <div key={col} className="space-y-3">
              <div className="h-10 rounded-[10px] bevel-col-header" />
              <div className="h-36 rounded-[14px] bevel-card" />
              <div className="h-28 rounded-[14px] bevel-card" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center rounded-[14px] bevel-card p-8 text-center">
        <h1 className="text-lg font-semibold text-[#f2f4f7]">No project selected</h1>
        <p className="mt-1.5 max-w-md text-xs text-[#a1a7b0]">
          Create a project in your Agent Colab Vault to track tasks, context, technical decisions,
          and multi-agent handoffs.
        </p>
        <button
          type="button"
          onClick={onOpenNewProject}
          className="mt-4 inline-flex items-center gap-2 rounded-[10px] bevel-btn-primary px-4 py-2.5 text-xs font-medium saas-transition"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Create First Project</span>
        </button>
      </div>
    );
  }

  const visibleAgents = connectedAgents.slice(0, 4);
  const extraAgents = Math.max(0, connectedAgents.length - visibleAgents.length);

  function renderTaskCard(t: TaskItem, column: KanbanColumnId) {
    const prio = priorityStyle(t.priority);
    const isBlocked = t.status === 'blocked';
    const isExpanded = expandedTaskId === t.id;
    const isMenuOpen = openMenuTaskId === t.id;
    const isDragging = draggedTaskId === t.id;
    const excerpt = t.body ? cleanExcerpt(t.body) : '';
    const showProgress = column === 'in_progress' || column === 'handoff';
    const progressPct = column === 'handoff' ? 80 : isBlocked ? 35 : 50;

    return (
      <article
        key={t.id}
        draggable
        onDragStart={(e) => handleDragStart(e, t)}
        onDragEnd={handleDragEnd}
        className={`relative rounded-[14px] bevel-card p-4 space-y-3 saas-transition ${
          isDragging ? 'opacity-50 scale-[0.99]' : 'cursor-grab active:cursor-grabbing'
        }`}
      >
        {/* Top Row: Priority + Raised Date Chip + Minimal ⋮ Menu */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span
              className={`rounded-[6px] bevel-chip px-2 py-0.5 text-[11px] font-medium ${prio.bg}`}
            >
              {prio.label}
            </span>
            <span className="inline-flex items-center gap-1 rounded-[6px] bevel-date-chip px-2 py-0.5 text-[11px]">
              <Calendar className="h-3 w-3 opacity-80" aria-hidden="true" />
              <span>{formatShortDate(t.updatedAt || t.createdAt)}</span>
            </span>
            {isBlocked && (
              <span className="rounded-[6px] bevel-chip bg-[#3b3638] px-2 py-0.5 text-[11px] font-medium text-[#f09b9b]">
                Blocked
              </span>
            )}
          </div>

          <div className="relative shrink-0" ref={isMenuOpen ? menuRef : undefined}>
            <button
              type="button"
              onClick={() => setOpenMenuTaskId(isMenuOpen ? null : t.id)}
              aria-label={`Task actions for ${t.title}`}
              aria-expanded={isMenuOpen}
              className="flex h-7 w-7 items-center justify-center rounded-[7px] text-[#7d838c] hover:bg-[#32353a] hover:text-[#f2f4f7] saas-transition"
            >
              <MoreVertical className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            {isMenuOpen && (
              <div
                role="menu"
                aria-label="Move task to status"
                className="absolute right-0 top-8 z-30 w-48 rounded-[10px] bevel-card p-1.5 shadow-2xl"
              >
                <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#7d838c]">
                  Move to
                </p>
                {STATUS_OPTIONS.map((opt) => {
                  const isCurrent = t.status === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenuTaskId(null);
                        if (!isCurrent) onTaskStatus(t, opt.value);
                      }}
                      className={`flex w-full items-center justify-between rounded-[7px] px-2 py-1.5 text-left text-xs saas-transition ${
                        isCurrent
                          ? 'bg-[#2e3032] font-medium text-[#f2f4f7]'
                          : 'text-[#a1a7b0] hover:bg-[#2e3032] hover:text-[#f2f4f7]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {isCurrent && <Check className="h-3 w-3 text-[#a9ff9d]" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Title & Clean Excerpt */}
        <button
          type="button"
          onClick={() => setExpandedTaskId(isExpanded ? null : t.id)}
          className="block w-full text-left"
        >
          <h3 className="text-[14px] font-semibold leading-snug text-[#f2f4f7] break-words">
            {t.title}
          </h3>
          {excerpt && (
            <p
              className={`mt-1.5 text-xs leading-relaxed text-[#a1a7b0] break-words ${
                isExpanded ? '' : 'line-clamp-2'
              }`}
            >
              {excerpt}
            </p>
          )}
        </button>

        {/* Progress Bar (Active In Progress / In Review cards only, like reference) */}
        {showProgress && (
          <div className="flex items-center gap-2.5">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bevel-well">
              <div
                className={`h-full rounded-full ${
                  column === 'handoff' ? 'bg-[#ffee9b]' : 'bg-[#a9ff9d]'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="font-mono text-[11px] text-[#a1a7b0]">{progressPct}%</span>
          </div>
        )}

        {/* Footer: Claimed Agent / Created By left, Compact Meta right */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#2e3136]/70">
          {t.claimedBy ? (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#f2f4f7] min-w-0">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#b9e1cf] text-[9px] font-bold text-[#111315]">
                {agentInitials(t.claimedBy)}
              </span>
              <span className="truncate">{t.claimedBy}</span>
            </span>
          ) : t.createdBy ? (
            <span className="inline-flex items-center gap-1.5 text-[11px] text-[#a1a7b0] min-w-0">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#32353a] text-[9px] font-semibold text-[#f2f4f7]">
                {agentInitials(t.createdBy)}
              </span>
              <span className="truncate">{t.createdBy}</span>
            </span>
          ) : (
            <span className="text-[11px] text-[#7d838c]">Unassigned</span>
          )}

          {column === 'done' ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#a5d99e]">
              <Check className="h-3 w-3" aria-hidden="true" />
              <span>Done</span>
            </span>
          ) : (
            <span className="font-mono text-[10px] text-[#7d838c] shrink-0">
              #{t.id.slice(-4)}
            </span>
          )}
        </div>
      </article>
    );
  }

  return (
    <div className="flex flex-col space-y-5">
      {/* TOP METADATA BAR: Breadcrumb + Last Update */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 text-[#7d838c]">
          <span>Projects</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="font-medium text-[#f2f4f7]">{project.name}</span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-[#7d838c]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#a9ff9d]" aria-hidden="true" />
          <span>Last update on {formatLastUpdate(projectDetail?.updatedAt || project.updatedAt)}</span>
        </div>
      </div>

      {/* WORKSPACE HEADER */}
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-semibold tracking-tight text-[#f2f4f7]">
            {project.name}
          </h1>
          <button
            type="button"
            onClick={() => setActiveTab('context')}
            title="Edit project context & settings"
            aria-label="Edit project context and settings"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#7d838c] hover:bg-[#1a1c1e] hover:text-[#f2f4f7] saas-transition"
          >
            <Edit3 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Sub-row: Connected Agents + Permission Status Pill + Right Toolbar Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {connectedAgents.length > 0 ? (
              <div className="flex items-center -space-x-2">
                {visibleAgents.map((agent, idx) => (
                  <span
                    key={agent.id}
                    title={`${agent.clientName}${agent.persona ? ` · ${agent.persona}` : ''} (${agent.via})`}
                    className={`flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#111315] text-[10px] font-bold ${pillColorFor(idx)}`}
                  >
                    {agentInitials(agent.clientName)}
                  </span>
                ))}
                {extraAgents > 0 && (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#111315] bg-[#26282c] text-[10px] font-semibold text-[#f2f4f7]">
                    +{extraAgents}
                  </span>
                )}
              </div>
            ) : (
              <span className="text-xs text-[#7d838c]">No connected agents yet</span>
            )}

            <div className="h-4 w-px bg-[#25282c]" aria-hidden="true" />

            <button
              type="button"
              onClick={() => setActiveTab('context')}
              title="Configure workspace coding permission in Context"
              className="rounded-[8px] bevel-btn-dark px-2.5 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 text-[#f2f4f7] saas-transition"
            >
              <Lock className="h-3.5 w-3.5 text-[#7d838c]" aria-hidden="true" />
              <span>
                Permission:{' '}
                {codingAccessDraft === 'full'
                  ? 'Full Access'
                  : codingAccessDraft === 'read-only'
                    ? 'Read-Only'
                    : 'Context Only'}
              </span>
              <Edit3 className="h-3 w-3 opacity-70" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="Project workspace views"
              className="inline-flex items-center rounded-[10px] bevel-well p-1 gap-0.5"
            >
              {(
                [
                  ['board', 'Board', Kanban],
                  ['context', 'Context', FileText],
                  ['handoffs', `Handoffs (${projectNotes.length})`, MessageSquare],
                ] as const
              ).map(([tabId, label, Icon]) => {
                const active = activeTab === tabId;
                return (
                  <button
                    key={tabId}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tabId)}
                    className={`inline-flex items-center gap-1.5 rounded-[7px] px-2.5 py-1.5 text-xs font-medium saas-transition ${
                      active
                        ? 'bevel-pill-active text-[#f2f4f7]'
                        : 'border border-transparent text-[#a1a7b0] hover:text-[#f2f4f7]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {activeTab === 'board' && (
              <>
                <div className="inline-flex items-center gap-1.5 rounded-[9px] bevel-btn-dark px-2.5 py-1.5">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#a1a7b0]" aria-hidden="true" />
                  <select
                    aria-label="Filter tasks by priority"
                    value={priorityFilter}
                    onChange={(e) =>
                      setPriorityFilter(e.target.value as 'all' | 'high' | 'medium' | 'low')
                    }
                    className="bg-transparent text-xs font-medium text-[#f2f4f7] focus:outline-none"
                  >
                    <option value="all" className="bg-[#1a1c1e]">All Priority</option>
                    <option value="high" className="bg-[#1a1c1e]">High</option>
                    <option value="medium" className="bg-[#1a1c1e]">Medium</option>
                    <option value="low" className="bg-[#1a1c1e]">Low</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => setAddingInCol('todo')}
                  className="inline-flex items-center gap-1.5 rounded-[9px] bevel-btn-dark px-3 py-1.5 text-xs font-medium text-[#f2f4f7] saas-transition"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Task</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onRefresh}
              title="Refresh project"
              aria-label="Refresh project"
              className="flex h-8 w-8 items-center justify-center rounded-[9px] bevel-btn-dark text-[#a1a7b0] hover:text-[#f2f4f7] saas-transition"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: 4-COLUMN KANBAN BOARD */}
      {activeTab === 'board' && (
        <div className="overflow-x-auto pb-2 -mx-1 px-1">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 items-start min-w-0">
            {columns.map((col) => {
              const isDropTarget = dragOverCol === col.id;
              return (
                <section
                  key={col.id}
                  aria-label={`${col.title} tasks`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverCol !== col.id) setDragOverCol(col.id);
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                      setDragOverCol(null);
                    }
                  }}
                  onDrop={(e) => handleDrop(e, col.id)}
                  className={`flex min-w-0 flex-col space-y-3 rounded-[14px] transition-colors ${
                    isDropTarget ? 'bg-[#191b1d]/80 ring-1 ring-[#ffee98]/50 p-1.5 -m-1.5' : ''
                  }`}
                >
                  {/* Column Header */}
                  <div className="sticky top-0 z-10 flex items-center justify-between rounded-[10px] bevel-col-header px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <h2 className="text-[13px] font-semibold text-[#f2f4f7]">{col.title}</h2>
                      <span className="rounded-full bg-[#26282c] px-2 py-0.5 font-mono text-[11px] text-[#a1a7b0]">
                        {col.tasks.length}
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => setAddingInCol(addingInCol === col.id ? null : col.id)}
                        title={`Add task to ${col.title}`}
                        aria-label={`Add task to ${col.title}`}
                        className="flex h-7 w-7 items-center justify-center rounded-md text-[#a1a7b0] hover:bg-[#26282c] hover:text-[#f2f4f7] saas-transition"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      {col.id === 'handoff' && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('handoffs')}
                          title="Open handoff notes"
                          aria-label="Open handoff notes"
                          className="flex h-7 w-7 items-center justify-center rounded-md text-[#a1a7b0] hover:bg-[#26282c] hover:text-[#f2f4f7] saas-transition"
                        >
                          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Inline Task Creation Form (top of whichever column was triggered) */}
                  {addingInCol === col.id && (
                    <form
                      onSubmit={(e) => {
                        onCreateTask(e, col.id);
                        setAddingInCol(null);
                      }}
                      className="rounded-[14px] bevel-card p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor={`new-task-input-${col.id}`}
                          className="text-xs font-semibold text-[#f2f4f7]"
                        >
                          New Task in {col.title}
                        </label>
                        <button
                          type="button"
                          onClick={() => setAddingInCol(null)}
                          className="text-[11px] text-[#7d838c] hover:text-[#f2f4f7]"
                        >
                          Cancel
                        </button>
                      </div>
                      <input
                        id={`new-task-input-${col.id}`}
                        type="text"
                        required
                        autoFocus
                        value={newTaskTitle}
                        onChange={(e) => onChangeNewTaskTitle(e.target.value)}
                        placeholder={`Add task to ${col.title}...`}
                        className="w-full rounded-[9px] bevel-well px-3 py-2 text-xs text-[#f2f4f7] placeholder:text-[#7d838c] focus:border-[#3c4047] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="flex w-full items-center justify-center gap-1.5 rounded-[9px] bevel-btn-primary py-2 text-xs font-medium saas-transition"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add Task</span>
                      </button>
                    </form>
                  )}

                  {/* Sculpted New Task Empty Card — appears ONLY when the column truly has 0 tasks */}
                  {col.unfilteredCount === 0 && addingInCol !== col.id && (
                    <div className="rounded-[14px] bevel-card p-4 space-y-4">
                      <div
                        aria-hidden="true"
                        className="relative flex h-40 items-center justify-center overflow-hidden rounded-[11px] border border-[#2c2f34] bg-[#1b1d20] p-4"
                      >
                        <div className="relative grid w-full max-w-[210px] grid-cols-12 gap-2 rounded-[12px] border border-[#34383e] bg-[#222529] p-2.5 shadow-[0_12px_28px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.08)]">
                          <div className="col-span-4 space-y-2">
                            <div className="h-7 rounded-[6px] border border-[#34383e] bg-[#2b2e33]" />
                            <div className="-rotate-6 rounded-[6px] border border-[#454950] bg-gradient-to-b from-[#3a3e44] to-[#2d3036] p-1.5 shadow-[0_8px_16px_rgba(0,0,0,0.55)] space-y-1">
                              <div className="h-1.5 w-3/4 rounded-full bg-[#6d727a]" />
                              <div className="h-1.5 w-1/2 rounded-full bg-[#52565e]" />
                            </div>
                          </div>
                          <div className="col-span-5 flex flex-col justify-end rounded-[7px] border border-[#3a3e45] bg-gradient-to-b from-[#2f3339] to-[#26292e] p-2 space-y-1.5">
                            <div className="h-1.5 w-2/3 rounded-full bg-[#6d727a]" />
                            <div className="h-1.5 w-full rounded-full bg-[#4a4e56]" />
                            <div className="h-1.5 w-4/5 rounded-full bg-[#3e4249]" />
                          </div>
                          <div className="col-span-3 flex flex-col justify-between gap-2">
                            <div className="h-10 rounded-[6px] border border-[#34383e] bg-[#2a2d32]" />
                            <div className="flex h-6 items-center justify-center rounded-[6px] bevel-btn-primary text-xs font-semibold">
                              +
                            </div>
                          </div>
                        </div>
                      </div>
                      <div>
                        <h3 className="text-[14px] font-semibold text-[#f2f4f7]">New Task</h3>
                        <p className="mt-1 text-xs leading-relaxed text-[#a1a7b0]">
                          No tasks in {col.title} yet. Create one directly here or drag a card into
                          this column.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAddingInCol(col.id)}
                        className="flex w-full items-center justify-center gap-2 rounded-[10px] bevel-btn-primary py-2.5 text-xs font-medium saas-transition"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add New Task</span>
                      </button>
                    </div>
                  )}

                  {/* Filtered-empty notice — tasks exist in column, hidden by priorityFilter */}
                  {col.tasks.length === 0 && col.unfilteredCount > 0 && (
                    <div className="rounded-[14px] border border-dashed border-[#2e3136] bg-[#191b1d] p-4 text-center space-y-2.5">
                      <p className="text-xs text-[#a1a7b0]">
                        No {priorityFilter} priority tasks in {col.title}.
                      </p>
                      <button
                        type="button"
                        onClick={() => setPriorityFilter('all')}
                        className="inline-flex items-center justify-center rounded-[8px] bevel-btn-dark px-3 py-1.5 text-xs font-medium text-[#f2f4f7] saas-transition"
                      >
                        Clear Priority Filter
                      </button>
                    </div>
                  )}

                  {/* Task Cards */}
                  {col.tasks.map((t) => renderTaskCard(t, col.id))}
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: PROJECT CONTEXT & DECISIONS */}
      {activeTab === 'context' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 rounded-[14px] bevel-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#f2f4f7]">
                Project Context (context.md)
              </h2>
              <button
                type="button"
                onClick={onSaveProject}
                className="inline-flex items-center gap-1.5 rounded-[9px] bevel-btn-primary px-3.5 py-1.5 text-xs font-medium saas-transition"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save Context</span>
              </button>
            </div>

            <textarea
              aria-label="Project context markdown"
              value={contextDraft}
              onChange={(e) => onChangeContextDraft(e.target.value)}
              rows={14}
              placeholder="Architecture, tech stack, deployment URLs, current sprint focus..."
              className="w-full rounded-[10px] bevel-well p-3.5 font-mono text-xs leading-relaxed text-[#f2f4f7] placeholder:text-[#7d838c] focus:border-[#3c4047] focus:outline-none"
            />
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-[14px] bevel-card p-5 space-y-3.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#f2f4f7]">
                <Shield className="h-4 w-4 text-[#a1a7b0]" aria-hidden="true" />
                <span>Workspace &amp; Access</span>
              </div>

              <div>
                <label htmlFor="repo-path-input" className="block text-xs text-[#a1a7b0] mb-1">
                  Repository Path
                </label>
                <input
                  id="repo-path-input"
                  type="text"
                  value={repoPathDraft}
                  onChange={(e) => onChangeRepoPathDraft(e.target.value)}
                  placeholder="/data/repos/my-project"
                  className="w-full rounded-[9px] bevel-well px-3 py-2 font-mono text-xs text-[#f2f4f7] placeholder:text-[#7d838c] focus:border-[#3c4047] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="coding-access-select" className="block text-xs text-[#a1a7b0] mb-1">
                  AI Coding Permission
                </label>
                <select
                  id="coding-access-select"
                  value={codingAccessDraft}
                  onChange={(e) => onChangeCodingAccessDraft(e.target.value as CodingAccessMode)}
                  className="w-full rounded-[9px] bevel-well px-3 py-2 text-xs text-[#f2f4f7] focus:border-[#3c4047] focus:outline-none"
                >
                  <option value="disabled" className="bg-[#1a1c1e]">
                    Disabled (Context &amp; notes only)
                  </option>
                  <option value="read-only" className="bg-[#1a1c1e]">
                    Read-Only (Read/search &amp; git diff)
                  </option>
                  <option value="full" className="bg-[#1a1c1e]">
                    Full Access (Read/write &amp; commands)
                  </option>
                </select>
              </div>
            </div>

            <div className="rounded-[14px] bevel-card p-5 space-y-2.5">
              <h3 className="text-sm font-semibold text-[#f2f4f7]">Decisions Log</h3>
              <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-[10px] bevel-well p-3 font-mono text-[11px] leading-relaxed text-[#a1a7b0]">
                {projectDetail?.decisions || 'No technical decisions recorded yet.'}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: HANDOFF NOTES */}
      {activeTab === 'handoffs' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 rounded-[14px] bevel-card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#f2f4f7]">Post Handoff Note</h2>
            <form onSubmit={onCreateNote} className="space-y-3">
              <div>
                <label htmlFor="handoff-agent" className="block text-xs text-[#a1a7b0] mb-1">
                  Author Agent
                </label>
                <input
                  id="handoff-agent"
                  type="text"
                  value={newNoteAgent}
                  onChange={(e) => onChangeNewNoteAgent(e.target.value)}
                  placeholder="antigravity"
                  className="w-full rounded-[9px] bevel-well px-3 py-2 text-xs text-[#f2f4f7]"
                />
              </div>
              <div>
                <label htmlFor="handoff-title" className="block text-xs text-[#a1a7b0] mb-1">
                  Title
                </label>
                <input
                  id="handoff-title"
                  type="text"
                  required
                  value={newNoteTitle}
                  onChange={(e) => onChangeNewNoteTitle(e.target.value)}
                  placeholder="Completed milestone or fix"
                  className="w-full rounded-[9px] bevel-well px-3 py-2 text-xs text-[#f2f4f7]"
                />
              </div>
              <div>
                <label htmlFor="handoff-summary" className="block text-xs text-[#a1a7b0] mb-1">
                  Summary
                </label>
                <textarea
                  id="handoff-summary"
                  rows={3}
                  required
                  value={newNoteSummary}
                  onChange={(e) => onChangeNewNoteSummary(e.target.value)}
                  placeholder="What changed and verification results..."
                  className="w-full rounded-[9px] bevel-well p-3 text-xs text-[#f2f4f7]"
                />
              </div>
              <div>
                <label htmlFor="handoff-next" className="block text-xs text-[#a1a7b0] mb-1">
                  Next Steps (one per line)
                </label>
                <textarea
                  id="handoff-next"
                  rows={2}
                  value={newNoteNext}
                  onChange={(e) => onChangeNewNoteNext(e.target.value)}
                  placeholder="Optional concrete next steps..."
                  className="w-full rounded-[9px] bevel-well p-3 text-xs text-[#f2f4f7]"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-[10px] bevel-btn-primary py-2.5 text-xs font-medium saas-transition"
              >
                Save Handoff Note
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-3">
            {projectNotes.length === 0 ? (
              <div className="rounded-[14px] border border-dashed border-[#2e3136] bg-[#191b1d] p-6 text-center text-xs text-[#7d838c]">
                No handoff notes yet for {project.name}.
              </div>
            ) : (
              projectNotes.map((n) => (
                <article key={n.id} className="rounded-[14px] bevel-card p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#f2f4f7]">{n.title}</h3>
                    <span className="rounded-[6px] bevel-date-chip px-2 py-0.5 font-mono text-[11px]">
                      {n.authorAgent}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#a1a7b0]">{n.summary}</p>
                  {n.nextSteps.length > 0 && (
                    <ul className="list-disc pl-4 text-xs text-[#a1a7b0] space-y-1">
                      {n.nextSteps.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  )}
                  <p className="text-[11px] text-[#7d838c]">{formatLastUpdate(n.createdAt)}</p>
                </article>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
