import type {
  CompileOptions,
  Doc,
  Project,
  Snapshot,
} from "./types";

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `id-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
}

export function todayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

export function stripHtml(html: string): string {
  if (!html) return "";
  const div = document.createElement("div");
  div.innerHTML = html
    .replace(/<\/(p|div|h[1-6]|li|blockquote|tr|section)>/gi, "$&\n")
    .replace(/<br\s*\/?>/gi, "\n");
  return (div.textContent ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function wordsIn(html: string): number {
  const text = stripHtml(html);
  if (!text) return 0;
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat("en-US").format(Math.round(n));
}

export function readingMinutes(words: number): number {
  return Math.max(1, Math.round(words / 250));
}

export function docWords(doc: Doc | undefined): number {
  return doc ? wordsIn(doc.content) : 0;
}

export function subtreeIds(project: Project, id: string): string[] {
  const out: string[] = [];
  const walk = (current: string) => {
    const doc = project.docs[current];
    if (!doc) return;
    out.push(current);
    doc.children.forEach(walk);
  };
  walk(id);
  return out;
}

export function subtreeWords(project: Project, id: string): number {
  return subtreeIds(project, id).reduce(
    (sum, docId) => sum + docWords(project.docs[docId]),
    0,
  );
}

export function draftIds(project: Project): string[] {
  const draft = project.roots
    .map((r) => project.docs[r])
    .find((d) => d?.special === "draft");
  return draft ? subtreeIds(project, draft.id) : [];
}

export function draftWords(project: Project): number {
  return draftIds(project).reduce(
    (sum, id) => sum + docWords(project.docs[id]),
    0,
  );
}

export function isDescendantOf(
  project: Project,
  id: string,
  ancestorId: string,
): boolean {
  let current: string | null | undefined = project.docs[id]?.parentId;
  while (current) {
    if (current === ancestorId) return true;
    current = project.docs[current]?.parentId;
  }
  return false;
}

export function pathOf(project: Project, id: string): Doc[] {
  const path: Doc[] = [];
  let current: string | null | undefined = id;
  const seen = new Set<string>();
  while (current && !seen.has(current)) {
    seen.add(current);
    const doc: Doc | undefined = project.docs[current];
    if (!doc) break;
    path.unshift(doc);
    current = doc.parentId;
  }
  return path;
}

export function labelOf(project: Project, doc: Doc | undefined) {
  if (!doc) return undefined;
  return project.labels.find((l) => l.id === doc.labelId);
}

export function statusOf(project: Project, doc: Doc | undefined) {
  if (!doc) return undefined;
  return project.statuses.find((s) => s.id === doc.statusId);
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function relativeDate(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "—";
  const diff = Date.now() - then;
  const day = 86_400_000;
  if (diff < 60_000) return "just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < day) return `${Math.floor(diff / 3_600_000)}h ago`;
  if (diff < day * 7) return `${Math.floor(diff / day)}d ago`;
  return formatDate(iso);
}

export function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "novelcraft"
  );
}

export function plainTextToHtml(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((p) => `<p>${p.replace(/\n/g, "<br />")}</p>`)
    .join("");
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function countMatches(
  project: Project,
  query: string,
  scope: "draft" | "all",
  caseSensitive: boolean,
): number {
  if (!query) return 0;
  const ids = scope === "draft" ? draftIds(project) : Object.keys(project.docs);
  let count = 0;
  for (const id of ids) {
    const doc = project.docs[id];
    if (!doc) continue;
    const text = stripHtml(doc.content);
    if (caseSensitive) {
      count += text.split(query).length - 1;
    } else {
      count += text.toLowerCase().split(query.toLowerCase()).length - 1;
    }
  }
  return count;
}

export function replaceInProject(
  project: Project,
  find: string,
  replace: string,
  scope: "draft" | "all",
  caseSensitive: boolean,
): { project: Project; count: number } {
  if (!find) return { project, count: 0 };
  const ids = new Set(
    scope === "draft" ? draftIds(project) : Object.keys(project.docs),
  );
  let count = 0;
  const docs = { ...project.docs };
  for (const id of ids) {
    const doc = docs[id];
    if (!doc || !/[\p{L}\p{N}]/u.test(stripHtml(doc.content))) continue;
    // Replace across text while keeping simple inline formatting intact.
    const container = document.createElement("div");
    container.innerHTML = doc.content;
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    let node: Node | null = walker.nextNode();
    let changed = false;
    while (node) {
      const value = node.nodeValue ?? "";
      const regex = new RegExp(
        find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        caseSensitive ? "g" : "gi",
      );
      const matches = value.match(regex);
      if (matches) {
        count += matches.length;
        node.nodeValue = value.replace(regex, replace);
        changed = true;
      }
      node = walker.nextNode();
    }
    if (changed) {
      docs[id] = {
        ...doc,
        content: container.innerHTML,
        modified: new Date().toISOString(),
      };
    }
  }
  return { project: { ...project, docs }, count };
}

export function createSnapshot(content: string, index: number): Snapshot {
  const date = new Date().toISOString();
  return {
    id: uid(),
    name: `Snapshot ${index} — ${formatDate(date)}`,
    date,
    content,
  };
}

export function downloadFile(
  filename: string,
  contents: string,
  type: string,
): void {
  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export interface CompiledDraft {
  html: string;
  text: string;
  markdown: string;
  words: number;
  chapters: number;
  scenes: number;
}

interface Piece {
  kind: "part" | "chapter" | "scene" | "front";
  title: string;
  html?: string;
  synopsis?: string;
}

export function compileDraft(
  project: Project,
  options: CompileOptions,
): CompiledDraft {
  const pieces: Piece[] = [];
  const frontMatter = project.roots
    .map((id) => project.docs[id])
    .find((d) => d?.special === "frontMatter");
  const draft = project.roots
    .map((id) => project.docs[id])
    .find((d) => d?.special === "draft");

  if (options.includeFrontMatter && frontMatter) {
    const frontPieces: Piece[] = [];
    const visit = (id: string) => {
      const doc = project.docs[id];
      if (!doc) return;
      if (doc.kind === "text" && doc.content.trim()) {
        frontPieces.push({ kind: "front", title: doc.title, html: doc.content });
      }
      doc.children.forEach(visit);
    };
    frontMatter.children.forEach(visit);
    const hasTitlePage = frontPieces.some((piece) =>
      /title\s*page/i.test(piece.title),
    );
    if (!hasTitlePage && options.format !== "markdown") {
      pieces.push({ kind: "front", title: project.title, html: "" });
    }
    pieces.push(...frontPieces);
  }

  const visitDraft = (id: string) => {
    const doc = project.docs[id];
    if (!doc || !doc.includeInCompile) {
      doc?.children.forEach(visitDraft);
      return;
    }
    if (doc.structure === "part") {
      pieces.push({ kind: "part", title: doc.title });
    } else if (doc.structure === "chapter") {
      pieces.push({ kind: "chapter", title: doc.title });
    } else if (doc.kind === "text" && doc.content.trim()) {
      pieces.push({
        kind: "scene",
        title: doc.title,
        html: doc.content,
        synopsis: doc.synopsis,
      });
    } else if (doc.kind === "folder" && doc.content.trim()) {
      pieces.push({
        kind: "scene",
        title: doc.title,
        html: doc.content,
        synopsis: doc.synopsis,
      });
    }
    doc.children.forEach(visitDraft);
  };
  if (draft) draft.children.forEach(visitDraft);

  let chapterCount = 0;
  let sceneCount = 0;
  const htmlParts: string[] = [];
  const textParts: string[] = [];
  const mdParts: string[] = [];

  for (const piece of pieces) {
    if (piece.kind === "front" && !piece.html) {
      if (options.format === "markdown") continue;
      htmlParts.push(
        `<section class="cmp-titlepage"><h1>${escapeHtml(project.title)}</h1><p class="cmp-byline">by ${escapeHtml(
          project.author || "Anonymous",
        )}</p></section>`,
      );
      textParts.push(`${project.title}\nby ${project.author || "Anonymous"}`);
      mdParts.push(`# ${project.title}\n\n*by ${project.author || "Anonymous"}*`);
      continue;
    }
    if (piece.kind === "front") {
      if (options.format === "markdown") {
        htmlParts.push(
          `<section class="cmp-front">${piece.html}</section>`,
        );
        textParts.push(stripHtml(piece.html ?? ""));
        mdParts.push(stripHtml(piece.html ?? ""));
      } else {
        htmlParts.push(
          `<section class="cmp-front">${piece.html}</section>`,
        );
        textParts.push(stripHtml(piece.html ?? ""));
        mdParts.push(stripHtml(piece.html ?? ""));
      }
      continue;
    }
    if (piece.kind === "part") {
      htmlParts.push(
        `<section class="cmp-part"><p class="cmp-kicker">Part</p><h2>${escapeHtml(
          stripNumericPrefix(piece.title, "part"),
        )}</h2></section>`,
      );
      textParts.push(piece.title.toUpperCase());
      mdParts.push(`# ${piece.title}`);
      continue;
    }
    if (piece.kind === "chapter") {
      chapterCount += 1;
      const subtitle = stripNumericPrefix(piece.title, "chapter");
      const heading = options.chapterNumbers
        ? `Chapter ${chapterCount}${subtitle ? ` — ${subtitle}` : ""}`
        : piece.title;
      if (options.includeChapterTitles) {
        const kicker = options.chapterNumbers
          ? ""
          : options.format === "manuscript"
            ? "Chapter"
            : "";
        const display = options.chapterNumbers
          ? heading
          : subtitle || heading;
        htmlParts.push(
          `<section class="cmp-chapter">${kicker ? `<p class="cmp-kicker">${kicker}</p>` : ""}<h2>${escapeHtml(
            display,
          )}</h2></section>`,
        );
        textParts.push(heading);
        mdParts.push(`## ${heading}`);
      }
      continue;
    }
    if (piece.kind === "scene" && piece.html) {
      sceneCount += 1;
      const title =
        options.includeSceneTitles && piece.title ? piece.title : "";
      if (title) {
        htmlParts.push(`<h3 class="cmp-scene-title">${escapeHtml(title)}</h3>`);
        textParts.push(title);
        mdParts.push(`### ${title}`);
      }
      if (options.includeSynopsis && piece.synopsis) {
        htmlParts.push(
          `<p class="cmp-synopsis">${escapeHtml(piece.synopsis)}</p>`,
        );
        textParts.push(`[${piece.synopsis}]`);
        mdParts.push(`> *${piece.synopsis}*`);
      }
      htmlParts.push(`<section class="cmp-scene">${piece.html}</section>`);
      textParts.push(stripHtml(piece.html));
      mdParts.push(stripHtml(piece.html));
    }
  }

  const html = htmlParts.join("\n");
  const text = textParts.filter(Boolean).join("\n\n");
  const markdown = mdParts.filter(Boolean).join("\n\n");
  return {
    html,
    text,
    markdown,
    words: wordsIn(html),
    chapters: chapterCount,
    scenes: sceneCount,
  };
}

function stripNumericPrefix(title: string, kind: "part" | "chapter"): string {
  const cleaned = title
    .replace(new RegExp(`^${kind}\\s+[\\w-]+\\s*[—:-]\\s*`, "i"), "")
    .replace(new RegExp(`^${kind}\\s+[\\w-]+$`, "i"), "")
    .trim();
  return cleaned || title;
}

export function fullHtmlDocument(project: Project, fragment: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(project.title)}</title>
<style>
  body { font-family: Georgia, "Times New Roman", serif; max-width: 42rem; margin: 4rem auto; line-height: 1.8; color: #1c1c1c; padding: 0 1.5rem; }
  h1, h2, h3 { font-family: "Helvetica Neue", Arial, sans-serif; line-height: 1.2; }
  h1 { font-size: 2.5rem; }
  h2 { font-size: 1.6rem; margin-top: 3rem; }
  h3 { font-size: 1.1rem; letter-spacing: .04em; text-transform: uppercase; color: #555; }
  .cmp-kicker { text-transform: uppercase; letter-spacing: .22em; font-size: .7rem; color: #777; }
  .cmp-part { margin: 5rem 0 2rem; page-break-before: always; }
  .cmp-chapter { margin: 4rem 0 1.5rem; page-break-before: always; }
  .cmp-titlepage { text-align: center; margin: 8rem 0; }
  .cmp-byline { font-style: italic; color: #555; }
  .cmp-synopsis { font-style: italic; color: #666; border-left: 3px solid #ccc; padding-left: 1rem; }
  p { margin: 0 0 1rem; }
</style>
</head>
<body>
${fragment}
</body>
</html>`;
}
