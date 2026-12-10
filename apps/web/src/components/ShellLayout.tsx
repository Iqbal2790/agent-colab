import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Cpu,
  FolderKanban,
  Globe,
  KeyRound,
  Layers,
  LayoutGrid,
  Menu,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Sun,
  Tag,
  User,
  X,
} from 'lucide-react';
import type { ProjectSummary, TaskItem, TunnelStatus } from '../api';

export type ShellViewId =
  | 'dashboard'
  | 'agents'
  | 'collab'
  | 'sync'
  | 'credentials'
  | 'bridge'
  | 'search'
  | 'profile';

const PASTEL_PILLS = [
  'bg-[#ffee98] text-[#111315]',
  'bg-[#fcc699] text-[#111315]',
  'bg-[#e0b8de] text-[#111315]',
  'bg-[#b9e1cf] text-[#111315]',
  'bg-[#e7999a] text-[#111315]',
  'bg-[#c7b9e5] text-[#111315]',
] as const;

export function pillColorFor(index: number): string {
  return PASTEL_PILLS[index % PASTEL_PILLS.length];
}

interface ShellLayoutProps {
  view: ShellViewId;
  onSelectView: (next: ShellViewId) => void;
  isLoading?: boolean;
  projects: ProjectSummary[];
  allTasks: TaskItem[];
  selectedSlug: string;
  onSelectProject: (slug: string) => void;
  onOpenNewProject: () => void;
  onQuickSearch: (query: string) => void;
  onRefresh: () => void;
  tunnel: TunnelStatus;
  connectedAgentsCount: number;
  skillsCount: number;
  credentialsCount: number;
  statusMsg: string;
  errorMsg: string;
  onDismissBanner: () => void;
  children: ReactNode;
}

export function ShellLayout({
  view,
  onSelectView,
  isLoading = false,
  projects,
  allTasks,
  selectedSlug,
  onSelectProject,
  onOpenNewProject,
  onQuickSearch,
  onRefresh,
  tunnel,
  connectedAgentsCount,
  skillsCount,
  credentialsCount,
  statusMsg,
  errorMsg,
  onDismissBanner,
  children,
}: ShellLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarQuery, setSidebarQuery] = useState('');
  const [recentOpen, setRecentOpen] = useState(true);
  const [categoriesOpen, setCategoriesOpen] = useState(true);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window === 'undefined') return 'dark';
    return localStorage.getItem('agent-colab-theme') === 'light' ? 'light' : 'dark';
  });

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [view, selectedSlug]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.setAttribute('data-theme', 'light');
    } else {
      root.removeAttribute('data-theme');
    }
    try {
      localStorage.setItem('agent-colab-theme', theme);
    } catch {
      // ignore storage restrictions
    }
  }, [theme]);

  function toggleTheme() {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const input = document.getElementById('sidebar-project-search');
        if (input instanceof HTMLInputElement) {
          input.focus();
        }
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const taskCountBySlug = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of allTasks) {
      map.set(t.projectSlug, (map.get(t.projectSlug) ?? 0) + 1);
    }
    return map;
  }, [allTasks]);

  const tagCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of projects) {
      for (const tag of p.tags ?? []) {
        const clean = tag.trim();
        if (!clean) continue;
        map.set(clean, (map.get(clean) ?? 0) + 1);
      }
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = sidebarQuery.trim().toLowerCase();
    return projects.filter((p) => {
      if (selectedTag && !(p.tags ?? []).includes(selectedTag)) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        (p.tags ?? []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [projects, selectedTag, sidebarQuery]);

  const primaryRailItems: ReadonlyArray<{
    id: ShellViewId;
    label: string;
    icon: typeof LayoutGrid;
    badge?: string;
  }> = [
    { id: 'collab', label: 'Projects Board', icon: FolderKanban },
    { id: 'dashboard', label: 'Vault Overview', icon: LayoutGrid },
    { id: 'agents', label: `Connected Agents (${connectedAgentsCount})`, icon: Cpu },
    { id: 'sync', label: `Skills & Connector (${skillsCount})`, icon: Layers },
    { id: 'credentials', label: `Credentials Vault (${credentialsCount})`, icon: KeyRound },
    { id: 'bridge', label: tunnel.active ? 'Web Bridge (Live)' : 'Web Bridge (Private)', icon: Globe },
    { id: 'search', label: 'Vault Search (FTS5)', icon: Search },
  ];

  const mobileNavItems: ReadonlyArray<{
    id: ShellViewId;
    label: string;
    icon: typeof LayoutGrid;
  }> = [
    ...primaryRailItems,
    { id: 'profile', label: 'User Profile & Global Rules', icon: User },
  ];

  function handlePickProject(slug: string) {
    onSelectProject(slug);
    if (view !== 'collab' && view !== 'dashboard') {
      onSelectView('collab');
    }
    setMobileMenuOpen(false);
  }

  function renderSidebarContent() {
    return (
      <div className="flex h-full flex-col justify-between bg-[#191b1d] px-3.5 py-4 text-[#f2f4f7]">
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Sidebar Header */}
          <div className="flex items-center justify-between px-1 pb-3.5">
            <span className="text-[16px] font-semibold tracking-tight text-[#f2f4f7]">
              Projects
            </span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden flex h-9 w-9 items-center justify-center rounded-lg text-[#a1a7b0] hover:bg-[#26282c] hover:text-[#f2f4f7] saas-transition"
              aria-label="Close sidebar"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Compact Search Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (sidebarQuery.trim()) {
                onQuickSearch(sidebarQuery.trim());
                setMobileMenuOpen(false);
              }
            }}
            className="relative"
          >
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7d838c]"
              aria-hidden="true"
            />
            <input
              id="sidebar-project-search"
              type="text"
              value={sidebarQuery}
              onChange={(e) => setSidebarQuery(e.target.value)}
              placeholder="Search..."
              aria-label="Search projects or vault"
              className="w-full rounded-[9px] bevel-well py-2 pl-8 pr-11 text-xs text-[#f2f4f7] placeholder:text-[#7d838c] focus:border-[#3c4047] focus:outline-none"
            />
            {sidebarQuery ? (
              <button
                type="button"
                onClick={(e) => {
                  setSidebarQuery('');
                  const input = e.currentTarget.parentElement?.querySelector('input');
                  if (input instanceof HTMLInputElement) {
                    input.focus();
                  }
                }}
                aria-label="Clear project search"
                title="Clear project search"
                className="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-[6px] bevel-btn-dark text-[#a1a7b0] hover:text-[#f2f4f7] saas-transition"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded-[5px] bevel-kbd px-1.5 py-0.5 font-mono text-[10px] text-[#a1a7b0]">
                ⌘K
              </kbd>
            )}
          </form>

          {/* Active Category Filter Bar */}
          {selectedTag !== null && (
            <div className="mt-2.5 flex items-center justify-between gap-2 rounded-[9px] bevel-well px-2.5 py-1.5 text-xs">
              <span className="truncate font-medium text-[#f2f4f7]">
                <span className="mr-1 text-[#7d838c]">#</span>
                {selectedTag}
              </span>
              <button
                type="button"
                onClick={() => setSelectedTag(null)}
                aria-label="Clear category filter"
                className="inline-flex shrink-0 items-center gap-1 rounded-[6px] bevel-btn-dark px-2 py-0.5 text-[11px] font-medium text-[#f2f4f7] saas-transition"
              >
                <X className="h-3 w-3" aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>
          )}

          {/* Scrollable Lists */}
          <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-0.5">
            {/* Mobile-only View Switcher inside drawer */}
            <div className="lg:hidden border-b border-[#25282c] pb-3 space-y-1">
              <p className="px-1.5 text-[11px] font-medium text-[#7d838c]">Workspace</p>
              {mobileNavItems.map(({ id, label, icon: Icon }) => {
                const active = view === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      onSelectView(id);
                      setMobileMenuOpen(false);
                    }}
                    aria-current={active ? 'page' : undefined}
                    className={`flex w-full items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-xs font-medium saas-transition ${
                      active
                        ? 'bevel-pill-active text-[#f2f4f7]'
                        : 'border border-transparent text-[#a1a7b0] hover:bg-[#232526] hover:text-[#f2f4f7]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Recent Projects */}
            <div>
              <button
                type="button"
                onClick={() => setRecentOpen((v) => !v)}
                aria-expanded={recentOpen}
                className="flex w-full items-center justify-between px-1.5 py-1 text-xs font-medium text-[#7d838c] hover:text-[#f2f4f7] saas-transition"
              >
                <span className="flex items-center gap-1.5">
                  <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Recent</span>
                </span>
                {recentOpen ? (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>

              {recentOpen && (
                <div className="mt-1.5 space-y-0.5 border-l border-[#25282c] ml-2.5 pl-2">
                  {filteredProjects.length === 0 ? (
                    <p className="px-2 py-2 text-xs text-[#7d838c]">
                      {isLoading && projects.length === 0
                        ? 'Loading projects...'
                        : 'No matching projects.'}
                    </p>
                  ) : (
                    filteredProjects.map((p, idx) => {
                      const active = p.slug === selectedSlug && (view === 'collab' || view === 'dashboard');
                      const count = taskCountBySlug.get(p.slug) ?? 0;
                      return (
                        <button
                          key={p.slug}
                          type="button"
                          onClick={() => handlePickProject(p.slug)}
                          className={`flex w-full items-center justify-between gap-2 rounded-[9px] px-2.5 py-2 text-left text-[13px] saas-transition ${
                            active
                              ? 'bevel-pill-active font-medium text-[#f2f4f7]'
                              : 'border border-transparent text-[#a1a7b0] hover:bg-[#232526] hover:text-[#f2f4f7]'
                          }`}
                        >
                          <span className="truncate">
                            <span className="mr-1.5 text-[#7d838c]">#</span>
                            {p.name}
                          </span>
                          {count > 0 && (
                            <span
                              className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none ${pillColorFor(idx)}`}
                            >
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* All Projects Overview Shortcut */}
            <button
              type="button"
              onClick={() => {
                setSelectedTag(null);
                onSelectView('dashboard');
                setMobileMenuOpen(false);
              }}
              className={`flex w-full items-center gap-2 rounded-[9px] px-2.5 py-1.5 text-xs font-medium saas-transition ${
                view === 'dashboard' && !selectedTag
                  ? 'bevel-pill-active text-[#f2f4f7]'
                  : 'border border-transparent text-[#a1a7b0] hover:bg-[#232526] hover:text-[#f2f4f7]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5 text-[#7d838c]" aria-hidden="true" />
              <span>All Projects ({projects.length})</span>
            </button>

            {/* Categories (Derived from real project tags) */}
            {tagCounts.length > 0 && (
              <div>
                <button
                  type="button"
                  onClick={() => setCategoriesOpen((v) => !v)}
                  aria-expanded={categoriesOpen}
                  className="flex w-full items-center justify-between px-1.5 py-1 text-xs font-medium text-[#7d838c] hover:text-[#f2f4f7] saas-transition"
                >
                  <span className="flex items-center gap-1.5">
                    <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Categories</span>
                  </span>
                  {categoriesOpen ? (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>

                {categoriesOpen && (
                  <div className="mt-1.5 space-y-0.5 border-l border-[#25282c] ml-2.5 pl-2">
                    {tagCounts.map(([tag, count], idx) => {
                      const active = selectedTag === tag;
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setSelectedTag(active ? null : tag)}
                          className={`flex w-full items-center justify-between gap-2 rounded-[9px] px-2.5 py-1.5 text-left text-xs saas-transition ${
                            active
                              ? 'bevel-pill-active font-medium text-[#f2f4f7]'
                              : 'border border-transparent text-[#a1a7b0] hover:bg-[#232526] hover:text-[#f2f4f7]'
                          }`}
                        >
                          <span className="truncate">
                            <span className="mr-1.5 text-[#7d838c]">#</span>
                            {tag}
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none ${pillColorFor(idx + 3)}`}
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Bottom CTA: + New Project */}
        <div className="mt-3 pt-3 border-t border-[#25282c]">
          <button
            type="button"
            onClick={() => {
              onOpenNewProject();
              setMobileMenuOpen(false);
            }}
            className="flex w-full items-center justify-center gap-2 rounded-[10px] bevel-btn-dark py-2.5 text-xs font-medium text-[#f2f4f7] saas-transition"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Project</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen lg:h-screen w-full flex-col lg:flex-row bg-[#111315] text-[#f2f4f7] lg:overflow-hidden">
      {/* MOBILE TOP BAR (<1024px) */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b border-[#25282c] bg-[#191b1d] px-3 py-2.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#232526] text-[#f2f4f7] hover:bg-[#2e3032] saas-transition"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <span className="text-sm font-semibold tracking-tight text-[#f2f4f7]">
            Agent Colab
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={theme === 'light'}
            className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#232526] text-[#a1a7b0] hover:text-[#f2f4f7] saas-transition"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onRefresh}
            className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#232526] text-[#a1a7b0] hover:text-[#f2f4f7] saas-transition"
            aria-label="Refresh vault"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onOpenNewProject}
            className="flex h-11 items-center gap-1.5 rounded-lg bg-[#26282c] border border-[#2e3136] px-3 text-xs font-medium text-[#f2f4f7]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New</span>
          </button>
        </div>
      </header>

      {/* MOBILE DRAWER */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/65"
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[280px] max-w-[85vw] h-full border-r border-[#25282c] shadow-2xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* PANE 1: FAR-LEFT ICON RAIL (Desktop) */}
      <nav
        aria-label="Primary navigation"
        className="hidden lg:flex w-[58px] shrink-0 flex-col items-center justify-between border-r border-[#25282c] bg-[#232526] py-3.5 select-none"
      >
        <div className="flex flex-col items-center gap-3">
          {/* Brand Mark */}
          <button
            type="button"
            onClick={() => onSelectView('collab')}
            title="Agent Colab"
            aria-label="Agent Colab Home"
            className="mb-1 flex h-9 w-9 items-center justify-center rounded-[10px] bevel-btn-dark text-[#f2f4f7] saas-transition"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 3L4 20H8.5L10.2 16H13.8L15.5 20H20L12 3ZM11.2 12.5L12 10.2L12.8 12.5H11.2Z"
                fill="currentColor"
              />
            </svg>
          </button>

          {/* Primary View Icons */}
          <div className="flex flex-col items-center gap-1.5">
            {primaryRailItems.slice(0, 4).map(({ id, label, icon: Icon }) => {
              const active = view === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectView(id)}
                  title={label}
                  aria-label={label}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex h-9 w-9 items-center justify-center rounded-[10px] saas-transition ${
                    active
                      ? 'bevel-rail-active text-[#f2f4f7]'
                      : 'border border-transparent text-[#7d838c] hover:bg-[#2c2f32] hover:text-[#f2f4f7]'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <div className="my-1 h-px w-6 bg-[#2e3136]" aria-hidden="true" />

          {/* Secondary Utility Icons */}
          <div className="flex flex-col items-center gap-1.5">
            {primaryRailItems.slice(4).map(({ id, label, icon: Icon }) => {
              const active = view === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectView(id)}
                  title={label}
                  aria-label={label}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex h-9 w-9 items-center justify-center rounded-[10px] saas-transition ${
                    active
                      ? 'bevel-rail-active text-[#f2f4f7]'
                      : 'border border-transparent text-[#7d838c] hover:bg-[#2c2f32] hover:text-[#f2f4f7]'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  {id === 'bridge' && tunnel.active && (
                    <span
                      aria-hidden="true"
                      className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#a9ff9d]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Rail Actions */}
        <div className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={onRefresh}
            title="Refresh vault"
            aria-label="Refresh vault"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#7d838c] hover:bg-[#2a2d30] hover:text-[#f2f4f7] saas-transition"
          >
            <RefreshCw className="h-[17px] w-[17px]" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onSelectView('profile')}
            title="User Profile & Global Rules"
            aria-label="User Profile & Global Rules"
            aria-current={view === 'profile' ? 'page' : undefined}
            className={`mt-1 flex h-8 w-8 items-center justify-center rounded-full saas-transition ${
              view === 'profile'
                ? 'bevel-rail-active text-[#f2f4f7]'
                : 'bevel-btn-dark text-[#a1a7b0] hover:text-[#f2f4f7]'
            }`}
          >
            <User className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={theme === 'light'}
            className="mt-1 flex h-8 w-8 items-center justify-center rounded-full bevel-btn-dark text-[#f2f4f7] saas-transition"
          >
            {theme === 'dark' ? (
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </nav>

      {/* PANE 2: CONTEXTUAL SECONDARY SIDEBAR (Desktop) */}
      <aside className="hidden lg:block w-[248px] shrink-0 border-r border-[#25282c] bg-[#191b1d] overflow-hidden">
        {renderSidebarContent()}
      </aside>

      {/* PANE 3: MAIN WORKSPACE CANVAS */}
      <main
        ref={mainRef}
        className="flex-1 min-w-0 overflow-y-auto bg-[#111315] px-4 py-4 sm:px-7 sm:py-5"
      >
        {(statusMsg || errorMsg) && (
          <div
            role="status"
            className={`mb-4 flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
              errorMsg
                ? 'border-[#5a3538] bg-[#3b3638] text-[#f09b9b]'
                : 'border-[#3b4e3c] bg-[#2a332b] text-[#a9ff9d]'
            }`}
          >
            <span>{errorMsg || statusMsg}</span>
            <button
              type="button"
              onClick={onDismissBanner}
              aria-label="Dismiss notification"
              className="ml-4 opacity-80 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
