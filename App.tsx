import { useEffect, useMemo, useRef, useState } from "react";
import type { Doc, Project, ToolId } from "./types";
import { useNovelCraft } from "./store";
import { TOOLS, TOOL_LABEL } from "./tools";
import {
  draftIds,
  draftWords,
  downloadFile,
  isDescendantOf,
  pathOf,
  slugify,
  todayKey,
} from "./util";
import { Binder } from "./components/Binder";
import { Corkboard } from "./components/Corkboard";
import { Outline } from "./components/Outline";
import { Inspector } from "./components/Inspector";
import { EditorArea, SplitEditor, editorSections } from "./components/EditorPane";
import { ComposeMode } from "./components/Compose";
import {
  CompileDialog,
  NewProjectDialog,
  ReplaceDialog,
  ShortcutsDialog,
  StatisticsDialog,
} from "./components/Dialogs";
import {
  MenuDef,
  StatusBar,
  TitleBar,
  Toolbar,
  ToolRail,
} from "./components/Chrome";
import {
  ResearchWorkspace,
  SheetsWorkspace,
  TargetsWorkspace,
} from "./components/Workspaces";

type DialogKind = "compile" | "replace" | "stats" | "shortcuts" | "new" | null;

function findSpecial(project: Project, special: string): Doc | undefined {
  return project.roots
    .map((id) => project.docs[id])
    .find((doc) => doc?.special === special);
}

function firstTextDoc(project: Project): string {
  if (project.docs["ch-one"]) return "ch-one";
  if (project.docs["scene-one"]) return "scene-one";
  if (project.docs["short-story"]) return "short-story";
  const draft = findSpecial(project, "draft");
  const walk = (id: string): string | null => {
    const doc = project.docs[id];
    if (!doc) return null;
    if (doc.kind === "text") return doc.id;
    for (const child of doc.children) {
      const found = walk(child);
      if (found) return found;
    }
    return null;
  };
  if (draft) {
    const found = walk(draft.id);
    if (found) return found;
  }
  return project.roots[0] ?? "";
}

export default function App() {
  const store = useNovelCraft();
  const {
    project,
    savedAt,
    updateDoc,
    addDoc,
    duplicateDoc,
    trashDoc,
    restoreDoc,
    emptyTrash,
    moveDoc,
    addSnapshot,
    restoreSnapshot,
    deleteSnapshot,
    toggleBookmark,
    patchProject,
    replaceAll,
    resetProject,
    importProject,
    saveNow,
  } = store;

  const [tool, setTool] = useState<ToolId>("write");
  const [selectedId, setSelectedId] = useState("ch-one");
  const [inspectedId, setInspectedId] = useState("ch-one");
  const [expanded, setExpanded] = useState<Set<string>>(
    () =>
      new Set([
        "manuscript",
        "part-one",
        "ch-one",
        "part-two",
        "characters",
        "places",
        "research",
      ]),
  );
  const [binderOpen, setBinderOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [splitOpen, setSplitOpen] = useState(false);
  const [splitDocId, setSplitDocId] = useState("res-nautical");
  const [compose, setCompose] = useState(false);
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const notify = (message: string) => setToast(message);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const charactersFolder = findSpecial(project, "characters");
  const placesFolder = findSpecial(project, "places");
  const researchFolder = findSpecial(project, "research");
  const manuscript = findSpecial(project, "draft");

  /* Keep the selection valid when folders are trashed, emptied or replaced. */
  useEffect(() => {
    const fallback = firstTextDoc(project);
    if (!project.docs[selectedId]) {
      setSelectedId(fallback);
      setInspectedId(fallback);
    } else if (!project.docs[inspectedId]) {
      setInspectedId(selectedId);
    }
  }, [project, selectedId, inspectedId]);

  const inspected = project.docs[inspectedId];
  const inspectedInTrash = inspected
    ? pathOf(project, inspected.id).some((doc) => doc.special === "trash")
    : false;
  const canTrash = Boolean(inspected && !inspected.special && !inspectedInTrash);

  const selectDoc = (id: string) => {
    const doc = project.docs[id];
    if (!doc) return;
    setSelectedId(id);
    setInspectedId(id);
    setExpanded((prev) => {
      const next = new Set(prev);
      pathOf(project, id).forEach((part) => next.add(part.id));
      return next;
    });
    if (query) setQuery("");
    const inside = (folderId?: string) =>
      Boolean(folderId) &&
      (id === folderId || isDescendantOf(project, id, folderId as string));
    if (tool === "characters" && !inside(charactersFolder?.id)) setTool("write");
    if (tool === "world" && !inside(placesFolder?.id)) setTool("write");
    if (tool === "research" && !inside(researchFolder?.id)) setTool("write");
    if (tool === "targets") setTool("write");
  };

  const inspect = (id: string) => {
    setInspectedId(id);
    setExpanded((prev) => {
      const next = new Set(prev);
      pathOf(project, id).forEach((part) => next.add(part.id));
      return next;
    });
  };

  const openDoc = (id: string) => {
    selectDoc(id);
    setTool("write");
  };

  const changeTool = (next: ToolId) => {
    if (next === "characters" && charactersFolder) {
      const inFolder =
        inspectedId === charactersFolder.id ||
        isDescendantOf(project, inspectedId, charactersFolder.id);
      if (!inFolder) {
        const first = charactersFolder.children[0];
        if (first) setInspectedId(first);
      }
      setExpanded((prev) => new Set(prev).add(charactersFolder.id));
    }
    if (next === "world" && placesFolder) {
      const inFolder =
        inspectedId === placesFolder.id ||
        isDescendantOf(project, inspectedId, placesFolder.id);
      if (!inFolder) {
        const first = placesFolder.children[0];
        if (first) setInspectedId(first);
      }
      setExpanded((prev) => new Set(prev).add(placesFolder.id));
    }
    if (next === "research" && researchFolder) {
      const inFolder =
        inspectedId === researchFolder.id ||
        isDescendantOf(project, inspectedId, researchFolder.id);
      if (!inFolder) {
        const first = researchFolder.children[0];
        if (first) setInspectedId(first);
      }
      setExpanded((prev) => new Set(prev).add(researchFolder.id));
    }
    if (next === "corkboard" || next === "outline" || next === "write") {
      if (splitOpen && next !== "write") setSplitOpen(false);
    }
    setTool(next);
  };

  const currentContainerId = (() => {
    const doc = project.docs[selectedId];
    if (!doc) return manuscript?.id ?? "manuscript";
    if (doc.kind === "folder" || doc.children.length > 0) return doc.id;
    return doc.parentId ?? manuscript?.id ?? "manuscript";
  })();

  const addToProject = (
    parentId: string,
    kind: "text" | "folder",
    title: string,
    extra: Partial<Doc> = {},
  ) => {
    const id = addDoc(parentId, kind, title, {
      includeInCompile: true,
      statusId: "todo",
      ...extra,
    });
    setSelectedId(id);
    setInspectedId(id);
    setExpanded((prev) => new Set(prev).add(parentId));
    return id;
  };

  const quickAdd = (
    kind: "text" | "folder" | "scene" | "character" | "place" | "research",
  ) => {
    if (kind === "character") {
      const parentId = charactersFolder?.id;
      if (!parentId) return;
      const id = addDoc(parentId, "text", "New Character", {
        includeInCompile: false,
        icon: "user",
        statusId: "todo",
        custom: { Role: "", Age: "", Want: "", Flaw: "", Voice: "", Arc: "" },
      });
      setExpanded((prev) => new Set(prev).add(parentId));
      setInspectedId(id);
      setTool("characters");
      notify("Character sheet added");
      return;
    }
    if (kind === "place") {
      const parentId = placesFolder?.id;
      if (!parentId) return;
      const id = addDoc(parentId, "text", "New Place", {
        includeInCompile: false,
        icon: "pin",
        statusId: "todo",
        custom: { Kind: "", Region: "", Mood: "", Season: "", Landmark: "" },
      });
      setExpanded((prev) => new Set(prev).add(parentId));
      setInspectedId(id);
      setTool("world");
      notify("Place sheet added");
      return;
    }
    if (kind === "research") {
      const parentId = researchFolder?.id;
      if (!parentId) return;
      const id = addDoc(parentId, "text", "New Note", {
        includeInCompile: false,
        icon: "note",
        statusId: "todo",
      });
      setExpanded((prev) => new Set(prev).add(parentId));
      setInspectedId(id);
      setTool("research");
      notify("Research note added");
      return;
    }
    const parentId =
      tool === "characters" && charactersFolder
        ? charactersFolder.id
        : tool === "world" && placesFolder
          ? placesFolder.id
          : tool === "research" && researchFolder
            ? researchFolder.id
            : currentContainerId;
    const title =
      kind === "folder"
        ? "New Folder"
        : kind === "scene"
          ? "New Scene"
          : "New Text";
    const excluded = pathOf(project, parentId).some(
      (doc) =>
        doc.special === "characters" ||
        doc.special === "places" ||
        doc.special === "research" ||
        doc.special === "trash",
    );
    const id = addToProject(parentId, kind === "folder" ? "folder" : "text", title, {
      structure: kind === "folder" || excluded ? null : "scene",
      includeInCompile: !excluded,
    });
    if (id) setTool("write");
  };

  const handleBinderAdd = (
    parentId: string,
    kind: "text" | "folder",
    title: string,
  ) => {
    const excluded = pathOf(project, parentId).some(
      (doc) =>
        doc.special === "characters" ||
        doc.special === "places" ||
        doc.special === "research" ||
        doc.special === "trash",
    );
    addToProject(parentId, kind, title, {
      includeInCompile: !excluded,
      structure: kind === "text" && !excluded ? "scene" : null,
    });
  };

  const handleTrash = () => {
    if (!inspected || !canTrash) return;
    const parentId = inspected.parentId;
    trashDoc(inspected.id);
    const fallback = parentId && project.docs[parentId] ? parentId : firstTextDoc(project);
    setSelectedId(fallback);
    setInspectedId(fallback);
    notify("Moved to Trash");
  };

  const toggleExpanded = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => {
    const ids = new Set<string>();
    Object.values(project.docs).forEach((doc) => {
      if (doc.children.length) ids.add(doc.id);
    });
    setExpanded(ids);
  };

  const collapseAll = () => {
    setExpanded(new Set(project.roots));
  };

  const exportProject = () => {
    downloadFile(
      `${slugify(project.title)}.novelcraft.json`,
      JSON.stringify(project, null, 2),
      "application/json",
    );
    notify("Project exported as JSON");
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (importProject(data)) {
        setTool("write");
        setQuery("");
        notify("Project imported");
      } else {
        notify("That file is not a NovelCraft project");
      }
    } catch {
      notify("Could not read that project file");
    }
  };

  const allTextIds = useMemo(() => {
    const ids: string[] = [];
    const walk = (id: string) => {
      const doc = project.docs[id];
      if (!doc || doc.special === "trash") return;
      if (doc.kind === "text") ids.push(id);
      doc.children.forEach(walk);
    };
    project.roots.forEach(walk);
    return ids;
  }, [project]);

  const navigateDoc = (direction: -1 | 1) => {
    if (!allTextIds.length) return;
    const index = allTextIds.indexOf(inspectedId);
    const next =
      (Math.max(0, index) + direction + allTextIds.length) % allTextIds.length;
    openDoc(allTextIds[next]);
  };

  const takeSnapshot = () => {
    if (!inspected || inspectedInTrash) return;
    addSnapshot(inspected.id);
    notify(`Snapshot taken of “${inspected.title}”`);
  };

  const bookmarkCurrent = () => {
    if (!inspected) return;
    toggleBookmark(inspected.id);
    notify(
      project.bookmarks.includes(inspected.id)
        ? "Bookmark removed"
        : "Document bookmarked",
    );
  };

  const composeDoc = useMemo(() => {
    const doc = project.docs[selectedId] ?? project.docs[inspectedId];
    if (!doc) return null;
    if (doc.kind === "text") return doc;
    return (
      editorSections(project, doc.id).find((section) => section.kind === "text") ??
      doc
    );
  }, [project, selectedId, inspectedId]);

  /* Keyboard shortcuts */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const typing =
        target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);

      if (event.key === "Escape") {
        if (dialog) {
          setDialog(null);
          return;
        }
        if (compose) {
          setCompose(false);
          return;
        }
        if (query) setQuery("");
        return;
      }
      if (dialog || compose) return;

      if (!event.ctrlKey && !event.metaKey && !event.altKey) {
        if (event.key === "F11") {
          event.preventDefault();
          setCompose(true);
        } else if (event.key === "F1") {
          event.preventDefault();
          setDialog("shortcuts");
        }
        return;
      }

      if (event.altKey && event.shiftKey) {
        if (event.key.toLowerCase() === "i") {
          event.preventDefault();
          setInspectorOpen((open) => !open);
          return;
        }
        if (event.key === "ArrowUp") {
          event.preventDefault();
          navigateDoc(-1);
          return;
        }
        if (event.key === "ArrowDown") {
          event.preventDefault();
          navigateDoc(1);
          return;
        }
      }

      if (event.ctrlKey && event.altKey) {
        const index = Number(event.key) - 1;
        if (index >= 0 && index < TOOLS.length) {
          event.preventDefault();
          changeTool(TOOLS[index].id);
          return;
        }
      }

      if (event.ctrlKey && !event.altKey) {
        const key = event.key.toLowerCase();
        if (key === "s") {
          event.preventDefault();
          if (event.shiftKey) takeSnapshot();
          else {
            saveNow();
            notify("Project saved locally");
          }
          return;
        }
        if (event.shiftKey) {
          if (key === "f") {
            event.preventDefault();
            setBinderOpen(true);
            searchRef.current?.focus();
            return;
          }
          if (key === "h") {
            event.preventDefault();
            setDialog("replace");
            return;
          }
          if (key === "e") {
            event.preventDefault();
            setDialog("compile");
            return;
          }
          if (key === "g") {
            event.preventDefault();
            setDialog("stats");
            return;
          }
          if (key === "n") {
            event.preventDefault();
            quickAdd("folder");
            return;
          }
          return;
        }
        if (key === "1") {
          event.preventDefault();
          changeTool("write");
        } else if (key === "2") {
          event.preventDefault();
          changeTool("corkboard");
        } else if (key === "3") {
          event.preventDefault();
          changeTool("outline");
        } else if (key === "n") {
          event.preventDefault();
          quickAdd("text");
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const storyWords = draftWords(project);
  const sessionWords = storyWords - project.session.startWords;
  const decoratedSession =
    project.session.date === todayKey()
      ? sessionWords
      : storyWords - project.session.startWords;

  const menus: MenuDef[] = [
    {
      label: "File",
      items: [
        { label: "New Project…", onSelect: () => setDialog("new") },
        {
          label: "Save Now",
          shortcut: "Ctrl+S",
          onSelect: () => {
            saveNow();
            notify("Project saved locally");
          },
        },
        { separator: true },
        {
          label: "Compile…",
          shortcut: "Ctrl+Shift+E",
          onSelect: () => setDialog("compile"),
        },
        { label: "Export Project (JSON)", onSelect: exportProject },
        { label: "Import Project…", onSelect: () => importRef.current?.click() },
        { separator: true },
        { label: "Print…", shortcut: "Ctrl+P", onSelect: () => window.print() },
      ],
    },
    {
      label: "Edit",
      items: [
        {
          label: "Undo",
          shortcut: "Ctrl+Z",
          onSelect: () => document.execCommand("undo"),
        },
        {
          label: "Redo",
          shortcut: "Ctrl+Y",
          onSelect: () => document.execCommand("redo"),
        },
        { separator: true },
        {
          label: "Project Replace…",
          shortcut: "Ctrl+Shift+H",
          onSelect: () => setDialog("replace"),
        },
        {
          label: "Focus Project Search",
          shortcut: "Ctrl+Shift+F",
          onSelect: () => {
            setBinderOpen(true);
            searchRef.current?.focus();
          },
        },
        { separator: true },
        {
          label: "Project Statistics…",
          shortcut: "Ctrl+Shift+G",
          onSelect: () => setDialog("stats"),
        },
      ],
    },
    {
      label: "View",
      items: [
        {
          label: "Writing",
          shortcut: "Ctrl+1",
          checked: tool === "write",
          onSelect: () => changeTool("write"),
        },
        {
          label: "Corkboard",
          shortcut: "Ctrl+2",
          checked: tool === "corkboard",
          onSelect: () => changeTool("corkboard"),
        },
        {
          label: "Outliner",
          shortcut: "Ctrl+3",
          checked: tool === "outline",
          onSelect: () => changeTool("outline"),
        },
        {
          label: "Characters",
          checked: tool === "characters",
          onSelect: () => changeTool("characters"),
        },
        {
          label: "World",
          checked: tool === "world",
          onSelect: () => changeTool("world"),
        },
        {
          label: "Research",
          checked: tool === "research",
          onSelect: () => changeTool("research"),
        },
        {
          label: "Project Targets",
          checked: tool === "targets",
          onSelect: () => changeTool("targets"),
        },
        { separator: true },
        {
          label: "Inspector",
          shortcut: "Alt+Shift+I",
          checked: inspectorOpen,
          onSelect: () => setInspectorOpen((open) => !open),
        },
        {
          label: "Split Editor",
          checked: splitOpen,
          onSelect: () => {
            setSplitOpen((open) => !open);
            setTool("write");
          },
        },
        {
          label: "Composition Mode",
          shortcut: "F11",
          onSelect: () => setCompose(true),
        },
        { separator: true },
        {
          label: "Show Binder",
          checked: binderOpen,
          onSelect: () => setBinderOpen((open) => !open),
        },
      ],
    },
    {
      label: "Project",
      items: [
        {
          label: "Project Targets",
          onSelect: () => changeTool("targets"),
        },
        {
          label: "Project Statistics…",
          shortcut: "Ctrl+Shift+G",
          onSelect: () => setDialog("stats"),
        },
        {
          label: "Project Replace…",
          onSelect: () => setDialog("replace"),
        },
        { separator: true },
        {
          label: "Take Snapshot",
          shortcut: "Ctrl+Shift+S",
          disabled: !inspected || inspectedInTrash,
          onSelect: takeSnapshot,
        },
        {
          label: "Bookmark Document",
          checked: inspected ? project.bookmarks.includes(inspected.id) : false,
          disabled: !inspected,
          onSelect: bookmarkCurrent,
        },
        { separator: true },
        {
          label: "Empty Trash",
          danger: true,
          disabled: !project.docs["trash"]?.children.length,
          onSelect: () => {
            if (
              window.confirm(
                "Empty the Trash? Every item inside will be permanently deleted.",
              )
            ) {
              emptyTrash();
              notify("Trash emptied");
            }
          },
        },
      ],
    },
    {
      label: "Documents",
      items: [
        {
          label: "New Text",
          shortcut: "Ctrl+N",
          onSelect: () => quickAdd("text"),
        },
        {
          label: "New Folder",
          shortcut: "Ctrl+Shift+N",
          onSelect: () => quickAdd("folder"),
        },
        { label: "New Scene", onSelect: () => quickAdd("scene") },
        { separator: true },
        {
          label: "Duplicate",
          disabled: !inspected || Boolean(inspected.special),
          onSelect: () => {
            if (!inspected) return;
            const id = duplicateDoc(inspected.id);
            setSelectedId(id);
            setInspectedId(id);
            notify("Document duplicated");
          },
        },
        {
          label: "Move to Trash",
          danger: true,
          disabled: !canTrash,
          onSelect: handleTrash,
        },
        {
          label: "Restore from Trash",
          disabled: !inspectedInTrash,
          onSelect: () => {
            if (!inspected) return;
            restoreDoc(inspected.id);
            notify("Restored from Trash");
          },
        },
        { separator: true },
        {
          label: "Open in Composition Mode",
          disabled: !inspected,
          onSelect: () => setCompose(true),
        },
      ],
    },
    {
      label: "Help",
      items: [
        {
          label: "Keyboard Shortcuts & About",
          shortcut: "F1",
          onSelect: () => setDialog("shortcuts"),
        },
      ],
    },
  ];

  return (
    <div className="app" data-tool={tool}>
      <TitleBar
        project={project}
        menus={menus}
        savedAt={savedAt}
        onHelp={() => setDialog("shortcuts")}
      />
      <Toolbar
        tool={tool}
        query={query}
        onQuery={(value) => {
          setQuery(value);
          if (value) setBinderOpen(true);
        }}
        searchRef={searchRef}
        onQuickAdd={quickAdd}
        onTrash={handleTrash}
        canTrash={canTrash}
        onToggleBinder={() => setBinderOpen((open) => !open)}
        binderOpen={binderOpen}
        onToggleInspector={() => setInspectorOpen((open) => !open)}
        inspectorOpen={inspectorOpen}
        onToggleSplit={() => {
          setSplitOpen((open) => !open);
          setTool("write");
        }}
        splitOpen={splitOpen}
        onCompose={() => setCompose(true)}
        onCompile={() => setDialog("compile")}
      />

      <div className={`shell ${binderOpen ? "" : "no-binder"}`}>
        <ToolRail
          tool={tool}
          onChange={changeTool}
          onHelp={() => setDialog("shortcuts")}
        />

        {binderOpen ? (
          <Binder
            project={project}
            selectedId={selectedId}
            inspectedId={inspectedId}
            expanded={expanded}
            query={query}
            onSelect={selectDoc}
            onToggleExpanded={toggleExpanded}
            onClearQuery={() => setQuery("")}
            onAdd={handleBinderAdd}
            onRename={(id, title) => updateDoc(id, { title })}
            onTrash={trashDoc}
            onMove={moveDoc}
            onEmptyTrash={() => {
              if (
                window.confirm(
                  "Empty the Trash? Every item inside will be permanently deleted.",
                )
              ) {
                emptyTrash();
                notify("Trash emptied");
              }
            }}
            onToggleBookmark={toggleBookmark}
            onExpandAll={expandAll}
            onCollapseAll={collapseAll}
          />
        ) : null}

        <main className="stage">
          {tool === "write" ? (
            <div className={`editor-shell ${splitOpen ? "is-split" : ""}`}>
              <EditorArea
                project={project}
                docId={selectedId}
                onChangeTool={changeTool}
                onSelect={selectDoc}
                onInspect={inspect}
                updateDoc={updateDoc}
                onAddScene={(parentId) =>
                  addToProject(parentId, "text", "New Scene", {
                    structure: "scene",
                  })
                }
                onSnapshot={(id) => {
                  addSnapshot(id);
                  notify("Snapshot taken");
                }}
                onToggleInspector={() => setInspectorOpen((open) => !open)}
                inspectorOpen={inspectorOpen}
                splitOpen={splitOpen}
                onToggleSplit={() => setSplitOpen((open) => !open)}
                splitDocId={splitDocId}
                onChangeSplitDoc={setSplitDocId}
              />
              {splitOpen ? (
                <SplitEditor
                  project={project}
                  docId={
                    project.docs[splitDocId]
                      ? splitDocId
                      : allTextIds.find((id) => id !== selectedId) ?? selectedId
                  }
                  updateDoc={updateDoc}
                  onChangeDoc={setSplitDocId}
                  onClose={() => setSplitOpen(false)}
                />
              ) : null}
            </div>
          ) : null}

          {tool === "corkboard" ? (
            <Corkboard
              project={project}
              docId={selectedId}
              inspectedId={inspectedId}
              onChangeTool={changeTool}
              onChangeInspected={inspect}
              onOpenDoc={openDoc}
              updateDoc={updateDoc}
              moveDoc={moveDoc}
              addDoc={addDoc}
              onToggleInspector={() => setInspectorOpen((open) => !open)}
              inspectorOpen={inspectorOpen}
              splitOpen={splitOpen}
              onToggleSplit={() => {
                setSplitOpen((open) => !open);
                setTool("write");
              }}
            />
          ) : null}

          {tool === "outline" ? (
            <Outline
              project={project}
              docId={selectedId}
              inspectedId={inspectedId}
              onChangeTool={changeTool}
              onChangeInspected={inspect}
              onOpenDoc={openDoc}
              updateDoc={updateDoc}
              addDoc={addDoc}
              onToggleInspector={() => setInspectorOpen((open) => !open)}
              inspectorOpen={inspectorOpen}
              splitOpen={splitOpen}
              onToggleSplit={() => {
                setSplitOpen((open) => !open);
                setTool("write");
              }}
            />
          ) : null}

          {tool === "characters" && charactersFolder ? (
            <SheetsWorkspace
              project={project}
              folderId={charactersFolder.id}
              mode="characters"
              inspectedId={inspectedId}
              onInspect={inspect}
              onOpenDoc={openDoc}
              updateDoc={updateDoc}
              addDoc={addDoc}
              onToggleInspector={() => setInspectorOpen((open) => !open)}
              inspectorOpen={inspectorOpen}
              onChangeTool={changeTool}
            />
          ) : null}

          {tool === "world" && placesFolder ? (
            <SheetsWorkspace
              project={project}
              folderId={placesFolder.id}
              mode="world"
              inspectedId={inspectedId}
              onInspect={inspect}
              onOpenDoc={openDoc}
              updateDoc={updateDoc}
              addDoc={addDoc}
              onToggleInspector={() => setInspectorOpen((open) => !open)}
              inspectorOpen={inspectorOpen}
              onChangeTool={changeTool}
            />
          ) : null}

          {tool === "research" && researchFolder ? (
            <ResearchWorkspace
              project={project}
              folderId={researchFolder.id}
              inspectedId={inspectedId}
              onInspect={inspect}
              onOpenDoc={openDoc}
              updateDoc={updateDoc}
              addDoc={addDoc}
              onToggleInspector={() => setInspectorOpen((open) => !open)}
              inspectorOpen={inspectorOpen}
            />
          ) : null}

          {tool === "targets" ? (
            <TargetsWorkspace
              project={project}
              onToggleInspector={() => setInspectorOpen((open) => !open)}
              inspectorOpen={inspectorOpen}
              patchProject={patchProject}
              updateDoc={updateDoc}
            />
          ) : null}
        </main>

        {inspectorOpen ? (
          <Inspector
            project={project}
            docId={inspectedId}
            updateDoc={updateDoc}
            onAddSnapshot={(id) => {
              addSnapshot(id);
              notify("Snapshot taken");
            }}
            onRestoreSnapshot={restoreSnapshot}
            onDeleteSnapshot={deleteSnapshot}
            onToggleBookmark={toggleBookmark}
            onOpenDoc={openDoc}
            onClose={() => setInspectorOpen(false)}
          />
        ) : null}
      </div>

      <StatusBar
        project={project}
        tool={tool}
        inspectedTitle={inspected?.title ?? "No selection"}
        savedAt={savedAt}
        sessionWords={decoratedSession}
      />

      {compose && composeDoc ? (
        <ComposeMode
          doc={composeDoc}
          updateDoc={updateDoc}
          onClose={() => setCompose(false)}
        />
      ) : null}

      {dialog === "compile" ? (
        <CompileDialog project={project} onClose={() => setDialog(null)} />
      ) : null}
      {dialog === "replace" ? (
        <ReplaceDialog
          project={project}
          onClose={() => setDialog(null)}
          onReplace={(find, replace, scope, caseSensitive) => {
            const count = replaceAll(find, replace, scope, caseSensitive);
            notify(
              `Replaced ${count} ${count === 1 ? "occurrence" : "occurrences"}`,
            );
            return count;
          }}
        />
      ) : null}
      {dialog === "stats" ? (
        <StatisticsDialog project={project} onClose={() => setDialog(null)} />
      ) : null}
      {dialog === "shortcuts" ? (
        <ShortcutsDialog onClose={() => setDialog(null)} />
      ) : null}
      {dialog === "new" ? (
        <NewProjectDialog
          onClose={() => setDialog(null)}
          onCreate={(template, title) => {
            resetProject(template, title);
            setDialog(null);
            setQuery("");
            setTool("write");
            setSplitOpen(false);
            setCompose(false);
            setExpanded(new Set(["manuscript", "chapter-one", "part-one"]));
            const firstId =
              template === "short" ? "short-story" : "scene-one";
            setSelectedId(firstId);
            setInspectedId(firstId);
            notify("New project created");
          }}
        />
      ) : null}

      <input
        ref={importRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(event) => {
          void handleImport(event.target.files?.[0]);
          event.target.value = "";
        }}
      />

      {toast ? <div className="toast">{toast}</div> : null}
    </div>
  );
}
