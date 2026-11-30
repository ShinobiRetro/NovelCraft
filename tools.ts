import type { ToolDef } from "./types";

export const TOOLS: ToolDef[] = [
  {
    id: "write",
    label: "Write",
    icon: "feather",
    hint: "Binder, scrivenings and rich-text editor",
  },
  {
    id: "corkboard",
    label: "Cards",
    icon: "cards",
    hint: "Index cards with synopses",
  },
  {
    id: "outline",
    label: "Outline",
    icon: "list",
    hint: "Sortable metadata outline",
  },
  {
    id: "characters",
    label: "Cast",
    icon: "users",
    hint: "Character sketches",
  },
  {
    id: "world",
    label: "World",
    icon: "map",
    hint: "Places and settings",
  },
  {
    id: "research",
    label: "Research",
    icon: "flask",
    hint: "Notes, glossary and the name generator",
  },
  {
    id: "targets",
    label: "Targets",
    icon: "target",
    hint: "Draft goals, session goals and deadline",
  },
];

export const TOOL_LABEL: Record<string, string> = {
  write: "Writing",
  corkboard: "Corkboard",
  outline: "Outliner",
  characters: "Characters",
  world: "World",
  research: "Research",
  targets: "Project Targets",
};
