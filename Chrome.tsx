import { useEffect, useRef, useState } from "react";
import type { Project, ToolDef, ToolId } from "../types";
import { TOOLS, TOOL_LABEL } from "../tools";
import { draftWords, formatNumber, formatTime } from "../util";
import { Icon } from "./Icon";

export interface MenuItemDef {
  label?: string;
  shortcut?: string;
  onSelect?: () => void;
  separator?: boolean;
  disabled?: boolean;
  danger?: boolean;
  checked?: boolean;
}

export interface MenuDef {
  label: string;
  items: MenuItemDef[];
}

export function TitleBar({
  project,
  menus,
  savedAt,
  onHelp,
}: {
  project: Project;
  menus: MenuDef[];
  savedAt: Date | null;
  onHelp: () => void;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const active = TOOLS.find((tool) => tool.id === "write");

  useEffect(() => {
    if (open === null) return;
    const close = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(null);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <header className="crown">
      <div className="brand">
        <span className="brand-mark">
          <Icon name="feather" size={15} strokeWidth={2.2} />
        </span>
        <span className="brand-name">NovelCraft</span>
      </div>

      <div className="menubar" ref={menuRef}>
        {menus.map((menu, index) => (
          <div className="menu-wrap" key={menu.label}>
            <button
              className={`menu-btn ${open === index ? "open" : ""}`}
              onClick={() => setOpen((current) => (current === index ? null : index))}
              onMouseEnter={() => {
                if (open !== null) setOpen(index);
              }}
            >
              {menu.label}
            </button>
            {open === index ? (
              <div className="menu-pop" role="menu">
                {menu.items.map((item, itemIndex) =>
                  item.separator ? (
                    <div className="menu-sep" key={`sep-${itemIndex}`} />
                  ) : (
                    <button
                      key={item.label ?? itemIndex}
                      className={`menu-item ${item.danger ? "danger" : ""} ${
                        item.checked ? "checked" : ""
                      }`}
                      disabled={item.disabled}
                      onClick={() => {
                        setOpen(null);
                        item.onSelect?.();
                      }}
                      role="menuitem"
                    >
                      <span className="menu-check">
                        {item.checked ? <Icon name="check" size={12} /> : null}
                      </span>
                      <span className="menu-label">{item.label}</span>
                      {item.shortcut ? (
                        <span className="menu-shortcut">{item.shortcut}</span>
                      ) : null}
                    </button>
                  ),
                )}
              </div>
            ) : null}
          </div>
        ))}
      </div>

      <div className="crown-right">
        <span className="crown-project" title="Project">
          {project.title}
        </span>
        <span className="crown-save">
          <span className={`save-dot ${savedAt ? "saved" : ""}`} />
          {savedAt ? `Saved ${formatTime(savedAt.toISOString())}` : "Local draft"}
        </span>
        <button className="icon-btn dark-ink" title="Keyboard shortcuts & about" onClick={onHelp}>
          <Icon name="help" size={16} />
        </button>
      </div>
    </header>
  );
}

type QuickAddKind = "text" | "folder" | "scene" | "character" | "place" | "research";

export function Toolbar({
  tool,
  query,
  onQuery,
  searchRef,
  onQuickAdd,
  onTrash,
  canTrash,
  onToggleBinder,
  binderOpen,
  onToggleInspector,
  inspectorOpen,
  onToggleSplit,
  splitOpen,
  onCompose,
  onCompile,
}: {
  tool: ToolId;
  query: string;
  onQuery: (value: string) => void;
  searchRef: React.RefObject<HTMLInputElement | null>;
  onQuickAdd: (kind: QuickAddKind) => void;
  onTrash: () => void;
  canTrash: boolean;
  onToggleBinder: () => void;
  binderOpen: boolean;
  onToggleInspector: () => void;
  inspectorOpen: boolean;
  onToggleSplit: () => void;
  splitOpen: boolean;
  onCompose: () => void;
  onCompile: () => void;
}) {
  const [addOpen, setAddOpen] = useState(false);
  const addRef = useRef<HTMLDivElement>(null);
  const active = TOOLS.find((item) => item.id === tool) ?? TOOLS[0];

  useEffect(() => {
    if (!addOpen) return;
    const close = (event: MouseEvent) => {
      if (!addRef.current?.contains(event.target as Node)) setAddOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [addOpen]);

  const add = (kind: QuickAddKind) => {
    onQuickAdd(kind);
    setAddOpen(false);
  };

  return (
    <div className="toolbar">
      <div className="toolbar-context">
        <Icon name={active.icon} size={17} strokeWidth={2} />
        <span>{TOOL_LABEL[tool]}</span>
      </div>
      <div className="toolbar-divider" />

      <div className="add-wrap" ref={addRef}>
        <button className="tool-btn solid" onClick={() => setAddOpen((v) => !v)}>
          <Icon name="plus" size={15} strokeWidth={2.2} />
          Add
          <Icon name="chevronDown" size={12} strokeWidth={2.2} />
        </button>
        {addOpen ? (
          <div className="add-pop">
            <button onClick={() => add("text")}>
              <Icon name="file" size={15} /> New text <kbd>Ctrl+N</kbd>
            </button>
            <button onClick={() => add("folder")}>
              <Icon name="folder" size={15} /> New folder
            </button>
            <button onClick={() => add("scene")}>
              <Icon name="feather" size={15} /> New scene
            </button>
            <div className="menu-sep" />
            <button onClick={() => add("character")}>
              <Icon name="users" size={15} /> Character sheet
            </button>
            <button onClick={() => add("place")}>
              <Icon name="pin" size={15} /> Place sheet
            </button>
            <button onClick={() => add("research")}>
              <Icon name="note" size={15} /> Research note
            </button>
          </div>
        ) : null}
      </div>

      <button className="tool-btn" title="Move to Trash" onClick={onTrash} disabled={!canTrash}>
        <Icon name="trash" size={16} />
      </button>

      <div className="quick-search">
        <Icon name="search" size={15} />
        <input
          ref={searchRef}
          value={query}
          placeholder="Search the project"
          onChange={(event) => onQuery(event.target.value)}
          aria-label="Search the project"
        />
        {query ? (
          <button className="search-clear" onClick={() => onQuery("")} title="Clear search">
            <Icon name="x" size={12} />
          </button>
        ) : (
          <kbd>Ctrl+Shift+F</kbd>
        )}
      </div>

      <div className="toolbar-right">
        <button
          className={`tool-btn ${binderOpen ? "on" : ""}`}
          title="Show/hide binder"
          onClick={onToggleBinder}
        >
          <Icon name="panelLeft" size={16} />
        </button>
        <button
          className={`tool-btn ${splitOpen ? "on" : ""}`}
          title="Split editor"
          onClick={onToggleSplit}
        >
          <Icon name="split" size={16} />
        </button>
        <button className="tool-btn" title="Composition mode (F11)" onClick={onCompose}>
          <Icon name="monitor" size={16} />
        </button>
        <button
          className={`tool-btn ${inspectorOpen ? "on" : ""}`}
          title="Inspector (Alt+Shift+I)"
          onClick={onToggleInspector}
        >
          <Icon name="panelRight" size={16} />
        </button>
        <button className="compile-btn" title="Compile the draft (Ctrl+Shift+E)" onClick={onCompile}>
          <Icon name="download" size={15} strokeWidth={2.1} />
          Compile
        </button>
      </div>
    </div>
  );
}

export function ToolRail({
  tool,
  onChange,
  onHelp,
}: {
  tool: ToolId;
  onChange: (tool: ToolId) => void;
  onHelp: () => void;
}) {
  return (
    <nav className="toolrail" aria-label="Tools">
      <div className="toolrail-list">
        {TOOLS.map((item: ToolDef) => (
          <button
            key={item.id}
            className={`rail-btn ${tool === item.id ? "active" : ""}`}
            onClick={() => onChange(item.id)}
            title={`${item.label} — ${item.hint}`}
            aria-pressed={tool === item.id}
          >
            <span className="rail-icon">
              <Icon name={item.icon} size={19} />
            </span>
            <span className="rail-label">{item.label}</span>
          </button>
        ))}
      </div>
      <div className="toolrail-foot">
        <button className="rail-btn muted" onClick={onHelp} title="Keyboard shortcuts">
          <span className="rail-icon">
            <Icon name="help" size={18} />
          </span>
          <span className="rail-label">Help</span>
        </button>
      </div>
    </nav>
  );
}

export function StatusBar({
  project,
  tool,
  inspectedTitle,
  savedAt,
  sessionWords,
}: {
  project: Project;
  tool: ToolId;
  inspectedTitle: string;
  savedAt: Date | null;
  sessionWords: number;
}) {
  const words = draftWords(project);
  return (
    <footer className="statusbar">
      <span className="status-tool">
        <span className="status-dot" />
        {TOOL_LABEL[tool]}
      </span>
      <span className="status-doc">{inspectedTitle}</span>
      <span className="status-sep" />
      <span>
        Draft <strong>{formatNumber(words)}</strong> / {formatNumber(project.draftTarget)}
      </span>
      <span className="status-sep" />
      <span>
        Session <strong>{sessionWords >= 0 ? "+" : ""}{formatNumber(sessionWords)}</strong> /{" "}
        {formatNumber(project.sessionTarget)}
      </span>
      <span className="status-grow" />
      <span className="status-muted">
        {savedAt ? `Autosaved ${formatTime(savedAt.toISOString())}` : "Autosave on"}
      </span>
      <span className="status-sep" />
      <span className="status-muted">F11 Compose</span>
      <span className="status-sep" />
      <span className="status-muted">Ctrl+Shift+E Compile</span>
    </footer>
  );
}
