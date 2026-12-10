import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Check,
  Copy,
  Cpu,
  Download,
  Eye,
  FolderGit2,
  Globe,
  Home,
  KeyRound,
  Layers,
  Lock,
  Menu,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Upload,
  User,
  X,
} from 'lucide-react';
import {
  api,
  type AuditEntry,
  type CodingAccessMode,
  type ConnectedAgent,
  type CredentialMeta,
  type HandoffNote,
  type PersonaProfile,
  type ProjectContext,
  type ProjectSummary,
  type SearchResult,
  type SkillItem,
  type SkillSyncResult,
  type TaskItem,
  type TunnelStatus,
} from './api';
import { ShellLayout } from './components/ShellLayout';
import { ProjectBoardView } from './components/ProjectBoardView';

type ViewId = 'dashboard' | 'agents' | 'collab' | 'sync' | 'credentials' | 'bridge' | 'search' | 'profile';

function renderHighlightedSnippet(snippet: string) {
  return snippet.split(/(\[[^[\]]+\])/g).map((part, idx) => {
    if (part.startsWith('[') && part.endsWith(']') && part.length > 2) {
      return (
        <mark key={idx} className="fts-mark">
          {part.slice(1, -1)}
        </mark>
      );
    }
    return part;
  });
}

export default function App() {
  const [view, setView] = useState<ViewId>('collab');
  const [boardTabRequest, setBoardTabRequest] = useState<
    { tab: 'board' | 'context' | 'handoffs'; key: number } | undefined
  >(undefined);
  const [newProjectModal, setNewProjectModal] = useState(false);
  const [connectorUrl, setConnectorUrl] = useState(() =>
    typeof window !== 'undefined' ? `${window.location.origin}/mcp` : 'http://127.0.0.1:4242/mcp'
  );
  const [connectorIdentity, setConnectorIdentity] = useState('');
  const [connectorPersona, setConnectorPersona] = useState('');
  const [connectorTags, setConnectorTags] = useState('');
  const [snippetFormat, setSnippetFormat] = useState<'json' | 'yaml'>('json');
  const [skillsSyncDir, setSkillsSyncDir] = useState('');

  const [vaultPath, setVaultPath] = useState('');
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [selectedSlug, setSelectedSlug] = useState('');
  const [projectDetail, setProjectDetail] = useState<ProjectContext | null>(null);
  const [allTasks, setAllTasks] = useState<TaskItem[]>([]);
  const [allNotes, setAllNotes] = useState<HandoffNote[]>([]);
  const [projectTasks, setProjectTasks] = useState<TaskItem[]>([]);
  const [projectNotes, setProjectNotes] = useState<HandoffNote[]>([]);
  const [profileText, setProfileText] = useState('');
  const [rulesText, setRulesText] = useState('');
  const [personas, setPersonas] = useState<PersonaProfile[]>([]);
  const [newPersonaName, setNewPersonaName] = useState('');
  const [newPersonaContent, setNewPersonaContent] = useState('');
  const [skills, setSkills] = useState<SkillItem[]>([]);
  const [connectedAgents, setConnectedAgents] = useState<ConnectedAgent[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [credentials, setCredentials] = useState<CredentialMeta[]>([]);
  const [credName, setCredName] = useState('');
  const [credService, setCredService] = useState('');
  const [credEnvVar, setCredEnvVar] = useState('');
  const [credValue, setCredValue] = useState('');
  const [credTags, setCredTags] = useState('');
  const [credNotes, setCredNotes] = useState('');
  const [revealedSecrets, setRevealedSecrets] = useState<Record<string, string>>({});
  const [tunnel, setTunnel] = useState<TunnelStatus>({ active: false, provider: 'cloudflared' });
  const [isLoading, setIsLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);

  // Forms
  const [newProjSlug, setNewProjSlug] = useState('');
  const [newProjName, setNewProjName] = useState('');
  const [newProjTags, setNewProjTags] = useState('');
  const [newProjRepoPath, setNewProjRepoPath] = useState('');
  const [newProjCodingAccess, setNewProjCodingAccess] = useState<CodingAccessMode>('disabled');
  const [newProjDesc, setNewProjDesc] = useState('');
  const [projContentDraft, setProjContentDraft] = useState('');
  const [projTagsDraft, setProjTagsDraft] = useState('');
  const [projRepoDraft, setProjRepoDraft] = useState('');
  const [projAccessDraft, setProjAccessDraft] = useState<CodingAccessMode>('disabled');

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newNoteAgent, setNewNoteAgent] = useState('antigravity');
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteSummary, setNewNoteSummary] = useState('');
  const [newNoteNext, setNewNoteNext] = useState('');

  // Sync & Bridge
  const [syncPreview, setSyncPreview] = useState<SkillSyncResult | null>(null);
  const [tunnelTtl, setTunnelTtl] = useState(30);
  const [tunnelScope, setTunnelScope] = useState<'read-only' | 'read-write'>('read-only');
  const [tunnelBusy, setTunnelBusy] = useState(false);
  const [exportTarget, setExportTarget] = useState<'claude' | 'gemini'>('claude');
  const [exportMarkdown, setExportMarkdown] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  function flash(msg: string) {
    setErrorMsg('');
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 4000);
  }

  function fail(err: unknown) {
    setErrorMsg(err instanceof Error ? err.message : String(err));
  }

  async function loadAll() {
    try {
      const [h, prof, projList, tasksRes, notesRes, sk, agentsRes, auditRes, credsRes, tun] =
        await Promise.all([
          api.health(),
          api.getProfile(),
          api.listProjects(),
          api.listTasks(),
          api.listNotes(),
          api.listSkills(),
          api.listConnectedAgents(),
          api.getAuditLogs(60),
          api.listCredentials(),
          api.getTunnel(),
        ]);
      setVaultPath(h.vaultPath);
      setProfileText(prof.profile.content);
      setRulesText(prof.rules.content);
      setPersonas(prof.personas ?? []);
      setProjects(projList.projects);
      setAllTasks(tasksRes.tasks);
      setAllNotes(notesRes.notes);
      setSkills(sk.skills);
      setConnectedAgents(agentsRes.agents);
      setAuditLogs(auditRes.logs);
      setCredentials(credsRes.credentials);
      setTunnel(tun);

      if (projList.projects.length > 0 && !selectedSlug) {
        setSelectedSlug(projList.projects[0].slug);
      }
    } catch (err) {
      fail(err);
    } finally {
      setIsLoading(false);
    }
  }

  async function loadProject(slug: string) {
    if (!slug) {
      setProjectDetail(null);
      setProjectTasks([]);
      setProjectNotes([]);
      return;
    }
    try {
      const detail = await api.getProject(slug);
      setProjectDetail(detail.project);
      setProjContentDraft(detail.project.content);
      setProjTagsDraft((detail.project.tags ?? []).join(', '));
      setProjRepoDraft(detail.project.repoPath ?? '');
      setProjAccessDraft(detail.project.codingAccess ?? 'disabled');
      setProjectTasks(detail.tasks);
      setProjectNotes(detail.notes);
    } catch (err) {
      fail(err);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  useEffect(() => {
    void loadProject(selectedSlug);
  }, [selectedSlug]);

  useEffect(() => {
    if (!newProjectModal) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setNewProjectModal(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [newProjectModal]);

  useEffect(() => {
    if (view === 'bridge') {
      void api
        .exportContext(exportTarget, selectedSlug || undefined)
        .then((res) => setExportMarkdown(res.markdown))
        .catch(fail);
    }
  }, [view, exportTarget, selectedSlug]);

  async function handleSearch(q: string) {
    setSearchQuery(q);
    if (!q.trim()) {
      setSearchResults([]);
      return;
    }
    try {
      const res = await api.search(q);
      setSearchResults(res.results);
    } catch (err) {
      fail(err);
    }
  }

  async function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    if (!newProjSlug.trim()) return;
    try {
      const parsedTags = newProjTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await api.upsertProject(newProjSlug.trim(), {
        name: newProjName.trim() || newProjSlug.trim(),
        status: 'active',
        tags: parsedTags,
        repoPath: newProjRepoPath.trim() || undefined,
        codingAccess: newProjCodingAccess,
        content:
          newProjDesc.trim() ||
          '# Overview\n\nDescribe architecture, goals, and current status so any agent can pick up immediately.',
      });
      setNewProjSlug('');
      setNewProjName('');
      setNewProjTags('');
      setNewProjRepoPath('');
      setNewProjCodingAccess('disabled');
      setNewProjDesc('');
      setNewProjectModal(false);
      await loadAll();
      setSelectedSlug(res.project.slug);
      flash(`Project "${res.project.name}" added to Vault.`);
    } catch (err) {
      fail(err);
    }
  }

  async function handleSaveProject() {
    if (!projectDetail) return;
    try {
      const parsedTags = projTagsDraft
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      await api.upsertProject(projectDetail.slug, {
        name: projectDetail.name,
        status: projectDetail.status,
        tags: parsedTags,
        repoPath: projRepoDraft.trim(),
        codingAccess: projAccessDraft,
        content: projContentDraft,
      });
      await Promise.all([loadAll(), loadProject(projectDetail.slug)]);
      flash('Project context & workspace permissions saved.');
    } catch (err) {
      fail(err);
    }
  }

  async function handleSavePersona(e: React.FormEvent) {
    e.preventDefault();
    if (!newPersonaName.trim() || !newPersonaContent.trim()) return;
    try {
      await api.upsertPersona(newPersonaName.trim(), newPersonaContent.trim());
      setNewPersonaName('');
      setNewPersonaContent('');
      await loadAll();
      flash('Persona profile saved.');
    } catch (err) {
      fail(err);
    }
  }

  async function handleDeletePersona(name: string) {
    try {
      await api.deletePersona(name);
      await loadAll();
      flash(`Persona "${name}" deleted.`);
    } catch (err) {
      fail(err);
    }
  }

  async function handleSaveProfile() {
    try {
      await api.updateProfile({ content: profileText, rules: rulesText });
      flash('User profile & global agent rules saved.');
    } catch (err) {
      fail(err);
    }
  }

  async function handleCreateTask(e: React.FormEvent, targetStatus?: TaskItem['status']) {
    e.preventDefault();
    if (!selectedSlug || !newTaskTitle.trim()) return;
    try {
      const created = await api.createTask({ projectSlug: selectedSlug, title: newTaskTitle.trim() });
      if (targetStatus && targetStatus !== 'todo' && created.task?.id) {
        await api.updateTask(selectedSlug, created.task.id, { status: targetStatus });
      }
      setNewTaskTitle('');
      await Promise.all([loadAll(), loadProject(selectedSlug)]);
      flash('Task created.');
    } catch (err) {
      fail(err);
    }
  }

  async function handleTaskStatus(task: TaskItem, status: TaskItem['status']) {
    try {
      await api.updateTask(task.projectSlug, task.id, { status });
      await Promise.all([loadAll(), loadProject(task.projectSlug)]);
    } catch (err) {
      fail(err);
    }
  }

  async function handleCreateNote(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSlug || !newNoteTitle.trim() || !newNoteSummary.trim()) return;
    try {
      const nextSteps = newNoteNext
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      await api.createNote({
        projectSlug: selectedSlug,
        authorAgent: newNoteAgent.trim() || 'user',
        title: newNoteTitle.trim(),
        summary: newNoteSummary.trim(),
        nextSteps,
      });
      setNewNoteTitle('');
      setNewNoteSummary('');
      setNewNoteNext('');
      await Promise.all([loadAll(), loadProject(selectedSlug)]);
      flash('Handoff note recorded.');
    } catch (err) {
      fail(err);
    }
  }

  async function handleSyncDir(direction: 'import' | 'export', dryRun: boolean) {
    if (!skillsSyncDir.trim()) {
      fail('Enter a local skills directory path first (e.g. ~/.gemini/config/skills).');
      return;
    }
    try {
      const res = await api.syncSkillsDir({ dir: skillsSyncDir.trim(), direction, dryRun });
      setSyncPreview(res);
      if (!dryRun) {
        await loadAll();
        flash(`Skills ${direction} completed (${res.actions.length} item(s)).`);
      } else {
        flash(`Dry-run preview ready (${res.actions.length} skill(s)).`);
      }
    } catch (err) {
      fail(err);
    }
  }

  async function handleRemoveAgent(id: string) {
    try {
      await api.removeConnectedAgent(id);
      await loadAll();
      flash(`Removed "${id}" from connected agents list.`);
    } catch (err) {
      fail(err);
    }
  }

  async function handleSaveCredential(e: React.FormEvent) {
    e.preventDefault();
    if (!credName.trim() || !credValue.trim()) return;
    try {
      const tags = credTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      await api.upsertCredential(credName.trim(), {
        value: credValue.trim(),
        service: credService.trim() || credName.trim(),
        envVar: credEnvVar.trim() || undefined,
        tags,
        notes: credNotes.trim() || undefined,
        allowAgentRead: true,
      });
      setCredName('');
      setCredService('');
      setCredEnvVar('');
      setCredValue('');
      setCredTags('');
      setCredNotes('');
      await loadAll();
      flash('Credential encrypted & saved to Vault.');
    } catch (err) {
      fail(err);
    }
  }

  async function handleToggleCredentialAccess(c: CredentialMeta) {
    try {
      await api.upsertCredential(c.name, { allowAgentRead: !c.allowAgentRead });
      await loadAll();
      flash(
        `Credential "${c.name}" is now ${!c.allowAgentRead ? 'readable by private agents' : 'locked'}.`
      );
    } catch (err) {
      fail(err);
    }
  }

  async function handleRevealCredential(name: string) {
    if (revealedSecrets[name]) {
      setRevealedSecrets((prev) => {
        const copy = { ...prev };
        delete copy[name];
        return copy;
      });
      return;
    }
    try {
      const res = await api.revealCredential(name);
      setRevealedSecrets((prev) => ({ ...prev, [name]: res.credential.value }));
    } catch (err) {
      fail(err);
    }
  }

  async function handleDeleteCredential(name: string) {
    try {
      await api.deleteCredential(name);
      await loadAll();
      flash(`Credential "${name}" deleted.`);
    } catch (err) {
      fail(err);
    }
  }

  async function handleStartTunnel() {
    setTunnelBusy(true);
    setErrorMsg('');
    try {
      const res = await api.startTunnel({
        ttlMinutes: tunnelTtl,
        scope: tunnelScope,
        provider: 'cloudflared',
      });
      setTunnel(res);
      flash(`Tunnel active until ${new Date(res.expiresAt ?? '').toLocaleTimeString()}.`);
    } catch (err) {
      fail(err);
    } finally {
      setTunnelBusy(false);
    }
  }

  async function handleStopTunnel() {
    try {
      const res = await api.stopTunnel();
      setTunnel(res);
      flash('Tunnel closed and ephemeral token revoked.');
    } catch (err) {
      fail(err);
    }
  }

  async function copyText(key: string, text: string) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-9999px';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (!ok) throw new Error('Clipboard copy failed');
      }
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 2000);
    } catch {
      fail('Browser blocked automatic copy; please select and press Ctrl+C.');
    }
  }

  function downloadMarkdown(filename: string, content: string) {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  const activeTasksCount = allTasks.filter((t) => t.status !== 'done').length;

  const universalMcpUrl = (() => {
    const base = connectorUrl.trim() || 'http://127.0.0.1:4242/mcp';
    try {
      const u = new URL(base);
      if (connectorIdentity.trim()) u.searchParams.set('agent', connectorIdentity.trim());
      if (connectorPersona.trim()) u.searchParams.set('persona', connectorPersona.trim());
      if (connectorTags.trim()) u.searchParams.set('tags', connectorTags.trim());
      return u.toString();
    } catch {
      return base;
    }
  })();

  const universalSnippet =
    snippetFormat === 'yaml'
      ? `mcp_servers:\n  agent-colab:\n    url: "${universalMcpUrl}"`
      : JSON.stringify({ mcpServers: { 'agent-colab': { url: universalMcpUrl } } }, null, 2);

  const shareUrl =
    tunnel.active && tunnel.publicUrl && tunnel.token
      ? `${tunnel.publicUrl}/share/${tunnel.token}/context.md?target=${exportTarget}${
          selectedSlug ? `&project=${encodeURIComponent(selectedSlug)}` : ''
        }`
      : '';

  const remoteMcpUrl =
    tunnel.active && tunnel.publicUrl && tunnel.token
      ? `${tunnel.publicUrl}/mcp?token=${tunnel.token}`
      : '';

  function openView(next: ViewId) {
    if (next !== 'collab') {
      setBoardTabRequest(undefined);
    }
    setView(next);
  }

  function openSearchResult(r: SearchResult) {
    if (r.projectSlug) {
      setSelectedSlug(r.projectSlug);
    }
    const resultType: string = r.type;
    if (resultType === 'note') {
      setBoardTabRequest({ tab: 'handoffs', key: Date.now() });
      openView('collab');
    } else if (resultType === 'task' || resultType === 'project') {
      setBoardTabRequest({ tab: 'board', key: Date.now() });
      openView('collab');
    } else if (resultType === 'skill') {
      openView('sync');
    } else if (resultType === 'profile' || resultType === 'rules' || resultType === 'persona') {
      openView('profile');
    } else {
      openView('dashboard');
    }
  }

  const selectedProject = projects.find((p) => p.slug === selectedSlug);

  return (
    <>
      <ShellLayout
        view={view}
        isLoading={isLoading}
        onSelectView={openView}
        projects={projects}
        allTasks={allTasks}
        selectedSlug={selectedSlug}
        onSelectProject={(slug) => setSelectedSlug(slug)}
        onOpenNewProject={() => setNewProjectModal(true)}
        onQuickSearch={(q) => {
          setSearchQuery(q);
          openView('search');
          void handleSearch(q);
        }}
        onRefresh={() => void loadAll()}
        tunnel={tunnel}
        connectedAgentsCount={connectedAgents.length}
        skillsCount={skills.length}
        credentialsCount={credentials.length}
        statusMsg={statusMsg}
        errorMsg={errorMsg}
        onDismissBanner={() => {
          setStatusMsg('');
          setErrorMsg('');
        }}
      >


            {/* ============================================================= */}
            {/* VIEW 1: MAIN DASHBOARD OVERVIEW                               */}
            {/* ============================================================= */}
            {view === 'dashboard' && (
              <div className="space-y-5">
                {/* Hero Header Row */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-1">
                  <div className="min-w-0">
                    <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#f2f4f7]">
                      Agent Colab Hub
                    </h1>
                    <p className="text-xs sm:text-[13px] text-[#8b929c] mt-0.5">
                      Centralized context, handoffs, and skill sync across Antigravity, Hermes,
                      Claude Code, OpenClaw, Cursor & Web AI.
                    </p>
                  </div>
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openView('search')}
                      className="rounded-[9px] bevel-btn-dark text-[#f2f4f7] px-4 py-2.5 text-xs font-medium flex items-center gap-2 shrink-0 whitespace-nowrap saas-transition"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-[#a1a7b0]" />
                      <span>Search Vault</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openView('bridge')}
                      className="rounded-[9px] bevel-btn-dark text-[#f2f4f7] px-4 py-2.5 text-xs font-medium flex items-center gap-2 shrink-0 whitespace-nowrap saas-transition"
                    >
                      <Download className="w-3.5 h-3.5 text-[#a1a7b0]" />
                      <span>Export Pack</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewProjectModal(true)}
                      className="rounded-[9px] bevel-btn-primary px-5 py-2.5 text-xs font-medium flex items-center gap-1.5 shrink-0 whitespace-nowrap saas-transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>New Project</span>
                    </button>
                  </div>
                </div>

                {/* 2-Column Asymmetric Grid matching HeroesIQ rhythm */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                  {/* LEFT COLUMN (5 cols): Active Project Context + Agent Adapter Cards */}
                  <div className="xl:col-span-5 min-w-0 space-y-5">
                    {/* Summary / Context Card */}
                    <div className="bg-[#191b1d] border border-[#25282c] rounded-xl p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                        <div className="min-w-[120px] flex-1">
                          <h2 className="text-[15px] font-bold text-[#f2f4f7]">Project Context</h2>
                          <p className="text-xs text-[#8b929c]">
                            Shared Markdown loaded by every connected agent.
                          </p>
                        </div>
                        <select
                          aria-label="Project Context"
                          value={selectedSlug}
                          onChange={(e) => setSelectedSlug(e.target.value)}
                          className="min-w-[190px] max-w-[260px] truncate rounded-[9px] bevel-btn-dark px-3.5 py-1.5 text-xs font-medium text-[#f2f4f7] focus:outline-none"
                        >
                          {projects.length === 0 && (
                            <option value="" className="bg-[#1a1c1e]">
                              No projects
                            </option>
                          )}
                          {projects.map((p) => (
                            <option key={p.slug} value={p.slug} className="bg-[#1a1c1e]">
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="bevel-card rounded-xl p-4 shadow-sm">
                        {projectDetail ? (
                          <>
                            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#25282c]">
                              <div>
                                <span className="text-[11px] font-medium text-[#7d838c]">
                                  projects/{projectDetail.slug}/context.md
                                </span>
                                <p className="text-sm font-bold text-[#f2f4f7]">
                                  {projectDetail.name}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleSaveProject()}
                                className="rounded-[8px] bevel-btn-primary px-3.5 py-1.5 text-[11px] font-medium saas-transition"
                              >
                                Save
                              </button>
                            </div>
                            <div className="mb-3 space-y-2.5 pb-3 border-b border-[#25282c]">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-[11px] font-semibold text-[#8b929c] mb-1">
                                    Workspace Folder (repoPath)
                                  </label>
                                  <input
                                    type="text"
                                    value={projRepoDraft}
                                    onChange={(e) => setProjRepoDraft(e.target.value)}
                                    placeholder="e.g. /srv/repos/my-app"
                                    className="w-full rounded-[9px] bevel-well px-3 py-2 font-mono text-[11px] text-[#f2f4f7] focus:border-[#3c4047] focus:outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-semibold text-[#8b929c] mb-1">
                                    Tags (for multi-profile scope)
                                  </label>
                                  <input
                                    type="text"
                                    value={projTagsDraft}
                                    onChange={(e) => setProjTagsDraft(e.target.value)}
                                    placeholder="e.g. work, backend"
                                    className="w-full rounded-[9px] bevel-well px-3 py-2 text-[11px] text-[#f2f4f7] focus:border-[#3c4047] focus:outline-none"
                                  />
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold text-[#8b929c]">
                                  AI Coding Permission
                                </span>
                                <div
                                  role="tablist"
                                  aria-label="AI coding permission"
                                  className="inline-flex rounded-[10px] bevel-well p-1 gap-0.5"
                                >
                                  {(
                                    [
                                      ['disabled', 'Disabled'],
                                      ['read-only', 'Read-Only'],
                                      ['full', 'Full Access'],
                                    ] as const
                                  ).map(([mode, label]) => {
                                    const active = projAccessDraft === mode;
                                    return (
                                      <button
                                        key={mode}
                                        type="button"
                                        role="tab"
                                        aria-selected={active}
                                        onClick={() => setProjAccessDraft(mode)}
                                        className={`rounded-[7px] px-2.5 py-1 text-[11px] font-medium saas-transition ${
                                          active
                                            ? 'bevel-pill-active text-[#f2f4f7]'
                                            : 'border border-transparent text-[#7d838c] hover:text-[#f2f4f7]'
                                        }`}
                                      >
                                        {label}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>

                            <textarea
                              value={projContentDraft}
                              onChange={(e) => setProjContentDraft(e.target.value)}
                              rows={6}
                              className="w-full bevel-well rounded-[10px] p-3 font-mono text-xs text-[#f2f4f7] focus:border-[#3c4047] focus:outline-none"
                            />
                          </>
                        ) : (
                          <div className="py-8 text-center">
                            <p className="text-sm font-semibold text-[#d1d5db]">
                              No projects in your Vault yet
                            </p>
                            <p className="text-xs text-[#8b929c] mt-1">
                              Create a project so Antigravity, Hermes, Claude, and Gemini share the
                              same context.
                            </p>
                            <button
                              type="button"
                              onClick={() => setNewProjectModal(true)}
                              className="mt-4 rounded-[9px] bevel-btn-primary px-4 py-2 text-xs font-medium saas-transition"
                            >
                              + Create First Project
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* 2 Universal Connector Mini-Cards */}
                    <div className="grid grid-cols-2 gap-4">
                      <button
                        type="button"
                        onClick={() => openView('sync')}
                        className="bevel-card rounded-[14px] p-4 text-left saas-transition"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#a1a7b0]">
                            Universal MCP
                          </span>
                          <span className="w-2.5 h-2.5 rounded-full bg-[#a9ff9d]" />
                        </div>
                        <p className="mt-3 text-lg font-bold text-[#f2f4f7]">1 Endpoint</p>
                        <p className="text-[11px] text-[#8b929c] mt-0.5">
                          Auto-detects any agent →
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => openView('agents')}
                        className="bevel-card rounded-[14px] p-4 text-left saas-transition"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#a1a7b0]">
                            Connected Agents
                          </span>
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${
                              connectedAgents.length > 0 ? 'bg-[#a9ff9d]' : 'bg-[#7d838c]'
                            }`}
                          />
                        </div>
                        <p className="mt-3 text-lg font-bold text-[#f2f4f7]">
                          {connectedAgents.length} Detected
                        </p>
                        <p className="text-[11px] text-[#8b929c] mt-0.5">
                          View live registry →
                        </p>
                      </button>
                    </div>

                    {/* Bottom Quick Action Pill Banner */}
                    <div className="bg-[#191b1d] border border-[#25282c] rounded-xl p-2">
                      <div className="bevel-card rounded-lg px-4 py-3.5 flex items-center justify-between gap-3">
                        <p className="text-xs font-semibold text-[#d1d5db]">
                          Switching to Claude Chat or Gemini Web? Export a 1-click Context Pack.
                        </p>
                        <button
                          type="button"
                          onClick={() => openView('bridge')}
                          className="shrink-0 w-8 h-8 rounded-[8px] bevel-btn-dark text-[#d1d5db] hover:text-[#f2f4f7] flex items-center justify-center saas-transition"
                          aria-label="Open Web Bridge"
                        >
                          <ArrowUpRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* RIGHT COLUMN (7 cols): 3-Card Status Strip + Handoff Activity Table */}
                  <div className="xl:col-span-7 min-w-0 space-y-5">
                    {/* 3-Card Activity & Network Strip */}
                    <div className="bg-[#191b1d] border border-[#25282c] rounded-xl p-5">
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <h2 className="text-[15px] font-bold text-[#f2f4f7]">
                            Workspace Activity
                          </h2>
                          <p className="text-xs text-[#8b929c]">
                            Live counts from your local Markdown Vault and SQLite FTS5 index.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openView('collab')}
                          className="w-9 h-9 rounded-[9px] bevel-btn-dark text-[#d1d5db] hover:text-[#f2f4f7] flex items-center justify-center saas-transition"
                          title="Open Collaboration Board"
                        >
                          <ArrowUpRight className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                        {/* Card 1: Projects & Tasks */}
                        <button
                          type="button"
                          onClick={() => openView('collab')}
                          className="bevel-card rounded-xl p-4 text-left shadow-sm hover:shadow-md saas-transition flex flex-col justify-between min-h-[148px]"
                        >
                          <div className="flex items-center gap-2 text-xs font-semibold text-[#a1a7b0]">
                            <span className="w-7 h-7 rounded-lg bg-[#191b1d] border border-[#25282c] flex items-center justify-center text-[#d1d5db]">
                              <FolderGit2 className="w-3.5 h-3.5" />
                            </span>
                            <span>Active Tasks</span>
                          </div>
                          <div>
                            <p className="text-2xl font-bold text-[#f2f4f7]">{activeTasksCount}</p>
                            <p className="text-[11px] text-[#8b929c] mt-1">
                              Across {projects.length} project(s)
                            </p>
                          </div>
                        </button>

                        {/* Card 2: Shared Skills */}
                        <button
                          type="button"
                          onClick={() => openView('sync')}
                          className="bevel-card rounded-xl p-4 text-left shadow-sm hover:shadow-md saas-transition flex flex-col justify-between min-h-[148px]"
                        >
                          <div className="flex items-center gap-2 text-xs font-semibold text-[#a1a7b0]">
                            <span className="w-7 h-7 rounded-lg bg-[#191b1d] border border-[#25282c] flex items-center justify-center text-[#d1d5db]">
                              <Layers className="w-3.5 h-3.5" />
                            </span>
                            <span>Vault Skills</span>
                          </div>
                          <div>
                            <p className="text-2xl font-bold text-[#f2f4f7]">{skills.length}</p>
                            <p className="text-[11px] text-[#8b929c] mt-1">
                              Shared SKILL.md bundles
                            </p>
                          </div>
                        </button>

                        {/* Card 3: Dark Indigo Featured Card — On-Demand Tunnel */}
                        <button
                          type="button"
                          onClick={() => openView('bridge')}
                          className="bg-[#191b1d] border border-[#2e3136] text-[#f2f4f7] rounded-xl p-4 text-left shadow-md hover:brightness-110 saas-transition flex flex-col justify-between min-h-[148px]"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-xs font-semibold text-[#f2f4f7]">
                              <span className="w-7 h-7 rounded-full bevel-card flex items-center justify-center">
                                <Globe className="w-3.5 h-3.5 text-amber-400" />
                              </span>
                              <span>Public Tunnel</span>
                            </div>
                          </div>
                          <div>
                            <p className="text-xl font-bold">
                              {tunnel.active ? 'Active' : 'Private Only'}
                            </p>
                            <p className="text-[11px] text-[#a1a7b0] mt-1">
                              {tunnel.active
                                ? `Scope: ${tunnel.scope}`
                                : 'Off by default · Click to open'}
                            </p>
                          </div>
                        </button>
                      </div>
                    </div>

                    {/* Recent Handoff Notes & Activity Table */}
                    <div className="bg-[#191b1d] border border-[#25282c] rounded-xl p-5">
                      <div className="flex items-center justify-between gap-3 mb-4">
                        <div className="min-w-0">
                          <h2 className="text-[15px] font-bold text-[#f2f4f7]">
                            Recent Agent Handoffs
                          </h2>
                          <p className="text-xs text-[#8b929c]">
                            Latest notes left by Antigravity, Hermes, or manual updates.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setBoardTabRequest({ tab: 'handoffs', key: Date.now() });
                            openView('collab');
                          }}
                          className="rounded-[9px] bevel-btn-dark text-[#f2f4f7] px-3.5 py-1.5 text-xs font-medium shrink-0 whitespace-nowrap saas-transition"
                        >
                          + Add Note
                        </button>
                      </div>

                      <div className="bevel-card rounded-xl overflow-hidden shadow-sm">
                        {allNotes.length === 0 ? (
                          <div className="p-8 text-center">
                            <p className="text-sm font-semibold text-[#d1d5db]">
                              No handoff notes yet
                            </p>
                            <p className="text-xs text-[#8b929c] mt-1">
                              When an agent calls{' '}
                              <code className="bg-[#111315] border border-[#25282c] px-1.5 py-0.5 rounded">
                                leave_handoff_note
                              </code>{' '}
                              or you post one in Collaboration, it appears here.
                            </p>
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full min-w-[460px] sm:min-w-0 table-fixed text-left text-xs">
                              <thead className="border-b border-[#25282c] text-[11px] text-[#7d838c] font-semibold">
                                <tr>
                                  <th className="py-3 px-3">Agent &amp; Note</th>
                                  <th className="py-3 px-3 w-[116px]">Project</th>
                                  <th className="py-3 px-3 w-[96px]">Author</th>
                                  <th className="py-3 px-3 w-[100px] whitespace-nowrap text-right">
                                    Time
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#25282c]">
                                {allNotes.slice(0, 6).map((note) => (
                                  <tr
                                    key={note.id}
                                    className="hover:bg-[#111315] saas-transition"
                                  >
                                    <td className="py-3 px-3 min-w-0">
                                      <p
                                        className="font-semibold text-[#f2f4f7] truncate"
                                        title={note.title}
                                      >
                                        {note.title}
                                      </p>
                                      <p
                                        className="text-[11px] text-[#8b929c] truncate"
                                        title={note.summary}
                                      >
                                        {note.summary}
                                      </p>
                                    </td>
                                    <td className="py-3 px-3">
                                      <span
                                        title={note.projectSlug}
                                        className="inline-block max-w-full truncate align-middle rounded-full bg-[#2e3032] text-[#ffee98] px-2.5 py-0.5 font-semibold text-[11px]"
                                      >
                                        {note.projectSlug}
                                      </span>
                                    </td>
                                    <td className="py-3 px-3">
                                      <span
                                        title={note.authorAgent}
                                        className="inline-block max-w-full truncate align-middle rounded-full bg-[#383e37] text-[#a5d99e] px-2.5 py-0.5 font-semibold text-[11px]"
                                      >
                                        {note.authorAgent}
                                      </span>
                                    </td>
                                    <td className="py-3 px-3 text-right text-[#8b929c] whitespace-nowrap">
                                      {new Date(note.createdAt).toLocaleDateString()}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* VIEW 1.5: DEDICATED CONNECTED AGENTS PAGE                     */}
            {/* ============================================================= */}
            {view === 'agents' && (() => {
              const nowMs = Date.now();
              const isRecent = (iso: string) => nowMs - new Date(iso).getTime() < 15 * 60_000;
              const activeNowCount = connectedAgents.filter((a) => isRecent(a.lastSeen)).length;
              const totalReqs = connectedAgents.reduce((acc, a) => acc + a.requestCount, 0);
              const viaTunnelCount = connectedAgents.filter((a) => a.via === 'tunnel').length;

              return (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h1 className="text-2xl font-bold tracking-tight text-[#f2f4f7]">
                        Connected Agents
                      </h1>
                      <p className="text-xs text-[#8b929c]">
                        Every AI agent & device automatically detected through the Universal MCP
                        endpoint.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void loadAll()}
                        className="rounded-[9px] bevel-btn-dark text-[#f2f4f7] px-4 py-2 text-xs font-medium flex items-center gap-1.5 saas-transition"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Refresh
                      </button>
                      <button
                        type="button"
                        onClick={() => openView('sync')}
                        className="rounded-lg bevel-btn-primary text-white px-4 py-2 text-xs font-semibold saas-transition"
                      >
                        + Connect New Agent
                      </button>
                    </div>
                  </div>

                  {/* Summary Strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-[#191b1d] border border-[#25282c] rounded-xl p-4">
                      <div className="bevel-card rounded-lg p-4 shadow-sm">
                        <span className="text-xs font-semibold text-[#8b929c]">
                          Auto-Detected Agents
                        </span>
                        <p className="mt-2 text-2xl font-bold text-[#f2f4f7]">
                          {connectedAgents.length}
                        </p>
                        <p className="text-[11px] text-emerald-700 mt-0.5">
                          {activeNowCount} active in last 15 min
                        </p>
                      </div>
                    </div>

                    <div className="bg-[#191b1d] border border-[#25282c] rounded-xl p-4">
                      <div className="bevel-card rounded-lg p-4 shadow-sm">
                        <span className="text-xs font-semibold text-[#8b929c]">
                          Total MCP Requests
                        </span>
                        <p className="mt-2 text-2xl font-bold text-[#f2f4f7]">{totalReqs}</p>
                        <p className="text-[11px] text-[#8b929c] mt-0.5">
                          Recorded across all devices
                        </p>
                      </div>
                    </div>

                    <div className="bg-[#191b1d] border border-[#25282c] rounded-xl p-4">
                      <div className="bg-[#191b1d] border border-[#2e3136] text-[#f2f4f7] rounded-lg p-4 shadow-sm">
                        <span className="text-xs font-semibold text-[#a1a7b0]">
                          Transport Breakdown
                        </span>
                        <p className="mt-2 text-2xl font-bold">
                          {connectedAgents.length - viaTunnelCount} Private · {viaTunnelCount}{' '}
                          Tunnel
                        </p>
                        <p className="text-[11px] text-[#a1a7b0] mt-0.5">
                          Tailnet / LAN vs On-Demand Tunnel
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Connected Agents Grid */}
                  <div className="bg-[#191b1d] border border-[#25282c] rounded-xl p-5 space-y-4">
                    <h2 className="text-[15px] font-bold text-[#f2f4f7]">
                      Registered Agents & Devices ({connectedAgents.length})
                    </h2>

                    {connectedAgents.length === 0 ? (
                      <div className="bevel-card rounded-xl p-8 text-center shadow-sm">
                        <p className="text-sm font-bold text-[#f2f4f7]">
                          No agents connected yet
                        </p>
                        <p className="text-xs text-[#8b929c] mt-1 max-w-md mx-auto">
                          Point Antigravity, Hermes, Claude Code, OpenClaw, Cursor, or any MCP
                          client to your Universal MCP URL. As soon as it connects, it appears here
                          automatically.
                        </p>
                        <button
                          type="button"
                          onClick={() => openView('sync')}
                          className="mt-4 rounded-[9px] bevel-btn-primary px-5 py-2 text-xs font-medium saas-transition"
                        >
                          Open Universal Connector
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {connectedAgents.map((ag) => {
                          const recent = isRecent(ag.lastSeen);
                          const agentLogs = auditLogs
                            .filter((l) => l.actor === ag.id || l.actor === ag.clientName)
                            .slice(0, 3);
                          return (
                            <div
                              key={ag.id}
                              className="bevel-card rounded-xl p-5 shadow-sm flex flex-col justify-between gap-3"
                            >
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span
                                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                          recent ? 'bg-[#10B981]' : 'bg-slate-300'
                                        }`}
                                      />
                                      <h3 className="text-sm font-bold text-[#f2f4f7] break-all">
                                        {ag.id}
                                      </h3>
                                      {ag.clientVersion && (
                                        <span className="text-[11px] font-mono text-[#7d838c]">
                                          v{ag.clientVersion.replace(/^v+/i, '')}
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[11px] text-[#8b929c] mt-0.5">
                                      Client: <span className="font-mono">{ag.clientName}</span> ·{' '}
                                      {recent ? 'Active recently' : 'Idle'}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => void handleRemoveAgent(ag.id)}
                                    className="p-1.5 rounded-lg text-[#7d838c] hover:text-[#f09b9b] hover:bg-[#3b3638] shrink-0"
                                    title="Remove agent"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>

                                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                                  <span className="rounded-full bg-[#383e37] text-[#a5d99e] px-2.5 py-0.5 font-semibold">
                                    via: {ag.via}
                                  </span>
                                  <span className="rounded-lg bg-[#111315] border border-[#25282c] text-[#d1d5db] px-2.5 py-0.5 font-semibold">
                                    {ag.requestCount === 1
                                      ? '1 request'
                                      : `${ag.requestCount} requests`}
                                  </span>
                                  {ag.persona && (
                                    <span className="rounded-full bg-[#2e3032] text-[#ffee98] px-2.5 py-0.5 font-semibold">
                                      persona: {ag.persona}
                                    </span>
                                  )}
                                  {ag.tagScope && (
                                    <span className="rounded-full bg-[#3a3d35] text-[#e5d88a] px-2.5 py-0.5 font-semibold">
                                      tags: {ag.tagScope}
                                    </span>
                                  )}
                                </div>

                                {agentLogs.length > 0 && (
                                  <div className="mt-3 pt-3 border-t border-[#25282c] space-y-1">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#7d838c]">
                                      Recent Activity
                                    </p>
                                    {agentLogs.map((log) => (
                                      <p
                                        key={log.id}
                                        className="text-[11px] text-[#a1a7b0] truncate"
                                      >
                                        <span className="font-mono text-[#ffee98]">
                                          {log.action}
                                        </span>{' '}
                                        · {log.resource}
                                      </p>
                                    ))}
                                  </div>
                                )}
                              </div>

                              <div className="pt-2 border-t border-[#25282c] flex items-center justify-between text-[11px] text-[#7d838c]">
                                <span>First: {new Date(ag.firstSeen).toLocaleDateString()}</span>
                                <span>Last: {new Date(ag.lastSeen).toLocaleString()}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Live Global Activity Feed */}
                  <div className="bg-[#191b1d] border border-[#25282c] rounded-xl p-5 space-y-3">
                    <div className="flex items-center gap-2">
                      <Activity className="w-4 h-4 text-[#ffee98]" />
                      <h2 className="text-[15px] font-bold text-[#f2f4f7]">
                        Live Agent Activity Log ({auditLogs.length})
                      </h2>
                    </div>
                    <div className="bevel-card rounded-xl overflow-hidden shadow-sm">
                      {auditLogs.length === 0 ? (
                        <p className="p-6 text-xs text-[#8b929c] text-center">
                          No agent activity recorded yet.
                        </p>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="border-b border-[#25282c] text-[11px] text-[#7d838c] font-semibold">
                              <tr>
                                <th className="py-2.5 px-4">Actor</th>
                                <th className="py-2.5 px-4">Action</th>
                                <th className="py-2.5 px-4">Resource</th>
                                <th className="py-2.5 px-4">Via</th>
                                <th className="py-2.5 px-4 text-right">Time</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#25282c]">
                              {auditLogs.slice(0, 15).map((log) => (
                                <tr key={log.id} className="hover:bg-[#111315] border border-[#25282c]/60">
                                  <td className="py-2.5 px-4 font-semibold text-[#f2f4f7]">
                                    {log.actor}
                                  </td>
                                  <td className="py-2.5 px-4 font-mono text-[11px] text-[#ffee98]">
                                    {log.action}
                                  </td>
                                  <td className="py-2.5 px-4 text-[#a1a7b0]">{log.resource}</td>
                                  <td className="py-2.5 px-4">
                                    <span className="rounded-lg bg-[#111315] border border-[#25282c] px-2 py-0.5 text-[10px] font-semibold text-[#a1a7b0]">
                                      {log.via}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-4 text-right text-[#7d838c] whitespace-nowrap">
                                    {new Date(log.timestamp).toLocaleTimeString()}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* ============================================================= */}
            {/* VIEW 2: COLLABORATION (TASKS & HANDOFF NOTES)                 */}
            {/* ============================================================= */}
            {view === 'collab' && (
              <ProjectBoardView
                isLoading={isLoading}
                requestedTab={boardTabRequest}
                project={selectedProject}
                projectDetail={projectDetail}
                projectTasks={projectTasks}
                projectNotes={projectNotes}
                connectedAgents={connectedAgents}
                onOpenNewProject={() => setNewProjectModal(true)}
                onRefresh={() => void loadAll()}
                newTaskTitle={newTaskTitle}
                onChangeNewTaskTitle={setNewTaskTitle}
                onCreateTask={(e, targetStatus) => void handleCreateTask(e, targetStatus)}
                onTaskStatus={(task, status) => void handleTaskStatus(task, status)}
                contextDraft={projContentDraft}
                onChangeContextDraft={setProjContentDraft}
                repoPathDraft={projRepoDraft}
                onChangeRepoPathDraft={setProjRepoDraft}
                codingAccessDraft={projAccessDraft}
                onChangeCodingAccessDraft={setProjAccessDraft}
                onSaveProject={() => void handleSaveProject()}
                newNoteAgent={newNoteAgent}
                onChangeNewNoteAgent={setNewNoteAgent}
                newNoteTitle={newNoteTitle}
                onChangeNewNoteTitle={setNewNoteTitle}
                newNoteSummary={newNoteSummary}
                onChangeNewNoteSummary={setNewNoteSummary}
                newNoteNext={newNoteNext}
                onChangeNewNoteNext={setNewNoteNext}
                onCreateNote={(e) => void handleCreateNote(e)}
              />
            )}

            {/* ============================================================= */}
            {/* VIEW 3: UNIVERSAL MCP CONNECTOR & SKILLS SYNC                 */}
            {/* ============================================================= */}
            {view === 'sync' && (
              <div className="space-y-5">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-[#f2f4f7]">
                    Universal MCP Connector & Skills
                  </h1>
                  <p className="text-xs text-[#8b929c]">
                    One universal MCP endpoint for every AI agent (Antigravity, Hermes, Claude
                    Code, OpenClaw, Cursor, or any future MCP client). Connected clients are
                    auto-detected automatically.
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Left: 1 Universal MCP Connector */}
                  <div className="lg:col-span-7 min-w-0 bg-[#191b1d] border border-[#25282c] rounded-xl p-5 space-y-4">
                    <div className="bevel-card rounded-xl p-5 shadow-sm space-y-4 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="text-base font-bold text-[#f2f4f7]">
                            Universal MCP Endpoint
                          </h2>
                          <p className="text-xs text-[#8b929c]">
                            Paste into any MCP-compatible agent. No per-agent adapter required.
                          </p>
                        </div>
                        <div
                          role="tablist"
                          aria-label="Snippet format"
                          className="inline-flex rounded-[10px] bevel-well p-1 gap-1"
                        >
                          {(['json', 'yaml'] as const).map((fmt) => {
                            const active = snippetFormat === fmt;
                            return (
                              <button
                                key={fmt}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => setSnippetFormat(fmt)}
                                className={`rounded-[7px] px-3 py-1 text-[11px] font-semibold uppercase saas-transition ${
                                  active
                                    ? 'bevel-pill-active text-[#f2f4f7]'
                                    : 'border border-transparent text-[#7d838c] hover:text-[#f2f4f7]'
                                }`}
                              >
                                {fmt}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-[#8b929c] mb-1">
                            Server MCP URL (auto-follows VPS / Tailscale / LAN origin)
                          </label>
                          <input
                            type="text"
                            value={connectorUrl}
                            onChange={(e) => setConnectorUrl(e.target.value)}
                            className="w-full rounded-[9px] bevel-well px-3 py-2 font-mono text-xs text-[#f2f4f7] focus:border-[#3c4047] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#8b929c] mb-1">
                            Device / Profile Label (optional)
                          </label>
                          <input
                            type="text"
                            value={connectorIdentity}
                            onChange={(e) => setConnectorIdentity(e.target.value)}
                            placeholder="e.g. antigravity@laptop or hermes:work"
                            className="w-full rounded-[9px] bevel-well px-3 py-2 text-xs text-[#f2f4f7] placeholder:text-[#7d838c] focus:border-[#3c4047] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#8b929c] mb-1">
                            Tag Scope Filter (optional)
                          </label>
                          <input
                            type="text"
                            value={connectorTags}
                            onChange={(e) => setConnectorTags(e.target.value)}
                            placeholder="e.g. work, backend"
                            className="w-full rounded-[9px] bevel-well px-3 py-2 text-xs text-[#f2f4f7] placeholder:text-[#7d838c] focus:border-[#3c4047] focus:outline-none"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-[#8b929c] mb-1">
                            Persona Profile (optional)
                          </label>
                          <select
                            value={connectorPersona}
                            onChange={(e) => setConnectorPersona(e.target.value)}
                            className="w-full rounded-[9px] bevel-well px-3 py-2 text-xs text-[#f2f4f7] focus:border-[#3c4047] focus:outline-none"
                          >
                            <option className="bg-[#1a1c1e] text-[#f2f4f7]" value="">
                              None (global profile only)
                            </option>
                            {personas.map((per) => (
                              <option
                                key={per.name}
                                value={per.name}
                                className="bg-[#1a1c1e] text-[#f2f4f7]"
                              >
                                {per.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Copyable Final URL */}
                      <div className="rounded-xl bg-[#191b1d] border border-[#2e3136] text-[#f2f4f7] p-3.5 flex items-center justify-between gap-2 min-w-0">
                        <code className="min-w-0 flex-1 break-all font-mono text-[11px] text-emerald-300">
                          {universalMcpUrl}
                        </code>
                        <button
                          type="button"
                          onClick={() => copyText('universal-url', universalMcpUrl)}
                          className="shrink-0 whitespace-nowrap rounded-[8px] bevel-btn-dark px-3 py-1.5 text-[11px] font-semibold flex items-center gap-1 saas-transition"
                        >
                          {copiedKey === 'universal-url' ? (
                            <Check className="w-3.5 h-3.5 text-emerald-300" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedKey === 'universal-url' ? 'Copied' : 'Copy URL'}
                        </button>
                      </div>

                      {/* Copyable JSON / YAML Snippet */}
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#8b929c] min-w-0">
                            Universal {snippetFormat.toUpperCase()} Config Snippet
                          </span>
                          <button
                            type="button"
                            onClick={() => copyText('universal-snippet', universalSnippet)}
                            className="rounded-[8px] bevel-btn-dark text-[#f2f4f7] px-3 py-1.5 text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 saas-transition"
                          >
                            {copiedKey === 'universal-snippet' ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            {copiedKey === 'universal-snippet' ? 'Copied' : 'Copy Snippet'}
                          </button>
                        </div>
                        <pre className="min-w-0 max-w-full rounded-xl bg-[#111315] border border-[#25282c] p-3 font-mono text-[11px] text-[#f2f4f7] overflow-x-auto">
                          {universalSnippet}
                        </pre>
                      </div>
                    </div>
                  </div>

                  {/* Right: Auto-Detected Connected Agents Registry */}
                  <div className="lg:col-span-5 min-w-0 bg-[#191b1d] border border-[#25282c] rounded-xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-[15px] font-bold text-[#f2f4f7]">
                          Auto-Detected Agents ({connectedAgents.length})
                        </h2>
                        <p className="text-xs text-[#8b929c]">
                          Automatically discovered from MCP client handshake.
                        </p>
                      </div>
                    </div>

                    <div className="bevel-card rounded-xl p-4 shadow-sm min-w-0">
                      {connectedAgents.length === 0 ? (
                        <div className="py-8 text-center">
                          <p className="text-xs font-semibold text-[#d1d5db]">
                            Waiting for first agent connection
                          </p>
                          <p className="text-[11px] text-[#8b929c] mt-1">
                            Paste the Universal MCP URL into any agent. As soon as it connects, it
                            appears here automatically.
                          </p>
                        </div>
                      ) : (
                        <ul className="divide-y divide-[#25282c]">
                          {connectedAgents.map((ag) => (
                            <li key={ag.id} className="py-3 flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-xs font-bold text-[#f2f4f7] break-all">
                                    {ag.id}
                                  </span>
                                  {ag.clientVersion && (
                                    <span className="text-[10px] font-mono text-[#7d838c]">
                                      v{ag.clientVersion.replace(/^v+/i, '')}
                                    </span>
                                  )}
                                  <span className="rounded-full bg-[#383e37] text-[#a5d99e] px-2 py-0.5 text-[10px] font-semibold">
                                    {ag.via}
                                  </span>
                                </div>
                                <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] text-[#8b929c]">
                                  <span>
                                    {ag.requestCount === 1
                                      ? '1 request'
                                      : `${ag.requestCount} requests`}
                                  </span>
                                  {ag.persona && (
                                    <span className="rounded-full bg-[#2e3032] text-[#ffee98] px-2 py-0.5 font-semibold">
                                      persona:{ag.persona}
                                    </span>
                                  )}
                                  {ag.tagScope && (
                                    <span className="rounded-full bg-[#3a3d35] text-[#e5d88a] px-2 py-0.5 font-semibold">
                                      tags:{ag.tagScope}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[10px] text-[#7d838c] mt-1">
                                  Last seen: {new Date(ag.lastSeen).toLocaleString()}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleRemoveAgent(ag.id)}
                                className="p-1.5 rounded-lg text-[#7d838c] hover:text-[#f09b9b] hover:bg-[#3b3638]"
                                title="Remove from registry"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>

                {/* Generic Local Skills Folder Sync (works with ANY agent) */}
                <div className="bg-[#191b1d] border border-[#25282c] rounded-xl p-5 space-y-4">
                  <div>
                    <h2 className="text-[15px] font-bold text-[#f2f4f7]">
                      Universal Skills Sync & Vault Library ({skills.length})
                    </h2>
                    <p className="text-xs text-[#8b929c]">
                      Import or export standard <code>SKILL.md</code> folders from any local agent
                      skills directory.
                    </p>
                  </div>

                  <div className="bevel-card rounded-xl p-4 shadow-sm space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={skillsSyncDir}
                        onChange={(e) => setSkillsSyncDir(e.target.value)}
                        placeholder="Local skills directory, e.g. ~/.gemini/config/skills or ~/.hermes/skills"
                        className="min-w-0 flex-1 rounded-[9px] bevel-well px-4 py-2 font-mono text-xs text-[#f2f4f7] focus:border-[#3c4047] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSyncDir('import', true)}
                        className="rounded-[9px] bevel-btn-dark text-[#f2f4f7] px-3.5 py-2 text-xs font-medium saas-transition"
                      >
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSyncDir('import', false)}
                        className="rounded-[9px] bevel-btn-dark text-[#f2f4f7] px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 saas-transition"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Import
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSyncDir('export', false)}
                        className="rounded-[9px] bevel-btn-primary px-4 py-2 text-xs font-medium flex items-center gap-1.5 saas-transition"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Export
                      </button>
                    </div>

                    {syncPreview && (
                      <div className="rounded-xl bg-[#111315] border border-[#25282c] p-3 text-xs">
                        <p className="font-bold text-[#f2f4f7]">
                          {syncPreview.dryRun ? 'Dry Run' : 'Applied'}: {syncPreview.direction} (
                          {syncPreview.actions.length} skill(s))
                        </p>
                        {syncPreview.actions.length > 0 && (
                          <ul className="mt-1.5 space-y-1">
                            {syncPreview.actions.map((act, i) => (
                              <li key={i} className="font-mono text-[11px] text-[#a1a7b0]">
                                <span className="text-[#ffee98] font-bold">
                                  [{act.operation.toUpperCase()}]
                                </span>{' '}
                                {act.name}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}

                    {skills.length === 0 ? (
                      <p className="text-xs text-[#8b929c] pt-2">
                        No skills stored in the Vault yet. Enter any local skills path above and
                        click Import.
                      </p>
                    ) : (
                      <ul className="divide-y divide-[#25282c] pt-2">
                        {skills.map((s) => (
                          <li key={s.name} className="py-2.5 flex items-center justify-between">
                            <div>
                              <p className="text-xs font-bold text-[#f2f4f7]">{s.name}</p>
                              <p className="text-[11px] text-[#8b929c]">
                                {s.description || 'No description'}
                              </p>
                            </div>
                            {s.sourceAgent && (
                              <span className="rounded-lg bg-[#111315] border border-[#25282c] px-2.5 py-0.5 text-[11px] font-semibold text-[#a1a7b0]">
                                {s.sourceAgent}
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* VIEW 3.5: ENCRYPTED CREDENTIALS VAULT                         */}
            {/* ============================================================= */}
            {view === 'credentials' && (
              <div className="space-y-5">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-[#f2f4f7]">
                    Encrypted Credentials Vault
                  </h1>
                  <p className="text-xs text-[#8b929c]">
                    Store API keys & tokens once (encrypted with AES-256-GCM in{' '}
                    <code>.secrets/</code>, gitignored). Private-network agents can request keys
                    via MCP (<code>get_credential</code>) so you never have to copy-paste them
                    again. Strictly blocked over public tunnels.
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Add / Update Credential Form */}
                  <div className="lg:col-span-5 bg-[#191b1d] border border-[#25282c] rounded-xl p-5">
                    <h2 className="text-[15px] font-bold text-[#f2f4f7] mb-3">
                      Add / Update Credential
                    </h2>
                    <form
                      onSubmit={(e) => void handleSaveCredential(e)}
                      className="bevel-card rounded-xl p-4 shadow-sm space-y-2.5"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          value={credName}
                          onChange={(e) => setCredName(e.target.value)}
                          placeholder="Key slug (e.g. instabox)"
                          className="rounded-[9px] bevel-well px-3 py-2 text-xs text-[#f2f4f7] placeholder:text-[#7d838c] focus:border-[#3c4047] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={credService}
                          onChange={(e) => setCredService(e.target.value)}
                          placeholder="Service (e.g. InstaBox)"
                          className="rounded-[9px] bevel-well px-3 py-2 text-xs text-[#f2f4f7] placeholder:text-[#7d838c] focus:border-[#3c4047] focus:outline-none"
                        />
                      </div>
                      <input
                        type="text"
                        value={credEnvVar}
                        onChange={(e) => setCredEnvVar(e.target.value)}
                        placeholder="Env var name (e.g. INSTABOX_API_KEY)"
                        className="w-full rounded-[9px] bevel-well px-3 py-2 font-mono text-xs text-[#f2f4f7] placeholder:text-[#7d838c] focus:border-[#3c4047] focus:outline-none"
                      />
                      <input
                        type="password"
                        required
                        value={credValue}
                        onChange={(e) => setCredValue(e.target.value)}
                        placeholder="Secret / API key value"
                        className="w-full rounded-[9px] bevel-well px-3 py-2 font-mono text-xs text-[#f2f4f7] placeholder:text-[#7d838c] focus:border-[#3c4047] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={credTags}
                        onChange={(e) => setCredTags(e.target.value)}
                        placeholder="Optional tag scope (e.g. work, infra)"
                        className="w-full rounded-[9px] bevel-well px-3 py-2 text-xs text-[#f2f4f7] placeholder:text-[#7d838c] focus:border-[#3c4047] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={credNotes}
                        onChange={(e) => setCredNotes(e.target.value)}
                        placeholder="Notes (optional)"
                        className="w-full rounded-[9px] bevel-well px-3 py-2 text-xs text-[#f2f4f7] placeholder:text-[#7d838c] focus:border-[#3c4047] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="w-full rounded-lg bevel-btn-primary text-white py-2.5 text-xs font-semibold saas-transition"
                      >
                        Encrypt & Save Credential
                      </button>
                    </form>
                  </div>

                  {/* Stored Credentials List */}
                  <div className="lg:col-span-7 bg-[#191b1d] border border-[#25282c] rounded-xl p-5 space-y-3">
                    <h2 className="text-[15px] font-bold text-[#f2f4f7]">
                      Stored Credentials ({credentials.length})
                    </h2>
                    <div className="bevel-card rounded-xl p-4 shadow-sm">
                      {credentials.length === 0 ? (
                        <p className="text-xs text-[#8b929c] py-8 text-center">
                          No credentials stored yet. Add an API key on the left or let a connected
                          agent save one via <code>store_credential</code>.
                        </p>
                      ) : (
                        <ul className="divide-y divide-[#25282c]">
                          {credentials.map((c) => {
                            const revealed = revealedSecrets[c.name];
                            return (
                              <li key={c.name} className="py-3.5 space-y-2">
                                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="text-sm font-bold text-[#f2f4f7]">
                                        {c.service}
                                      </span>
                                      <span className="font-mono text-[11px] text-[#8b929c]">
                                        ({c.name})
                                      </span>
                                      {c.envVar && (
                                        <span className="rounded-lg bg-[#111315] border border-[#25282c] px-2 py-0.5 font-mono text-[10px] text-[#d1d5db]">
                                          {c.envVar}
                                        </span>
                                      )}
                                    </div>
                                    <p className="mt-1 font-mono text-xs text-[#a1a7b0] break-all">
                                      {revealed || c.maskedValue}
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => void handleRevealCredential(c.name)}
                                      className="rounded-[8px] bevel-btn-dark text-[#f2f4f7] px-2.5 py-1 text-[11px] font-medium flex items-center gap-1 whitespace-nowrap saas-transition"
                                    >
                                      <Eye className="w-3 h-3" />
                                      {revealed ? 'Hide' : 'Reveal'}
                                    </button>
                                    {revealed && (
                                      <button
                                        type="button"
                                        onClick={() => copyText(`cred-${c.name}`, revealed)}
                                        className="rounded-[8px] bevel-btn-dark text-[#f2f4f7] px-2.5 py-1 text-[11px] font-medium whitespace-nowrap saas-transition"
                                      >
                                        {copiedKey === `cred-${c.name}` ? 'Copied' : 'Copy'}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => void handleToggleCredentialAccess(c)}
                                      className={`rounded-[8px] bevel-chip px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap saas-transition ${
                                        c.allowAgentRead
                                          ? 'bg-[#383e37] text-[#a5d99e]'
                                          : 'bg-[#3a3d35] text-[#e5d88a]'
                                      }`}
                                    >
                                      {c.allowAgentRead ? 'Agent Access: ON' : 'Locked'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteCredential(c.name)}
                                      className="rounded-[8px] bevel-chip bg-[#3b3638] hover:bg-[#4a3f42] text-[#f09b9b] px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap saas-transition"
                                    >
                                      Delete
                                    </button>
                                  </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#7d838c]">
                                  <span>Added by: {c.addedBy}</span>
                                  {c.tags.length > 0 && <span>· tags: {c.tags.join(', ')}</span>}
                                  {c.notes && <span>· {c.notes}</span>}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* VIEW 4: WEB BRIDGE & ON-DEMAND TUNNEL                         */}
            {/* ============================================================= */}
            {view === 'bridge' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-5 min-w-0">
                  <div className="bevel-card text-[#f2f4f7] rounded-[14px] p-5 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#a1a7b0]">
                        On-Demand Public Tunnel
                      </span>
                      <span
                        className={`rounded-[6px] bevel-chip px-2.5 py-0.5 text-[11px] font-semibold ${
                          tunnel.active
                            ? 'bg-[#383e37] text-[#a5d99e]'
                            : 'bg-[#3a3d35] text-[#e5d88a]'
                        }`}
                      >
                        {tunnel.active ? 'ACTIVE' : 'OFF'}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-[#a1a7b0] leading-relaxed">
                      Off by default. Open temporarily when Claude Chat or Gemini Web needs to fetch
                      your context. Management API remains blocked over public traffic.
                    </p>

                    {!tunnel.active ? (
                      <div className="mt-5 space-y-4">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#a1a7b0] mb-1.5">
                            Access Scope
                          </label>
                          <div
                            role="tablist"
                            aria-label="Tunnel access scope"
                            className="grid grid-cols-2 rounded-[10px] bevel-well p-1 gap-1"
                          >
                            {(['read-only', 'read-write'] as const).map((sc) => {
                              const active = tunnelScope === sc;
                              return (
                                <button
                                  key={sc}
                                  type="button"
                                  role="tab"
                                  aria-selected={active}
                                  onClick={() => setTunnelScope(sc)}
                                  className={`rounded-[7px] px-3.5 py-1.5 text-xs font-medium saas-transition ${
                                    active
                                      ? 'bevel-pill-active text-[#f2f4f7]'
                                      : 'border border-transparent text-[#7d838c] hover:text-[#f2f4f7]'
                                  }`}
                                >
                                  {sc}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="tunnel-ttl-select"
                            className="block text-[11px] font-semibold text-[#a1a7b0] mb-1.5"
                          >
                            Auto-Shutdown TTL
                          </label>
                          <select
                            id="tunnel-ttl-select"
                            value={tunnelTtl}
                            onChange={(e) => setTunnelTtl(Number(e.target.value))}
                            className="w-full rounded-[9px] bevel-well px-3 py-2.5 text-xs text-[#f2f4f7] focus:border-[#3c4047] focus:outline-none"
                          >
                            <option className="bg-[#1a1c1e] text-[#f2f4f7]" value={15}>
                              15 minutes
                            </option>
                            <option className="bg-[#1a1c1e] text-[#f2f4f7]" value={30}>
                              30 minutes
                            </option>
                            <option className="bg-[#1a1c1e] text-[#f2f4f7]" value={60}>
                              1 hour
                            </option>
                            <option className="bg-[#1a1c1e] text-[#f2f4f7]" value={180}>
                              3 hours
                            </option>
                          </select>
                        </div>

                        <button
                          type="button"
                          disabled={tunnelBusy}
                          onClick={() => void handleStartTunnel()}
                          className="w-full rounded-[10px] bevel-btn-primary py-2.5 text-xs font-semibold disabled:opacity-50 saas-transition"
                        >
                          {tunnelBusy ? 'Starting Cloudflare Tunnel...' : 'Start On-Demand Tunnel'}
                        </button>
                      </div>
                    ) : (
                      <div className="mt-4 space-y-3">
                        <div className="rounded-xl bevel-card p-3 text-xs min-w-0">
                          <p className="text-[#a1a7b0] text-[11px]">
                            Remote MCP URL (Claude Chat & Gemini Web):
                          </p>
                          <div className="mt-1 flex items-center justify-between gap-2 min-w-0">
                            <code className="min-w-0 flex-1 break-all text-emerald-300 text-[11px]">
                              {remoteMcpUrl}
                            </code>
                            <button
                              type="button"
                              onClick={() => copyText('mcp', remoteMcpUrl)}
                              className="shrink-0 p-1.5 rounded-full bevel-card hover:bg-[#2e3032]/20"
                              title="Copy Remote MCP URL"
                            >
                              {copiedKey === 'mcp' ? (
                                <Check className="w-3.5 h-3.5 text-emerald-300" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="rounded-xl bevel-card p-3 text-xs min-w-0">
                          <p className="text-[#a1a7b0] text-[11px]">
                            Base MCP URL + Bearer Token (Setelan Tambahan / Header):
                          </p>
                          <div className="mt-1 flex items-center justify-between gap-2 min-w-0">
                            <code className="min-w-0 flex-1 break-all text-[#f2f4f7] text-[11px]">
                              {tunnel.publicUrl}/mcp
                            </code>
                            <button
                              type="button"
                              onClick={() => copyText('mcp-base', `${tunnel.publicUrl}/mcp`)}
                              className="shrink-0 p-1.5 rounded-full bevel-card hover:bg-[#2e3032]/20"
                              title="Copy Base MCP URL"
                            >
                              {copiedKey === 'mcp-base' ? (
                                <Check className="w-3.5 h-3.5 text-emerald-300" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                          <div className="mt-1.5 flex items-center justify-between gap-2 min-w-0 border-t border-white/10 pt-1.5">
                            <code className="min-w-0 flex-1 break-all text-amber-300 text-[11px]">
                              Bearer {tunnel.token}
                            </code>
                            <button
                              type="button"
                              onClick={() => copyText('bearer', `Bearer ${tunnel.token}`)}
                              className="shrink-0 p-1.5 rounded-full bevel-card hover:bg-[#2e3032]/20"
                              title="Copy Authorization Bearer Header"
                            >
                              {copiedKey === 'bearer' ? (
                                <Check className="w-3.5 h-3.5 text-emerald-300" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="rounded-xl bevel-card p-3 text-xs min-w-0">
                          <p className="text-[#a1a7b0] text-[11px]">
                            Ephemeral Markdown Context URL (Fallback / Gems):
                          </p>
                          <div className="mt-1 flex items-center justify-between gap-2 min-w-0">
                            <code className="min-w-0 flex-1 break-all text-[#f2f4f7] text-[11px]">
                              {shareUrl}
                            </code>
                            <button
                              type="button"
                              onClick={() => copyText('share', shareUrl)}
                              className="shrink-0 p-1.5 rounded-full bevel-card hover:bg-[#2e3032]/20"
                              title="Copy Ephemeral Share URL"
                            >
                              {copiedKey === 'share' ? (
                                <Check className="w-3.5 h-3.5 text-emerald-300" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleStopTunnel()}
                          className="w-full rounded-lg bg-rose-500 hover:bg-rose-600 text-white py-2.5 text-xs font-semibold saas-transition"
                        >
                          Kill Tunnel Immediately
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Context Pack Generator */}
                <div className="lg:col-span-7 min-w-0 bg-[#191b1d] border border-[#25282c] rounded-xl p-5">
                  <div className="bevel-card rounded-xl p-5 shadow-sm min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-base font-bold text-[#f2f4f7]">
                          Context Pack (Claude Chat & Gemini Web)
                        </h2>
                        <p className="text-xs text-[#8b929c]">
                          Copy or download Markdown snapshot for Claude Projects or Gemini Gems.
                        </p>
                      </div>

                      <div
                        role="tablist"
                        aria-label="Export target"
                        className="inline-flex rounded-[10px] bevel-well p-1 gap-1"
                      >
                        {(['claude', 'gemini'] as const).map((t) => {
                          const active = exportTarget === t;
                          return (
                            <button
                              key={t}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              onClick={() => setExportTarget(t)}
                              className={`rounded-[7px] px-3.5 py-1.5 text-xs font-medium saas-transition ${
                                active
                                  ? 'bevel-pill-active text-[#f2f4f7]'
                                  : 'border border-transparent text-[#7d838c] hover:text-[#f2f4f7]'
                              }`}
                            >
                              {t === 'claude' ? 'Claude Chat' : 'Gemini Web / Gems'}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                      <select
                        value={selectedSlug}
                        onChange={(e) => setSelectedSlug(e.target.value)}
                        className="min-w-0 max-w-full rounded-[9px] bevel-well px-3.5 py-2 text-xs font-semibold text-[#f2f4f7] focus:border-[#3c4047] focus:outline-none"
                      >
                        <option className="bg-[#1a1c1e] text-[#f2f4f7]" value="">
                          All Projects Overview
                        </option>
                        {projects.map((p) => (
                          <option
                            key={p.slug}
                            value={p.slug}
                            className="bg-[#1a1c1e] text-[#f2f4f7]"
                          >
                            Project: {p.name}
                          </option>
                        ))}
                      </select>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => copyText('pack', exportMarkdown)}
                          className="rounded-lg bevel-btn-primary text-white px-4 py-2 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          {copiedKey === 'pack' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedKey === 'pack' ? 'Copied' : 'Copy Pack'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            downloadMarkdown(
                              `agent-colab-${exportTarget}-${selectedSlug || 'overview'}.md`,
                              exportMarkdown
                            )
                          }
                          className="rounded-[9px] bevel-btn-dark text-[#f2f4f7] px-4 py-2 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 saas-transition"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download .md
                        </button>
                      </div>
                    </div>

                    <pre className="mt-4 max-h-[420px] min-w-0 overflow-y-auto overflow-x-hidden whitespace-pre-wrap break-words rounded-2xl bg-[#111315] border border-[#25282c] p-4 font-mono text-xs leading-relaxed text-[#d1d5db]">
                      {exportMarkdown || 'Generating context pack...'}
                    </pre>
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* VIEW 5: SMART VAULT SEARCH (FTS5)                             */}
            {/* ============================================================= */}
            {view === 'search' && (
              <div className="bg-[#191b1d] border border-[#25282c] rounded-xl p-5 space-y-4">
                <div>
                  <h1 className="text-xl font-bold text-[#f2f4f7]">Smart Vault Search (SQLite FTS5)</h1>
                  <p className="text-xs text-[#8b929c]">
                    Instant full-text search across user profile, projects, tasks, handoff notes, and skills.
                  </p>
                </div>
                <div className="relative">
                  <Search className="w-4 h-4 text-[#7d838c] absolute left-4 top-3.5" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => void handleSearch(e.target.value)}
                    placeholder="Type a keyword (e.g. auth, docker, hermes, handoff)..."
                    className="w-full rounded-[10px] bevel-well pl-11 pr-4 py-3 text-sm text-[#f2f4f7] focus:border-[#3c4047] focus:outline-none"
                  />
                </div>
                <div className="bevel-card rounded-xl p-4 shadow-sm">
                  {searchResults.length === 0 ? (
                    <p className="text-xs text-[#8b929c] py-4 text-center">
                      {searchQuery
                        ? `No matches for "${searchQuery}".`
                        : 'Start typing above to search across your entire Vault.'}
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#25282c]">
                      {searchResults.map((r) => (
                        <li key={r.id} className="py-3">
                          <button
                            type="button"
                            onClick={() => openSearchResult(r)}
                            className="w-full rounded-lg p-1.5 -m-1.5 text-left hover:bg-[#232526] saas-transition"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold text-[#f2f4f7]">{r.title}</span>
                              <span className="rounded-lg bg-[#191b1d] border border-[#25282c] px-2.5 py-0.5 text-[11px] font-semibold text-[#a1a7b0]">
                                {r.type}
                              </span>
                            </div>
                            <p className="text-xs text-[#8b929c] mt-1">
                              {renderHighlightedSnippet(r.snippet)}
                            </p>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* VIEW 6: USER PROFILE & GLOBAL AGENT RULES                     */}
            {/* ============================================================= */}
            {view === 'profile' && (
              <div className="bg-[#191b1d] border border-[#25282c] rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1 className="text-xl font-bold text-[#f2f4f7]">
                      User Profile & Global Agent Rules
                    </h1>
                    <p className="text-xs text-[#8b929c]">
                      Shared automatically with every connected agent so you never repeat your preferences.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleSaveProfile()}
                    className="rounded-lg bevel-btn-primary text-white px-5 py-2.5 text-xs font-semibold"
                  >
                    Save Profile & Rules
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bevel-card rounded-xl p-4 shadow-sm">
                    <label className="block text-xs font-bold text-[#d1d5db] mb-2">
                      profile/user.md
                    </label>
                    <textarea
                      value={profileText}
                      onChange={(e) => setProfileText(e.target.value)}
                      rows={12}
                      className="w-full rounded-[10px] bevel-well p-3 font-mono text-xs text-[#f2f4f7] focus:border-[#3c4047] focus:outline-none"
                    />
                  </div>
                  <div className="bevel-card rounded-xl p-4 shadow-sm">
                    <label className="block text-xs font-bold text-[#d1d5db] mb-2">
                      profile/global-rules.md
                    </label>
                    <textarea
                      value={rulesText}
                      onChange={(e) => setRulesText(e.target.value)}
                      rows={12}
                      className="w-full rounded-[10px] bevel-well p-3 font-mono text-xs text-[#f2f4f7] focus:border-[#3c4047] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Multi-Persona Profiles (for multi-profile Hermes & multi-device setups) */}
                <div className="pt-4 border-t border-[#25282c] space-y-3">
                  <div>
                    <h2 className="text-base font-bold text-[#f2f4f7]">
                      Multi-Persona Profiles ({personas.length})
                    </h2>
                    <p className="text-xs text-[#8b929c]">
                      Create separate persona rules (e.g. <code>work</code>, <code>personal</code>,{' '}
                      <code>research</code>) and load them via <code>?persona=work</code> on any
                      device or Hermes profile.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <form
                      onSubmit={(e) => void handleSavePersona(e)}
                      className="lg:col-span-5 bevel-card rounded-xl p-4 shadow-sm space-y-2.5"
                    >
                      <input
                        type="text"
                        value={newPersonaName}
                        onChange={(e) => setNewPersonaName(e.target.value)}
                        placeholder="Persona name (e.g. work, personal)"
                        className="w-full rounded-[9px] bevel-well px-3 py-2 text-xs text-[#f2f4f7] placeholder:text-[#7d838c] focus:border-[#3c4047] focus:outline-none"
                      />
                      <textarea
                        value={newPersonaContent}
                        onChange={(e) => setNewPersonaContent(e.target.value)}
                        rows={5}
                        placeholder="Persona instructions, tone, or work-specific rules..."
                        className="w-full rounded-[10px] bevel-well p-3 font-mono text-xs text-[#f2f4f7] placeholder:text-[#7d838c] focus:border-[#3c4047] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded-lg bevel-btn-primary text-white px-4 py-2 text-xs font-semibold"
                      >
                        Save Persona
                      </button>
                    </form>

                    <div className="lg:col-span-7 bevel-card rounded-xl p-4 shadow-sm">
                      {personas.length === 0 ? (
                        <p className="text-xs text-[#8b929c] py-6 text-center">
                          No personas yet. Add one on the left (e.g. <code>work</code> or{' '}
                          <code>personal</code>) for multi-profile Hermes or multi-device setups.
                        </p>
                      ) : (
                        <ul className="divide-y divide-[#25282c]">
                          {personas.map((per) => (
                            <li key={per.name} className="py-3 flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#f2f4f7]">
                                  profile/personas/{per.name}.md
                                </p>
                                <p className="mt-1 text-[11px] text-[#a1a7b0] whitespace-pre-wrap line-clamp-3">
                                  {per.content}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setNewPersonaName(per.name);
                                    setNewPersonaContent(per.content);
                                  }}
                                  className="rounded-[8px] bevel-btn-dark px-2.5 py-1 text-[11px] font-medium text-[#f2f4f7] saas-transition"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeletePersona(per.name)}
                                  className="rounded-[8px] bevel-chip bg-[#3b3638] hover:bg-[#4a3f42] px-2.5 py-1 text-[11px] font-semibold text-[#f09b9b] saas-transition"
                                >
                                  Delete
                                </button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
      </ShellLayout>

      {/* NEW PROJECT MODAL */}
      {newProjectModal && (
        <div
          onClick={() => setNewProjectModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-project-title"
          className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[calc(100dvh-2rem)] bg-[#191b1d] rounded-xl shadow-2xl border border-[#2e3136] flex flex-col overflow-hidden text-[#f2f4f7]"
          >
            <div className="px-5 py-4 border-b border-[#25282c] flex items-center justify-between shrink-0">
              <h2 id="create-project-title" className="text-sm font-semibold text-[#f2f4f7]">
                Create New Project
              </h2>
              <button
                type="button"
                onClick={() => setNewProjectModal(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-lg bg-[#232526] hover:bg-[#2e3032] flex items-center justify-center text-[#a1a7b0] hover:text-[#f2f4f7] saas-transition"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <form
              onSubmit={(e) => void handleCreateProject(e)}
              className="p-5 space-y-3 overflow-y-auto flex-1"
            >
              <div>
                <label htmlFor="new-proj-slug" className="block text-xs font-medium text-[#a1a7b0] mb-1">
                  Project Slug
                </label>
                <input
                  id="new-proj-slug"
                  type="text"
                  required
                  value={newProjSlug}
                  onChange={(e) => setNewProjSlug(e.target.value)}
                  placeholder="e.g. my-web-app"
                  className="w-full rounded-lg bevel-well px-3 py-2 text-xs text-[#f2f4f7] placeholder:text-[#7d838c] focus:border-[#3c4047] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="new-proj-name" className="block text-xs font-medium text-[#a1a7b0] mb-1">
                  Display Name
                </label>
                <input
                  id="new-proj-name"
                  type="text"
                  value={newProjName}
                  onChange={(e) => setNewProjName(e.target.value)}
                  placeholder="e.g. My Web App"
                  className="w-full rounded-lg bevel-well px-3 py-2 text-xs text-[#f2f4f7] placeholder:text-[#7d838c] focus:border-[#3c4047] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="new-proj-tags" className="block text-xs font-medium text-[#a1a7b0] mb-1">
                  Tags (comma-separated)
                </label>
                <input
                  id="new-proj-tags"
                  type="text"
                  value={newProjTags}
                  onChange={(e) => setNewProjTags(e.target.value)}
                  placeholder="e.g. work, backend"
                  className="w-full rounded-lg bevel-well px-3 py-2 text-xs text-[#f2f4f7] placeholder:text-[#7d838c] focus:border-[#3c4047] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="new-proj-repo" className="block text-xs font-medium text-[#a1a7b0] mb-1">
                  Workspace Folder Path (optional)
                </label>
                <input
                  id="new-proj-repo"
                  type="text"
                  value={newProjRepoPath}
                  onChange={(e) => setNewProjRepoPath(e.target.value)}
                  placeholder="e.g. /data/repos/my-app"
                  className="w-full rounded-lg bevel-well px-3 py-2 font-mono text-xs text-[#f2f4f7] placeholder:text-[#7d838c] focus:border-[#3c4047] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="new-proj-access" className="block text-xs font-medium text-[#a1a7b0] mb-1">
                  AI Coding Permission
                </label>
                <select
                  id="new-proj-access"
                  value={newProjCodingAccess}
                  onChange={(e) => setNewProjCodingAccess(e.target.value as CodingAccessMode)}
                  className="w-full rounded-lg bevel-well px-3 py-2 text-xs text-[#f2f4f7] focus:border-[#3c4047] focus:outline-none"
                >
                  <option value="disabled">Disabled (Context &amp; notes only)</option>
                  <option value="read-only">Read-Only (Read/search files &amp; git diff)</option>
                  <option value="full">Full Access (Read/write/edit files &amp; run commands)</option>
                </select>
              </div>
              <div>
                <label htmlFor="new-proj-desc" className="block text-xs font-medium text-[#a1a7b0] mb-1">
                  Initial Context (Markdown)
                </label>
                <textarea
                  id="new-proj-desc"
                  value={newProjDesc}
                  onChange={(e) => setNewProjDesc(e.target.value)}
                  rows={4}
                  placeholder="Tech stack, architecture, current milestone..."
                  className="w-full rounded-lg bevel-well p-3 text-xs text-[#f2f4f7] placeholder:text-[#7d838c] focus:border-[#3c4047] focus:outline-none"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewProjectModal(false)}
                  className="rounded-[9px] bevel-btn-dark px-4 py-2 text-xs font-medium text-[#a1a7b0] hover:text-[#f2f4f7] saas-transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bevel-btn-primary px-4 py-2 text-xs font-medium text-[#f2f4f7] saas-transition"
                >
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
