import type {
  Doc,
  DocKind,
  Project,
  SpecialFolder,
  Structure,
} from "./types";
import { draftWords, todayKey, uid } from "./util";

const DAY = 86_400_000;
const now = Date.now();
const timeAgo = (days: number) => new Date(now - days * DAY).toISOString();

const LABELS = [
  { id: "l-red", name: "Red", color: "#FF5C6C" },
  { id: "l-orange", name: "Orange", color: "#FF8A3D" },
  { id: "l-yellow", name: "Yellow", color: "#FFD43B" },
  { id: "l-green", name: "Green", color: "#7BE38B" },
  { id: "l-blue", name: "Blue", color: "#4DA3FF" },
  { id: "l-purple", name: "Purple", color: "#B084FF" },
];

const STATUSES = [
  { id: "none", name: "No Status" },
  { id: "todo", name: "To Do" },
  { id: "progress", name: "In Progress" },
  { id: "first", name: "First Draft" },
  { id: "revised", name: "Revised Draft" },
  { id: "final", name: "Final Draft" },
  { id: "done", name: "Done" },
];

const CUSTOM_FIELDS = ["Point of View", "Setting", "Scene Purpose"];

interface AddOptions {
  kind?: DocKind;
  structure?: Structure;
  special?: SpecialFolder;
  icon?: string;
  content?: string;
  synopsis?: string;
  notes?: string;
  labelId?: string;
  statusId?: string;
  includeInCompile?: boolean;
  target?: number;
  keywords?: string[];
  custom?: Record<string, string>;
  modifiedDaysAgo?: number;
}

function makeProject(title: string, author: string): Project {
  return {
    version: 1,
    title,
    author,
    docs: {},
    roots: [],
    labels: LABELS,
    statuses: STATUSES,
    customFields: CUSTOM_FIELDS,
    draftTarget: 90000,
    sessionTarget: 1500,
    deadline: "2027-02-14",
    session: { date: todayKey(), startWords: 0 },
    compileFormat: "manuscript",
    bookmarks: [],
  };
}

function addDoc(
  project: Project,
  parentId: string | null,
  id: string,
  title: string,
  options: AddOptions = {},
): Doc {
  const kind = options.kind ?? "text";
  const doc: Doc = {
    id,
    title,
    kind,
    parentId,
    children: [],
    content: options.content ?? "",
    synopsis: options.synopsis ?? "",
    notes: options.notes ?? "",
    labelId: options.labelId ?? "",
    statusId: options.statusId ?? "none",
    includeInCompile: options.includeInCompile ?? kind === "text",
    target: options.target ?? 0,
    keywords: options.keywords ?? [],
    custom: options.custom ?? {},
    snapshots: [],
    created: timeAgo((options.modifiedDaysAgo ?? 20) + 30),
    modified: timeAgo(options.modifiedDaysAgo ?? 20),
    rev: 0,
    structure: options.structure ?? null,
    special: options.special,
    icon: options.icon,
  };
  project.docs[id] = doc;
  if (parentId && project.docs[parentId]) {
    project.docs[parentId].children.push(id);
  } else {
    project.roots.push(id);
  }
  return doc;
}

function skeleton(
  title: string,
  author: string,
  withParts: boolean,
): Project {
  const project = makeProject(title, author);

  const front = addDoc(project, null, "front-matter", "Front Matter", {
    kind: "folder",
    special: "frontMatter",
    includeInCompile: true,
    icon: "book",
  });
  addDoc(project, front.id, "title-page", "Title Page", {
    content: `<p style="text-align:center"><strong>${title.toUpperCase()}</strong></p><p style="text-align:center">A Novel</p><p style="text-align:center">${author}</p>`,
    includeInCompile: true,
  });
  addDoc(project, front.id, "copyright", "Copyright", {
    content: `<p>Copyright © ${new Date().getFullYear()} ${author}. All rights reserved.</p>`,
    includeInCompile: true,
  });

  const manuscript = addDoc(project, null, "manuscript", "Manuscript", {
    kind: "folder",
    special: "draft",
    includeInCompile: true,
    icon: "book",
  });

  if (withParts) {
    const part = addDoc(project, manuscript.id, "part-one", "Part One", {
      kind: "folder",
      structure: "part",
      includeInCompile: true,
    });
    const chapter = addDoc(project, part.id, "chapter-one", "Chapter One — Untitled", {
      kind: "folder",
      structure: "chapter",
      includeInCompile: true,
    });
    addDoc(project, chapter.id, "scene-one", "New Scene", {
      includeInCompile: true,
      statusId: "todo",
    });
  } else {
    const chapter = addDoc(project, manuscript.id, "chapter-one", "Chapter One — Untitled", {
      kind: "folder",
      structure: "chapter",
      includeInCompile: true,
    });
    addDoc(project, chapter.id, "scene-one", "New Scene", {
      includeInCompile: true,
      statusId: "todo",
    });
  }

  addDoc(project, null, "characters", "Characters", {
    kind: "folder",
    special: "characters",
    includeInCompile: false,
    icon: "users",
  });
  addDoc(project, null, "places", "Places", {
    kind: "folder",
    special: "places",
    includeInCompile: false,
    icon: "map",
  });
  addDoc(project, null, "research", "Research", {
    kind: "folder",
    special: "research",
    includeInCompile: false,
    icon: "flask",
  });
  addDoc(project, null, "trash", "Trash", {
    kind: "folder",
    special: "trash",
    includeInCompile: false,
    icon: "trash",
  });

  project.session.startWords = draftWords(project);
  return project;
}

export function createEmptyProject(
  template: "novel" | "parts" | "short",
  title: string,
  author: string,
): Project {
  const project = skeleton(title, author, template === "parts");
  if (template === "short") {
    project.draftTarget = 6000;
    project.sessionTarget = 1000;
    const manuscript = project.docs["manuscript"];
    manuscript.children = [];
    addDoc(project, manuscript.id, "short-story", "Untitled Story", {
      includeInCompile: true,
      statusId: "progress",
      target: 6000,
    });
  }
  project.session.startWords = draftWords(project);
  return project;
}

/* ------------------------------------------------------------------ */
/*  The demo project                                                   */
/* ------------------------------------------------------------------ */

const P = (paragraphs: string) =>
  paragraphs
    .split("\n\n")
    .map((p) => `<p>${p.trim()}</p>`)
    .join("");

export function createSeedProject(): Project {
  const project = makeProject("The Salt Road", "A. Marlowe");

  /* ---------------------------- Front matter ---------------------------- */
  const front = addDoc(project, null, "front-matter", "Front Matter", {
    kind: "folder",
    special: "frontMatter",
    icon: "book",
    includeInCompile: true,
    synopsis: "Title page, copyright and dedication used by the compile formats.",
  });
  addDoc(project, front.id, "title-page", "Title Page", {
    includeInCompile: true,
    statusId: "final",
    modifiedDaysAgo: 9,
    content: P(`THE SALT ROAD
A Novel
A. Marlowe
Cinder House`),
  });
  addDoc(project, front.id, "copyright", "Copyright", {
    includeInCompile: true,
    statusId: "final",
    modifiedDaysAgo: 9,
    content: P(`Copyright © 2026 A. Marlowe. All rights reserved.
This is a work of fiction. Cinder Harbour, the Narrows and every name upon the Salt Road are inventions, though the tides are real enough.`),
  });
  addDoc(project, front.id, "dedication", "Dedication", {
    includeInCompile: true,
    statusId: "done",
    modifiedDaysAgo: 8,
    content: P(`For everyone who has ever missed a boat on purpose.`),
  });

  /* ------------------------------ Manuscript ----------------------------- */
  const manuscript = addDoc(project, null, "manuscript", "Manuscript", {
    kind: "folder",
    special: "draft",
    icon: "book",
    includeInCompile: true,
    synopsis: "The working draft. Everything here is sewn together when you compile.",
    notes:
      "Structural rule: every chapter ends on a decision, never on a revelation. Keep the sea present in every scene, even indoors.",
    statusId: "progress",
  });

  const partOne = addDoc(project, manuscript.id, "part-one", "Part One — The Crossing", {
    kind: "folder",
    structure: "part",
    includeInCompile: true,
    statusId: "revised",
    modifiedDaysAgo: 4,
    synopsis: "Mira is hired to carry a map she is not allowed to read.",
  });

  const chOne = addDoc(project, partOne.id, "ch-one", "Chapter One — The Harbour", {
    kind: "folder",
    structure: "chapter",
    includeInCompile: true,
    labelId: "l-blue",
    statusId: "revised",
    target: 3500,
    modifiedDaysAgo: 2,
    synopsis:
      "Mira comes back to Cinder Harbour to settle her father's debt and is offered a job by the one man she cannot afford to owe.",
    notes:
      "Opening needs to establish the salt tax, the missing boats, and Mira's refusal to go home. The lighthouse should be visible from every scene but never explained.",
    keywords: ["harbour", "debt", "arrival"],
  });
  chOne.snapshots.push({
    id: uid(),
    name: "Snapshot 1 — before the pier rewrite",
    date: timeAgo(6),
    content: P(`Mira Vane came back to Cinder Harbour on a Tuesday, which was the first thing that went wrong.
The second was the customs clerk.`),
  });

  addDoc(project, chOne.id, "sc-tidewrack", "The Tidewrack", {
    includeInCompile: true,
    labelId: "l-blue",
    statusId: "revised",
    target: 1200,
    modifiedDaysAgo: 2,
    keywords: ["Mira", "harbour", "drowned"],
    custom: {
      "Point of View": "Mira",
      Setting: "Cinder Harbour — the tidewrack at dawn",
      "Scene Purpose": "Return, and the debt made physical",
    },
    synopsis:
      "Mira counts bodies on the tide line and finds a customs seal in a dead man's coat — proof the harbour is lying about the wrecks.",
    content: P(`Mira Vane had been seventeen the last time she stood in the tidewrack at Cinder Harbour, counting the drowned. She had counted nine then, and the harbour had paid her father nine times, one coin for each name, because that was how the salt tax worked. The sea took a man; the harbour bought the silence.

Now there were four bodies and five coats.

She walked the line slowly, the shingle shifting under her boots, and did not look at the lighthouse. It was impossible not to look at it. The lamp burned pale in the morning, unnecessary and stubborn, the way it had burned through every storm of her childhood. Halden Rook had once told her that a light was not a promise. It was a question you asked the dark, over and over, and the dark was under no obligation to answer.

The fourth body wore a customs coat. The seal on the pocket was new, the wax still bright. Mira turned it over with the toe of her boot and felt the old arithmetic start up behind her eyes, the one that had kept her alive in three ports and two prisons: what is this worth, and to whom.

Behind her, someone began to ring the harbour bell. Not the slow bell for the dead. The quick one. The one that meant a ship was coming in that no one had reported.

Mira put the seal in her pocket and started walking.`),
  });

  addDoc(project, chOne.id, "sc-debt", "A Debt Called In", {
    includeInCompile: true,
    labelId: "l-orange",
    statusId: "first",
    target: 1400,
    modifiedDaysAgo: 3,
    keywords: ["Halden", "offer", "map"],
    custom: {
      "Point of View": "Mira",
      Setting: "The end of the west pier, dusk",
      "Scene Purpose": "The offer; refuse it and lose the lighthouse",
    },
    synopsis:
      "Halden Rook offers Mira a commission: carry the Cartographer's map north and never unfold it. She refuses, then learns what the harbour will do to the lighthouse if she does.",
    content: P(`Halden Rook found her at the end of the west pier, where the planks went soft and the gulls kept their distance. He had aged the way lighthouses age: slowly, and then all at once in the places you were not looking.

"You came back," he said.

"I came for the deed."

"The deed is mine now." He said it without cruelty, which was somehow worse. "The harbour took it for your father's arrears. I bought it at auction. I would have written."

"You did write. Three times." Mira watched the water. "I burned them."

Rook nodded, as if this were the correct and expected answer. He took a folded packet from inside his coat. It was wrapped in oilcloth and tied with tarred string, and it was the size of a hand.

"There is a man who needs this carried to the north shore. He will pay enough to buy the lighthouse twice." He held it out. "You do not open it. You do not read it. You do not let the harbour see it."

Mira did not take it. "What is it?"

"A map."

"Of what?"

"Of where the coast used to be." Rook's voice was quiet. "The Cartographer drew it. He is very particular about being believed."

Mira laughed, once, without joy. "And if I refuse?"

Rook looked past her, at the lamp already waking in the grey air. "Then I will need a new keeper," he said. "The harbour has made me an offer for the point. A warehouse. A very profitable warehouse."`),
  });

  addDoc(project, chOne.id, "sc-lamp", "The Lamp Room", {
    includeInCompile: true,
    labelId: "l-purple",
    statusId: "first",
    target: 900,
    modifiedDaysAgo: 4,
    keywords: ["lighthouse", "brass", "choice"],
    custom: {
      "Point of View": "Halden",
      Setting: "Rook's Lighthouse — the lamp room",
      "Scene Purpose": "Show the cost of the light; Halden's real stake",
    },
    synopsis:
      "Halden cleans the lamp and remembers the night he failed to warn a ship. He decides to give Mira the map whether she agrees or not.",
    content: P(`The lamp room smelled of hot brass and old rain. Halden climbed the ninety-four steps with his bad knee complaining in its usual monotone and set the cloth down on the rail.

The lens was a beautiful thing, a cage of glass and prisms that turned the small flame into something a ship could see from twelve miles out. He polished it in slow circles. There was a scratch near the third prism, old enough that he no longer remembered making it.

He had been thirty-one the night of the Sisters. Three boats had gone out into a fog the colour of milk, and the lamp had failed at two in the morning because he had been asleep, because he had been drunk, because the harbour had paid him to be both. Nine men. The harbour had paid for nine names. Halden had taken the money and kept the light.

The sea did not keep accounts. It only kept what it was given.

Below him, on the west pier, a woman in a grey coat was walking away from a man holding a parcel. Halden watched until she stopped, and turned, and did not take it. Then he watched her walk on anyway, and he understood that she had already decided, and that she would hate him for it.

"That's all right," he said to the lens. "So do I."

He went down to put the map somewhere she would find it.`),
  });

  const chTwo = addDoc(project, partOne.id, "ch-two", "Chapter Two — Salt and Smoke", {
    kind: "folder",
    structure: "chapter",
    includeInCompile: true,
    labelId: "l-red",
    statusId: "first",
    target: 4000,
    modifiedDaysAgo: 1,
    synopsis:
      "The crossing goes wrong. Mira reads the map, loses the Cartographer's trust, and learns what the harbour is really buying.",
    notes:
      "End chapter on the fog bell, not on the fire. The fire belongs to Chapter Three.",
    keywords: ["crossing", "fog", "cartographer"],
  });

  addDoc(project, chTwo.id, "sc-map", "The Cartographer's Lie", {
    includeInCompile: true,
    labelId: "l-orange",
    statusId: "first",
    target: 1800,
    modifiedDaysAgo: 1,
    keywords: ["map", "coast", "lie"],
    custom: {
      "Point of View": "Mira",
      Setting: "The Gannet's Wake — cabin below decks",
      "Scene Purpose": "Mira breaks the rule and finds the lie",
    },
    synopsis:
      "Below decks, Mira unfolds the map. The coast is drawn where she remembers it, but the sea is not — and one harbour has been carefully erased.",
    content: P(`The map was beautiful, which was how Mira knew it was false.

It had been drawn on a single sheet of treated vellum, the kind that survived salt water and bad tempers. The coast ran from Cinder in the south to the ice in the north, every headland and inlet inked with a fine, confident hand. The Cartographer had even drawn the shoals, the little dashes of danger that no harbourmaster would ever admit to.

But the sea was wrong.

Mira had sailed these waters since she could hold a rope. She knew where the deep channel bent around the Narrows, knew the shelf that came up suddenly off Gannet Point, knew the current that ran east in winter and west in spring. The map showed none of it. The map showed a sea that was neat, and orderly, and made sense.

And where Cinder Harbour should have been, there was only a small, careful blank.

She turned the sheet toward the lamp. In the corner, almost hidden in the border, the Cartographer had written a single line in a script so small she had to hold it to her nose: The sea remembers what the land is made to forget.

The cabin door opened.

Mira did not have time to fold the map. The Cartographer stood in the doorway with the fog behind him and the lamp in his hand, and he looked at the vellum in her lap the way a man looks at a dog that has bitten him.

"Ah," he said. "You opened it."

"You drew my harbour out."

"I drew the harbour that will be there," he said. "When the water is done with it."`),
  });

  addDoc(project, chTwo.id, "sc-narrows", "Crossing the Narrows", {
    includeInCompile: true,
    labelId: "l-red",
    statusId: "progress",
    target: 1600,
    modifiedDaysAgo: 0,
    keywords: ["fog", "bell", "wreck"],
    custom: {
      "Point of View": "Mira",
      Setting: "The Narrows — third bell",
      "Scene Purpose": "The crossing fails; an old wreck answers the bell",
    },
    synopsis:
      "Fog closes the Narrows. A bell rings from a ship that sank twenty years ago, and the Gannet's Wake answers it.",
    content: P(`At the third bell the fog came in like a debt collector.

It did not roll; it arrived, all at once, as though the sea had been holding its breath and had finally let go. The Gannet's Wake lost the north light, then the south, then the water ahead of her bow. The crew went quiet in the way sailors do when they are counting.

Mira stood at the rail with the map inside her coat and listened.

Somewhere ahead, a bell was ringing.

"Bell buoy," said the mate, too quickly.

"The buoy's off station," Mira said. "It's been off station since the spring."

The bell rang again. It had a cracked note, a flat second that hung in the fog. Mira had heard that note before, on a winter night when she was nine, standing on the harbour wall with her father while a ship called the Mercy of Tides went down with all hands and a cargo of salt.

"That's the Mercy," she said.

The mate crossed himself. The bell rang a third time, closer now, and the Gannet's Wake answered with her own bell, one long pull, as if the two ships had been introduced.

The fog thinned for a moment. Mira saw a shape off the port bow: a mast, canted hard, trailing weed. No hull. No lights. Just the mast and the bell and the black water moving through it.

The Cartographer came up beside her. He was smiling.

"There," he said. "You see? The sea remembers."`),
  });

  const partTwo = addDoc(project, manuscript.id, "part-two", "Part Two — The Interior", {
    kind: "folder",
    structure: "part",
    includeInCompile: true,
    statusId: "todo",
    modifiedDaysAgo: 6,
    synopsis: "Mira follows the Salt Road inland, where the map's blank spaces are inhabited.",
  });

  const chThree = addDoc(project, partTwo.id, "ch-three", "Chapter Three — Cinder and Ash", {
    kind: "folder",
    structure: "chapter",
    includeInCompile: true,
    statusId: "todo",
    target: 4500,
    modifiedDaysAgo: 5,
    synopsis:
      "The Customs House burns. Mira loses the map, gains a witness, and is offered her father's name back.",
  });

  addDoc(project, chThree.id, "sc-fire", "What the Fire Kept", {
    includeInCompile: true,
    labelId: "l-yellow",
    statusId: "todo",
    target: 2000,
    modifiedDaysAgo: 6,
    keywords: ["fire", "customs", "witness"],
    synopsis:
      "The Customs House burns for six hours. In the morning Mira finds one ledger that refused to burn — and her father's signature inside it.",
    content: P(`The Customs House burned for six hours.

Mira watched from the roof of the Salted Gull with a cup of bad coffee and the map wrapped in oilcloth beside her. The fire had started in the basement, which was where the ledgers were kept, which was either an accident or a very expensive kind of message. By midnight the roof had gone. By two, the west wall had fallen into the street and the crowd had stopped pretending to help.

At six, the rain came. It was the thin, persistent rain of the northern coast, the kind that did not put out fires so much as negotiate with them.

She went in at seven.

The basement was a lake of black water and floating ash. Most of the ledgers were gone, reduced to curls of char that came apart at a touch. But the strongroom had held. Its door stood open — someone had been there before her — and inside, on the lowest shelf, one ledger remained, bound in green leather, its pages singed but legible.

Mira turned it to the year of the Sisters.

There were the nine names, each with a payment beside it in her father's careful hand. And there, at the bottom of the page, a tenth entry she had never seen: a name she knew, and a sum large enough to buy a lighthouse twice.

The name was Halden Rook's.

Outside, someone began to ring the harbour bell. Not the slow bell. The quick one.`),
  });

  addDoc(project, chThree.id, "sc-road", "The Salt Road", {
    includeInCompile: true,
    labelId: "l-green",
    statusId: "todo",
    target: 1600,
    modifiedDaysAgo: 7,
    keywords: ["road", "interior", "choice"],
    synopsis:
      "Mira walks the Salt Road north with the ledger and the map. The Cartographer is waiting where the road turns white.",
    content: P(`Beyond Cinder the road turned white.

It was not snow, though it was cold enough for it. It was salt, laid down in the old way by the first settlers, a road built to keep the interior from remembering that it had once been sea. Mira had heard the story a hundred times and had never believed it until she saw the white stretch out ahead of her, straight as a ruled line, through country that should have had no road at all.

She walked north with the ledger under one arm and the map under the other. The fog came and went. Twice she heard bells. Once she heard a dog.

At the place where the road bent around a standing stone, a man was waiting with a lamp in his hand.

"You walked," said the Cartographer.

"You burned the Customs House."

"I did not." He fell into step beside her, as if they had agreed to meet. "But I know who did. Would you like to know what they were looking for?"

"The ledger."

"The ledger," he agreed. "And the map. And you, eventually. You are the only person alive who can read them together."

Mira stopped. The white road ran on ahead of them, into the fog, into the place where the coast used to be.

"Why me?"

The Cartographer lifted his lamp. In its light the road was not white at all. It was water, black and moving, and it went on forever.

"Because your father drew the blank," he said.`),
  });

  /* ------------------------------ Characters ----------------------------- */
  const characters = addDoc(project, null, "characters", "Characters", {
    kind: "folder",
    special: "characters",
    icon: "users",
    includeInCompile: false,
    synopsis: "Character sketches for the cast.",
    notes: "Use the sheet fields in the right-hand panel. Keep every want in the present tense.",
    statusId: "progress",
  });

  addDoc(project, characters.id, "char-mira", "Mira Vane", {
    kind: "text",
    includeInCompile: false,
    labelId: "l-blue",
    statusId: "revised",
    modifiedDaysAgo: 2,
    icon: "user",
    synopsis:
      "Salt-tax clerk turned smuggler. Precise, unsentimental, and in debt to everyone she has ever loved.",
    custom: {
      Role: "Protagonist",
      Age: "34",
      Want: "To buy back her father's name",
      Flaw: "She pays every debt except her own",
      Voice: "Dry, precise, allergic to pity",
      Arc: "From settling accounts to forgiving a debt she cannot repay",
    },
    notes:
      "Mira never raises her voice. When she is furious she becomes more polite. She carries her father's brass tally-clasp in her pocket and touches it when she lies.",
    content: P(`Mira was born in Cinder Harbour and left at seventeen, the year the sea took nine men and the harbour paid for them.

She spent twelve years working the coast trade: manifests, salt tax, the small forged numbers that turn a legal cargo into a profitable one. She is very good at her job. She has been arrested twice and convicted once, and she still believes that a debt is a kind of promise.

She does not believe in the lighthouse. She believes in the man who keeps it, which is worse.`),
  });

  addDoc(project, characters.id, "char-halden", "Halden Rook", {
    kind: "text",
    includeInCompile: false,
    labelId: "l-purple",
    statusId: "first",
    modifiedDaysAgo: 4,
    icon: "user",
    synopsis:
      "Keeper of Rook's Lighthouse. A man trying to pay a debt the sea will not itemise.",
    custom: {
      Role: "Deuteragonist / keeper",
      Age: "51",
      Want: "To keep the light burning one more winter",
      Flaw: "He confuses penance with repair",
      Voice: "Slow, wry, given to understatement",
      Arc: "From guarding the light to admitting what it was bought with",
    },
    notes:
      "Halden has a bad knee and a good memory. He counts the ninety-four steps every time he climbs. He has never told anyone about the night of the Sisters, but he has written it down eleven times and burned it ten.",
    content: P(`Halden Rook has kept the light at Gannet Point for twenty-nine years.

He inherited the post from a man named Coe, who inherited it from a man whose name is not recorded. The lighthouse is technically owned by the harbour authority. Halden has been buying it back, one arrears payment at a time, for most of his adult life.

He is not a good man. He is a careful one, which he hopes is the same thing by the time you are dead.`),
  });

  addDoc(project, characters.id, "char-cartographer", "The Cartographer", {
    kind: "text",
    includeInCompile: false,
    labelId: "l-orange",
    statusId: "first",
    modifiedDaysAgo: 5,
    icon: "user",
    synopsis:
      "A mapmaker who draws the coast as it was, or as it will be. Possibly both. Never gives a straight answer about either.",
    custom: {
      Role: "Antagonist / mirror",
      Age: "Uncertain — sixty? seventy?",
      Want: "To redraw the coast as he remembers it",
      Flaw: "He believes the map more than the shore",
      Voice: "Courteous, amused, never quite lying",
      Arc: "To be proved right, and to discover that being right is not the same as being kind",
    },
    notes:
      "He never carries a weapon. He carries a lamp, a case of pens, and a small brass compass that does not point north. His name is never given. If a character asks, he changes the subject to weather.",
    content: P(`The Cartographer has been mapping the northern coast for forty years, or possibly longer. His charts are famous in three ports and illegal in two.

He is unfailingly polite. He remembers every name he is given and uses it exactly once. He believes that a coastline is a story the sea is still telling, and that the duty of a map is to get ahead of the plot.`),
  });

  addDoc(project, characters.id, "char-sable", "Sable", {
    kind: "text",
    includeInCompile: false,
    labelId: "l-red",
    statusId: "todo",
    modifiedDaysAgo: 8,
    icon: "user",
    synopsis:
      "Rival smuggler, occasional ally, and the only person who can make Mira laugh on purpose.",
    custom: {
      Role: "Rival / ally",
      Age: "29",
      Want: "The Narrows for herself",
      Flaw: "Loyalty, badly hidden",
      Voice: "Fast, profane, generous with other people's money",
      Arc: "From competitor to accomplice",
    },
    notes: "Sable's crew calls her Captain. She hates it. She also signs her name that way.",
    content: P(`Sable runs the fastest boat in Cinder and has never once paid the salt tax.

She and Mira met in a holding cell and have been trying to get each other arrested ever since, in the fond way that rivals do. Sable would take a bullet for Mira and would also sell her a map with the shoals filed off, and she would expect Mira to understand the difference.`),
  });

  /* -------------------------------- Places ------------------------------- */
  const places = addDoc(project, null, "places", "Places", {
    kind: "folder",
    special: "places",
    icon: "map",
    includeInCompile: false,
    synopsis: "Settings and locations.",
    statusId: "progress",
  });

  addDoc(project, places.id, "place-harbour", "Cinder Harbour", {
    kind: "text",
    includeInCompile: false,
    labelId: "l-yellow",
    statusId: "revised",
    modifiedDaysAgo: 3,
    icon: "pin",
    synopsis:
      "A salt port built on a drowned town. Coal smoke, low tide, and an authority that knows exactly how many people it can afford to lose.",
    custom: {
      Kind: "Port town",
      Region: "The Northern Reach",
      Mood: "Salt, coal smoke, low tide",
      Season: "Late autumn",
      Landmark: "The Custom House and the west pier",
    },
    notes:
      "The harbour bell has two rhythms: slow for the dead, quick for an unreported ship. Use the quick bell as a warning throughout Part One.",
    content: P(`Cinder Harbour is built on the bones of an older town, which is visible at low tide if you know where to look.

The harbour authority owns the docks, the salt pans, and most of the debt. It is a place where the sea takes a man and the town pays his family a fixed sum, and everyone agrees not to call it compensation.`),
  });

  addDoc(project, places.id, "place-narrows", "The Narrows", {
    kind: "text",
    includeInCompile: false,
    labelId: "l-red",
    statusId: "first",
    modifiedDaysAgo: 4,
    icon: "pin",
    synopsis:
      "A strait of shifting shoals and fog. The bell buoy is off station. The currents do not agree with any map.",
    custom: {
      Kind: "Strait",
      Region: "Between Gannet Point and the north shore",
      Mood: "Fog, bells, bad luck",
      Season: "Any",
      Landmark: "The wreck of the Mercy of Tides",
    },
    content: P(`The Narrows is four miles of bad water between Gannet Point and the north shore. It has killed more ships than the rest of the coast combined and is, for that reason, the fastest route north.

The bell buoy has been off station since spring. No one has been paid to fix it.`),
  });

  addDoc(project, places.id, "place-lighthouse", "Rook's Lighthouse", {
    kind: "text",
    includeInCompile: false,
    labelId: "l-purple",
    statusId: "first",
    modifiedDaysAgo: 6,
    icon: "pin",
    synopsis:
      "Ninety-four steps, a scratched prism, and a lamp that has never gone dark on purpose.",
    custom: {
      Kind: "Lighthouse",
      Region: "Gannet Point",
      Mood: "Brass, rain, a light that never goes dark",
      Season: "Winter",
      Landmark: "The lamp room",
    },
    content: P(`The lighthouse at Gannet Point is ninety-four steps from the door to the lamp room. Halden Rook has counted them every day for twenty-nine years.

The lens was made in Leith and shipped north in pieces. It has one scratch, near the third prism, that no one has been able to explain.`),
  });

  /* ------------------------------- Research ------------------------------ */
  const research = addDoc(project, null, "research", "Research", {
    kind: "folder",
    special: "research",
    icon: "flask",
    includeInCompile: false,
    synopsis: "Reference material, glossary and continuity notes.",
    notes:
      "Project notes live here. Keep every fact about the salt tax in one place so the manuscript can stay clean.",
  });

  addDoc(project, research.id, "res-nautical", "Nautical Terms", {
    kind: "text",
    includeInCompile: false,
    statusId: "done",
    modifiedDaysAgo: 12,
    icon: "note",
    synopsis: "Working glossary for the coast trade.",
    content: P(`tidewrack — the line of weed and debris left by the tide, and whatever the sea has brought back.

salt tax — a levy on every barrel landed at Cinder, payable in coin or in service. The harbour pays a fixed sum for men lost at sea, deducted from the year's arrears.

the Narrows — the strait between Gannet Point and the north shore.

off station — said of a buoy or light that is not where the chart says it is. Considered bad luck to say aloud.

third bell — the watch change at sea, and the hour the fog usually comes in on the northern coast.`),
  });

  addDoc(project, research.id, "res-timeline", "Timeline of the Salt War", {
    kind: "text",
    includeInCompile: false,
    statusId: "progress",
    modifiedDaysAgo: 10,
    icon: "note",
    synopsis: "Continuity timeline, from the founding of Cinder to the night of the Sisters.",
    content: P(`Year 0 — The first salt road is laid north from the harbour.

Year 41 — The harbour authority is chartered. The salt tax is fixed at one coin per barrel.

Year 63 — The Sisters go down in the Narrows with nine men and a cargo of salt. The harbour pays nine names. Halden Rook is keeper.

Year 75 — Mira Vane leaves Cinder.

Year 87 — Present day. Mira returns. The Customs House burns.`),
  });

  addDoc(project, research.id, "res-threads", "Plot Threads", {
    kind: "text",
    includeInCompile: false,
    statusId: "progress",
    modifiedDaysAgo: 1,
    icon: "note",
    synopsis: "Open threads and promises the ending has to keep.",
    content: P(`THE MAP — The blank where Cinder should be. Must be explained by the drowned town, not by magic.

THE LEDGER — The tenth name. Halden took money for the Sisters. He believes Mira will not forgive him. She will, but not in the way he wants.

THE LIGHTHOUSE — The harbour wants the point for a warehouse. Rook wants to buy the light back. Neither can have it without the other losing.

THE BELL — Slow for the dead, quick for an unreported ship. The final chapter should ring the slow bell once.

THE CARTOGRAPHER — Believes the sea is still writing the coast. At the end, he draws Mira into the blank.`),
  });

  /* --------------------------------- Trash ------------------------------- */
  const trash = addDoc(project, null, "trash", "Trash", {
    kind: "folder",
    special: "trash",
    icon: "trash",
    includeInCompile: false,
    synopsis: "Deleted items are held here until the Trash is emptied.",
  });

  addDoc(project, trash.id, "cut-auction", "Cut — The Auction", {
    includeInCompile: false,
    statusId: "done",
    modifiedDaysAgo: 15,
    icon: "file",
    content: P(`The auction was held on a Thursday, in the long room above the Salted Gull, and Mira arrived late on purpose.

She had rehearsed her indifference in the mirror. It did not survive the sight of her father's tally-clasp on a velvet tray between a set of brass dividers and a jar of buttons.`),
  });

  project.bookmarks = ["characters", "place-lighthouse", "res-threads"];
  project.session.startWords = draftWords(project);
  return project;
}
