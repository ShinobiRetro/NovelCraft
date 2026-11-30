import { Fragment, useState } from "react";
import type { Doc, Project, ToolId } from "../types";
import {
  docWords,
  formatDate,
  formatNumber,
  labelOf,
  pathOf,
  statusOf,
  subtreeWords,
} from "../util";
import { GroupHeader } from "./EditorPane";
import { Icon } from "./Icon";

interface OutlineProps {
  project: Project;
  docId: string;
  inspectedId: string;
  onChangeTool: (tool: ToolId) => void;
  onChangeInspected: (id: string) => void;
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
  splitOpen: boolean;
  onToggleSplit: () => void;
}

function outlineIcon(doc: Doc): string {
  if (doc.icon) return doc.icon;
  if (doc.structure === "chapter") return "book";
  if (doc.structure === "part") return "folder";
  if (doc.special) return "book";
  return doc.kind === "folder" ? "folder" : "file";
}

export function Outline({
  project,
  docId,
  inspectedId,
  onChangeTool,
  onChangeInspected,
  onOpenDoc,
  updateDoc,
  addDoc,
  onToggleInspector,
  inspectorOpen,
  splitOpen,
  onToggleSplit,
}: OutlineProps) {
  const doc = project.docs[docId];
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  if (!doc) {
    return <div className="empty-stage">Select a container to outline.</div>;
  }

  const topLevel: string[] = doc.children.length ? doc.children : [doc.id];
  const addTo = (kind: "text" | "folder") => {
    const parentId = doc.id;
    const excluded = pathOf(project, parentId).some(
      (item) =>
        item.special === "characters" ||
        item.special === "places" ||
        item.special === "research" ||
        item.special === "trash",
    );
    const id = addDoc(parentId, kind, kind === "folder" ? "New Folder" : "New Item", {
      includeInCompile: !excluded,
      structure: kind === "text" && !excluded ? "scene" : null,
    });
    setCollapsed((prev) => {
      const next = new Set(prev);
      next.delete(parentId);
      return next;
    });
    onChangeInspected(id);
  };

  const toggle = (id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const counts = (() => {
    let items = 0;
    let words = 0;
    const walk = (id: string) => {
      const d = project.docs[id];
      if (!d) return;
      items += 1;
      words += docWords(d);
      d.children.forEach(walk);
    };
    topLevel.forEach(walk);
    return { items, words };
  })();

  const renderRow = (rowId: string, depth: number): React.ReactNode => {
    const row = project.docs[rowId];
    if (!row) return null;
    const hasChildren = row.children.length > 0;
    const label = labelOf(project, row);
    const status = statusOf(project, row);
    const words =
      row.kind === "folder" || hasChildren
        ? subtreeWords(project, row.id)
        : docWords(row);
    const isOpen = !collapsed.has(row.id);
    return (
      <Fragment key={row.id}>
        <tr
          className={`outline-row ${row.id === inspectedId ? "selected" : ""}`}
          onClick={() => onChangeInspected(row.id)}
          onDoubleClick={(event) => {
            const tag = (event.target as HTMLElement).tagName;
            if (tag !== "INPUT" && tag !== "SELECT" && tag !== "BUTTON") onOpenDoc(row.id);
          }}
        >
          <td className="col-title">
            <div className="outline-title" style={{ paddingLeft: depth * 18 }}>
              <button
                className={`tree-twisty ${hasChildren ? "" : "empty"}`}
                onClick={(event) => {
                  event.stopPropagation();
                  if (hasChildren) toggle(row.id);
                }}
                tabIndex={-1}
              >
                {hasChildren ? (
                  <Icon name={isOpen ? "chevronDown" : "chevronRight"} size={12} strokeWidth={2.2} />
                ) : null}
              </button>
              <span className={`tree-icon ${row.special ?? ""}`}>
                <Icon name={outlineIcon(row)} size={14} />
              </span>
              <div className="outline-title-body">
                <input
                  className="outline-input"
                  value={row.title}
                  onChange={(event) => updateDoc(row.id, { title: event.target.value })}
                  aria-label="Title"
                />
                <input
                  className="outline-synopsis"
                  value={row.synopsis}
                  placeholder="Synopsis…"
                  onChange={(event) =>
                    updateDoc(row.id, { synopsis: event.target.value })
                  }
                  aria-label="Synopsis"
                />
              </div>
            </div>
          </td>
          <td className="col-label">
            <select
              className="cell-select"
              value={row.labelId}
              onChange={(event) => updateDoc(row.id, { labelId: event.target.value })}
              style={{ borderLeftColor: label?.color ?? "transparent" }}
            >
              <option value="">No Label</option>
              {project.labels.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </td>
          <td className="col-status">
            <select
              className="cell-select"
              value={row.statusId}
              onChange={(event) => updateDoc(row.id, { statusId: event.target.value })}
            >
              {project.statuses.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </td>
          <td className="col-words">
            <span className={words === 0 ? "muted" : ""}>{formatNumber(words)}</span>
          </td>
          <td className="col-target">
            <input
              className="cell-number"
              type="number"
              min={0}
              step={100}
              value={row.target || ""}
              placeholder="—"
              onChange={(event) =>
                updateDoc(row.id, { target: Number(event.target.value) || 0 })
              }
              aria-label="Word target"
            />
          </td>
          <td className="col-modified">{formatDate(row.modified)}</td>
          <td className="col-open">
            <button
              className="icon-btn"
              title="Open in editor"
              onClick={(event) => {
                event.stopPropagation();
                onOpenDoc(row.id);
              }}
            >
              <Icon name="arrowRight" size={13} />
            </button>
          </td>
        </tr>
        {hasChildren && isOpen
          ? row.children.map((childId) => renderRow(childId, depth + 1))
          : null}
      </Fragment>
    );
  };

  return (
    <div className="group-view outline-view">
      <GroupHeader
        project={project}
        docId={docId}
        tool="outline"
        onChangeTool={onChangeTool}
        onToggleInspector={onToggleInspector}
        inspectorOpen={inspectorOpen}
        onToggleSplit={onToggleSplit}
        splitOpen={splitOpen}
        right={
          <button className="ghost-btn" onClick={() => addTo("text")}>
            <Icon name="plus" size={14} /> Add row
          </button>
        }
      />
      <div className="outline-scroll">
        <table className="outline-table">
          <thead>
            <tr>
              <th className="col-title">Title &amp; Synopsis</th>
              <th className="col-label">Label</th>
              <th className="col-status">Status</th>
              <th className="col-words">Words</th>
              <th className="col-target">Target</th>
              <th className="col-modified">Modified</th>
              <th className="col-open" />
            </tr>
          </thead>
          <tbody>{topLevel.map((id) => renderRow(id, 0))}</tbody>
        </table>
        <div className="outline-add">
          <button className="ghost-btn" onClick={() => addTo("text")}>
            <Icon name="plus" size={14} /> New text
          </button>
          <button className="ghost-btn" onClick={() => addTo("folder")}>
            <Icon name="folder" size={14} /> New folder
          </button>
        </div>
      </div>
      <footer className="editor-foot">
        <div className="foot-stats">
          <span className="foot-strong">{counts.items}</span>
          <span>items</span>
          <span className="foot-sep" />
          <span>{formatNumber(counts.words)} words total</span>
          <span className="foot-sep" />
          <span>{doc.children.length} direct children</span>
        </div>
        <div className="foot-right">
          <span className="foot-muted">Click a row to inspect · double-click to edit</span>
        </div>
      </footer>
    </div>
  );
}
