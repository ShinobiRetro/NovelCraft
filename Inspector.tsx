import { useState } from "react";
import type { Doc, Project } from "../types";
import {
  docWords,
  formatDate,
  formatNumber,
  formatTime,
  labelOf,
  readingMinutes,
  relativeDate,
  statusOf,
  stripHtml,
  subtreeWords,
} from "../util";
import { Icon } from "./Icon";

interface InspectorProps {
  project: Project;
  docId: string;
  updateDoc: (id: string, patch: Partial<Doc>, touch?: boolean) => void;
  onAddSnapshot: (id: string) => void;
  onRestoreSnapshot: (id: string, snapshotId: string) => void;
  onDeleteSnapshot: (id: string, snapshotId: string) => void;
  onToggleBookmark: (id: string) => void;
  onOpenDoc: (id: string) => void;
  onClose: () => void;
}

type Tab = "notes" | "metadata" | "snapshots" | "bookmarks";

export function Inspector({
  project,
  docId,
  updateDoc,
  onAddSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
  onToggleBookmark,
  onOpenDoc,
  onClose,
}: InspectorProps) {
  const [tab, setTab] = useState<Tab>("notes");
  const [keyword, setKeyword] = useState("");
  const [openSnapshot, setOpenSnapshot] = useState<string | null>(null);
  const doc = project.docs[docId];

  if (!doc) {
    return (
      <aside className="inspector">
        <div className="inspector-empty">
          <Icon name="panelRight" size={22} />
          <p>Select a document to inspect it.</p>
        </div>
      </aside>
    );
  }

  const label = labelOf(project, doc);
  const status = statusOf(project, doc);
  const words =
    doc.kind === "folder" ? subtreeWords(project, doc.id) : docWords(doc);
  const bookmarked = project.bookmarks.includes(doc.id);
  const customKeys = Array.from(
    new Set([...project.customFields, ...Object.keys(doc.custom)]),
  );

  const addKeyword = () => {
    const value = keyword.trim();
    if (!value || doc.keywords.includes(value)) return;
    updateDoc(doc.id, { keywords: [...doc.keywords, value] });
    setKeyword("");
  };

  const setCustom = (key: string, value: string) => {
    updateDoc(doc.id, { custom: { ...doc.custom, [key]: value } });
  };

  const tabs: { id: Tab; icon: string; title: string }[] = [
    { id: "notes", icon: "note", title: "Synopsis & Notes" },
    { id: "metadata", icon: "sliders", title: "Metadata" },
    { id: "snapshots", icon: "camera", title: "Snapshots" },
    { id: "bookmarks", icon: "bookmark", title: "Bookmarks" },
  ];

  return (
    <aside className="inspector">
      <div className="inspector-tabs">
        {tabs.map((item) => (
          <button
            key={item.id}
            className={`inspector-tab ${tab === item.id ? "active" : ""}`}
            title={item.title}
            onClick={() => setTab(item.id)}
          >
            <Icon name={item.icon} size={16} />
          </button>
        ))}
        <div className="inspector-tab-spacer" />
        <button className="icon-btn" title="Hide inspector" onClick={onClose}>
          <Icon name="x" size={14} />
        </button>
      </div>

      <div className="inspector-doc">
        <span className="inspector-kicker">Inspector</span>
        <span className="inspector-doc-title" title={doc.title}>
          {doc.title}
        </span>
      </div>

      <div className="inspector-scroll">
        {tab === "notes" ? (
          <div className="inspector-pane">
            <label className="field-label">Synopsis</label>
            <textarea
              className="synopsis-card"
              value={doc.synopsis}
              placeholder="The index-card description of this document…"
              onChange={(event) => updateDoc(doc.id, { synopsis: event.target.value })}
            />
            <div className="field-note">
              {doc.synopsis.trim().split(/\s+/).filter(Boolean).length} words on the card
            </div>

            <label className="field-label">Document Notes</label>
            <textarea
              className="notes-area"
              value={doc.notes}
              placeholder="Private notes about this document — never compiled."
              onChange={(event) => updateDoc(doc.id, { notes: event.target.value })}
            />

            <div className="inspector-facts">
              <div>
                <span>Words</span>
                <strong>{formatNumber(words)}</strong>
              </div>
              <div>
                <span>Read</span>
                <strong>{readingMinutes(words)} min</strong>
              </div>
              <div>
                <span>Created</span>
                <strong>{formatDate(doc.created)}</strong>
              </div>
              <div>
                <span>Modified</span>
                <strong>{relativeDate(doc.modified)}</strong>
              </div>
            </div>

            <div className="inspector-actions">
              <button className="ghost-btn" onClick={() => onAddSnapshot(doc.id)}>
                <Icon name="camera" size={14} /> Take snapshot
              </button>
              <button
                className={`ghost-btn ${bookmarked ? "is-on" : ""}`}
                onClick={() => onToggleBookmark(doc.id)}
              >
                <Icon name="bookmark" size={14} /> {bookmarked ? "Bookmarked" : "Bookmark"}
              </button>
            </div>
          </div>
        ) : null}

        {tab === "metadata" ? (
          <div className="inspector-pane">
            <label className="field-label">Label</label>
            <div className="label-select-row">
              <span
                className="label-swatch"
                style={{ background: label?.color ?? "#4A4F56" }}
              />
              <select
                className="field-select"
                value={doc.labelId}
                onChange={(event) => updateDoc(doc.id, { labelId: event.target.value })}
              >
                <option value="">No Label</option>
                {project.labels.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>

            <label className="field-label">Status</label>
            <select
              className="field-select"
              value={doc.statusId}
              onChange={(event) => updateDoc(doc.id, { statusId: event.target.value })}
            >
              {project.statuses.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <label className="field-label">Keyword</label>
            <div className="keyword-box">
              <div className="keyword-list">
                {doc.keywords.length === 0 ? (
                  <span className="muted">No keywords</span>
                ) : (
                  doc.keywords.map((word) => (
                    <span key={word} className="keyword-chip">
                      {word}
                      <button
                        onClick={() =>
                          updateDoc(doc.id, {
                            keywords: doc.keywords.filter((k) => k !== word),
                          })
                        }
                        title="Remove keyword"
                      >
                        <Icon name="x" size={10} />
                      </button>
                    </span>
                  ))
                )}
              </div>
              <input
                className="keyword-input"
                value={keyword}
                placeholder="Add keyword, press Enter"
                onChange={(event) => setKeyword(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addKeyword();
                  }
                }}
              />
            </div>

            <div className="field-row">
              <div>
                <label className="field-label">Word target</label>
                <input
                  className="field-input"
                  type="number"
                  min={0}
                  step={100}
                  value={doc.target || ""}
                  placeholder="0"
                  onChange={(event) =>
                    updateDoc(doc.id, { target: Number(event.target.value) || 0 })
                  }
                />
              </div>
              <div className="compile-field">
                <label className="field-label">Compile</label>
                <button
                  className={`switch ${doc.includeInCompile ? "on" : ""}`}
                  onClick={() =>
                    updateDoc(doc.id, {
                      includeInCompile: !doc.includeInCompile,
                    })
                  }
                  title="Include this document when compiling"
                >
                  <span className="switch-knob" />
                  {doc.includeInCompile ? "Included" : "Excluded"}
                </button>
              </div>
            </div>

            <div className="inspector-divider" />
            <div className="field-label">Custom Metadata</div>
            {customKeys.map((key) => (
              <label key={key} className="custom-field">
                <span>{key}</span>
                <input
                  className="field-input"
                  value={doc.custom[key] ?? ""}
                  placeholder="—"
                  onChange={(event) => setCustom(key, event.target.value)}
                />
              </label>
            ))}
            {customKeys.length === 0 ? (
              <p className="muted">No custom fields in this project.</p>
            ) : null}
          </div>
        ) : null}

        {tab === "snapshots" ? (
          <div className="inspector-pane">
            <div className="pane-heading">
              <span>{doc.snapshots.length} snapshots</span>
              <button className="ghost-btn small" onClick={() => onAddSnapshot(doc.id)}>
                <Icon name="plus" size={12} /> New
              </button>
            </div>
            {doc.snapshots.length === 0 ? (
              <div className="pane-empty">
                <Icon name="camera" size={20} />
                <p>
                  Snapshots archive the current text before a big revision. Restore one at
                  any time.
                </p>
              </div>
            ) : (
              doc.snapshots.map((snapshot) => (
                <div key={snapshot.id} className="snapshot">
                  <button
                    className="snapshot-main"
                    onClick={() =>
                      setOpenSnapshot((current) =>
                        current === snapshot.id ? null : snapshot.id,
                      )
                    }
                  >
                    <span className="snapshot-name">{snapshot.name}</span>
                    <span className="snapshot-meta">
                      {formatDate(snapshot.date)} · {formatTime(snapshot.date)} ·{" "}
                      {formatNumber(docWords({ ...doc, content: snapshot.content }))} words
                    </span>
                  </button>
                  <div className="snapshot-actions">
                    <button
                      className="icon-btn"
                      title="Restore this snapshot"
                      onClick={() => {
                        if (
                          window.confirm(
                            "Restore this snapshot? The current text will be saved as a new snapshot first.",
                          )
                        ) {
                          onRestoreSnapshot(doc.id, snapshot.id);
                        }
                      }}
                    >
                      <Icon name="rotate" size={14} />
                    </button>
                    <button
                      className="icon-btn"
                      title="Delete snapshot"
                      onClick={() => {
                        if (window.confirm("Delete this snapshot permanently?")) {
                          onDeleteSnapshot(doc.id, snapshot.id);
                        }
                      }}
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                  {openSnapshot === snapshot.id ? (
                    <div className="snapshot-preview">
                      {stripHtml(snapshot.content).slice(0, 600) || "Empty snapshot"}
                    </div>
                  ) : null}
                </div>
              ))
            )}
          </div>
        ) : null}

        {tab === "bookmarks" ? (
          <div className="inspector-pane">
            <button
              className={`bookmark-current ${bookmarked ? "is-on" : ""}`}
              onClick={() => onToggleBookmark(doc.id)}
            >
              <Icon name="bookmark" size={15} />
              {bookmarked ? "Remove from project bookmarks" : "Bookmark this document"}
            </button>
            <div className="field-label">Project bookmarks</div>
            {project.bookmarks.length === 0 ? (
              <p className="muted">Bookmarks you add appear here and in the binder.</p>
            ) : (
              project.bookmarks.map((id) => {
                const bookmarkedDoc = project.docs[id];
                if (!bookmarkedDoc) return null;
                return (
                  <div key={id} className="inspector-bookmark">
                    <button
                      className="inspector-bookmark-main"
                      onClick={() => onOpenDoc(id)}
                    >
                      <Icon name="file" size={13} />
                      <span>{bookmarkedDoc.title}</span>
                    </button>
                    <button
                      className="icon-btn"
                      title="Remove bookmark"
                      onClick={() => onToggleBookmark(id)}
                    >
                      <Icon name="x" size={11} />
                    </button>
                  </div>
                );
              })
            )}
            <div className="inspector-divider" />
            <div className="pane-empty subtle">
              <Icon name="arrowRight" size={16} />
              <p>Click a bookmark to open it in the editor.</p>
            </div>
          </div>
        ) : null}
      </div>

      <div className="inspector-foot">
        <div className="inspector-foot-row">
          <span className="label-swatch lg" style={{ background: label?.color ?? "#4A4F56" }} />
          <select
            className="foot-select"
            value={doc.labelId}
            onChange={(event) => updateDoc(doc.id, { labelId: event.target.value })}
            aria-label="Label"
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
            value={doc.statusId}
            onChange={(event) => updateDoc(doc.id, { statusId: event.target.value })}
            aria-label="Status"
          >
            {project.statuses.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="inspector-foot-status">
          <span className="muted">{status ? status.name : "No status"}</span>
          <span className="muted">{doc.includeInCompile ? "Compiles" : "Not compiled"}</span>
        </div>
      </div>
    </aside>
  );
}
