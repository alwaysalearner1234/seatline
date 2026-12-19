import { useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FileText,
  FolderArchive,
  Presentation,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  DEFAULT_RUN_METRICS,
  buildPackFiles,
  type FileGroup,
  type RunMetrics,
} from './submissionFiles';
import { downloadPresentationPdf, getPresentationPdfBlob } from './generateDeck';

type Tab = 'files' | 'metrics' | 'form' | 'checklist';

interface AttachedJson {
  name: string;
  content: string;
  sizeBytes: number;
}

const STORAGE_METRICS = 'df_pack_metrics_v1';
const STORAGE_CHECKS = 'df_pack_checks_v1';

const FILE_GROUPS: FileGroup[] = ['Docs & Config', 'Mandates', 'Factory Code', 'Stage Template'];

interface ChecklistItem {
  id: string;
  label: string;
  detail: string;
  category: 'Ready in Pack' | 'Before You Push';
}

const CHECKLIST_ITEMS: ChecklistItem[] = [
  {
    id: 'mandates',
    label: 'Generic mandate files with Harness, Model, and required headings',
    detail: 'mandates/planner.md, builder.md, checker.md, and tester.md include Owns, Picks up work, Passes work on, and Says no when.',
    category: 'Ready in Pack',
  },
  {
    id: 'cross_platform',
    label: 'Cross-platform Kiro and Tester scripts cleaned of hardcoded Windows paths',
    detail: 'kiro_seat.py resolves kiro-cli via PATH first; tester.py sets SYSTEMROOT only on Windows.',
    category: 'Ready in Pack',
  },
  {
    id: 'no_secrets',
    label: 'Credentials scrubbed and replaced with agent_config.example.yaml',
    detail: '.gitignore blocks agent_config.yaml, .env, .venv/, and .band-workspaces/. Zero live API keys exist in the ZIP.',
    category: 'Ready in Pack',
  },
  {
    id: 'docs',
    label: 'README.md, FACTORY.md, SUBMISSION_CHECKLIST.md, and stage-1/RUN.md',
    detail: 'Structured around the Starfield Labs Dark Factory Hackathon submission schema with zero fabricated run numbers.',
    category: 'Ready in Pack',
  },
  {
    id: 'rotate_keys',
    label: 'Rotate all 5 exposed Band agent API keys in app.band.ai',
    detail: 'The agent_config.yaml you attached earlier contained live band_a_... keys for planner, builder, tester, checker, and driver.',
    category: 'Before You Push',
  },
  {
    id: 'kiro_run',
    label: 'Run the factory with --kiro (not default scripted seats.py)',
    detail: 'Execute python run_room.py --kiro --job "<task>" so all three coding seats are powered by Kiro.',
    category: 'Before You Push',
  },
  {
    id: 'exports',
    label: 'Attach unmodified room.json and usage.json from your real run',
    detail: 'Export room.json from Band Desktop and generate usage.json with python -m harness usage.',
    category: 'Before You Push',
  },
  {
    id: 'stage_output',
    label: 'Replace stage-1/ with your real generated app and offline Dockerfile',
    detail: 'Add stage-2/ through stage-4/ for each milestone passed and run python -m harness check --mode isolated.',
    category: 'Before You Push',
  },
  {
    id: 'fill_factory',
    label: 'Fill real run metrics and caught defects in FACTORY.md',
    detail: 'Use the Run Metrics tab to populate stage reached, tokens, spend, wall-clock time, and bugs caught.',
    category: 'Before You Push',
  },
  {
    id: 'video_pdf',
    label: 'Record demo video (≤ 5 min YouTube) and export PDF deck (≤ 50 MB)',
    detail: 'Include a real recording of the Band Desktop room handoffs and upload the PDF in the Starfield Labs form.',
    category: 'Before You Push',
  },
];

const DEFAULT_CHECKED: Record<string, boolean> = {
  mandates: true,
  cross_platform: true,
  no_secrets: true,
  docs: true,
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('files');
  const [selectedPath, setSelectedPath] = useState<string>('FACTORY.md');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [zipBusy, setZipBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [roomJson, setRoomJson] = useState<AttachedJson | null>(null);
  const [usageJson, setUsageJson] = useState<AttachedJson | null>(null);

  const [metrics, setMetrics] = useState<RunMetrics>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_METRICS);
      if (!saved) return DEFAULT_RUN_METRICS;
      const parsed = JSON.parse(saved) as Partial<RunMetrics>;
      return {
        ...DEFAULT_RUN_METRICS,
        ...parsed,
        repoUrl: parsed.repoUrl?.trim() ? parsed.repoUrl : DEFAULT_RUN_METRICS.repoUrl,
        videoUrl: parsed.videoUrl?.trim() ? parsed.videoUrl : DEFAULT_RUN_METRICS.videoUrl,
      };
    } catch {
      return DEFAULT_RUN_METRICS;
    }
  });

  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CHECKS);
      return saved ? { ...DEFAULT_CHECKED, ...JSON.parse(saved) } : DEFAULT_CHECKED;
    } catch {
      return DEFAULT_CHECKED;
    }
  });

  const roomInputRef = useRef<HTMLInputElement>(null);
  const usageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_METRICS, JSON.stringify(metrics));
    } catch {
      // Ignore storage quota errors in restricted browsing contexts.
    }
  }, [metrics]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CHECKS, JSON.stringify(checked));
    } catch {
      // Ignore storage quota errors in restricted browsing contexts.
    }
  }, [checked]);

  const files = useMemo(
    () => buildPackFiles(metrics, Boolean(roomJson), Boolean(usageJson)),
    [metrics, roomJson, usageJson]
  );

  const filteredFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return files;
    return files.filter(
      (f) => f.path.toLowerCase().includes(q) || f.description.toLowerCase().includes(q)
    );
  }, [files, searchQuery]);

  const activeFile = useMemo(() => {
    if (selectedPath === 'room.json' && roomJson) {
      return {
        path: 'room.json',
        description: 'Attached unmodified Band Desktop room export (kept in browser memory).',
        content: roomJson.content,
        status: 'Ready' as const,
      };
    }
    if (selectedPath === 'usage.json' && usageJson) {
      return {
        path: 'usage.json',
        description: 'Attached token and spend export from python -m harness usage.',
        content: usageJson.content,
        status: 'Ready' as const,
      };
    }
    return files.find((f) => f.path === selectedPath) ?? files[0];
  }, [files, selectedPath, roomJson, usageJson]);

  const completedChecks = CHECKLIST_ITEMS.filter((item) => checked[item.id]).length;
  const remainingPlaceholders = (
    files.find((f) => f.path === 'FACTORY.md')?.content.match(/\[FILL/g) ?? []
  ).length;

  const gitPushCommands = `git init
git add .
git status   # Confirm agent_config.yaml, .env, and .band-workspaces/ DO NOT appear
git commit -m "Add Dark Factory submission pack"
git branch -M main
git remote add origin ${metrics.repoUrl.trim() || 'https://github.com/<your-username>/<your-repo>.git'}
git push -u origin main`;

  function handleCopy(text: string, id: string) {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
  }

  function updateMetric<K extends keyof RunMetrics>(key: K, value: RunMetrics[K]) {
    setMetrics((prev) => ({ ...prev, [key]: value }));
  }

  function toggleCheck(id: string) {
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  async function handleJsonUpload(file: File | undefined, kind: 'room' | 'usage') {
    if (!file) return;
    setUploadError(null);
    try {
      const text = await file.text();
      JSON.parse(text);
      const record: AttachedJson = {
        name: kind === 'room' ? 'room.json' : 'usage.json',
        content: text,
        sizeBytes: file.size,
      };
      if (kind === 'room') {
        setRoomJson(record);
        setSelectedPath('room.json');
      } else {
        setUsageJson(record);
        setSelectedPath('usage.json');
      }
      if ((kind === 'room' && usageJson) || (kind === 'usage' && roomJson)) {
        setChecked((prev) => ({ ...prev, exports: true }));
      }
    } catch {
      setUploadError(`${file.name} is not valid JSON. Attach the unmodified export file.`);
    }
  }

  async function handleDownloadZip() {
    setZipBusy(true);
    try {
      const zip = new JSZip();
      for (const file of files) {
        zip.file(file.path, file.content);
      }
      if (roomJson) zip.file('room.json', roomJson.content);
      if (usageJson) zip.file('usage.json', usageJson.content);
      zip.file('presentation.pdf', getPresentationPdfBlob(metrics));
      const blob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(blob, 'dark-factory-submission.zip');
    } finally {
      setZipBusy(false);
    }
  }

  function handleDownloadSingle() {
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const name = activeFile.path.split('/').pop() ?? 'file.txt';
    downloadBlob(blob, name);
  }

  const navItems: Array<{ id: Tab; label: string }> = [
    { id: 'files', label: 'Files' },
    { id: 'metrics', label: 'Run Metrics' },
    { id: 'form', label: 'Form Copy' },
    { id: 'checklist', label: 'Checklist' },
  ];

  const titleLen = metrics.title.length;
  const summaryLen = metrics.summary.length;

  return (
    <div className="min-h-screen bg-[#0b0f17] text-slate-100 flex flex-col">
      {/* 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-20 bg-[#0b0f17]/95 backdrop-blur border-b border-slate-800 px-6 py-4 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => setActiveTab('files')}
          className="text-base font-semibold tracking-tight text-slate-100 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-sm"
        >
          Dark Factory Pack
        </button>

        <nav className="flex items-center gap-6 overflow-x-auto" aria-label="Workspace views">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`text-sm font-medium pb-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-sm ${
                  active
                    ? 'border-sky-400 text-slate-50'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={zipBusy}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-sky-500 text-slate-950 rounded-md hover:bg-sky-400 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
          >
            <FolderArchive className="w-4 h-4" />
            {zipBusy ? 'Packing...' : 'Download ZIP'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1360px] mx-auto px-6 py-6 flex flex-col gap-6">
        {/* Quiet Summary Strip */}
        <section className="grid grid-cols-2 md:grid-cols-4 border border-slate-800 rounded-lg bg-[#111827] divide-y md:divide-y-0 md:divide-x divide-slate-800">
          <div className="p-4">
            <p className="text-xs text-slate-400">Packaged files</p>
            <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-50">
              {files.length + (roomJson ? 1 : 0) + (usageJson ? 1 : 0)}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">0 live API keys</p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-400">Mandates ready</p>
            <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-50">4</p>
            <p className="mt-0.5 text-xs text-slate-400">Planner · Builder · Checker · Tester</p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-400">Open FACTORY.md fields</p>
            <p
              className={`mt-1 text-xl font-semibold font-mono tabular-nums ${
                remainingPlaceholders === 0 ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {remainingPlaceholders}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              {remainingPlaceholders === 0 ? 'All filled from your run' : 'Fill under Run Metrics'}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-400">Submission checklist</p>
            <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-50">
              {completedChecks}/{CHECKLIST_ITEMS.length}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              {roomJson && usageJson ? 'room.json & usage.json attached' : 'Attach live JSON exports'}
            </p>
          </div>
        </section>

        {/* Security Reminder */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border border-amber-500/30 bg-amber-500/5 rounded-lg text-sm">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <p className="text-slate-200">
              <span className="font-semibold text-amber-300">Rotate your Band API keys before pushing.</span>{' '}
              The <code className="font-mono text-xs text-amber-200">agent_config.yaml</code> you uploaded earlier is excluded from this pack and replaced with{' '}
              <code className="font-mono text-xs text-slate-200">agent_config.example.yaml</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('checklist')}
            className="text-xs font-medium text-amber-300 hover:text-amber-200 whitespace-nowrap shrink-0 cursor-pointer underline underline-offset-4"
          >
            Open checklist
          </button>
        </div>

        {/* FILES TAB */}
        {activeTab === 'files' && (
          <div className="grid grid-cols-1 lg:grid-cols-[290px_minmax(0,1fr)] gap-6 items-start">
            {/* Sidebar */}
            <aside className="border border-slate-800 rounded-lg bg-[#111827] flex flex-col overflow-hidden">
              <div className="p-3 border-b border-slate-800">
                <label className="relative block">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter files..."
                    className="w-full pl-8 pr-3 py-2 text-xs bg-[#0b0f17] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                  />
                </label>
              </div>

              <div className="divide-y divide-slate-800 max-h-[540px] overflow-y-auto">
                {FILE_GROUPS.map((group) => {
                  const groupFiles = filteredFiles.filter((f) => f.group === group);
                  if (groupFiles.length === 0) return null;
                  return (
                    <div key={group} className="p-2">
                      <p className="px-2 py-1.5 text-xs font-medium text-slate-400">{group}</p>
                      <div className="flex flex-col gap-0.5">
                        {groupFiles.map((file) => {
                          const isSelected = activeFile.path === file.path;
                          const isPy = file.path.endsWith('.py');
                          return (
                            <button
                              key={file.path}
                              type="button"
                              onClick={() => setSelectedPath(file.path)}
                              className={`w-full flex items-center justify-between gap-2 px-2 py-2 rounded-md text-left text-xs transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-sky-500/15 text-sky-200'
                                  : 'text-slate-300 hover:bg-slate-800/70'
                              }`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                {isPy ? (
                                  <FileCode2 className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                                ) : (
                                  <FileText className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                                )}
                                <span className="font-mono truncate">{file.path}</span>
                              </span>
                              <span
                                className={`text-[11px] shrink-0 ${
                                  file.status === 'Ready' ? 'text-emerald-400' : 'text-amber-400'
                                }`}
                              >
                                {file.status}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                {/* Attach Real Run Exports */}
                <div className="p-3 space-y-2">
                  <p className="px-1 text-xs font-medium text-slate-400">Attach live run exports</p>
                  <p className="px-1 text-[11px] text-slate-500 leading-relaxed">
                    Included directly in your ZIP download. Parsed locally in your browser.
                  </p>

                  <input
                    ref={roomInputRef}
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      handleJsonUpload(e.target.files?.[0], 'room');
                      e.target.value = '';
                    }}
                  />
                  <input
                    ref={usageInputRef}
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      handleJsonUpload(e.target.files?.[0], 'usage');
                      e.target.value = '';
                    }}
                  />

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        roomJson ? setSelectedPath('room.json') : roomInputRef.current?.click()
                      }
                      className="flex-1 flex items-center justify-between gap-2 px-2.5 py-2 text-xs rounded-md border border-slate-800 bg-[#0b0f17] text-slate-200 hover:border-slate-700 cursor-pointer"
                    >
                      <span className="flex items-center gap-2 font-mono truncate">
                        <Upload className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        room.json
                      </span>
                      <span className={roomJson ? 'text-emerald-400 text-[11px]' : 'text-slate-500 text-[11px]'}>
                        {roomJson ? formatBytes(roomJson.sizeBytes) : 'Add'}
                      </span>
                    </button>
                    {roomJson && (
                      <button
                        type="button"
                        aria-label="Remove room.json"
                        onClick={() => {
                          setRoomJson(null);
                          if (selectedPath === 'room.json') setSelectedPath('FACTORY.md');
                        }}
                        className="p-2 rounded-md border border-slate-800 text-slate-400 hover:text-red-400 hover:border-red-500/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        usageJson ? setSelectedPath('usage.json') : usageInputRef.current?.click()
                      }
                      className="flex-1 flex items-center justify-between gap-2 px-2.5 py-2 text-xs rounded-md border border-slate-800 bg-[#0b0f17] text-slate-200 hover:border-slate-700 cursor-pointer"
                    >
                      <span className="flex items-center gap-2 font-mono truncate">
                        <Upload className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        usage.json
                      </span>
                      <span className={usageJson ? 'text-emerald-400 text-[11px]' : 'text-slate-500 text-[11px]'}>
                        {usageJson ? formatBytes(usageJson.sizeBytes) : 'Add'}
                      </span>
                    </button>
                    {usageJson && (
                      <button
                        type="button"
                        aria-label="Remove usage.json"
                        onClick={() => {
                          setUsageJson(null);
                          if (selectedPath === 'usage.json') setSelectedPath('FACTORY.md');
                        }}
                        className="p-2 rounded-md border border-slate-800 text-slate-400 hover:text-red-400 hover:border-red-500/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {uploadError && (
                    <p className="px-1 text-[11px] text-red-400">{uploadError}</p>
                  )}
                </div>
              </div>
            </aside>

            {/* File Preview */}
            <section className="border border-slate-800 rounded-lg bg-[#111827] flex flex-col min-w-0 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-mono font-medium text-slate-50 truncate">
                      {activeFile.path}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span
                      className={`text-xs ${
                        activeFile.status === 'Ready' ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {activeFile.status}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-xs font-mono tabular-nums text-slate-400">
                      {activeFile.content.split('\n').length} lines
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">{activeFile.description}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopy(activeFile.content, activeFile.path)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-700 text-slate-200 hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    {copiedId === activeFile.path ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadSingle}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-700 text-slate-200 hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                </div>
              </div>

              <div className="p-5 bg-[#0b0f17] overflow-auto max-h-[600px]">
                <pre className="font-mono text-xs leading-relaxed text-slate-200 whitespace-pre">
                  {activeFile.content}
                </pre>
              </div>
            </section>
          </div>
        )}

        {/* RUN METRICS TAB */}
        {activeTab === 'metrics' && (
          <div className="border border-slate-800 rounded-lg bg-[#111827] p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <h1 className="text-lg font-semibold text-slate-50">Populate FACTORY.md from your real run</h1>
                <p className="text-sm text-slate-400 mt-1">
                  No run numbers are fabricated. Enter the actual figures from <code className="font-mono text-xs text-slate-200">room.json</code> and <code className="font-mono text-xs text-slate-200">python -m harness usage</code> — changes update your file preview and ZIP immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedPath('FACTORY.md');
                  setActiveTab('files');
                }}
                className="px-3 py-2 text-xs font-medium border border-slate-700 rounded-md text-slate-200 hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                Preview FACTORY.md
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { key: 'finalStage' as const, label: 'Final stage reached', placeholder: 'e.g. stage-1' },
                { key: 'totalRuns' as const, label: 'Total autonomous runs', placeholder: 'e.g. 3' },
                { key: 'wallTime' as const, label: 'Total wall-clock time', placeholder: 'e.g. 11m 42s' },
                { key: 'totalTokens' as const, label: 'Total tokens used', placeholder: 'From usage.json' },
                { key: 'totalSpend' as const, label: 'Total spend (USD)', placeholder: 'e.g. $0.48' },
                { key: 'repoUrl' as const, label: 'Public GitHub repo URL', placeholder: 'https://github.com/user/repo' },
              ].map((field) => (
                <label key={field.key} className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-300">{field.label}</span>
                  <input
                    type="text"
                    value={metrics[field.key]}
                    onChange={(e) => updateMetric(field.key, e.target.value)}
                    placeholder={field.placeholder}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#0b0f17] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
                  />
                </label>
              ))}
            </div>

            {/* Per-seat usage grid */}
            <div className="space-y-3 pt-2 border-t border-slate-800">
              <h2 className="text-sm font-semibold text-slate-100">Per-seat usage</h2>
              <div className="overflow-x-auto border border-slate-800 rounded-md">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-[#0b0f17] text-slate-400">
                    <tr>
                      <th className="py-2.5 px-3 font-medium">Seat</th>
                      <th className="py-2.5 px-3 font-medium">Turns</th>
                      <th className="py-2.5 px-3 font-medium">Input tokens</th>
                      <th className="py-2.5 px-3 font-medium">Output tokens</th>
                      <th className="py-2.5 px-3 font-medium">Spend (USD)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {[
                      {
                        name: 'Planner Agent',
                        turns: 'plannerTurns' as const,
                        inTok: 'plannerIn' as const,
                        outTok: 'plannerOut' as const,
                        spend: 'plannerSpend' as const,
                      },
                      {
                        name: 'Builder Agent',
                        turns: 'builderTurns' as const,
                        inTok: 'builderIn' as const,
                        outTok: 'builderOut' as const,
                        spend: 'builderSpend' as const,
                      },
                      {
                        name: 'Checker Agent',
                        turns: 'checkerTurns' as const,
                        inTok: 'checkerIn' as const,
                        outTok: 'checkerOut' as const,
                        spend: 'checkerSpend' as const,
                      },
                    ].map((seat) => (
                      <tr key={seat.name}>
                        <td className="py-2 px-3 font-medium text-slate-200 whitespace-nowrap">
                          {seat.name}
                        </td>
                        {(['turns', 'inTok', 'outTok', 'spend'] as const).map((col) => (
                          <td key={col} className="py-2 px-3">
                            <input
                              type="text"
                              value={metrics[seat[col]]}
                              onChange={(e) => updateMetric(seat[col], e.target.value)}
                              placeholder="—"
                              className="w-28 px-2 py-1 font-mono tabular-nums bg-[#0b0f17] border border-slate-800 rounded text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                    <tr>
                      <td className="py-2 px-3 font-medium text-slate-200 whitespace-nowrap">
                        Tester Agent
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          value={metrics.testerTurns}
                          onChange={(e) => updateMetric('testerTurns', e.target.value)}
                          placeholder="—"
                          className="w-28 px-2 py-1 font-mono tabular-nums bg-[#0b0f17] border border-slate-800 rounded text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
                        />
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums text-slate-500">0</td>
                      <td className="py-2 px-3 font-mono tabular-nums text-slate-500">0</td>
                      <td className="py-2 px-3 font-mono tabular-nums text-slate-500">$0.00</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-medium text-slate-200 whitespace-nowrap">
                        Driver Agent
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          value={metrics.driverTurns}
                          onChange={(e) => updateMetric('driverTurns', e.target.value)}
                          placeholder="—"
                          className="w-28 px-2 py-1 font-mono tabular-nums bg-[#0b0f17] border border-slate-800 rounded text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
                        />
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums text-slate-500">0</td>
                      <td className="py-2 px-3 font-mono tabular-nums text-slate-500">0</td>
                      <td className="py-2 px-3 font-mono tabular-nums text-slate-500">$0.00</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Caught defect row */}
            <div className="space-y-3 pt-2 border-t border-slate-800">
              <h2 className="text-sm font-semibold text-slate-100">Defect caught autonomously</h2>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs text-slate-300">Run tag</span>
                  <input
                    type="text"
                    value={metrics.defectTag}
                    onChange={(e) => updateMetric('defectTag', e.target.value)}
                    placeholder="e.g. a1b2c3"
                    className="w-full px-3 py-2 text-xs font-mono bg-[#0b0f17] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs text-slate-300">Round</span>
                  <input
                    type="text"
                    value={metrics.defectRound}
                    onChange={(e) => updateMetric('defectRound', e.target.value)}
                    placeholder="1, 2, or 3"
                    className="w-full px-3 py-2 text-xs font-mono bg-[#0b0f17] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs text-slate-300">Caught by</span>
                  <select
                    value={metrics.defectCatcher}
                    onChange={(e) => updateMetric('defectCatcher', e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#0b0f17] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-sky-500"
                  >
                    <option value="Tester Agent">Tester Agent</option>
                    <option value="Checker Agent">Checker Agent</option>
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs text-slate-300">Final verdict</span>
                  <select
                    value={metrics.defectVerdict}
                    onChange={(e) => updateMetric('defectVerdict', e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#0b0f17] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-sky-500"
                  >
                    <option value="Pass">Pass</option>
                    <option value="Fail">Fail</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs text-slate-300">Defect / verbatim test error</span>
                  <textarea
                    rows={2}
                    value={metrics.defectSummary}
                    onChange={(e) => updateMetric('defectSummary', e.target.value)}
                    placeholder="Paste verbatim error or Checker finding from room.json"
                    className="w-full px-3 py-2 text-xs font-mono bg-[#0b0f17] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs text-slate-300">How Builder Agent fixed it</span>
                  <textarea
                    rows={2}
                    value={metrics.defectFix}
                    onChange={(e) => updateMetric('defectFix', e.target.value)}
                    placeholder="Describe the change shipped in the next round"
                    className="w-full px-3 py-2 text-xs bg-[#0b0f17] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
                  />
                </label>
              </div>
            </div>
          </div>
        )}

        {/* FORM COPY TAB */}
        {activeTab === 'form' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <section className="border border-slate-800 rounded-lg bg-[#111827] p-6 space-y-5">
              <h1 className="text-lg font-semibold text-slate-50">Submission form copy</h1>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="form-title" className="font-medium text-slate-300">
                    Project title
                  </label>
                  <div className="flex items-center gap-3">
                    <span
                      className={`font-mono tabular-nums ${
                        titleLen > 80 ? 'text-red-400' : 'text-slate-400'
                      }`}
                    >
                      {titleLen}/80
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(metrics.title, 'title')}
                      className="text-sky-400 hover:text-sky-300 cursor-pointer"
                    >
                      {copiedId === 'title' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
                <input
                  id="form-title"
                  type="text"
                  value={metrics.title}
                  onChange={(e) => updateMetric('title', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0b0f17] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="form-summary" className="font-medium text-slate-300">
                    Short summary
                  </label>
                  <div className="flex items-center gap-3">
                    <span
                      className={`font-mono tabular-nums ${
                        summaryLen > 280 ? 'text-red-400' : 'text-slate-400'
                      }`}
                    >
                      {summaryLen}/280
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(metrics.summary, 'summary')}
                      className="text-sky-400 hover:text-sky-300 cursor-pointer"
                    >
                      {copiedId === 'summary' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
                <textarea
                  id="form-summary"
                  rows={4}
                  value={metrics.summary}
                  onChange={(e) => updateMetric('summary', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0b0f17] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="form-repo" className="font-medium text-slate-300">
                    Repository (Links)
                  </label>
                  {metrics.repoUrl.trim() && (
                    <button
                      type="button"
                      onClick={() => handleCopy(metrics.repoUrl, 'repo')}
                      className="text-sky-400 hover:text-sky-300 cursor-pointer"
                    >
                      {copiedId === 'repo' ? 'Copied' : 'Copy'}
                    </button>
                  )}
                </div>
                <input
                  id="form-repo"
                  type="url"
                  value={metrics.repoUrl}
                  onChange={(e) => updateMetric('repoUrl', e.target.value)}
                  placeholder="https://github.com/<your-username>/<your-repo>"
                  className="w-full px-3 py-2 text-sm font-mono bg-[#0b0f17] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="form-video" className="font-medium text-slate-300">
                    YouTube link (Video, ≤ 5 min)
                  </label>
                  {metrics.videoUrl.trim() && (
                    <button
                      type="button"
                      onClick={() => handleCopy(metrics.videoUrl, 'video')}
                      className="text-sky-400 hover:text-sky-300 cursor-pointer"
                    >
                      {copiedId === 'video' ? 'Copied' : 'Copy'}
                    </button>
                  )}
                </div>
                <input
                  id="form-video"
                  type="url"
                  value={metrics.videoUrl}
                  onChange={(e) => updateMetric('videoUrl', e.target.value)}
                  placeholder="https://youtu.be/..."
                  className="w-full px-3 py-2 text-sm font-mono bg-[#0b0f17] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-slate-200">
                    Your presentation, as a PDF (7 slides, 16:9)
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Generated live from your Title, Summary, links, and Run Metrics. Also bundled in the ZIP.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => downloadPresentationPdf(metrics)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-sky-500 text-slate-950 rounded-md hover:bg-sky-400 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Presentation className="w-4 h-4" />
                  Download PDF
                </button>
              </div>
            </section>

            <section className="border border-slate-800 rounded-lg bg-[#111827] p-6 space-y-5">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-lg font-semibold text-slate-50">Git push commands</h2>
                <button
                  type="button"
                  onClick={() => handleCopy(gitPushCommands, 'git')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-700 rounded-md text-slate-200 hover:bg-slate-800 cursor-pointer"
                >
                  {copiedId === 'git' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <pre className="p-4 rounded-md bg-[#0b0f17] border border-slate-800 font-mono text-xs leading-relaxed text-slate-200 overflow-x-auto">
                {gitPushCommands}
              </pre>
              <p className="text-xs text-slate-400 leading-relaxed">
                Unzip <code className="font-mono text-slate-200">dark-factory-submission.zip</code> into an empty folder, drop in your real <code className="font-mono text-slate-200">stage-1/</code> directory (plus <code className="font-mono text-slate-200">room.json</code> and <code className="font-mono text-slate-200">usage.json</code> if not already attached in Files), then run the commands above.
              </p>
            </section>
          </div>
        )}

        {/* CHECKLIST TAB */}
        {activeTab === 'checklist' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {(['Ready in Pack', 'Before You Push'] as const).map((cat) => (
              <section key={cat} className="border border-slate-800 rounded-lg bg-[#111827] overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-50">{cat}</h2>
                  <span className="text-xs font-mono tabular-nums text-slate-400">
                    {CHECKLIST_ITEMS.filter((i) => i.category === cat && checked[i.id]).length}/
                    {CHECKLIST_ITEMS.filter((i) => i.category === cat).length}
                  </span>
                </div>
                <div className="divide-y divide-slate-800">
                  {CHECKLIST_ITEMS.filter((i) => i.category === cat).map((item) => {
                    const isDone = Boolean(checked[item.id]);
                    return (
                      <label
                        key={item.id}
                        className="flex items-start gap-3 px-5 py-4 cursor-pointer hover:bg-slate-800/40 transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={isDone}
                          onChange={() => toggleCheck(item.id)}
                          className="mt-1 h-4 w-4 rounded border-slate-600 bg-[#0b0f17] accent-sky-500 cursor-pointer shrink-0"
                        />
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-medium ${
                              isDone ? 'text-slate-400 line-through' : 'text-slate-100'
                            }`}
                          >
                            {item.label}
                          </p>
                          <p className="mt-1 text-xs text-slate-400 leading-relaxed">{item.detail}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
