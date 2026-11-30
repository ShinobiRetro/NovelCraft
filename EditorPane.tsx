import { useRef, useState } from "react";
import type { Doc, Project, ToolId } from "../types";
import {
  docWords,
  formatNumber,
  pathOf,
  readingMinutes,
  wordsIn,
} from "../util";
import { FormatBar } from "./FormatBar";
import { Icon } from "./Icon";
import { RichText } from "./RichText";

interface EditorAreaProps {
  project: Project;
  docId: string;
  onChangeTool: (tool: ToolId) => void;
  onSelect: (id: string) => void;
  onInspect: (id: string) => void;
  updateDoc: (id: string, patch: Partial<Doc>, touch?: boolean) => void;
  onAddScene: (parentId: string) => void;
  onSnapshot: (id: string) => void;
  onToggleInspector: () => void;
  inspectorOpen: boolean;
  splitOpen: boolean;
  onToggleSplit: () => void;
  splitDocId: string;
  onChangeSplitDoc: (id: string) => void;
}

export function editorSections(project: Project, docId: string): Doc[] {
  const root = project.docs[docId];
  if (!root) return [];
  if (root.kind === "text" || root.children.length === 0) return [root];
  const out: Doc[] = [];
  const walk = (id: string) => {
    const doc = project.docs[id];
    if (!doc) return;
    if (doc.kind === "text" || doc.children.length === 0 || doc.content.trim()) {
      out.push(doc);
    }
    doc.children.forEach(walk);
  };
  walk(docId);
  return out.length ? out : [root];
}

function flatDocumentIds(project: Project): string[] {
  const ids: string[] = [];
  const walk = (id: string) => {
    const doc = project.docs[id];
    if (!doc || doc.special === "trash") return;
    if (doc.kind === "text") ids.push(id);
    doc.children.forEach(walk);
  };
  project.roots.forEach(walk);
  return ids;
}

export function ViewSwitch({
  current,
  onChange,
}: {
  current: ToolId;
  onChange: (tool: ToolId) => void;
}) {
  const items: { id: ToolId; icon: string; title: string }[] = [
    { id: "write", icon: "file", title: "Scrivenings / document text (Ctrl+1)" },
    { id: "corkboard", icon: "cards", title: "Corkboard (Ctrl+2)" },
    { id: "outline", icon: "list", title: "Outliner (Ctrl+3)" },
  ];
  return (
    <div className="view-switch" role="group" aria-label="Editor view">
      {items.map((item) => (
        <button
          key={item.id}
          title={item.title}
          aria-label={item.title}
          className={`view-btn ${current === item.id ? "active" : ""}`}
          onClick={() => onChange(item.id)}
        >
          <Icon name={item.icon} size={16} />
        </button>
      ))}
    </div>
  );
}

export function Crumbs({ project, docId }: { project: Project; docId: string }) {
  const path = pathOf(project, docId);
  return (
    <div className="crumbs">
      {path.map((doc, index) => (
        <span key={doc.id} className="crumb">
          {index > 0 && <span className="crumb-sep">/</span>}
          <span className={index === path.length - 1 ? "crumb-current" : ""}>
            {doc.title}
          </span>
        </span>
      ))}
    </div>
  );
}

export function GroupHeader({
  project,
  docId,
  tool,
  onChangeTool,
  onToggleInspector,
  inspectorOpen,
  onToggleSplit,
  splitOpen,
  right,
}: {
  project: Project;
  docId: string;
  tool: ToolId;
  onChangeTool: (tool: ToolId) => void;
  onToggleInspector: () => void;
  inspectorOpen: boolean;
  onToggleSplit: () => void;
  splitOpen: boolean;
  right?: React.ReactNode;
}) {
  const doc = project.docs[docId];
  return (
    <header className="editor-head">
      <div className="editor-head-top">
        <Crumbs project={project} docId={docId} />
        <div className="head-actions">
          {right}
          <button
            className={`icon-btn ${splitOpen ? "is-on" : ""}`}
            title="Split editor"
            onClick={onToggleSplit}
          >
            <Icon name="split" size={16} />
          </button>
          <button
            className={`icon-btn ${inspectorOpen ? "is-on" : ""}`}
            title="Inspector (Alt+Shift+I)"
            onClick={onToggleInspector}
          >
            <Icon name="panelRight" size={16} />
          </button>
        </div>
      </div>
      <div className="editor-title-row">
        <h2 className="editor-title-static">{doc?.title ?? "Untitled"}</h2>
        <span className="head-meta">
          {doc ? `${doc.children.length} items` : ""}
        </span>
        <div className="head-spacer" />
        <ViewSwitch current={tool} onChange={onChangeTool} />
      </div>
    </header>
  );
}

export function EditorArea({
  project,
  docId,
  onChangeTool,
  onSelect,
  onInspect,
  updateDoc,
  onAddScene,
  onSnapshot,
  onToggleInspector,
  inspectorOpen,
  splitOpen,
  onToggleSplit,
  splitDocId,
  onChangeSplitDoc,
}: EditorAreaProps) {
  const doc = project.docs[docId];
  const sections = editorSections(project, docId);
  const totalWords = sections.reduce((sum, s) => sum + docWords(s), 0);
  const totalChars = sections.reduce((sum, s) => sum + (s.content ? s.content.replace(/<[^>]+>/g, "").length : 0), 0);
  const [fontSize, setFontSize] = useState(18.5);
  const lastHost = useRef<HTMLElement | null>(null);
  const allDocs = flatDocumentIds(project);
  const currentIndex = allDocs.indexOf(docId);

  if (!doc) {
    return (
      <div className="editor-area">
        <div className="empty-stage">
          <Icon name="feather" size={42} />
          <h2>No document selected</h2>
          <p>Choose something in the binder to begin.</p>
        </div>
      </div>
    );
  }

  const multi = sections.length > 1 || doc.kind === "folder";
  const sectionWordTotal = sections.reduce((sum, s) => sum + docWords(s), 0);
  const progress = doc.target > 0 ? Math.min(100, (sectionWordTotal / doc.target) * 100) : 0;

  const afterCommand = () => {
    const host = lastHost.current;
    const id = host?.dataset.docId;
    if (host && id) {
      updateDoc(id, { content: host.innerHTML }, false);
    }
  };

  const navigate = (direction: -1 | 1) => {
    if (!allDocs.length) return;
    const base = currentIndex >= 0 ? currentIndex : 0;
    const next = (base + direction + allDocs.length) % allDocs.length;
    onSelect(allDocs[next]);
  };

  return (
    <div className="editor-area" style={{ ["--editor-size" as string]: `${fontSize}px` }}>
      <FormatBar onAfterCommand={afterCommand} />
      <header className="editor-head">
        <div className="editor-head-top">
          <Crumbs project={project} docId={docId} />
          <div className="head-actions">
            {splitOpen ? (
              <select
                className="split-select"
                title="Document in the second split"
                value={splitDocId}
                onChange={(event) => onChangeSplitDoc(event.target.value)}
              >
                {Object.values(project.docs)
                  .filter((d) => d.kind === "text" && d.special !== "trash")
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
              </select>
            ) : null}
            <button
              className="icon-btn"
              title="Previous document (Alt+Shift+Up)"
              onClick={() => navigate(-1)}
            >
              <Icon name="chevronUp" size={16} />
            </button>
            <button
              className="icon-btn"
              title="Next document (Alt+Shift+Down)"
              onClick={() => navigate(1)}
            >
              <Icon name="chevronDown" size={16} />
            </button>
            <button
              className={`icon-btn ${splitOpen ? "is-on" : ""}`}
              title="Split editor vertically"
              onClick={onToggleSplit}
            >
              <Icon name="split" size={16} />
            </button>
            <button
              className={`icon-btn ${inspectorOpen ? "is-on" : ""}`}
              title="Inspector (Alt+Shift+I)"
              onClick={onToggleInspector}
            >
              <Icon name="panelRight" size={16} />
            </button>
          </div>
        </div>
        <div className="editor-title-row">
          <input
            className="editor-title-input"
            value={doc.title}
            onChange={(event) => updateDoc(docId, { title: event.target.value })}
            aria-label="Document title"
          />
          <span className="head-meta">{formatNumber(totalWords)} words</span>
          <div className="head-spacer" />
          <button className="ghost-btn" onClick={() => onSnapshot(docId)} title="Take a snapshot of this text">
            <Icon name="camera" size={14} /> Snapshot
          </button>
          <ViewSwitch current="write" onChange={onChangeTool} />
        </div>
      </header>

      <div
        className="editor-scroll"
        onFocusCapture={(event) => {
          const host = (event.target as HTMLElement).closest("[data-doc-id]");
          if (host) {
            lastHost.current = host as HTMLElement;
            const id = (host as HTMLElement).dataset.docId;
            if (id) onInspect(id);
          }
        }}
      >
        <div className={`manuscript ${multi ? "is-scrivenings" : ""}`}>
          {multi ? (
            <div className="scrivenings-banner">
              <span className="scrivenings-badge">SCRIVENINGS</span>
              <span>
                {sections.length} sections · {formatNumber(totalWords)} words
              </span>
              <span className="scrivenings-hint">Every section saves as you type.</span>
            </div>
          ) : null}
          {sections.map((section, index) => (
            <section className="scrivening" key={`${section.id}:${section.rev}`}>
              {multi ? (
                <div className="scrivening-head">
                  <button
                    className="scrivening-title"
                    onClick={() => onSelect(section.id)}
                    title="Select this section in the binder"
                  >
                    {section.title || "Untitled"}
                  </button>
                  <span className="scrivening-words">{docWords(section)} words</span>
                  {index === 0 && doc.kind === "folder" && doc.content.trim() === "" ? null : null}
                </div>
              ) : null}
              <RichText
                docId={section.id}
                html={section.content}
                onChange={(html) => updateDoc(section.id, { content: html }, false)}
                placeholder={
                  section.kind === "folder"
                    ? "This folder's text. Add scenes in the binder, or write an introduction here."
                    : "Begin writing…"
                }
                autoFocus={!multi}
              />
            </section>
          ))}
          {doc.kind === "folder" ? (
            <button className="add-section-btn" onClick={() => onAddScene(docId)}>
              <Icon name="plus" size={14} /> Add a scene to “{doc.title}”
            </button>
          ) : null}
        </div>
      </div>

      <footer className="editor-foot">
        <div className="foot-stats">
          <span className="foot-strong">{formatNumber(totalWords)}</span>
          <span>words</span>
          <span className="foot-sep" />
          <span>{formatNumber(totalChars)} characters</span>
          <span className="foot-sep" />
          <span>{readingMinutes(wordsIn(sections.map((s) => s.content).join(" ")))} min read</span>
          {multi ? (
            <>
              <span className="foot-sep" />
              <span>{sections.length} sections</span>
            </>
          ) : null}
        </div>
        <div className="foot-right">
          {doc.target > 0 ? (
            <span className="foot-target" title={`Target: ${formatNumber(doc.target)} words`}>
              <span className="mini-track">
                <span className="mini-fill" style={{ width: `${progress}%` }} />
              </span>
              {Math.round(progress)}% of {formatNumber(doc.target)}
            </span>
          ) : (
            <span className="foot-muted">No target</span>
          )}
          <span className={`compile-chip ${doc.includeInCompile ? "on" : ""}`}>
            <Icon name={doc.includeInCompile ? "check" : "x"} size={11} />
            {doc.includeInCompile ? "In compile" : "Excluded"}
          </span>
          <div className="zoom">
            <button className="icon-btn" title="Smaller text" onClick={() => setFontSize((n) => Math.max(14, n - 1))}>
              A−
            </button>
            <button className="icon-btn" title="Larger text" onClick={() => setFontSize((n) => Math.min(26, n + 1))}>
              A+
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function SplitEditor({
  project,
  docId,
  updateDoc,
  onChangeDoc,
  onClose,
}: {
  project: Project;
  docId: string;
  updateDoc: (id: string, patch: Partial<Doc>, touch?: boolean) => void;
  onChangeDoc: (id: string) => void;
  onClose: () => void;
}) {
  const doc = project.docs[docId];
  const ref = useRef<HTMLElement | null>(null);
  if (!doc) return null;
  return (
    <div className="split-pane">
      <div className="split-head">
        <select
          className="split-select"
          value={docId}
          onChange={(event) => onChangeDoc(event.target.value)}
        >
          {Object.values(project.docs)
            .filter((d) => d.kind === "text" && d.special !== "trash")
            .map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
        </select>
        <span className="split-words">{docWords(doc)} words</span>
        <button className="icon-btn" title="Close split" onClick={onClose}>
          <Icon name="x" size={15} />
        </button>
      </div>
      <div
        className="split-scroll"
        onFocusCapture={(event) => {
          const host = (event.target as HTMLElement).closest("[data-doc-id]");
          if (host) ref.current = host as HTMLElement;
        }}
      >
        <RichText
          key={`${doc.id}:${doc.rev}`}
          docId={doc.id}
          html={doc.content}
          onChange={(html) => updateDoc(doc.id, { content: html }, false)}
          placeholder="Reference document…"
        />
      </div>
    </div>
  );
}
