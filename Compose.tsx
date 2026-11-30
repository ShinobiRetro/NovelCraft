import type { Doc } from "../types";
import { docWords, formatNumber, readingMinutes } from "../util";
import { Icon } from "./Icon";
import { RichText } from "./RichText";

export function ComposeMode({
  doc,
  updateDoc,
  onClose,
}: {
  doc: Doc;
  updateDoc: (id: string, patch: Partial<Doc>, touch?: boolean) => void;
  onClose: () => void;
}) {
  const words = docWords(doc);
  const pageWords = doc.target || 0;
  const progress = pageWords > 0 ? Math.min(100, (words / pageWords) * 100) : 0;

  return (
    <div className="compose-overlay">
      <div className="compose-bar">
        <span className="compose-brand">
          <Icon name="feather" size={15} /> Composition mode
        </span>
        <span className="compose-title">{doc.title}</span>
        <div className="foot-spacer" />
        <span className="compose-count">{formatNumber(words)} words</span>
        <button className="compose-exit" onClick={onClose} title="Leave composition mode (Esc)">
          <Icon name="x" size={15} /> Esc
        </button>
      </div>
      <div className="compose-scroll">
        <div className="compose-page">
          <div className="compose-kicker">{doc.synopsis || "Chapter draft"}</div>
          <RichText
            docId={doc.id}
            html={doc.content}
            onChange={(html) => updateDoc(doc.id, { content: html }, false)}
            placeholder="Write without the interface…"
            autoFocus
          />
        </div>
      </div>
      <div className="compose-foot">
        <span>{readingMinutes(words)} min read</span>
        <div className="compose-bar-track">
          <div style={{ width: `${progress}%` }} />
        </div>
        {pageWords > 0 ? (
          <span>
            {formatNumber(words)} / {formatNumber(pageWords)} target
          </span>
        ) : (
          <span>{formatNumber(words)} words</span>
        )}
      </div>
    </div>
  );
}
