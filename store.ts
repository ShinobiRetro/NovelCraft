import { useCallback, useEffect, useRef, useState } from "react";
import type { Doc, DocKind, Project, Snapshot } from "./types";
import { createEmptyProject, createSeedProject } from "./seed";
import {
  createSnapshot,
  draftWords,
  isDescendantOf,
  replaceInProject,
  todayKey,
  uid,
} from "./util";

const STORAGE_KEY = "novelcraft.project.v1";

function loadProject(): Project | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Project;
    if (!parsed || typeof parsed !== "object" || !parsed.docs || !parsed.roots) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function sortSession(project: Project): Project {
  const today = todayKey();
  if (project.session?.date === today) return project;
  return {
    ...project,
    session: { date: today, startWords: draftWords(project) },
  };
}

export function useNovelCraft() {
  const [project, setProject] = useState<Project>(() => {
    const loaded = loadProject();
    if (loaded) return sortSession(loaded);
    return createSeedProject();
  });
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const projectRef = useRef(project);
  projectRef.current = project;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
        setSavedAt(new Date());
      } catch {
        /* Storage may be unavailable; the app still works in memory. */
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [project]);

  const saveNow = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(projectRef.current));
      setSavedAt(new Date());
    } catch {
      /* ignore */
    }
  }, []);

  const updateDoc = useCallback(
    (
      id: string,
      patch: Partial<Doc> | ((doc: Doc) => Partial<Doc>),
      touch = true,
    ) => {
      setProject((prev) => {
        const current = prev.docs[id];
        if (!current) return prev;
        const next = typeof patch === "function" ? patch(current) : patch;
        return {
          ...prev,
          docs: {
            ...prev.docs,
            [id]: {
              ...current,
              ...next,
              modified: touch ? new Date().toISOString() : current.modified,
            },
          },
        };
      });
    },
    [],
  );

  const addDoc = useCallback(
    (
      parentId: string,
      kind: DocKind,
      title: string,
      extra: Partial<Doc> = {},
      index?: number,
    ): string => {
      const id = uid();
      setProject((prev) => {
        const parent = prev.docs[parentId];
        const doc: Doc = {
          id,
          title,
          kind,
          parentId,
          children: [],
          content: "",
          synopsis: "",
          notes: "",
          labelId: "",
          statusId: "none",
          includeInCompile: parent?.special === "draft" || parentId === "manuscript",
          target: 0,
          keywords: [],
          custom: {},
          snapshots: [],
          created: new Date().toISOString(),
          modified: new Date().toISOString(),
          rev: 0,
          ...extra,
        };
        const children = parent ? [...parent.children] : [...prev.roots];
        const at = index === undefined ? children.length : index;
        children.splice(Math.max(0, Math.min(at, children.length)), 0, id);
        return {
          ...prev,
          docs: {
            ...prev.docs,
            [id]: doc,
            ...(parent ? { [parentId]: { ...parent, children } } : {}),
          },
          roots: parent ? prev.roots : children,
        };
      });
      return id;
    },
    [],
  );

  const duplicateDoc = useCallback((id: string): string => {
    const newId = uid();
    setProject((prev) => {
      const source = prev.docs[id];
      if (!source) return prev;
      const docs = { ...prev.docs };
      const clone = (sourceId: string, parentId: string | null): string => {
        const original = prev.docs[sourceId];
        if (!original) return "";
        const cloneId = sourceId === id ? newId : uid();
        const copy: Doc = {
          ...original,
          id: cloneId,
          parentId,
          children: [],
          title: sourceId === id ? `${original.title} copy` : original.title,
          snapshots: original.snapshots.map((s) => ({ ...s, id: uid() })),
          created: new Date().toISOString(),
          modified: new Date().toISOString(),
          rev: 0,
        };
        docs[cloneId] = copy;
        copy.children = original.children
          .map((child) => clone(child, cloneId))
          .filter(Boolean);
        return cloneId;
      };
      const copyId = clone(id, source.parentId);
      let roots = prev.roots;
      if (source.parentId && docs[source.parentId]) {
        const parent = docs[source.parentId];
        const children = [...parent.children];
        const at = children.indexOf(id);
        children.splice(at + 1, 0, copyId);
        docs[source.parentId] = { ...parent, children };
      } else {
        roots = [...prev.roots];
        roots.splice(roots.indexOf(id) + 1, 0, copyId);
      }
      return { ...prev, docs, roots };
    });
    return newId;
  }, []);

  const trashDoc = useCallback((id: string) => {
    setProject((prev) => {
      const doc = prev.docs[id];
      const trash = prev.docs["trash"];
      if (!doc || !trash || doc.special || id === "trash") return prev;
      if (isDescendantOf(prev, "trash", id)) return prev;
      const docs = { ...prev.docs };
      if (doc.parentId && docs[doc.parentId]) {
        const parent = docs[doc.parentId];
        docs[doc.parentId] = {
          ...parent,
          children: parent.children.filter((child) => child !== id),
        };
      }
      const index = doc.parentId
        ? prev.docs[doc.parentId]?.children.indexOf(id) ?? 0
        : prev.roots.indexOf(id);
      docs[id] = {
        ...doc,
        parentId: trash.id,
        previousParentId: doc.parentId,
        previousIndex: index,
      };
      docs[trash.id] = { ...trash, children: [...trash.children, id] };
      return { ...prev, docs };
    });
  }, []);

  const restoreDoc = useCallback((id: string) => {
    setProject((prev) => {
      const doc = prev.docs[id];
      const trash = prev.docs["trash"];
      if (!doc || !trash) return prev;
      const targetId = doc.previousParentId;
      const target = targetId ? prev.docs[targetId] : null;
      const docs = { ...prev.docs };
      docs[trash.id] = {
        ...trash,
        children: trash.children.filter((child) => child !== id),
      };
      const destination = target && target.id !== "trash" ? target : null;
      const children = destination ? [...destination.children] : [...prev.roots];
      const at =
        doc.previousIndex === undefined
          ? children.length
          : Math.max(0, Math.min(doc.previousIndex, children.length));
      children.splice(at, 0, id);
      if (destination) {
        docs[destination.id] = { ...destination, children };
      }
      docs[id] = {
        ...doc,
        parentId: destination ? destination.id : null,
        previousParentId: undefined,
        previousIndex: undefined,
      };
      return {
        ...prev,
        docs,
        roots: destination ? prev.roots : children,
      };
    });
  }, []);

  const emptyTrash = useCallback(() => {
    setProject((prev) => {
      const trash = prev.docs["trash"];
      if (!trash || trash.children.length === 0) return prev;
      const remove = new Set<string>();
      const collect = (id: string) => {
        const doc = prev.docs[id];
        if (!doc) return;
        remove.add(id);
        doc.children.forEach(collect);
      };
      trash.children.forEach(collect);
      const docs = { ...prev.docs };
      for (const id of remove) delete docs[id];
      docs[trash.id] = { ...trash, children: [] };
      return {
        ...prev,
        docs,
        bookmarks: prev.bookmarks.filter((id) => !remove.has(id)),
      };
    });
  }, []);

  const moveDoc = useCallback(
    (id: string, newParentId: string, beforeId?: string) => {
      setProject((prev) => {
        const doc = prev.docs[id];
        const parent = prev.docs[newParentId];
        if (!doc || !parent || doc.special || doc.id === newParentId) return prev;
        if (isDescendantOf(prev, newParentId, id)) return prev;
        const docs = { ...prev.docs };
        if (doc.parentId && docs[doc.parentId]) {
          const oldParent = docs[doc.parentId];
          docs[doc.parentId] = {
            ...oldParent,
            children: oldParent.children.filter((child) => child !== id),
          };
        }
        const children = [...parent.children];
        const at = beforeId ? children.indexOf(beforeId) : -1;
        if (at >= 0) children.splice(at, 0, id);
        else children.push(id);
        docs[newParentId] = { ...docs[newParentId], children };
        docs[id] = {
          ...docs[id],
          parentId: newParentId,
          previousParentId: undefined,
          previousIndex: undefined,
        };
        return { ...prev, docs, roots: prev.roots.filter((r) => r !== id) };
      });
    },
    [],
  );

  const addSnapshot = useCallback((id: string) => {
    setProject((prev) => {
      const doc = prev.docs[id];
      if (!doc) return prev;
      const snap: Snapshot = createSnapshot(doc.content, doc.snapshots.length + 1);
      return {
        ...prev,
        docs: {
          ...prev.docs,
          [id]: { ...doc, snapshots: [snap, ...doc.snapshots] },
        },
      };
    });
  }, []);

  const restoreSnapshot = useCallback((docId: string, snapshotId: string) => {
    setProject((prev) => {
      const doc = prev.docs[docId];
      const snap = doc?.snapshots.find((s) => s.id === snapshotId);
      if (!doc || !snap) return prev;
      const currentSnap = createSnapshot(
        doc.content,
        doc.snapshots.length + 1,
      );
      return {
        ...prev,
        docs: {
          ...prev.docs,
          [docId]: {
            ...doc,
            content: snap.content,
            rev: doc.rev + 1,
            snapshots: [currentSnap, ...doc.snapshots],
            modified: new Date().toISOString(),
          },
        },
      };
    });
  }, []);

  const deleteSnapshot = useCallback((docId: string, snapshotId: string) => {
    setProject((prev) => {
      const doc = prev.docs[docId];
      if (!doc) return prev;
      return {
        ...prev,
        docs: {
          ...prev.docs,
          [docId]: {
            ...doc,
            snapshots: doc.snapshots.filter((s) => s.id !== snapshotId),
          },
        },
      };
    });
  }, []);

  const toggleBookmark = useCallback((id: string) => {
    setProject((prev) => ({
      ...prev,
      bookmarks: prev.bookmarks.includes(id)
        ? prev.bookmarks.filter((b) => b !== id)
        : [...prev.bookmarks, id],
    }));
  }, []);

  const patchProject = useCallback((patch: Partial<Project>) => {
    setProject((prev) => ({ ...prev, ...patch }));
  }, []);

  const replaceAll = useCallback(
    (find: string, replace: string, scope: "draft" | "all", caseSensitive: boolean) => {
      let count = 0;
      setProject((prev) => {
        const result = replaceInProject(prev, find, replace, scope, caseSensitive);
        count = result.count;
        return result.project;
      });
      return count;
    },
    [],
  );

  const resetProject = useCallback(
    (template: "novel" | "parts" | "short", title: string) => {
      setProject(createEmptyProject(template, title, projectRef.current.author));
    },
    [],
  );

  const importProject = useCallback((data: unknown): boolean => {
    if (!data || typeof data !== "object") return false;
    const candidate = data as Project;
    if (!candidate.docs || !Array.isArray(candidate.roots) || !candidate.labels) {
      return false;
    }
    setProject(sortSession({ ...candidate, version: 1 }));
    return true;
  }, []);

  return {
    project,
    savedAt,
    setProject,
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
  };
}

export type Store = ReturnType<typeof useNovelCraft>;
