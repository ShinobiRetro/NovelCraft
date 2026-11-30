export type DocKind = "text" | "folder";

export type SpecialFolder =
  | "draft"
  | "frontMatter"
  | "characters"
  | "places"
  | "research"
  | "trash";

export type Structure = "part" | "chapter" | "scene" | null;

export interface Snapshot {
  id: string;
  name: string;
  date: string;
  content: string;
}

export interface Doc {
  id: string;
  title: string;
  kind: DocKind;
  parentId: string | null;
  children: string[];
  content: string;
  synopsis: string;
  notes: string;
  labelId: string;
  statusId: string;
  includeInCompile: boolean;
  target: number;
  keywords: string[];
  custom: Record<string, string>;
  snapshots: Snapshot[];
  created: string;
  modified: string;
  rev: number;
  special?: SpecialFolder;
  structure?: Structure;
  icon?: string;
  previousParentId?: string | null;
  previousIndex?: number;
}

export interface Label {
  id: string;
  name: string;
  color: string;
}

export interface Status {
  id: string;
  name: string;
}

export interface Project {
  version: number;
  title: string;
  author: string;
  docs: Record<string, Doc>;
  roots: string[];
  labels: Label[];
  statuses: Status[];
  customFields: string[];
  draftTarget: number;
  sessionTarget: number;
  deadline: string;
  session: { date: string; startWords: number };
  compileFormat: "manuscript" | "paperback" | "ebook" | "markdown";
  bookmarks: string[];
}

export type ToolId =
  | "write"
  | "corkboard"
  | "outline"
  | "characters"
  | "world"
  | "research"
  | "targets";

export interface ToolDef {
  id: ToolId;
  label: string;
  icon: string;
  hint: string;
}

export type CompileFormat = Project["compileFormat"];

export interface CompileOptions {
  format: CompileFormat;
  includeFrontMatter: boolean;
  includeChapterTitles: boolean;
  includeSceneTitles: boolean;
  includeSynopsis: boolean;
  chapterNumbers: boolean;
}
