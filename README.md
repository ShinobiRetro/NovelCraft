# NovelCraft

A local-first, Scrivener-shaped writing studio for planning, drafting and compiling a novel — rebuilt as a dark-grey React application where every tool lights the interface in its own vibrant accent colour.

NovelCraft runs entirely in the browser. There is no account, no server and no network request: the whole project lives in `localStorage`, and you can export or import it as a single JSON file.

The app opens on a complete demo novel, **“The Salt Road” by A. Marlowe** — two parts, three chapters, drafted scenes, character and place sheets, research notes, an open plot thread and a single cut scene in the Trash — so every workspace has something real in it from the first load.

---

## Quick start

Requirements: a modern browser, plus [Bun](https://bun.sh/) (recommended) or Node.js with npm.

```bash
# install dependencies
bun install

# development server at http://127.0.0.1:5180
bun run dev

# type-check and production build into dist/
bun run build

# serve the production build locally
bun run preview
```

`npm install` / `npm run dev` work the same way if you prefer npm.

The Vite dev server is pinned to loopback on port **5180** in `vite.config.ts`, so it is never exposed on the network.

---

## The studio at a glance

```
┌──────────────────────────────────────────────────────────────────────┐
│ Crown        NovelCraft · File Edit View Project Documents Help       │  accent bar, black type
├──────────────────────────────────────────────────────────────────────┤
│ Toolbar      Add · Trash · Search · panels · Compose · Compile         │  accent bar, black type
├──────┬───────────────────────────────────────────────┬───────────────┤
│ Tool │ Binder          Editor / cards / tables        │ Inspector     │
│ rail │                                                   │ Notes         │
│      │                 Scrivenings or single doc        │ Metadata      │
│      │                                                   │ Snapshots     │
│      │                                                   │ Bookmarks     │
├──────┴───────────────────────────────────────────────┴───────────────┤
│ Status bar   Tool · document · draft target · session · autosave     │
└──────────────────────────────────────────────────────────────────────┘
```

| Region | What it does |
| --- | --- |
| **Crown** | Brand, menu bar (File, Edit, View, Project, Documents, Help), current project, save indicator, help button. |
| **Toolbar** | Context label for the active tool, Add menu (text, folder, scene, character, place, research note), move-to-Trash, project search, binder/split/compose/inspector toggles, Compile. |
| **Tool rail** | Seven workspaces plus Help, each with its own icon and accent. |
| **Binder** | The document tree, bookmarks, search results and a draft-target footer. |
| **Stage** | The active workspace: editor, corkboard, outliner, sheets, research, targets. |
| **Inspector** | Notes, metadata, snapshots and bookmarks for the inspected document. |
| **Status bar** | Active tool, inspected title, draft and session word counts, autosave state, shortcut hints. |

Panels can be collapsed independently; the shell reflows around them and keeps a minimum stage width on smaller screens.

---

## Tools and accent colours

Selecting a tool changes `data-tool` on the app shell, which swaps the `--accent` custom property. The crown, toolbar, tool rail highlight, buttons, selection, focus rings and progress bars all follow it, with near-black type on the accent surfaces for contrast.

| Tool | Rail label | Accent | Purpose |
| --- | --- | --- | --- |
| Write | Write | `#4d9bff` blue | Binder + rich-text editor, single document or Scrivenings |
| Corkboard | Cards | `#ff8a3d` orange | Index cards with synopses, drag to reorder |
| Outliner | Outline | `#c8f651` lime | Sortable metadata table across the structure |
| Characters | Cast | `#ff5ca8` pink | Character sketches and sheet fields |
| World | World | `#2de0c2` teal | Places, settings and location sheets |
| Research | Research | `#ffd43b` yellow | Reference notes, project notes, name generator |
| Targets | Targets | `#b084ff` violet | Draft/session goals, deadline, chapter targets |
| Compile | — | `#35e0ff` cyan | Compile overlay, preview and exports |

The base surfaces are a graded dark grey: `#16181b`, `#1c1f22`, `#23262a`, `#2a2e33`, `#32373d`, `#3b4148`, with borders at `#282c31`, `#2f343a` and `#3a3f46`. Body text is `#f2f3f5`, secondary text `#c8cdd3`, and muted text drops through `#99a1a9` to `#737b84`. Headings and prose use a serif stack (Charter, Iowan Old Style, Palatino, Georgia); interface chrome uses Inter/Segoe UI/system sans; counts and code-style labels use a mono stack.

Live status colours are separate from tool accents: green `#7be38b` for done/met goals, red `#ff6b6b` for destructive actions, and a six-colour label palette (red, orange, yellow, green, blue, purple) for binder swatches and statistics.

---

## Feature breakdown

### Binder and document tree

- Hierarchical binder with parts, chapters, scenes, and special folders: Front Matter, Manuscript, Characters, Places, Research and Trash.
- Expand/collapse individual branches, **Expand all** and **Collapse all**.
- Per-folder word totals in the tree; per-document label colour swatch; DRAFT badge on the manuscript; Trash item count.
- **Double-click to rename** any document in place (Enter commits, Escape cancels).
- **Drag and drop** to move or reorder documents between folders, or onto a text document to place it before that sibling. Dropping on Trash trashes the item.
- **Search** filters the binder by title, synopsis and body text, showing each hit’s path and a snippet; clearing the query restores the tree.
- **Bookmarks** tab lists pinned documents with status and last-modified time; bookmarks can be removed from the list or from the inspector.
- Footer shows live draft word count against the draft target, plus **Empty Trash** (with confirmation) and the number of top-level items.

### Editor and Scrivenings

- Rich-text editor backed by `contenteditable`, with formatting commands operating on the current selection.
- Opening a **folder** shows its text documents joined as **Scrivenings**, with title dividers and the folder’s total word count.
- Opening a **single document** gives a clean page with breadcrumbs, editable title, live word count, reading time and modified date.
- Inspector toggle and split-editor toggle live in the editor header.
- **Add scene** from the Scrivenings footer or the toolbar’s Add menu.
- **Take snapshot** directly from the editor.
- A **FormatBar** provides undo/redo, paragraph styles (Body, Heading 1–3, Quote), bold, italic, underline, strikethrough, four alignments, bulleted/numbered lists, block quotes, links and clear-formatting for the editor, sheet sketches and research notes.
- Text is stored as HTML; the app never re-renders the editable DOM while you type, so the caret stays put. The editor is keyed by document id and revision, which preserves caret position during edits and forces a refresh after a snapshot restore.

### Split editor

- Opens a second, independently editable document beside the main editor.
- Choose the companion document from a dropdown of every text document in the project.
- Useful for keeping research, a character sheet or an earlier scene visible while drafting.
- Split mode is tied to the Writing tool; switching to Corkboard or Outliner closes it.

### Corkboard

- Index cards for every child of the selected folder, each with title, synopsis, label stripe, status and word count.
- Click a card to inspect it; double-click to open it in the editor.
- Edit the synopsis directly on the card.
- Drag cards to reorder them within the folder.
- Add a card without leaving the corkboard; a new card is a new text document in the current folder and its title is ready to type.
- Inspector and split-editor toggles remain available in the corkboard header.

### Outliner

- A table of everything beneath the selected folder, with title, synopsis, label, status, words, target and modified date.
- Inline editing of titles and synopses, plus label/status selects and per-row word targets.
- Collapsible rows and a running item/word total in the footer; clicking a row keeps the binder and inspector in sync.
- Add documents and open any row in the editor.
- Shows the same metadata the inspector edits, but spread across the whole outline for structural passes.

### Inspector

Four tabs for the currently inspected document:

1. **Notes** — the index-card synopsis, free-form document notes separate from the draft body, word count, reading time, created/modified dates, snapshot and bookmark actions.
2. **Metadata** — label, status, keywords, word target, include-in-compile, and the project’s custom fields (Point of View, Setting, Scene Purpose).
3. **Snapshots** — take, restore and delete point-in-time copies of the document’s HTML. Restoring a snapshot first captures the current text as a new snapshot, so a restore is itself undoable. Snapshots list their name and date.
4. **Bookmarks** — pin or unpin the document, and see the project bookmark list.

Folders get subtree word totals in the inspector, so a chapter’s count reflects all of its scenes.

### Cast (Characters)

- A card grid of every character sheet in the Characters folder, with initials medallion, label colour, role and status.
- A detail panel with editable name, Role, Age, Want, Flaw, Voice and Arc fields.
- Synopsis and a rich-text **Sketch** area for background and mannerisms.
- Label and status selectors, word count, creation date and “Open in editor”.
- **New character** creates a sheet with the standard fields pre-seeded.
- Sheets are excluded from compilation by default and never count toward the draft.

### World (Places)

- The same sheet workflow as Cast, with fields for Kind, Region, Mood, Season and Landmark.
- Place cards use the same label/status/word-count language.
- Places live outside the manuscript and are excluded from compile.

### Research

- A reference shelf listing every note under Research, including nested folders, with word counts and relative modified times.
- Full rich-text note editor, title editing, reading time and modified date.
- **Project notes** panel for rules, promises and facts that apply to the whole book.
- **Name generator** with four invented naming pools — Coastal, Northern, Court and Saltfolk — generating six names at a time. Click a name to copy it.
- New notes are created in the Research folder and can be opened in the main editor.
- Research is excluded from compilation.

### Targets

- Draft goal with a conic-gradient progress ring and a linear progress bar.
- **Words remaining**, deadline, days left and the words-per-day pace needed to finish.
- Session tracking: words written since the session started, against a session target, with a **Reset session** button. Sessions roll over automatically at midnight (the store records a start word count per day).
- Editable draft target, session target, deadline and author.
- **Chapter targets**: per-chapter progress bars with editable target fields, either against the chapter target or normalised to the longest chapter.
- Pace cards for daily target, words written today, pages at 250 words per page, and estimated reading time.

### Compile

The Compile overlay has a live preview and four formats:

| Format | Character |
| --- | --- |
| **Standard Manuscript** | Title page, chapter headings with a “Chapter” kicker, double-spaced manuscript feel. |
| **Paperback Novel** | Print-style part and chapter openings, scene breaks, trim-size page feel. |
| **Ebook** | Clean chapter starts, reflowable, no scene headings by default. |
| **Markdown** | Plain `.md` with `#`/`##`/`###` headings and block-quoted synopses. |

Options:

- Include front matter (title page, copyright, dedication).
- Include chapter headings.
- Automatic chapter numbers in binder order (strips an existing “Chapter N —” prefix before numbering).
- Include scene titles as headings.
- Include index-card synopses as italic notes.

Compilation walks the manuscript in binder order, honours each document’s **Include in compile** flag, expands parts → chapters → scenes, and counts scenes, chapters and words. Output can be copied as plain text or downloaded as `.txt`, `.md` or `.html`; the HTML export is a complete standalone document with print styles and page breaks before parts and chapters. The chosen format is remembered on the project and pre-selected next time.

The compile overlay itself uses the cyan compile accent (`#35e0ff`) regardless of the tool you launched it from.

### Composition mode

- Full-screen distraction-free writing over the active document, or the first text document in the selected folder.
- Minimal chrome, centred serif page, live word count and an exit control.
- `F11` enters; `Esc` leaves.
- Editing in composition mode writes straight back to the project.

### Project management

- **New Project** from three templates: Novel (chapters + scenes), Novel with Parts (part folders above chapters) and Short Story (a single draft document and a 6,000-word target). Creating replaces the open project.
- **Import / Export Project** as a single `.novelcraft.json` file containing documents, tree, labels, statuses, targets, snapshots, bookmarks and settings. Import validates the shape before replacing the project.
- **Project Replace** across the draft or the whole project, case-sensitive or not, with a live match count. Replacement walks text nodes so simple inline formatting survives.
- **Project Statistics**: total words, compiled words, pages at 250 wpp, reading time, character count and paragraph count; words by status and by label with bars; a chapter breakdown table with share-of-draft bars.
- **Print** via the browser, with print CSS that strips the chrome and prints the manuscript.
- **Autosave** debounces writes to `localStorage` 450 ms after a change, with a visible “Saved HH:MM” indicator and a manual **Save Now**.
- **Trash** preserves the previous parent and index, so **Restore from Trash** puts an item back where it came from. Emptying the Trash permanently deletes the subtree and removes any bookmarks pointing into it.
- Toast notifications confirm saves, snapshots, imports, replacements, deletions and other actions.

---

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl + 1 / 2 / 3` | Writing / Corkboard / Outliner |
| `Ctrl + Alt + 1…7` | Jump to any of the seven tools |
| `Ctrl + N` | New text in the current folder |
| `Ctrl + Shift + N` | New folder |
| `Ctrl + S` | Save now |
| `Ctrl + Shift + S` | Take a snapshot of the inspected document |
| `Ctrl + Shift + F` | Focus project search |
| `Ctrl + Shift + H` | Project Replace |
| `Ctrl + Shift + E` | Compile |
| `Ctrl + Shift + G` | Project statistics |
| `Alt + Shift + I` | Show / hide inspector |
| `Alt + Shift + ↑ / ↓` | Previous / next document |
| `F11` | Composition mode |
| `F1` | Shortcuts and About |
| `Esc` | Close dialog, leave composition mode, clear search |
| `Ctrl + P` | Print |
| Double-click binder item | Rename |
| Double-click index card | Open in editor |
| Drag binder item | Move / reorder |

Shortcuts are suppressed while a dialog or composition mode is open, and `Ctrl+N` does nothing while you are typing in the editor. Ctrl-based shortcuts are wired to `ctrlKey` specifically, so on macOS use the Control key rather than Command.

---

## Project data

Everything is stored under the `localStorage` key **`novelcraft.project.v1`**.

```ts
Project {
  version: 1
  title, author
  docs: Record<string, Doc>          // flat document map
  roots: string[]                    // top-level order
  labels: { id, name, color }[]
  statuses: { id, name }[]
  customFields: string[]             // Point of View, Setting, Scene Purpose
  draftTarget, sessionTarget
  deadline
  session: { date, startWords }      // daily session baseline
  compileFormat                      // remembered compile format
  bookmarks: string[]
}

Doc {
  id, title, kind: "text" | "folder", parentId, children[]
  content        // HTML
  synopsis, notes
  labelId, statusId
  includeInCompile, target, keywords[]
  custom         // per-sheet fields
  snapshots[]    // { id, name, date, content }
  created, modified, rev
  special?       // draft | frontMatter | characters | places | research | trash
  structure?     // part | chapter | scene
  icon?
  previousParentId?, previousIndex?   // Trash restore position
}
```

The tree is normalised: `docs` is the source of truth and each folder’s `children` array defines order. Word counts are derived, never stored. Snapshots copy the document’s HTML and are pruned only when explicitly deleted or when the document is destroyed with the Trash.

Because storage is local to the browser, clearing site data removes the project. Export a JSON backup before doing that. Import accepts any valid NovelCraft project file.

---

## Source map

```
src/
  main.tsx            React entry point
  App.tsx             Shell, tool routing, menus, shortcuts, dialogs, save/import/export
  store.ts            useNovelCraft: persistence and every project mutation
  types.ts            Project, Doc, Snapshot, ToolId, compile types
  tools.ts            Tool definitions and display labels
  seed.ts             Demo novel and empty Novel / Parts / Short Story templates
  util.ts             Words, dates, tree helpers, replace, compile, HTML export
  styles.css          Full dark-grey design system, accents, responsive and print rules
  components/
    Chrome.tsx        Crown, menu bar, toolbar, tool rail, status bar
    Binder.tsx        Tree, search, bookmarks, rename, drag-and-drop, Trash
    EditorPane.tsx    Single editor, Scrivenings, split editor
    FormatBar.tsx     Rich-text command bar
    RichText.tsx      Uncontrolled contenteditable host
    Corkboard.tsx     Index cards and drag reorder
    Outline.tsx       Metadata outline table
    Inspector.tsx     Notes, Metadata, Snapshots, Bookmarks
    Workspaces.tsx    Cast, World, Research, Name generator, Targets
    Compose.tsx       Composition mode
    Dialogs.tsx       Compile, Replace, Statistics, Shortcuts, New Project
    Icon.tsx          Inline SVG icon set
```

Dependencies are deliberately small: React 19, React DOM, Vite 6, TypeScript 5.8 and the React Vite plugin. No UI framework, state library, router, database or backend.

### Design notes

- Accent switching is pure CSS: each tool sets `--accent`, and accent surfaces use `color-mix` and near-black `--accent-ink` for legible type.
- The editor is uncontrolled during typing; changes are pushed into the store on input, and re-keyed only when the revision changes (snapshot restore, duplicate, import).
- Word counts strip HTML, collapse non-breaking spaces and count tokens containing letters or numbers, matching how writers expect a count to behave rather than splitting on punctuation alone.
- Compile is a pure function of `(project, options)` → `{ html, text, markdown, words, chapters, scenes }`, so the live preview and every export always agree.

---

## What is intentionally not here

NovelCraft recreates the core Scrivener workflow, not the entire product. It does **not** include:

- Scriptwriting or screenplay formatting.
- A full Compile Format Designer with custom section layouts and separators.
- Collections, saved searches or copyholders.
- Cloud sync, collaboration or accounts.
- Automatic backups, version history beyond per-document snapshots, or recovery from cleared browser storage.
- Import of `.scriv` projects or Word/RTF/EPUB output.
- Real-time spellcheck, grammar checking, goal notifications or writing sprints.
- Server-side storage of any kind.

Everything is local, synchronous and offline.

---

## License

Released under the [Unlicense](LICENSE.md): this is free and unencumbered software dedicated to the public domain. You may copy, modify, publish, distribute, compile or sell it for any purpose, commercial or non-commercial, without attribution or conditions.

---

Built with React 19, TypeScript and Vite. The interface is a homage to Scrivener’s binder-and-corkboard model, with an original dark-grey and vivid-accent visual language.
