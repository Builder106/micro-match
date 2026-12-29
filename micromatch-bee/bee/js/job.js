// The rules of a job: how it is cut into pieces, what a piece may look like, how finished
// pieces are checked and how they are joined. Pure functions on plain data. The page, the
// agents' tools, the action bridge and the tests all use these same functions.

export const MIN_MINUTES = 5;
export const MAX_MINUTES = 30;
/** A paragraph longer than this many minutes is split, which leaves room for its heading. */
const LONGEST_BLOCK = 25;
export const MAX_TEXT = 40000;
export const MAX_WORDS = 24;

/** What a job can be. `rate` is the starting pace, which the nonprofit can change. */
export const KINDS = {
  translate: {
    label: "Translate a document",
    unit: "words a minute",
    rate: 8,
    minRate: 2,
    maxRate: 40,
  },
  check: {
    label: "Check a contact list",
    unit: "minutes for each call",
    rate: 4,
    minRate: 1,
    maxRate: 15,
  },
};

/** What a volunteer can report about one entry of a contact list. */
export const VERDICTS = {
  right: "Still right",
  changed: "Something changed",
  closed: "Closed or gone",
  unreached: "Could not reach them",
};

const refuse = (reason, field = "") => ({ ok: false, reason, field });

export const countWords = (text) => (text.match(/[\p{L}\p{N}][\p{L}\p{N}'’.,:@/-]*/gu) || []).length;

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Whether `text` holds `term` as whole words, ignoring case. */
export function hasTerm(text, term) {
  return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(term.trim())}(?![\\p{L}\\p{N}])`, "iu").test(text);
}

function isHeading(text) {
  return !text.includes("\n") && countWords(text) <= 9 && !/[.!?:;,]$/.test(text.trim());
}

/** Sentences, with any that is itself too long broken between words. */
function sentences(text, maxWords) {
  return [...new Intl.Segmenter("en", { granularity: "sentence" }).segment(text)].flatMap(({ segment }) => {
    if (countWords(segment) <= maxWords) return [segment];
    const words = segment.match(/\S+\s*/g);
    return Array.from({ length: Math.ceil(words.length / maxWords) }, (_, i) => words.slice(i * maxWords, (i + 1) * maxWords).join(""));
  });
}

/** Split a paragraph that is too long for one piece at sentence ends. */
function shorten(text, maxWords) {
  if (countWords(text) <= maxWords) return [text];
  const parts = [];
  let current = "";
  for (const sentence of sentences(text, maxWords)) {
    if (current && countWords(current + sentence) > maxWords) {
      parts.push(current.trim());
      current = "";
    }
    current += sentence;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

/** Turn pasted text into blocks: paragraphs of a document, or entries of a list. */
export function toBlocks(kind, text, rate) {
  const clean = text.replace(/\r\n?/g, "\n").trim();
  if (!clean) return [];
  const paragraphs = clean.split(/\n[ \t]*\n+/).map((part) => part.trim()).filter(Boolean);
  if (kind === "check") {
    const entries = paragraphs.length > 1 ? paragraphs : clean.split("\n").map((line) => line.trim()).filter(Boolean);
    return entries.map((entry, index) => ({ id: `b${index + 1}`, text: entry }));
  }
  return paragraphs
    .flatMap((part) => shorten(part, LONGEST_BLOCK * rate))
    .map((part, index) => ({ id: `b${index + 1}`, text: part, ...(isHeading(part) && { heading: true }) }));
}

/** How long one block takes, in minutes, before rounding. */
export function blockMinutes(kind, block, rate) {
  return kind === "check" ? rate : countWords(block.text) / rate;
}

export function minutesFor(job, ids) {
  const wanted = new Set(ids);
  const total = job.blocks.filter((block) => wanted.has(block.id))
    .reduce((sum, block) => sum + blockMinutes(job.kind, block, job.rate), 0);
  return Math.max(1, Math.round(total));
}

/** Phone numbers and email addresses in a text, for the person to check before sharing. */
export function findContacts(text) {
  return text.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+|\+?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]\d{4}/g) || [];
}

/** Start a job from what the nonprofit typed. Nothing is stored here. */
export function createJob(input) {
  const kind = KINDS[input.kind];
  if (!kind) return refuse("Choose what kind of job this is.", "kind");
  const title = (input.title || "").trim();
  if (!title) return refuse("Give the job a name, such as “Spring program in Spanish”.", "title");
  const language = (input.language || "").trim();
  if (input.kind === "translate" && !language) return refuse("Say which language you need.", "language");
  const text = input.text || "";
  if (text.length > MAX_TEXT) return refuse(`That is over ${MAX_TEXT.toLocaleString("en")} characters. Split the document into parts and make a job for each.`, "text");
  const rate = Number(input.rate) || kind.rate;
  if (rate < kind.minRate || rate > kind.maxRate) return refuse(`Choose a pace from ${kind.minRate} to ${kind.maxRate} ${kind.unit}.`, "rate");
  const blocks = toBlocks(input.kind, text, rate);
  if (!blocks.length) return refuse(input.kind === "check" ? "Paste the list, one place on each line." : "Paste the text to translate.", "text");
  const job = {
    id: input.id || randomId(),
    title: title.slice(0, 90),
    org: (input.org || "").trim().slice(0, 90),
    replyTo: (input.replyTo || "").trim().slice(0, 120),
    kind: input.kind,
    language: input.kind === "translate" ? language.slice(0, 40) : "",
    rate,
    blocks,
    words: [],
    heldBack: [],
    pieces: [],
    opened: false,
    version: 1,
  };
  job.pieces = cut(job);
  return { ok: true, job };
}

export function randomId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), (byte) => byte.toString(36).padStart(2, "0")).join("");
}

/** A plain first cut: even pieces near 20 minutes, in reading order, headings kept with their text. */
export function cut(job, target = 20) {
  const held = new Set(job.heldBack.map((entry) => entry.block));
  const blocks = job.blocks.filter((block) => !held.has(block.id));
  const total = blocks.reduce((sum, block) => sum + blockMinutes(job.kind, block, job.rate), 0);
  const goal = total / Math.max(1, Math.round(total / target));
  const groups = [];
  let group = [];
  let minutes = 0;
  blocks.forEach((block, index) => {
    const own = blockMinutes(job.kind, block, job.rate);
    // A heading looks ahead, so it never ends a piece.
    const next = block.heading && blocks[index + 1] ? blockMinutes(job.kind, blocks[index + 1], job.rate) : 0;
    const over = minutes + own + next;
    if (group.length && !group.at(-1).heading && (over > MAX_MINUTES || over - goal > goal - minutes)) {
      groups.push(group);
      group = [];
      minutes = 0;
    }
    group.push(block);
    minutes += own;
  });
  if (group.length) groups.push(group);
  const place = new Map(job.blocks.map((block, index) => [block.id, index + 1]));
  // An entry of a contact list starts with a name or a number, so it makes a poor title.
  const title = (members) => {
    if (job.kind !== "check") return firstWords(members[0].text);
    const [first, last] = [place.get(members[0].id), place.get(members.at(-1).id)];
    return first === last ? `Entry ${first}` : `Entries ${first} to ${last}`;
  };
  return groups.map((members, index) => newPiece(job, index, {
    title: title(members),
    blocks: members.map((block) => block.id),
    note: "",
  }));
}

function firstWords(text) {
  const words = text.replace(/\s+/g, " ").split(" ");
  const short = words.slice(0, 6).join(" ").replace(/[,.;:]$/, "");
  return words.length > 6 ? `${short}…` : short;
}

function newPiece(job, index, { title, blocks, note }) {
  return { id: `p${index + 1}`, title, blocks, note, minutes: minutesFor(job, blocks), state: "draft", notes: [] };
}

/**
 * Check a proposed layout and, when it holds up, lay it out. The proposal may come from a
 * person or a model, so every rule is checked here: each block is used exactly once, and
 * each piece fits in one sitting.
 */
export function layOut(job, proposal) {
  if (job.opened) return refuse("These pieces are already shared, so how they’re split can’t change. Start a new job to split it differently.");
  const order = new Map(job.blocks.map((block, index) => [block.id, index]));
  const seen = new Set();
  const heldBack = proposal.heldBack || [];
  for (const id of [...proposal.pieces.flatMap((piece) => piece.blocks), ...heldBack.map((entry) => entry.block)]) {
    if (!order.has(id)) return refuse(`There is no block ${id}.`);
    if (seen.has(id)) return refuse(`Block ${id} is used twice. Use each block once.`);
    seen.add(id);
  }
  const missing = job.blocks.filter((block) => !seen.has(block.id)).map((block) => block.id);
  if (missing.length) return refuse(`These blocks are in no piece: ${missing.join(", ")}. Put each one in a piece or hold it back.`);
  if (!proposal.pieces.length) return refuse("You’re keeping every part, so there is nothing to share.");
  const pieces = proposal.pieces.map((piece, index) => newPiece(job, index, {
    title: piece.title.trim().slice(0, 80),
    blocks: [...piece.blocks].sort((a, b) => order.get(a) - order.get(b)),
    note: (piece.note || "").trim().slice(0, 300),
  }));
  if (pieces.some((piece) => !piece.title || !piece.blocks.length)) return refuse("Each piece needs a title and at least one block.");
  const long = pieces.filter((piece) => piece.minutes > MAX_MINUTES);
  if (long.length) return refuse(`These pieces take over ${MAX_MINUTES} minutes: ${long.map((piece) => `“${piece.title}” (${piece.minutes})`).join(", ")}. Move blocks out of them.`);
  return { ok: true, job: { ...job, pieces, heldBack: heldBack.map(({ block, reason }) => ({ block, reason: reason.trim().slice(0, 200) })) } };
}

/** Set the shared word list. Each term has to be in the document, so nothing is made up. */
export function setWords(job, words) {
  if (job.kind !== "translate") return refuse("Only a translation has a word list.");
  if (job.opened) return refuse("The pieces are already open, so volunteers have the current word list.");
  if (words.length > MAX_WORDS) return refuse(`Keep the list to ${MAX_WORDS} words, so volunteers can hold it in mind.`);
  const text = job.blocks.map((block) => block.text).join("\n");
  const seen = new Set();
  const list = [];
  for (const entry of words) {
    const term = entry.term.trim();
    const use = entry.use.trim();
    if (!term || !use) return refuse("Each word needs the original and what to write for it.");
    if (!hasTerm(text, term)) return refuse(`“${term}” is not in the document. Only list words the document uses.`);
    if (seen.has(term.toLowerCase())) return refuse(`“${term}” is listed twice.`);
    seen.add(term.toLowerCase());
    list.push({ term, use });
  }
  return { ok: true, job: { ...job, words: list } };
}

/** Open the pieces to volunteers. Each one gets its own secret, which its return must carry. */
export function openPieces(job) {
  if (job.opened) return refuse("These pieces are already open.");
  if (!job.pieces.length) return refuse("There are no pieces yet.");
  return { ok: true, job: { ...job, opened: true, pieces: job.pieces.map((piece) => ({ ...piece, state: "open", token: randomId() })) } };
}

/** What a volunteer's link holds: one piece, and nothing about the rest of the job. */
export function pieceForVolunteer(job, pieceId) {
  const piece = job.pieces.find((item) => item.id === pieceId);
  const wanted = new Set(piece.blocks);
  const blocks = job.blocks.filter((block) => wanted.has(block.id));
  const text = blocks.map((block) => block.text).join("\n");
  return {
    v: 1,
    job: { id: job.id, title: job.title, org: job.org, kind: job.kind, language: job.language, replyTo: job.replyTo, sample: Boolean(job.sample) },
    piece: { id: piece.id, title: piece.title, note: piece.note, minutes: piece.minutes, token: piece.token, asks: piece.asks || [] },
    blocks,
    words: job.words.filter((entry) => hasTerm(text, entry.term)),
    answers: piece.state === "open" && piece.answers ? piece.answers : [],
  };
}

const isText = (value, max) => typeof value === "string" && value.length <= max;

/** Check the shape of a volunteer's link. Links come from anywhere, so trust nothing. */
export function readPieceLink(data) {
  const ok = data?.v === 1 && KINDS[data.job?.kind] && isText(data.job.title, 200) && isText(data.job.id, 40)
    && isText(data.piece?.id, 10) && isText(data.piece.title, 200) && isText(data.piece.token, 40)
    && Array.isArray(data.blocks) && data.blocks.length > 0
    && data.blocks.every((block) => isText(block?.id, 10) && isText(block.text, MAX_TEXT))
    && Array.isArray(data.words) && data.words.every((entry) => isText(entry?.term, 200) && isText(entry.use, 200));
  if (!ok) return refuse("This link is not a complete piece. Ask for it to be sent again.");
  return { ok: true, task: { ...data, answers: Array.isArray(data.answers) ? data.answers : [] } };
}

/** Check one piece's answers while the volunteer writes, and again when they come back. */
export function checkAnswers({ kind, blocks, words, answers }) {
  const byBlock = new Map(answers.map((answer) => [answer.block, answer]));
  return blocks.flatMap((block) => {
    const answer = byBlock.get(block.id);
    const messages = kind === "check" ? checkEntry(answer) : checkTranslation(block, words, (answer?.text || "").trim());
    return messages.map((message) => ({ block: block.id, message }));
  });
}

function checkEntry(answer) {
  if (!answer?.verdict || !VERDICTS[answer.verdict]) return ["Not answered yet."];
  if (answer.verdict === "changed" && !(answer.text || "").trim()) return ["Say what changed."];
  return [];
}

function checkTranslation(block, words, text) {
  if (!text) return ["Not translated yet."];
  if (text === block.text && countWords(text) > 3) return ["This is still the original text."];
  const messages = [];
  // 8:15 and 1,000 count as one number each, and 1.000 is the same number as 1,000.
  const numbers = (value) => value.match(/\d+(?:[:.,]\d+)*/g) || [];
  const digits = (value) => value.replace(/\D/g, "");
  const written = numbers(text);
  const lost = [];
  for (const number of numbers(block.text)) {
    const at = written.findIndex((other) => digits(other) === digits(number));
    if (at === -1) lost.push(number);
    else written.splice(at, 1);
  }
  if (lost.length && lost.length === written.length) messages.push(`The original says ${lost.join(", ")}. This says ${written.join(", ")}.`);
  else {
    if (lost.length) messages.push(`${lost.join(", ")} is in the original and missing here.`);
    if (written.length) messages.push(`${written.join(", ")} is here but not in the original.`);
  }
  for (const address of block.text.match(/\b(?:https?:\/\/)?[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}(?:\/\S*)?/gi) || []) {
    if (!text.includes(address)) messages.push(`Keep ${address} exactly as it is.`);
  }
  for (const entry of words) {
    if (hasTerm(block.text, entry.term) && !hasTerm(text, entry.use)) messages.push(`Everyone is using “${entry.use}” for “${entry.term}”.`);
  }
  const ratio = countWords(text) / Math.max(1, countWords(block.text));
  if (countWords(block.text) > 8 && ratio < 0.4) messages.push("This is much shorter than the original. Is something missing?");
  return messages;
}

/** Take a finished piece back in, if it belongs to this job. */
export function takeBack(job, data) {
  const piece = job?.pieces.find((item) => item.id === data?.piece);
  if (data?.v !== 1 || !job || data.job !== job.id || !piece) return refuse("This finished piece belongs to another job. Open it on the computer where you started that job.");
  if (!piece.token || data.token !== piece.token) return refuse("This is from an older link that no longer works, so it was not added.");
  if (piece.state === "sewn") return refuse(`“${piece.title}” is already approved. This copy was not added.`);
  const wanted = new Set(piece.blocks);
  const answers = (Array.isArray(data.answers) ? data.answers : [])
    .filter((answer) => wanted.has(answer?.block) && isText(answer.text ?? "", MAX_TEXT))
    .map((answer) => ({ block: answer.block, text: (answer.text ?? "").trim(), ...(VERDICTS[answer.verdict] && { verdict: answer.verdict }) }));
  if (!answers.length) return refuse("This finished piece has no answers in it.");
  const by = isText(data.by, 80) ? data.by.trim() : "";
  const returned = { ...piece, state: "back", answers, by, notes: [] };
  return { ok: true, job: withPiece(job, returned), piece: returned };
}

export function withPiece(job, changed) {
  return { ...job, pieces: job.pieces.map((piece) => (piece.id === changed.id ? changed : piece)) };
}

/** What the code noticed about a returned piece. */
export function reviewPiece(job, piece) {
  const wanted = new Set(piece.blocks);
  return checkAnswers({ kind: job.kind, blocks: job.blocks.filter((block) => wanted.has(block.id)), words: job.words, answers: piece.answers || [] });
}

/** Whether a returned piece can be sewn in. Gaps stop it. Other notes are for a person to weigh. */
export function canSew(job, pieceId) {
  const piece = job.pieces.find((item) => item.id === pieceId);
  if (!piece) return refuse("There is no such piece.");
  if (piece.state !== "back") return refuse(piece.state === "sewn" ? "This piece is already approved." : "This piece has not come back yet.");
  const answered = new Set(piece.answers.filter((answer) => answer.verdict || answer.text).map((answer) => answer.block));
  const gaps = piece.blocks.filter((id) => !answered.has(id)).length;
  if (gaps) return refuse(`${gaps} of ${piece.blocks.length} parts of this piece are empty. Send it back to be finished.`);
  return { ok: true, piece };
}

export function sew(job, pieceId) {
  const check = canSew(job, pieceId);
  return check.ok ? { ok: true, job: withPiece(job, { ...check.piece, state: "sewn" }) } : check;
}

/** Hand a returned piece out again, with a new secret so the old link stops working. */
export function sendBack(job, pieceId, ask) {
  const piece = job.pieces.find((item) => item.id === pieceId);
  if (piece?.state !== "back") return refuse("Only a piece that has come back can be sent out again.");
  if (!ask.trim()) return refuse("Say what still needs doing.");
  return { ok: true, job: withPiece(job, { ...piece, state: "open", token: randomId(), asks: [ask.trim().slice(0, 400)], notes: [] }) };
}

/** The finished document or list, in the original order. */
export function join(job) {
  const waiting = job.pieces.filter((piece) => piece.state !== "sewn");
  if (!job.pieces.length || waiting.length) return refuse(`${waiting.length} of ${job.pieces.length} pieces are not approved yet.`);
  const answers = new Map(job.pieces.flatMap((piece) => piece.answers.map((answer) => [answer.block, answer])));
  const text = job.blocks.map((block) => {
    const answer = answers.get(block.id);
    if (!answer) return `[Yours to finish] ${block.text}`;
    if (job.kind === "translate") return answer.text;
    if (answer.verdict === "right") return block.text;
    return `${block.text}\n  ${VERDICTS[answer.verdict]}${answer.text ? `: ${answer.text}` : ""}`;
  }).join("\n\n");
  const people = [...new Set(job.pieces.map((piece) => piece.by).filter(Boolean))];
  return { ok: true, text, people };
}

/** How many sittings a job of this size would take, without seeing the job itself. */
export function estimate({ kind, size }) {
  const { rate, unit } = KINDS[kind];
  const totalMinutes = Math.max(1, Math.round(kind === "check" ? size * rate : size / rate));
  const pieces = Math.max(1, Math.round(totalMinutes / 20));
  return { ok: true, pieces, minutesEach: Math.round(totalMinutes / pieces), totalMinutes, pace: `${rate} ${unit}` };
}
