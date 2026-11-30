import { useEffect, useState } from "react";
import { Icon } from "./Icon";

interface FormatBarProps {
  onAfterCommand: () => void;
}

interface CommandState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikeThrough: boolean;
  justifyLeft: boolean;
  justifyCenter: boolean;
  justifyRight: boolean;
  justifyFull: boolean;
  insertUnorderedList: boolean;
  insertOrderedList: boolean;
  block: string;
}

const EMPTY: CommandState = {
  bold: false,
  italic: false,
  underline: false,
  strikeThrough: false,
  justifyLeft: false,
  justifyCenter: false,
  justifyRight: false,
  justifyFull: false,
  insertUnorderedList: false,
  insertOrderedList: false,
  block: "p",
};

export function FormatBar({ onAfterCommand }: FormatBarProps) {
  const [state, setState] = useState<CommandState>(EMPTY);

  useEffect(() => {
    const update = () => {
      try {
        setState({
          bold: document.queryCommandState("bold"),
          italic: document.queryCommandState("italic"),
          underline: document.queryCommandState("underline"),
          strikeThrough: document.queryCommandState("strikeThrough"),
          justifyLeft: document.queryCommandState("justifyLeft"),
          justifyCenter: document.queryCommandState("justifyCenter"),
          justifyRight: document.queryCommandState("justifyRight"),
          justifyFull: document.queryCommandState("justifyFull"),
          insertUnorderedList: document.queryCommandState("insertUnorderedList"),
          insertOrderedList: document.queryCommandState("insertOrderedList"),
          block: String(document.queryCommandValue("formatBlock") || "p")
            .toLowerCase()
            .replace(/[<>]/g, ""),
        });
      } catch {
        setState(EMPTY);
      }
    };
    update();
    document.addEventListener("selectionchange", update);
    return () => document.removeEventListener("selectionchange", update);
  }, []);

  const apply = (command: string, value?: string) => {
    try {
      document.execCommand(command, false, value);
    } catch {
      /* command not supported in this browser */
    }
    onAfterCommand();
    setState((s) => ({ ...s }));
  };

  const run = (command: string, value?: string) => (event: React.MouseEvent) => {
    event.preventDefault();
    apply(command, value);
  };

  const addLink = (event: React.MouseEvent) => {
    event.preventDefault();
    const url = window.prompt("Link URL", "https://");
    if (url) apply("createLink", url);
  };

  const blockValue = ["h1", "h2", "h3", "blockquote"].includes(state.block)
    ? state.block
    : "p";

  return (
    <div className="formatbar">
      <div className="format-group">
        <button className="fmt-btn" title="Undo (Ctrl+Z)" onMouseDown={run("undo")}>
          <span className="fmt-glyph">↶</span>
        </button>
        <button className="fmt-btn" title="Redo (Ctrl+Y)" onMouseDown={run("redo")}>
          <span className="fmt-glyph">↷</span>
        </button>
      </div>
      <div className="format-group">
        <select
          className="fmt-select"
          title="Paragraph style"
          value={blockValue}
          onChange={(event) => apply("formatBlock", `<${event.target.value}>`)}
        >
          <option value="p">Body</option>
          <option value="h1">Heading 1</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
          <option value="blockquote">Quote</option>
        </select>
      </div>
      <div className="format-group">
        <button
          className={`fmt-btn fmt-strong ${state.bold ? "active" : ""}`}
          title="Bold (Ctrl+B)"
          onMouseDown={run("bold")}
        >
          B
        </button>
        <button
          className={`fmt-btn fmt-italic ${state.italic ? "active" : ""}`}
          title="Italic (Ctrl+I)"
          onMouseDown={run("italic")}
        >
          I
        </button>
        <button
          className={`fmt-btn fmt-underline ${state.underline ? "active" : ""}`}
          title="Underline (Ctrl+U)"
          onMouseDown={run("underline")}
        >
          U
        </button>
        <button
          className={`fmt-btn fmt-strike ${state.strikeThrough ? "active" : ""}`}
          title="Strikethrough"
          onMouseDown={run("strikeThrough")}
        >
          S
        </button>
      </div>
      <div className="format-group">
        <button
          className={`fmt-btn ${state.justifyLeft ? "active" : ""}`}
          title="Align left"
          onMouseDown={run("justifyLeft")}
        >
          <AlignIcon kind="left" />
        </button>
        <button
          className={`fmt-btn ${state.justifyCenter ? "active" : ""}`}
          title="Align centre"
          onMouseDown={run("justifyCenter")}
        >
          <AlignIcon kind="center" />
        </button>
        <button
          className={`fmt-btn ${state.justifyRight ? "active" : ""}`}
          title="Align right"
          onMouseDown={run("justifyRight")}
        >
          <AlignIcon kind="right" />
        </button>
        <button
          className={`fmt-btn ${state.justifyFull ? "active" : ""}`}
          title="Justify"
          onMouseDown={run("justifyFull")}
        >
          <AlignIcon kind="justify" />
        </button>
      </div>
      <div className="format-group">
        <button
          className={`fmt-btn ${state.insertUnorderedList ? "active" : ""}`}
          title="Bulleted list"
          onMouseDown={run("insertUnorderedList")}
        >
          <ListIcon ordered={false} />
        </button>
        <button
          className={`fmt-btn ${state.insertOrderedList ? "active" : ""}`}
          title="Numbered list"
          onMouseDown={run("insertOrderedList")}
        >
          <ListIcon ordered />
        </button>
        <button className="fmt-btn" title="Block quote" onMouseDown={run("formatBlock", "<blockquote>")}>
          <Icon name="quote" size={16} />
        </button>
        <button className="fmt-btn" title="Insert link" onMouseDown={addLink}>
          <Icon name="link" size={16} />
        </button>
      </div>
      <div className="format-group format-end">
        <button
          className="fmt-btn"
          title="Clear formatting"
          onMouseDown={run("removeFormat")}
        >
          <span className="fmt-clear">T<sub>x</sub></span>
        </button>
      </div>
    </div>
  );
}

function AlignIcon({ kind }: { kind: "left" | "center" | "right" | "justify" }) {
  const lines =
    kind === "left"
      ? [16, 10, 14, 8]
      : kind === "right"
        ? [16, 10, 14, 8]
        : kind === "center"
          ? [16, 10, 14, 8]
          : [16, 16, 16, 10];
  return (
    <svg width="15" height="15" viewBox="0 0 18 18" aria-hidden="true">
      {lines.map((width, i) => {
        const x = kind === "right" ? 17 - width : kind === "center" ? (17 - width) / 2 : 1;
        return <rect key={i} x={x} y={3 + i * 3.6} width={width} height={1.5} rx={0.7} fill="currentColor" />;
      })}
    </svg>
  );
}

function ListIcon({ ordered }: { ordered: boolean }) {
  return (
    <svg width="15" height="15" viewBox="0 0 18 18" aria-hidden="true">
      {[4, 9, 14].map((y, i) => (
        <g key={y}>
          {ordered ? (
            <text x="1" y={y + 2} fontSize="5" fill="currentColor" fontFamily="monospace">
              {i + 1}
            </text>
          ) : (
            <circle cx="2.5" cy={y} r="1.3" fill="currentColor" />
          )}
          <rect x="7" y={y - 1} width="10" height="1.5" rx="0.7" fill="currentColor" />
        </g>
      ))}
    </svg>
  );
}
