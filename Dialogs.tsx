import { useMemo, useState } from "react";
import type { CompileOptions, Project } from "../types";
import {
  compileDraft,
  countMatches,
  docWords,
  downloadFile,
  formatDate,
  formatNumber,
  fullHtmlDocument,
  draftIds,
  labelOf,
  readingMinutes,
  slugify,
  statusOf,
  subtreeWords,
  wordsIn,
} from "../util";
import { Icon } from "./Icon";

export function Modal({
  title,
  subtitle,
  onClose,
  children,
  wide,
  footer,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
  footer?: React.ReactNode;
}) {
  return (
    <div
      className="overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={`modal ${wide ? "modal-wide" : ""}`} role="dialog" aria-modal="true">
        <div className="modal-head">
          <div>
            <h2>{title}</h2>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          <button className="modal-close" onClick={onClose} title="Close">
            <Icon name="x" size={16} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-foot">{footer}</div> : null}
      </div>
    </div>
  );
}

/* ------------------------------- Compile ------------------------------- */

export function CompileDialog({
  project,
  onClose,
}: {
  project: Project;
  onClose: () => void;
}) {
  const [options, setOptions] = useState<CompileOptions>({
    format: project.compileFormat,
    includeFrontMatter: true,
    includeChapterTitles: true,
    includeSceneTitles: false,
    includeSynopsis: false,
    chapterNumbers: true,
  });
  const [copied, setCopied] = useState(false);
  const compiled = useMemo(() => compileDraft(project, options), [project, options]);
  const filename = slugify(project.title);

  const formats = [
    {
      id: "manuscript" as const,
      title: "Standard Manuscript",
      detail: "Title page · chapter headings · double spaced",
    },
    {
      id: "paperback" as const,
      title: "Paperback Novel",
      detail: "Centred chapters · scene breaks · trim-size feel",
    },
    {
      id: "ebook" as const,
      title: "Ebook",
      detail: "Clean chapter starts · no scene headings",
    },
    {
      id: "markdown" as const,
      title: "Markdown",
      detail: "Plain .md with headings and block quotes",
    },
  ];

  const download = (kind: "txt" | "md" | "html") => {
    if (kind === "md") {
      downloadFile(`${filename}.md`, compiled.markdown, "text/markdown");
    } else if (kind === "txt") {
      downloadFile(`${filename}.txt`, compiled.text, "text/plain");
    } else {
      downloadFile(
        `${filename}.html`,
        fullHtmlDocument(project, compiled.html),
        "text/html",
      );
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(compiled.text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="overlay"
      data-tool="compile"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal modal-compile" role="dialog" aria-modal="true">
        <div className="modal-head">
          <div>
            <span className="modal-kicker">Compile</span>
            <h2>Compile “{project.title}”</h2>
            <p>
              {compiled.scenes} scenes · {compiled.chapters} chapters ·{" "}
              {formatNumber(compiled.words)} words
            </p>
          </div>
          <button className="modal-close" onClick={onClose} title="Close">
            <Icon name="x" size={16} />
          </button>
        </div>

        <div className="compile-layout">
          <div className="compile-options">
            <div className="field-label">Format</div>
            <div className="format-cards">
              {formats.map((format) => (
                <button
                  key={format.id}
                  className={`format-card ${options.format === format.id ? "active" : ""}`}
                  onClick={() => setOptions((prev) => ({ ...prev, format: format.id }))}
                >
                  <span className="format-title">{format.title}</span>
                  <span className="format-detail">{format.detail}</span>
                  {options.format === format.id ? (
                    <span className="format-check">
                      <Icon name="check" size={12} />
                    </span>
                  ) : null}
                </button>
              ))}
            </div>

            <div className="field-label">Contents</div>
            <div className="option-list">
              <Toggle
                label="Include front matter"
                detail="Title page, copyright and dedication"
                value={options.includeFrontMatter}
                onChange={(v) => setOptions((prev) => ({ ...prev, includeFrontMatter: v }))}
              />
              <Toggle
                label="Chapter headings"
                detail="Add chapter titles to the compiled text"
                value={options.includeChapterTitles}
                onChange={(v) => setOptions((prev) => ({ ...prev, includeChapterTitles: v }))}
              />
              <Toggle
                label="Automatic chapter numbers"
                detail="Number headings in binder order"
                value={options.chapterNumbers}
                onChange={(v) => setOptions((prev) => ({ ...prev, chapterNumbers: v }))}
              />
              <Toggle
                label="Scene titles"
                detail="Use each document's title as a scene heading"
                value={options.includeSceneTitles}
                onChange={(v) => setOptions((prev) => ({ ...prev, includeSceneTitles: v }))}
              />
              <Toggle
                label="Index-card synopses"
                detail="Print synopses as italic notes"
                value={options.includeSynopsis}
                onChange={(v) => setOptions((prev) => ({ ...prev, includeSynopsis: v }))}
              />
            </div>

            <div className="compile-note">
              <Icon name="book" size={14} />
              <span>
                Only documents with <strong>Include in compile</strong> are counted. Turn
                it off per document in the inspector.
              </span>
            </div>
          </div>

          <div className="compile-preview-pane">
            <div className="compile-preview-bar">
              <span>Preview</span>
              <span className="muted">
                {options.format === "manuscript"
                  ? "Double-spaced"
                  : options.format === "ebook"
                    ? "Reflowable"
                    : options.format === "markdown"
                      ? "Plain Markdown"
                      : "Trim size"}
              </span>
            </div>
            <div className={`compile-preview ${options.format}`}>
              {compiled.html ? (
                <div dangerouslySetInnerHTML={{ __html: compiled.html }} />
              ) : (
                <div className="compile-empty">Nothing to compile yet.</div>
              )}
            </div>
          </div>
        </div>

        <div className="modal-foot compile-foot">
          <span className="muted">
            {formatNumber(compiled.words)} words · {readingMinutes(compiled.words)} min read
          </span>
          <div className="foot-spacer" />
          <button className="ghost-btn" onClick={copy}>
            <Icon name="copy" size={14} /> {copied ? "Copied" : "Copy text"}
          </button>
          <button className="ghost-btn" onClick={() => download("txt")}>
            .txt
          </button>
          <button className="ghost-btn" onClick={() => download("md")}>
            .md
          </button>
          <button className="ghost-btn" onClick={() => download("html")}>
            .html
          </button>
          <button
            className="primary-btn"
            onClick={() => download(options.format === "markdown" ? "md" : "html")}
          >
            <Icon name="download" size={14} /> Export
            {options.format === "markdown" ? " .md" : " .html"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Toggle({
  label,
  detail,
  value,
  onChange,
}: {
  label: string;
  detail?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button className="option-row" onClick={() => onChange(!value)}>
      <span className={`checkbox ${value ? "on" : ""}`}>
        {value ? <Icon name="check" size={11} strokeWidth={2.6} /> : null}
      </span>
      <span className="option-copy">
        <span>{label}</span>
        {detail ? <span className="option-detail">{detail}</span> : null}
      </span>
    </button>
  );
}

/* ------------------------------- Replace ------------------------------- */

export function ReplaceDialog({
  project,
  onReplace,
  onClose,
}: {
  project: Project;
  onReplace: (
    find: string,
    replace: string,
    scope: "draft" | "all",
    caseSensitive: boolean,
  ) => number;
  onClose: () => void;
}) {
  const [find, setFind] = useState("");
  const [replace, setReplace] = useState("");
  const [scope, setScope] = useState<"draft" | "all">("draft");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [result, setResult] = useState<{ count: number; done: boolean }>({
    count: 0,
    done: false,
  });
  const matches = useMemo(
    () => countMatches(project, find, scope, caseSensitive),
    [project, find, scope, caseSensitive],
  );

  return (
    <Modal
      title="Project Replace"
      subtitle="Find and replace across the text of every document."
      onClose={onClose}
      footer={
        <>
          <span className="muted">
            {matches > 0
              ? `${formatNumber(matches)} matches in ${scope === "draft" ? "the draft" : "the project"}`
              : find
                ? "No matches"
                : "Type something to search"}
          </span>
          <div className="foot-spacer" />
          <button className="ghost-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            className="primary-btn"
            disabled={!find || matches === 0}
            onClick={() => {
              const count = onReplace(find, replace, scope, caseSensitive);
              setResult({ count, done: true });
            }}
          >
            Replace all
          </button>
        </>
      }
    >
      <label className="field-label">Find</label>
      <input
        className="field-input lg"
        value={find}
        autoFocus
        onChange={(event) => {
          setFind(event.target.value);
          setResult({ count: 0, done: false });
        }}
        placeholder="Search text"
      />
      <label className="field-label">Replace with</label>
      <input
        className="field-input lg"
        value={replace}
        onChange={(event) => setReplace(event.target.value)}
        placeholder="Replacement text"
      />
      <div className="replace-options">
        <label className="check-label">
          <input
            type="checkbox"
            checked={scope === "all"}
            onChange={(event) => setScope(event.target.checked ? "all" : "draft")}
          />
          Search the whole project, including research
        </label>
        <label className="check-label">
          <input
            type="checkbox"
            checked={caseSensitive}
            onChange={(event) => setCaseSensitive(event.target.checked)}
          />
          Match case
        </label>
      </div>
      {result.done ? (
        <div className="result-banner">
          <Icon name="check" size={14} /> Replaced {formatNumber(result.count)}{" "}
          {result.count === 1 ? "occurrence" : "occurrences"}. A snapshot is the safest way
          to undo this — take one before big edits.
        </div>
      ) : null}
    </Modal>
  );
}

/* ------------------------------ Statistics ----------------------------- */

export function StatisticsDialog({
  project,
  onClose,
}: {
  project: Project;
  onClose: () => void;
}) {
  const stats = useMemo(() => {
    const ids = Object.keys(project.docs);
    let words = 0;
    let characters = 0;
    let paragraphs = 0;
    let included = 0;
    const byStatus = new Map<string, number>();
    const byLabel = new Map<string, number>();
    for (const id of ids) {
      const doc = project.docs[id];
      if (doc.kind !== "text") continue;
      const count = docWords(doc);
      words += count;
      characters += doc.content.replace(/<[^>]+>/g, "").length;
      paragraphs += (doc.content.match(/<p[\s>]/g) ?? []).length;
      if (doc.includeInCompile) included += count;
      const status = statusOf(project, doc)?.name ?? "No status";
      const label = labelOf(project, doc)?.name ?? "No label";
      byStatus.set(status, (byStatus.get(status) ?? 0) + count);
      byLabel.set(label, (byLabel.get(label) ?? 0) + count);
    }
    return { words, characters, paragraphs, included, byStatus, byLabel };
  }, [project]);

  const draftIdsInProject = new Set(draftIds(project));
  const chapters = Object.values(project.docs).filter(
    (doc) => doc.structure === "chapter" && draftIdsInProject.has(doc.id),
  );
  const totalDraft = chapters.reduce(
    (sum, chapter) => sum + subtreeWords(project, chapter.id),
    0,
  );

  return (
    <Modal
      title="Project Statistics"
      subtitle={`${project.title} · ${project.author}`}
      onClose={onClose}
      wide
      footer={
        <>
          <span className="muted">Live counts across every document in the binder.</span>
          <div className="foot-spacer" />
          <button className="primary-btn" onClick={onClose}>
            Done
          </button>
        </>
      }
    >
      <div className="stat-grid">
        <Stat label="Total words" value={formatNumber(stats.words)} note="all documents" />
        <Stat
          label="Compiled words"
          value={formatNumber(stats.included)}
          note="include in compile"
        />
        <Stat
          label="Pages"
          value={formatNumber(Math.ceil(stats.words / 250))}
          note="at 250 words / page"
        />
        <Stat
          label="Reading time"
          value={`${readingMinutes(stats.words)} min`}
          note="at 250 wpm"
        />
        <Stat label="Characters" value={formatNumber(stats.characters)} note="no spaces markup" />
        <Stat label="Paragraphs" value={formatNumber(stats.paragraphs)} note="HTML blocks" />
      </div>

      <div className="stat-columns">
        <div className="stat-panel">
          <div className="field-label">By status</div>
          {[...stats.byStatus.entries()]
            .sort((a, b) => b[1] - a[1])
            .map(([name, count]) => (
              <div className="bar-row" key={name}>
                <span className="bar-label">{name}</span>
                <span className="bar-track">
                  <span
                    className="bar-fill"
                    style={{ width: `${(count / Math.max(1, stats.words)) * 100}%` }}
                  />
                </span>
                <span className="bar-value">{formatNumber(count)}</span>
              </div>
            ))}
        </div>
        <div className="stat-panel">
          <div className="field-label">By label</div>
          {[...stats.byLabel.entries()]
            .sort((a, b) => b[1] - a[1])
            .map(([name, count]) => {
              const label = project.labels.find((l) => l.name === name);
              return (
                <div className="bar-row" key={name}>
                  <span className="bar-label">
                    <span
                      className="label-swatch"
                      style={{ background: label?.color ?? "#4A4F56" }}
                    />
                    {name}
                  </span>
                  <span className="bar-track">
                    <span
                      className="bar-fill"
                      style={{
                        width: `${(count / Math.max(1, stats.words)) * 100}%`,
                        background: label?.color,
                      }}
                    />
                  </span>
                  <span className="bar-value">{formatNumber(count)}</span>
                </div>
              );
            })}
        </div>
      </div>

      <div className="field-label">Chapter breakdown</div>
      <div className="stat-table-wrap">
        <table className="stat-table">
          <thead>
            <tr>
              <th>Chapter</th>
              <th>Words</th>
              <th>Share of draft</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {chapters.map((chapter) => {
              const words = subtreeWords(project, chapter.id);
              return (
                <tr key={chapter.id}>
                  <td>{chapter.title}</td>
                  <td>{formatNumber(words)}</td>
                  <td>
                    <span className="bar-track inline">
                      <span
                        className="bar-fill"
                        style={{ width: `${(words / Math.max(1, totalDraft)) * 100}%` }}
                      />
                    </span>
                  </td>
                  <td>{statusOf(project, chapter)?.name ?? "No status"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Modal>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="stat-card">
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      <span className="stat-note">{note}</span>
    </div>
  );
}

/* ------------------------------- Shortcuts ----------------------------- */

export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  const groups = [
    {
      title: "Writing",
      rows: [
        ["Ctrl + 1 / 2 / 3", "Document, Corkboard, Outliner"],
        ["Ctrl + N", "New text in the selected folder"],
        ["Ctrl + Shift + N", "New folder"],
        ["Ctrl + Shift + S", "Take a snapshot"],
        ["F11", "Composition mode"],
        ["Esc", "Leave composition mode / close dialog"],
      ],
    },
    {
      title: "Project",
      rows: [
        ["Ctrl + Shift + F", "Focus project search"],
        ["Ctrl + Shift + H", "Project Replace"],
        ["Ctrl + Shift + E", "Compile"],
        ["Ctrl + Shift + G", "Project statistics"],
        ["Alt + Shift + I", "Show / hide inspector"],
        ["Ctrl + S", "Save now"],
      ],
    },
    {
      title: "Tools",
      rows: [
        ["Ctrl + Alt + 1…7", "Jump between tools"],
        ["Double-click a binder item", "Rename"],
        ["Drag in the binder", "Move / reorder"],
        ["Double-click a card", "Open in the editor"],
        ["Alt + Shift + ↑ / ↓", "Previous / next document"],
      ],
    },
  ];
  return (
    <Modal
      title="NovelCraft"
      subtitle="A Scrivener-shaped writing studio. Every tool has its own accent colour."
      onClose={onClose}
      footer={
        <>
          <span className="muted">NovelCraft 1.0 · local-first, saved in this browser</span>
          <div className="foot-spacer" />
          <button className="primary-btn" onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      <div className="about-note">
        <Icon name="feather" size={18} />
        <p>
          Binder, Scrivenings, Corkboard, Outliner, inspector metadata, snapshots, targets,
          compile and composition mode — rebuilt in a dark grey studio where the active
          tool sets the colour of the crown and toolbars.
        </p>
      </div>
      <div className="shortcut-grid">
        {groups.map((group) => (
          <div key={group.title} className="shortcut-group">
            <div className="field-label">{group.title}</div>
            {group.rows.map(([keys, description]) => (
              <div className="shortcut-row" key={keys}>
                <kbd>{keys}</kbd>
                <span>{description}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </Modal>
  );
}

/* ------------------------------ New project ---------------------------- */

export function NewProjectDialog({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (template: "novel" | "parts" | "short", title: string) => void;
}) {
  const [template, setTemplate] = useState<"novel" | "parts" | "short">("novel");
  const [title, setTitle] = useState("Untitled Novel");
  const templates = [
    {
      id: "novel" as const,
      name: "Novel",
      detail: "Manuscript with chapters and scenes, front matter, cast, places and research.",
    },
    {
      id: "parts" as const,
      name: "Novel with Parts",
      detail: "Part folders above chapter folders — the structure of a longer book.",
    },
    {
      id: "short" as const,
      name: "Short Story",
      detail: "A single draft document and a 6,000-word target.",
    },
  ];
  return (
    <Modal
      title="New Project"
      subtitle="Start from a structure. This replaces the project currently open."
      onClose={onClose}
      footer={
        <>
          <span className="muted">Your current project is replaced only when you create.</span>
          <div className="foot-spacer" />
          <button className="ghost-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            className="primary-btn"
            onClick={() => onCreate(template, title.trim() || "Untitled Novel")}
          >
            Create project
          </button>
        </>
      }
    >
      <label className="field-label">Project title</label>
      <input
        className="field-input lg"
        value={title}
        autoFocus
        onChange={(event) => setTitle(event.target.value)}
      />
      <div className="field-label">Template</div>
      <div className="template-list">
        {templates.map((item) => (
          <button
            key={item.id}
            className={`template-card ${template === item.id ? "active" : ""}`}
            onClick={() => setTemplate(item.id)}
          >
            <span className="template-icon">
              <Icon name={item.id === "short" ? "file" : item.id === "parts" ? "folder" : "book"} size={20} />
            </span>
            <span className="template-copy">
              <strong>{item.name}</strong>
              <span>{item.detail}</span>
            </span>
            {template === item.id ? (
              <span className="template-check">
                <Icon name="check" size={13} />
              </span>
            ) : null}
          </button>
        ))}
      </div>
    </Modal>
  );
}
