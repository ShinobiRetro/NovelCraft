import { useMemo, useState } from "react";
import type { Doc, Project } from "../types";
import {
  draftWords,
  formatNumber,
  labelOf,
  pathOf,
  relativeDate,
  statusOf,
  stripHtml,
  subtreeWords,
} from "../util";
import { Icon } from "./Icon";

interface BinderProps {
  project: Project;
  selectedId: string;
  inspectedId: string;
  expanded: Set<string>;
  query: string;
  onSelect: (id: string) => void;
  onToggleExpanded: (id: string) => void;
  onClearQuery: () => void;
  onAdd: (parentId: string, kind: "text" | "folder", title: string) => void;
  onRename: (id: string, title: string) => void;
  onTrash: (id: string) => void;
  onMove: (id: string, parentId: string, beforeId?: string) => void;
  onEmptyTrash: () => void;
  onToggleBookmark: (id: string) => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
}

function docIcon(doc: Doc): string {
  if (doc.icon) return doc.icon;
  switch (doc.special) {
    case "draft":
      return "book";
    case "characters":
      return "users";
    case "places":
      return "map";
    case "research":
      return "flask";
    case "trash":
      return "trash";
    case "frontMatter":
      return "book";
    default:
      break;
  }
  if (doc.structure === "chapter") return "book";
  if (doc.structure === "part") return "folder";
  return doc.kind === "folder" ? "folder" : "file";
}

export function Binder(props: BinderProps) {
  const {
    project,
    selectedId,
    inspectedId,
    expanded,
    query,
    onSelect,
    onToggleExpanded,
    onClearQuery,
    onAdd,
    onRename,
    onTrash,
    onMove,
    onEmptyTrash,
    onToggleBookmark,
    onExpandAll,
    onCollapseAll,
  } = props;
  const [tab, setTab] = useState<"binder" | "bookmarks">("binder");
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropId, setDropId] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);

  const selected = project.docs[selectedId];
  const container =
    selected && (selected.kind === "folder" || selected.children.length > 0)
      ? selected
      : selected?.parentId
        ? project.docs[selected.parentId]
        : selected;

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return Object.values(project.docs)
      .filter((doc) => {
        if (doc.special) return false;
        return (
          doc.title.toLowerCase().includes(q) ||
          doc.synopsis.toLowerCase().includes(q) ||
          stripHtml(doc.content).toLowerCase().includes(q)
        );
      })
      .slice(0, 60);
  }, [project, query]);

  const handleDrop = (target: Doc) => {
    if (!dragId || dragId === target.id) return;
    if (target.special === "trash") {
      onTrash(dragId);
    } else if (target.kind === "folder" || target.special) {
      onMove(dragId, target.id);
    } else if (target.parentId) {
      onMove(dragId, target.parentId, target.id);
    }
    setDragId(null);
    setDropId(null);
  };

  const renderRow = (doc: Doc, depth: number): React.ReactNode => {
    const isSelected = doc.id === selectedId;
    const isInspected = doc.id === inspectedId && !isSelected;
    const hasChildren = doc.children.length > 0;
    const isOpen = expanded.has(doc.id);
    const label = labelOf(project, doc);
    const isSpecialRoot = Boolean(doc.special);
    const inTrash = pathOf(project, doc.id).some((d) => d.special === "trash");
    return (
      <div key={doc.id} className="tree-branch">
        <div
          className={`tree-row ${isSelected ? "selected" : ""} ${isInspected ? "inspected" : ""} ${
            dropId === doc.id ? "drop" : ""
          } ${inTrash ? "is-trashed" : ""}`}
          style={{ paddingLeft: 6 + depth * 14 }}
          onClick={() => {
            onSelect(doc.id);
            if (hasChildren && !expanded.has(doc.id)) onToggleExpanded(doc.id);
          }}
          onDoubleClick={() => setRenaming(doc.id)}
          draggable={!isSpecialRoot}
          onDragStart={(event) => {
            setDragId(doc.id);
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", doc.id);
          }}
          onDragOver={(event) => {
            if (!dragId || dragId === doc.id) return;
            event.preventDefault();
            setDropId(doc.id);
          }}
          onDragLeave={() => setDropId((current) => (current === doc.id ? null : current))}
          onDrop={(event) => {
            event.preventDefault();
            handleDrop(doc);
          }}
          onDragEnd={() => {
            setDragId(null);
            setDropId(null);
          }}
          title={doc.synopsis || doc.title}
        >
          <button
            className={`tree-twisty ${hasChildren ? "" : "empty"}`}
            onClick={(event) => {
              event.stopPropagation();
              if (hasChildren) onToggleExpanded(doc.id);
            }}
            tabIndex={-1}
            aria-label={isOpen ? "Collapse" : "Expand"}
          >
            {hasChildren ? (
              <Icon name={isOpen ? "chevronDown" : "chevronRight"} size={12} strokeWidth={2.2} />
            ) : null}
          </button>
          <span className={`tree-icon ${doc.special ?? ""}`}>
            <Icon name={docIcon(doc)} size={15} strokeWidth={1.8} />
          </span>
          {renaming === doc.id ? (
            <input
              className="tree-rename"
              defaultValue={doc.title}
              autoFocus
              onClick={(event) => event.stopPropagation()}
              onBlur={(event) => {
                const value = event.target.value.trim();
                if (value && value !== doc.title) onRename(doc.id, value);
                setRenaming(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") (event.target as HTMLInputElement).blur();
                if (event.key === "Escape") setRenaming(null);
              }}
            />
          ) : (
            <>
              <span className="tree-title">{doc.title}</span>
              {doc.special === "draft" ? <span className="tree-badge draft">DRAFT</span> : null}
              {doc.special === "trash" && doc.children.length > 0 ? (
                <span className="tree-badge count">{doc.children.length}</span>
              ) : null}
              {doc.kind === "folder" && doc.children.length > 0 && doc.special !== "trash" ? (
                <span className="tree-words">{formatNumber(subtreeWords(project, doc.id))}</span>
              ) : null}
              {label && doc.kind === "text" ? (
                <span className="tree-label" style={{ background: label.color }} title={label.name} />
              ) : null}
            </>
          )}
        </div>
        {hasChildren && isOpen ? (
          <div className="tree-children">
            {doc.children.map((childId) => {
              const child = project.docs[childId];
              return child ? renderRow(child, depth + 1) : null;
            })}
          </div>
        ) : null}
      </div>
    );
  };

  const addToContainer = (kind: "text" | "folder") => {
    if (!container) return;
    const title = kind === "folder" ? "New Folder" : "New Text";
    onAdd(container.id, kind, title);
    if (!expanded.has(container.id)) onToggleExpanded(container.id);
  };

  const bookmarks = project.bookmarks
    .map((id) => project.docs[id])
    .filter((doc): doc is Doc => Boolean(doc));

  return (
    <aside className="binder">
      <div className="binder-tabs">
        <button
          className={`binder-tab ${tab === "binder" ? "active" : ""}`}
          onClick={() => setTab("binder")}
        >
          Binder
        </button>
        <button
          className={`binder-tab ${tab === "bookmarks" ? "active" : ""}`}
          onClick={() => setTab("bookmarks")}
        >
          Bookmarks
          {bookmarks.length > 0 ? <span className="tab-count">{bookmarks.length}</span> : null}
        </button>
        <div className="binder-tab-actions">
          <button className="icon-btn" title="New text" onClick={() => addToContainer("text")}>
            <Icon name="file" size={14} />
          </button>
          <button className="icon-btn" title="New folder" onClick={() => addToContainer("folder")}>
            <Icon name="folder" size={14} />
          </button>
        </div>
      </div>

      {tab === "binder" ? (
        <>
          <div className="binder-bar">
            <span className="binder-bar-title">
              {results ? `Search results · ${results.length}` : "Manuscript"}
            </span>
            {results ? (
              <button className="link-btn" onClick={onClearQuery}>
                Clear
              </button>
            ) : (
              <div className="binder-bar-actions">
                <button className="icon-btn" title="Expand all" onClick={onExpandAll}>
                  <Icon name="chevronDown" size={13} />
                </button>
                <button className="icon-btn" title="Collapse all" onClick={onCollapseAll}>
                  <Icon name="chevronRight" size={13} />
                </button>
              </div>
            )}
          </div>
          <div className="binder-scroll">
            {results ? (
              results.length ? (
                results.map((doc) => {
                  const path = pathOf(project, doc.id)
                    .slice(0, -1)
                    .map((d) => d.title)
                    .join(" / ");
                  const label = labelOf(project, doc);
                  return (
                    <button
                      key={doc.id}
                      className={`result-row ${doc.id === inspectedId ? "inspected" : ""}`}
                      onClick={() => onSelect(doc.id)}
                    >
                      <span className="result-icon">
                        <Icon name={docIcon(doc)} size={14} />
                      </span>
                      <span className="result-body">
                        <span className="result-title">
                          {label ? (
                            <span className="tree-label" style={{ background: label.color }} />
                          ) : null}
                          {doc.title}
                        </span>
                        <span className="result-path">{path}</span>
                        <span className="result-snippet">
                          {doc.synopsis || stripHtml(doc.content).slice(0, 110) || "No text"}
                        </span>
                      </span>
                    </button>
                  );
                })
              ) : (
                <div className="binder-empty">
                  <Icon name="search" size={20} />
                  <p>No documents match “{query}”.</p>
                </div>
              )
            ) : (
              project.roots.map((rootId) => {
                const doc = project.docs[rootId];
                return doc ? renderRow(doc, 0) : null;
              })
            )}
          </div>
        </>
      ) : (
        <div className="binder-scroll">
          <div className="binder-bar">
            <span className="binder-bar-title">Project bookmarks · {bookmarks.length}</span>
          </div>
          {bookmarks.length === 0 ? (
            <div className="binder-empty">
              <Icon name="bookmark" size={20} />
              <p>Bookmark a document from the inspector to keep it close.</p>
            </div>
          ) : (
            bookmarks.map((doc) => {
              const status = statusOf(project, doc);
              return (
                <div
                  key={doc.id}
                  className={`bookmark-row ${doc.id === inspectedId ? "inspected" : ""}`}
                >
                  <button
                    className="bookmark-main"
                    onClick={() => onSelect(doc.id)}
                    title={doc.synopsis}
                  >
                    <span className="result-icon">
                      <Icon name={docIcon(doc)} size={14} />
                    </span>
                    <span className="bookmark-body">
                      <span className="result-title">{doc.title}</span>
                      <span className="result-path">
                        {status?.name ?? "No status"} · {relativeDate(doc.modified)}
                      </span>
                    </span>
                  </button>
                  <button
                    className="icon-btn"
                    title="Remove bookmark"
                    onClick={() => onToggleBookmark(doc.id)}
                  >
                    <Icon name="x" size={13} />
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}

      <div className="binder-foot">
        <div className="binder-target">
          <span className="binder-target-label">Draft</span>
          <span className="binder-target-count">
            {formatNumber(draftWords(project))}
            <span className="muted"> / {formatNumber(project.draftTarget)}</span>
          </span>
        </div>
        <div className="binder-track">
          <div
            className="binder-fill"
            style={{
              width: `${Math.min(100, (draftWords(project) / Math.max(1, project.draftTarget)) * 100)}%`,
            }}
          />
        </div>
        <div className="binder-foot-row">
          <button className="link-btn" onClick={onEmptyTrash}>
            Empty Trash
          </button>
          <span className="muted">{project.roots.length} top-level items</span>
        </div>
      </div>
    </aside>
  );
}
