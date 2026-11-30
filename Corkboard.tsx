import { useState } from "react";
import type { Doc, Project, ToolId } from "../types";
import {
  docWords,
  formatNumber,
  labelOf,
  pathOf,
  statusOf,
} from "../util";
import { GroupHeader } from "./EditorPane";
import { Icon } from "./Icon";

interface CorkboardProps {
  project: Project;
  docId: string;
  inspectedId: string;
  onChangeTool: (tool: ToolId) => void;
  onChangeInspected: (id: string) => void;
  onOpenDoc: (id: string) => void;
  updateDoc: (id: string, patch: Partial<Doc>, touch?: boolean) => void;
  moveDoc: (id: string, parentId: string, beforeId?: string) => void;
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

export function Corkboard({
  project,
  docId,
  inspectedId,
  onChangeTool,
  onChangeInspected,
  onOpenDoc,
  updateDoc,
  moveDoc,
  addDoc,
  onToggleInspector,
  inspectorOpen,
  splitOpen,
  onToggleSplit,
}: CorkboardProps) {
  const doc = project.docs[docId];
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  if (!doc) {
    return <div className="empty-stage">Select a folder to view its cards.</div>;
  }

  const cards =
    doc.children.length > 0
      ? doc.children.map((id) => project.docs[id]).filter((d): d is Doc => Boolean(d))
      : doc.kind === "text"
        ? [doc]
        : [];

  const addCard = () => {
    const excluded = pathOf(project, docId).some(
      (item) =>
        item.special === "characters" ||
        item.special === "places" ||
        item.special === "research" ||
        item.special === "trash",
    );
    const id = addDoc(docId, "text", "New Card", {
      includeInCompile: !excluded,
      statusId: "todo",
      synopsis: "",
    });
    onChangeInspected(id);
    window.setTimeout(() => {
      const input = document.querySelector<HTMLInputElement>(`[data-card-title="${id}"]`);
      input?.focus();
      input?.select();
    }, 40);
  };

  return (
    <div className="group-view corkboard-view">
      <GroupHeader
        project={project}
        docId={docId}
        tool="corkboard"
        onChangeTool={onChangeTool}
        onToggleInspector={onToggleInspector}
        inspectorOpen={inspectorOpen}
        onToggleSplit={onToggleSplit}
        splitOpen={splitOpen}
        right={
          <button className="ghost-btn" onClick={addCard}>
            <Icon name="plus" size={14} /> New card
          </button>
        }
      />
      <div className="cork-scroll">
        <div className="cork-surface">
          {cards.length === 0 ? (
            <button className="cork-empty" onClick={addCard}>
              <Icon name="cards" size={30} />
              <strong>No cards yet</strong>
              <span>Every card is a document. Add the first scene to “{doc.title}”.</span>
            </button>
          ) : null}
          <div className="cork-grid">
            {cards.map((card) => {
              const label = labelOf(project, card);
              const status = statusOf(project, card);
              const isSelf = card.id === docId;
              return (
                <article
                  key={card.id}
                  data-card-title={card.id}
                  className={`card ${card.id === inspectedId ? "selected" : ""} ${
                    overId === card.id ? "drop" : ""
                  }`}
                  style={{ ["--card-label" as string]: label?.color ?? "#5A6068" }}
                  onClick={() => onChangeInspected(card.id)}
                  onDoubleClick={() => onOpenDoc(card.id)}
                  draggable={!isSelf}
                  onDragStart={(event) => {
                    setDragId(card.id);
                    event.dataTransfer.effectAllowed = "move";
                  }}
                  onDragOver={(event) => {
                    if (!dragId || dragId === card.id || isSelf) return;
                    event.preventDefault();
                    event.stopPropagation();
                    setOverId(card.id);
                  }}
                  onDragLeave={() => setOverId((current) => (current === card.id ? null : current))}
                  onDrop={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    if (dragId && dragId !== card.id) {
                      moveDoc(dragId, card.id === docId ? docId : docId, card.id);
                    }
                    setDragId(null);
                    setOverId(null);
                  }}
                  onDragEnd={() => {
                    setDragId(null);
                    setOverId(null);
                  }}
                >
                  <div className="card-label-strip" />
                  <div className="card-head">
                    <span className="card-index">#{cards.indexOf(card) + 1}</span>
                    {label ? <span className="card-label-name">{label.name}</span> : <span />}
                    <span className="card-grip" title="Drag to reorder">
                      <Icon name="more" size={14} />
                    </span>
                  </div>
                  <input
                    className="card-title"
                    value={card.title}
                    onChange={(event) => updateDoc(card.id, { title: event.target.value })}
                    onFocus={() => onChangeInspected(card.id)}
                    aria-label="Card title"
                  />
                  <textarea
                    className="card-synopsis"
                    value={card.synopsis}
                    placeholder="What happens in this scene?"
                    onChange={(event) => updateDoc(card.id, { synopsis: event.target.value })}
                    onFocus={() => onChangeInspected(card.id)}
                  />
                  <div className="card-foot">
                    <span className={`card-status ${status?.id === "done" ? "done" : ""}`}>
                      {status && status.id !== "none" ? status.name : "No status"}
                    </span>
                    <span className="card-words">{formatNumber(docWords(card))} w</span>
                  </div>
                  {isSelf ? <span className="card-self-tag">This document</span> : null}
                </article>
              );
            })}
            {cards.length > 0 ? (
              <button
                className="card card-add"
                onClick={addCard}
                onDragOver={(event) => {
                  if (!dragId) return;
                  event.preventDefault();
                  setOverId("__end__");
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  if (dragId) moveDoc(dragId, docId);
                  setDragId(null);
                  setOverId(null);
                }}
              >
                <Icon name="plus" size={20} />
                <span>Add card</span>
              </button>
            ) : null}
          </div>
        </div>
      </div>
      <footer className="editor-foot">
        <div className="foot-stats">
          <span className="foot-strong">{cards.length}</span>
          <span>cards</span>
          <span className="foot-sep" />
          <span>
            {formatNumber(cards.reduce((sum, card) => sum + docWords(card), 0))} words in
            this board
          </span>
        </div>
        <div className="foot-right">
          <span className="foot-muted">Drag cards to reorder the manuscript</span>
        </div>
      </footer>
    </div>
  );
}
