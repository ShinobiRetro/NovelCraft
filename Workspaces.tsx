import { useMemo, useRef, useState } from "react";
import type { Doc, Project, ToolId } from "../types";
import {
  draftWords,
  docWords,
  draftIds,
  formatDate,
  formatNumber,
  isDescendantOf,
  labelOf,
  pathOf,
  readingMinutes,
  relativeDate,
  statusOf,
  stripHtml,
  subtreeWords,
  todayKey,
} from "../util";
import { FormatBar } from "./FormatBar";
import { Icon } from "./Icon";
import { RichText } from "./RichText";

function WorkspaceHeader({
  eyebrow,
  title,
  meta,
  onToggleInspector,
  inspectorOpen,
  onClose,
  right,
}: {
  eyebrow: string;
  title: string;
  meta?: string;
  onToggleInspector: () => void;
  inspectorOpen: boolean;
  onClose?: () => void;
  right?: React.ReactNode;
}) {
  return (
    <header className="editor-head workspace-head">
      <div className="editor-head-top">
        <span className="crumbs">
          <span className="crumb">
            <span className="crumb-current">{eyebrow}</span>
          </span>
        </span>
        <div className="head-actions">
          {right}
          <button
            className={`icon-btn ${inspectorOpen ? "is-on" : ""}`}
            title="Inspector (Alt+Shift+I)"
            onClick={onToggleInspector}
          >
            <Icon name="panelRight" size={16} />
          </button>
          {onClose ? (
            <button className="icon-btn" title="Close" onClick={onClose}>
              <Icon name="x" size={15} />
            </button>
          ) : null}
        </div>
      </div>
      <div className="editor-title-row">
        <h2 className="editor-title-static">{title}</h2>
        {meta ? <span className="head-meta">{meta}</span> : null}
      </div>
    </header>
  );
}

function initials(name: string): string {
  return name
    .replace(/^(the|a|an)\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/* ------------------------- Characters & Places ------------------------- */

const CHARACTER_FIELDS = [
  { key: "Role", label: "Role" },
  { key: "Age", label: "Age" },
  { key: "Want", label: "Want" },
  { key: "Flaw", label: "Flaw" },
  { key: "Voice", label: "Voice" },
  { key: "Arc", label: "Arc" },
];

const PLACE_FIELDS = [
  { key: "Kind", label: "Kind" },
  { key: "Region", label: "Region" },
  { key: "Mood", label: "Mood" },
  { key: "Season", label: "Season" },
  { key: "Landmark", label: "Landmark" },
];

export function SheetsWorkspace({
  project,
  folderId,
  mode,
  inspectedId,
  onInspect,
  onOpenDoc,
  updateDoc,
  addDoc,
  onToggleInspector,
  inspectorOpen,
  onChangeTool,
}: {
  project: Project;
  folderId: string;
  mode: "characters" | "world";
  inspectedId: string;
  onInspect: (id: string) => void;
  onOpenDoc: (id: string) => void;
  updateDoc: (id: string, patch: Partial<Doc>, touch?: boolean) => void;
  addDoc: (
    parentId: string,
    kind: "text" | "folder",
    title: string,
    extra?: Partial<Doc>,
  ) => string;
  onToggleInspector: () => void;
  inspectorOpen: boolean;
  onChangeTool: (tool: ToolId) => void;
}) {
  const folder = project.docs[folderId];
  const sheets = (folder?.children ?? [])
    .map((id) => project.docs[id])
    .filter(Boolean);
  const active =
    sheets.find((doc) => doc.id === inspectedId) ?? sheets[0] ?? null;
  const fields = mode === "characters" ? CHARACTER_FIELDS : PLACE_FIELDS;
  const label = mode === "characters" ? "Character" : "Place";
  const lastHost = useRef<HTMLElement | null>(null);

  const addSheet = () => {
    const id = addDoc(folderId, "text", `New ${label}`, {
      includeInCompile: false,
      icon: mode === "characters" ? "user" : "pin",
      statusId: "todo",
      custom:
        mode === "characters"
          ? { Role: "", Age: "", Want: "", Flaw: "", Voice: "", Arc: "" }
          : { Kind: "", Region: "", Mood: "", Season: "", Landmark: "" },
    });
    onInspect(id);
    window.setTimeout(() => {
      const input = document.querySelector<HTMLInputElement>(`[data-sheet-name="${id}"]`);
      input?.focus();
      input?.select();
    }, 40);
  };

  const afterCommand = () => {
    const host = lastHost.current;
    const id = host?.dataset.docId;
    if (host && id) updateDoc(id, { content: host.innerHTML }, false);
  };

  if (!folder) {
    return (
      <div className="empty-stage">
        <Icon name="users" size={40} />
        <h2>The {mode} folder is missing</h2>
        <p>Create a folder with the {mode} icon in the binder to use this tool.</p>
        <button className="ghost-btn" onClick={() => onChangeTool("write")}>
          Back to writing
        </button>
      </div>
    );
  }

  return (
    <div className="group-view sheets-view">
      <WorkspaceHeader
        eyebrow={`Project / ${folder.title}`}
        title={folder.title}
        meta={`${sheets.length} ${sheets.length === 1 ? label.toLowerCase() : `${label.toLowerCase()}s`}`}
        onToggleInspector={onToggleInspector}
        inspectorOpen={inspectorOpen}
        right={
          <button className="ghost-btn" onClick={addSheet}>
            <Icon name="plus" size={14} /> New {label.toLowerCase()}
          </button>
        }
      />
      <div className="sheets-layout">
        <div className="sheet-list">
          <div className="sheet-grid">
            {sheets.map((sheet) => {
              const sheetLabel = labelOf(project, sheet);
              const status = statusOf(project, sheet);
              return (
                <button
                  key={sheet.id}
                  className={`sheet-card ${active?.id === sheet.id ? "active" : ""}`}
                  onClick={() => onInspect(sheet.id)}
                  onDoubleClick={() => onOpenDoc(sheet.id)}
                >
                  <span
                    className="sheet-medallion"
                    style={{
                      background: sheetLabel?.color
                        ? `${sheetLabel.color}22`
                        : "rgba(255,255,255,.06)",
                      color: sheetLabel?.color ?? "var(--accent)",
                      borderColor: sheetLabel?.color
                        ? `${sheetLabel.color}66`
                        : "rgba(255,255,255,.12)",
                    }}
                  >
                    {initials(sheet.title)}
                  </span>
                  <span className="sheet-name">{sheet.title}</span>
                  <span className="sheet-role">{sheet.custom.Role || sheet.custom.Kind || "—"}</span>
                  <span className="sheet-line">
                    {sheet.synopsis || stripHtml(sheet.content).slice(0, 90) || "No sketch yet."}
                  </span>
                  <span className="sheet-foot">
                    <span className="sheet-status">{status?.name ?? "No status"}</span>
                    <span>{formatNumber(docWords(sheet))} w</span>
                  </span>
                </button>
              );
            })}
            {sheets.length === 0 ? (
              <button className="sheet-card sheet-add" onClick={addSheet}>
                <Icon name="plus" size={22} />
                <span className="sheet-name">Add the first {label.toLowerCase()}</span>
                <span className="sheet-line">
                  Sketches live outside the draft and never compile.
                </span>
              </button>
            ) : null}
          </div>
          <div className="sheet-list-foot">
            <Icon name="bookmark" size={13} />
            <span>
              {mode === "characters"
                ? "Keep wants in the present tense; a character is what they are trying to get."
                : "A place is a pressure on the scene: weather, money, who owns the door."}
            </span>
          </div>
        </div>

        {active ? (
          <div className="sheet-detail">
            <div className="sheet-detail-head">
              <span className="field-label">{label} sheet</span>
              <button className="ghost-btn small" onClick={() => onOpenDoc(active.id)}>
                Open in editor <Icon name="arrowRight" size={12} />
              </button>
            </div>
            <div className="sheet-detail-title">
              <input
                data-sheet-name={active.id}
                className="sheet-name-input"
                value={active.title}
                onChange={(event) => updateDoc(active.id, { title: event.target.value })}
                aria-label={`${label} name`}
              />
              <span className="sheet-detail-words">
                {formatNumber(docWords(active))} words · edited {relativeDate(active.modified)}
              </span>
            </div>

            <div className="sheet-fields">
              {fields.map((field) => (
                <label key={field.key} className="sheet-field">
                  <span>{field.label}</span>
                  <input
                    value={active.custom[field.key] ?? ""}
                    placeholder="—"
                    onChange={(event) =>
                      updateDoc(active.id, {
                        custom: { ...active.custom, [field.key]: event.target.value },
                      })
                    }
                  />
                </label>
              ))}
            </div>

            <label className="field-label">Synopsis</label>
            <textarea
              className="sheet-synopsis"
              value={active.synopsis}
              placeholder="One or two lines for the corkboard and outliner."
              onChange={(event) => updateDoc(active.id, { synopsis: event.target.value })}
            />

            <div className="sheet-description">
              <div className="field-label">Sketch</div>
              <FormatBar onAfterCommand={afterCommand} />
              <div
                className="sheet-editor"
                onFocusCapture={(event) => {
                  const host = (event.target as HTMLElement).closest("[data-doc-id]");
                  if (host) lastHost.current = host as HTMLElement;
                }}
              >
                <RichText
                  key={`${active.id}:${active.rev}`}
                  docId={active.id}
                  html={active.content}
                  onChange={(html) => updateDoc(active.id, { content: html }, false)}
                  placeholder="Background, mannerisms, the thing they would never say aloud…"
                />
              </div>
            </div>

            <div className="sheet-detail-foot">
              <select
                className="foot-select"
                value={active.labelId}
                onChange={(event) => updateDoc(active.id, { labelId: event.target.value })}
              >
                <option value="">No Label</option>
                {project.labels.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
              <select
                className="foot-select"
                value={active.statusId}
                onChange={(event) => updateDoc(active.id, { statusId: event.target.value })}
              >
                {project.statuses.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <span className="foot-spacer" />
              <span className="muted">Created {formatDate(active.created)}</span>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* ------------------------------- Research ------------------------------ */

const NAME_POOLS: Record<string, { given: string[]; family: string[] }> = {
  Coastal: {
    given: [
      "Mira", "Halden", "Sable", "Corin", "Ada", "Jory", "Nell", "Tobias", "Wren",
      "Isolde", "Bram", "Maren", "Elias", "Tamsin", "Rook", "Ivy", "Cass", "Odile",
      "Pike", "Ansel", "Neve", "Dorian", "Lark", "Silas",
    ],
    family: [
      "Vane", "Rook", "Morrow", "Quill", "Hale", "Cinder", "Fen", "Barrow",
      "Tidewell", "Gale", "Ashby", "Salt", "Wick", "Marsh", "Crane", "Bell",
      "Dunmore", "Reeve", "Holt", "Pell",
    ],
  },
  Northern: {
    given: [
      "Astrid", "Bjorn", "Sigrid", "Torv", "Yrsa", "Leif", "Runa", "Hakon",
      "Solveig", "Eirik", "Freya", "Ulf", "Ingrid", "Sten", "Liv", "Anders",
      "Thora", "Kettil", "Ase", "Gunnar",
    ],
    family: [
      "Skalder", "Vinter", "Havn", "Fjell", "Ravn", "Nord", "Isberg", "Storm",
      "Dahl", "Ek", "Lund", "Berg", "Skar", "Vik", "Hald", "Frost",
    ],
  },
  Court: {
    given: [
      "Aurelia", "Cassian", "Lucien", "Ophelia", "Reginald", "Vivienne", "Ambrose",
      "Cordelia", "Julian", "Rosalind", "Sebastian", "Beatrix", "Edmund", "Lavinia",
      "Percival", "Marguerite", "Alistair", "Seraphine", "Leopold", "Isabeau",
    ],
    family: [
      "Ashcombe", "Bellamy", "Cranmere", "Duvall", "Ellsworth", "Fairholt",
      "Greymont", "Harrowgate", "Islington", "Kingsley", "Larkspur", "Montague",
      "Norwood", "Pemberly", "Ravensworth", "Stirling", "Thorne", "Valcourt",
    ],
  },
  Saltfolk: {
    given: [
      "Gull", "Pell", "Nib", "Maud", "Tam", "Crook", "Brine", "Lottie", "Sparrow",
      "Dune", "Kit", "Moss", "Onion", "Peg", "Rue", "Scrap", "Tess", "Wade",
      "Yarrow", "Flint",
    ],
    family: [
      "Sallow", "Netter", "Cobb", "Drift", "Gutter", "Hake", "Lobster", "Mudde",
      "Oar", "Plaice", "Rope", "Scale", "Trawl", "Wether", "Wrack", "Yarn",
    ],
  },
};

function generateNames(pool: string, count: number): string[] {
  const source = NAME_POOLS[pool] ?? NAME_POOLS.Coastal;
  const names = new Set<string>();
  let guard = 0;
  while (names.size < count && guard < 200) {
    guard += 1;
    const given = source.given[Math.floor(Math.random() * source.given.length)];
    const family = source.family[Math.floor(Math.random() * source.family.length)];
    names.add(`${given} ${family}`);
  }
  return [...names];
}

export function ResearchWorkspace({
  project,
  folderId,
  inspectedId,
  onInspect,
  onOpenDoc,
  updateDoc,
  addDoc,
  onToggleInspector,
  inspectorOpen,
}: {
  project: Project;
  folderId: string;
  inspectedId: string;
  onInspect: (id: string) => void;
  onOpenDoc: (id: string) => void;
  updateDoc: (id: string, patch: Partial<Doc>, touch?: boolean) => void;
  addDoc: (
    parentId: string,
    kind: "text" | "folder",
    title: string,
    extra?: Partial<Doc>,
  ) => string;
  onToggleInspector: () => void;
  inspectorOpen: boolean;
}) {
  const folder = project.docs[folderId];
  const [pool, setPool] = useState<keyof typeof NAME_POOLS>("Coastal");
  const [names, setNames] = useState<string[]>(() => generateNames("Coastal", 6));
  const [copied, setCopied] = useState<string | null>(null);
  const [tab, setTab] = useState<"notes" | "generator">("notes");
  const lastHost = useRef<HTMLElement | null>(null);

  const notes = useMemo(() => {
    const out: Doc[] = [];
    const walk = (id: string) => {
      const doc = project.docs[id];
      if (!doc) return;
      if (doc.kind === "text") out.push(doc);
      doc.children.forEach(walk);
    };
    (folder?.children ?? []).forEach(walk);
    return out;
  }, [folder, project]);

  const active = notes.find((doc) => doc.id === inspectedId) ?? notes[0] ?? null;

  const addNote = () => {
    const id = addDoc(folderId, "text", "New Note", {
      includeInCompile: false,
      icon: "note",
      statusId: "todo",
    });
    onInspect(id);
    window.setTimeout(() => {
      const input = document.querySelector<HTMLInputElement>(`[data-research-title="${id}"]`);
      input?.focus();
      input?.select();
    }, 40);
  };

  const afterCommand = () => {
    const host = lastHost.current;
    const id = host?.dataset.docId;
    if (host && id) updateDoc(id, { content: host.innerHTML }, false);
  };

  const copyName = async (name: string) => {
    try {
      await navigator.clipboard.writeText(name);
      setCopied(name);
      window.setTimeout(() => setCopied(null), 1300);
    } catch {
      setCopied(name);
    }
  };

  if (!folder) {
    return <div className="empty-stage">The Research folder is missing.</div>;
  }

  return (
    <div className="group-view research-view">
      <WorkspaceHeader
        eyebrow="Project / Research"
        title="Research"
        meta={`${notes.length} notes`}
        onToggleInspector={onToggleInspector}
        inspectorOpen={inspectorOpen}
        right={
          <button className="ghost-btn" onClick={addNote}>
            <Icon name="plus" size={14} /> New note
          </button>
        }
      />
      <div className="research-layout">
        <aside className="research-list">
          <div className="research-list-head">Reference shelf</div>
          {notes.map((note) => (
            <button
              key={note.id}
              className={`research-item ${active?.id === note.id ? "active" : ""}`}
              onClick={() => onInspect(note.id)}
            >
              <Icon name="note" size={14} />
              <span className="research-item-body">
                <span className="research-item-title">{note.title}</span>
                <span className="research-item-meta">
                  {formatNumber(docWords(note))} words · {relativeDate(note.modified)}
                </span>
              </span>
            </button>
          ))}
          {notes.length === 0 ? (
            <div className="binder-empty">
              <Icon name="flask" size={18} />
              <p>No notes yet.</p>
            </div>
          ) : null}
        </aside>

        <div className="research-main">
          {active ? (
            <>
              <div className="research-doc-head">
                <input
                  data-research-title={active.id}
                  className="research-title-input"
                  value={active.title}
                  onChange={(event) => updateDoc(active.id, { title: event.target.value })}
                  aria-label="Research title"
                />
                <span className="head-meta">{formatNumber(docWords(active))} words</span>
                <div className="head-spacer" />
                <button className="ghost-btn small" onClick={() => onOpenDoc(active.id)}>
                  Open in editor <Icon name="arrowRight" size={12} />
                </button>
              </div>
              <FormatBar onAfterCommand={afterCommand} />
              <div
                className="research-editor"
                onFocusCapture={(event) => {
                  const host = (event.target as HTMLElement).closest("[data-doc-id]");
                  if (host) lastHost.current = host as HTMLElement;
                }}
              >
                <RichText
                  key={`${active.id}:${active.rev}`}
                  docId={active.id}
                  html={active.content}
                  onChange={(html) => updateDoc(active.id, { content: html }, false)}
                  placeholder="Reference material, continuity, a fact you must not lose…"
                />
              </div>
              <div className="research-status">
                <span>{formatNumber(docWords(active))} words</span>
                <span className="foot-sep" />
                <span>{readingMinutes(docWords(active))} min read</span>
                <span className="foot-spacer" />
                <span className="muted">Modified {relativeDate(active.modified)}</span>
              </div>
            </>
          ) : (
            <div className="empty-stage small">
              <Icon name="flask" size={30} />
              <h3>No research selected</h3>
              <p>Add a note for the facts, names and places you need at hand.</p>
              <button className="ghost-btn" onClick={addNote}>
                <Icon name="plus" size={13} /> New note
              </button>
            </div>
          )}

          <div className="tools-dock">
            <div className="dock-tabs">
              <button
                className={`dock-tab ${tab === "notes" ? "active" : ""}`}
                onClick={() => setTab("notes")}
              >
                <Icon name="note" size={14} /> Project notes
              </button>
              <button
                className={`dock-tab ${tab === "generator" ? "active" : ""}`}
                onClick={() => setTab("generator")}
              >
                <Icon name="sparkles" size={14} /> Name generator
              </button>
            </div>
            {tab === "notes" ? (
              <div className="dock-pane">
                <textarea
                  className="project-notes"
                  value={folder.notes}
                  placeholder="Anything true of the whole project: rules, promises, deadlines…"
                  onChange={(event) => updateDoc(folder.id, { notes: event.target.value })}
                />
              </div>
            ) : (
              <div className="dock-pane generator">
                <div className="generator-controls">
                  <label>
                    <span>Naming pool</span>
                    <select
                      className="field-select"
                      value={pool}
                      onChange={(event) => {
                        const value = event.target.value as keyof typeof NAME_POOLS;
                        setPool(value);
                        setNames(generateNames(value, 6));
                      }}
                    >
                      {Object.keys(NAME_POOLS).map((key) => (
                        <option key={key} value={key}>
                          {key}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="primary-btn small"
                    onClick={() => setNames(generateNames(pool, 6))}
                  >
                    <Icon name="sparkles" size={13} /> Roll names
                  </button>
                </div>
                <div className="name-results">
                  {names.map((name) => (
                    <button
                      key={name}
                      className={`name-chip ${copied === name ? "copied" : ""}`}
                      onClick={() => copyName(name)}
                      title="Copy name"
                    >
                      {copied === name ? "Copied" : name}
                    </button>
                  ))}
                </div>
                <p className="generator-hint">
                  Click a name to copy it. Names are invented combinations, not real people.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------- Targets ------------------------------ */

export function TargetsWorkspace({
  project,
  onToggleInspector,
  inspectorOpen,
  patchProject,
  updateDoc,
}: {
  project: Project;
  onToggleInspector: () => void;
  inspectorOpen: boolean;
  patchProject: (patch: Partial<Project>) => void;
  updateDoc: (id: string, patch: Partial<Doc>, touch?: boolean) => void;
}) {
  const words = draftWords(project);
  const remaining = Math.max(0, project.draftTarget - words);
  const sessionWords = words - project.session.startWords;
  const deadline = project.deadline ? new Date(`${project.deadline}T12:00:00`) : null;
  const daysLeft =
    deadline && !Number.isNaN(deadline.getTime())
      ? Math.max(0, Math.ceil((deadline.getTime() - Date.now()) / 86_400_000))
      : null;
  const perDay = daysLeft ? Math.ceil(remaining / Math.max(1, daysLeft)) : 0;
  const draftSet = new Set(draftIds(project));
  const manuscript = project.docs["manuscript"];
  const chapters = (manuscript?.children ?? []).flatMap(function collect(id): Doc[] {
    const doc = project.docs[id];
    if (!doc || !draftSet.has(id)) return [];
    if (doc.structure === "chapter") return [doc];
    return doc.children.flatMap(collect);
  });
  const maxChapter = Math.max(1, ...chapters.map((c) => subtreeWords(project, c.id)));
  const progress = Math.min(100, (words / Math.max(1, project.draftTarget)) * 100);

  return (
    <div className="group-view targets-view">
      <WorkspaceHeader
        eyebrow="Project / Targets"
        title="Project Targets"
        meta={`${formatNumber(words)} of ${formatNumber(project.draftTarget)} words`}
        onToggleInspector={onToggleInspector}
        inspectorOpen={inspectorOpen}
      />
      <div className="targets-scroll">
        <div className="target-hero">
          <div className="target-ring-wrap">
            <div
              className="target-ring"
              style={{
                background: `conic-gradient(var(--accent) ${progress * 3.6}deg, #34383E 0deg)`,
              }}
            >
              <div className="target-ring-inner">
                <strong>{Math.round(progress)}%</strong>
                <span>of draft goal</span>
              </div>
            </div>
          </div>
          <div className="target-hero-copy">
            <h3>
              {formatNumber(remaining)} words to go.
            </h3>
            <p>
              {deadline
                ? `Deadline ${formatDate(deadline.toISOString())} · ${daysLeft} days left · ${formatNumber(perDay)} words a day to finish.`
                : "Set a deadline to see the daily pace."}
            </p>
            <div className="target-bar">
              <div className="target-bar-fill" style={{ width: `${progress}%` }} />
            </div>
            <div className="target-bar-legend">
              <span>{formatNumber(words)} written</span>
              <span>{formatNumber(project.draftTarget)} target</span>
            </div>
          </div>
          <div className="target-session">
            <span className="target-session-label">This session · {todayKey()}</span>
            <strong>
              {sessionWords >= 0 ? "+" : ""}
              {formatNumber(sessionWords)}
            </strong>
            <span className="muted">of {formatNumber(project.sessionTarget)} words</span>
            <div className="target-session-bar">
              <div
                style={{
                  width: `${Math.min(
                    100,
                    (Math.max(0, sessionWords) / Math.max(1, project.sessionTarget)) * 100,
                  )}%`,
                }}
              />
            </div>
            <button
              className="ghost-btn small"
              onClick={() =>
                patchProject({
                  session: { date: todayKey(), startWords: words },
                })
              }
            >
              <Icon name="rotate" size={12} /> Reset session
            </button>
          </div>
        </div>

        <div className="target-settings">
          <label>
            <span>Draft word target</span>
            <input
              type="number"
              min={0}
              step={1000}
              value={project.draftTarget}
              onChange={(event) =>
                patchProject({ draftTarget: Number(event.target.value) || 0 })
              }
            />
          </label>
          <label>
            <span>Session target</span>
            <input
              type="number"
              min={0}
              step={100}
              value={project.sessionTarget}
              onChange={(event) =>
                patchProject({ sessionTarget: Number(event.target.value) || 0 })
              }
            />
          </label>
          <label>
            <span>Deadline</span>
            <input
              type="date"
              value={project.deadline}
              onChange={(event) => patchProject({ deadline: event.target.value })}
            />
          </label>
          <label>
            <span>Author</span>
            <input
              value={project.author}
              onChange={(event) => patchProject({ author: event.target.value })}
            />
          </label>
        </div>

        <section className="target-section">
          <div className="target-section-head">
            <h3>Chapter targets</h3>
            <span className="muted">Targets are stored per chapter and shown in the inspector.</span>
          </div>
          <div className="chapter-targets">
            {chapters.map((chapter) => {
              const count = subtreeWords(project, chapter.id);
              const share = chapter.target
                ? Math.min(100, (count / chapter.target) * 100)
                : (count / maxChapter) * 100;
              return (
                <div className="chapter-target" key={chapter.id}>
                  <div className="chapter-target-title">
                    <span>{chapter.title}</span>
                    <span className="muted">
                      {formatNumber(count)}
                      {chapter.target ? ` / ${formatNumber(chapter.target)}` : ""}
                    </span>
                  </div>
                  <div className="chapter-target-bar">
                    <div
                      className={count >= chapter.target && chapter.target > 0 ? "done" : ""}
                      style={{ width: `${Math.min(100, share)}%` }}
                    />
                  </div>
                  <input
                    type="number"
                    min={0}
                    step={250}
                    value={chapter.target || ""}
                    placeholder="Target"
                    onChange={(event) =>
                      updateDoc(chapter.id, {
                        target: Number(event.target.value) || 0,
                      })
                    }
                    aria-label={`Target for ${chapter.title}`}
                  />
                </div>
              );
            })}
            {chapters.length === 0 ? (
              <p className="muted">
                Add chapter folders to the manuscript to see per-chapter targets.
              </p>
            ) : null}
          </div>
        </section>

        <section className="target-section">
          <div className="target-section-head">
            <h3>Pace</h3>
            <span className="muted">A session is counted from the day the project opens.</span>
          </div>
          <div className="pace-grid">
            <div className="pace-card">
              <span>Daily target</span>
              <strong>{formatNumber(perDay)}</strong>
              <span className="muted">words / day to deadline</span>
            </div>
            <div className="pace-card">
              <span>Words written today</span>
              <strong>{formatNumber(sessionWords)}</strong>
              <span className="muted">
                {sessionWords >= project.sessionTarget ? "Session goal met" : "Keep going"}
              </span>
            </div>
            <div className="pace-card">
              <span>Pages at 250 wpp</span>
              <strong>{formatNumber(Math.ceil(words / 250))}</strong>
              <span className="muted">current draft length</span>
            </div>
            <div className="pace-card">
              <span>Est. reading time</span>
              <strong>{readingMinutes(words)} min</strong>
              <span className="muted">at 250 words / minute</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
