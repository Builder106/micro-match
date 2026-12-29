// Draws the bench and wires its controls. All state lives in Bench.
import { Bench } from "./bench.js";
import { KINDS, VERDICTS, findContacts, join, reviewPiece } from "./job.js";
import { readHash } from "./links.js";
import { patchImage } from "./quilt.js";
import { FRESH_GUIDE } from "./samples.js";

const $ = (selector) => document.querySelector(selector);

/** Build an element. Text always goes in as text, because links can come from anyone. */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "style") for (const [name, to] of Object.entries(value)) node.style.setProperty(name, to);
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (key in node && key !== "list") node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

const STATES = {
  draft: "Not handed out yet",
  open: "Out with a volunteer",
  back: "Back, ready for you to read",
  sewn: "Sewn in",
};

class Page {
  constructor() {
    this.opened = null;
    this.bench = new Bench({ storage: window.localStorage, base: location.href, onChange: () => this.redraw() });
  }

  async start() {
    this.wireDialogs();
    this.wireForm();
    $("#undo").addEventListener("click", () => {
      this.opened = null;
      this.bench.undo();
      this.say("Undone.");
    });
    $("#job-list").addEventListener("change", (event) => {
      this.opened = null;
      this.bench.choose(event.target.value);
    });
    window.addEventListener("hashchange", () => this.followHash());
    this.draw();
    await this.followHash();
  }

  /** Links carry pieces. The address is cleaned afterwards, so a reload doesn't repeat it. */
  async followHash() {
    const found = await readHash(location.hash);
    if (!found) return;
    if (found.name === "piece") {
      const result = this.bench.takeTask(found.data);
      if (!result.ok) this.say(result.reason);
      else window.scrollTo({ top: 0 });
      return;
    }
    history.replaceState(null, "", location.pathname + location.search);
    this.bench.task = null;
    const result = this.bench.takeBack(found.data);
    this.opened = result.ok ? result.piece.id : null;
    this.draw();
    this.say(result.ok ? `“${result.piece.title}” is back${result.piece.by ? ` from ${result.piece.by}` : ""}. Read it below, then sew it in.` : result.reason);
    if (result.ok) this.focusSheet();
  }

  say(text) {
    const notice = $("#notice");
    notice.textContent = text;
    notice.hidden = !text;
  }

  redraw() {
    if (!document.startViewTransition) {
      this.draw();
      return;
    }
    document.startViewTransition(() => this.draw());
  }

  draw() {
    const { task, job } = this.bench;
    document.body.dataset.side = task ? "volunteer" : "organization";
    $("#bench").hidden = Boolean(task);
    $("#volunteer").hidden = !task;
    $("#undo").hidden = Boolean(task) || !this.bench.previous;
    this.drawJobList(Boolean(task));
    if (task) {
      this.drawVolunteer();
      return;
    }
    if (!job.pieces.some((piece) => piece.id === this.opened)) this.opened = null;
    $("#quilt").dataset.open = String(Boolean(this.opened));
    this.drawJob(job);
    $("#patches").replaceChildren(...job.pieces.map((piece, index) => this.patch(job, piece, index)));
    this.drawSheet(job);
    this.drawWords(job);
  }

  drawJobList(hidden) {
    const jobs = Object.values(this.bench.jobs);
    $(".jobs").hidden = hidden;
    $("#job-list").replaceChildren(...jobs.map((job) => el("option", { value: job.id, selected: job.id === this.bench.current }, `${job.title}${job.sample ? " (sample)" : ""}`)));
  }

  drawJob(job) {
    const count = (state) => job.pieces.filter((piece) => piece.state === state).length;
    const minutes = job.pieces.reduce((sum, piece) => sum + piece.minutes, 0);
    $("#job-title").textContent = job.title;
    const progress = job.opened
      ? `${count("sewn")} of ${plural(job.pieces.length, "piece")} sewn in. ${count("back") ? `${count("back")} came back and ${count("back") === 1 ? "waits" : "wait"} for you.` : ""} ${count("open") ? `${count("open")} still out.` : ""}`
      : `${plural(job.pieces.length, "piece")}, about ${minutes} minutes of work in all. Open a piece to change it, or hand them all out.`;
    $("#job-line").textContent = `${job.sample ? "A made-up sample. " : ""}${progress}`;
    const actions = [];
    const next = job.pieces.find((piece) => piece.state === "back");
    if (next) actions.push(el("button", { type: "button", class: "patch-button", onclick: () => this.toggle(next.id) }, `Read “${next.title}”`));
    if (!job.opened) actions.push(el("button", { type: "button", class: "patch-button", onclick: () => this.confirmOpen() }, `Hand out ${plural(job.pieces.length, "piece")}`));
    if (job.opened && count("sewn") === job.pieces.length) actions.push(el("button", { type: "button", class: "patch-button", onclick: () => this.showJoined() }, "Get the finished work"));
    if (count("open")) actions.push(el("button", { type: "button", class: "plain", onclick: () => this.showBoard() }, "Put the open pieces on your website"));
    $("#job-actions").replaceChildren(...actions);
  }

  patch(job, piece, index) {
    const notes = piece.state === "back" ? reviewPiece(job, piece).length + piece.notes.length : 0;
    const chalk = piece.state === "draft" || piece.state === "open";
    return el("li", { class: "patch", "data-state": piece.state, style: { "--minutes": piece.minutes, "--cloth": patchImage(index, chalk), "--turn": `${[-1.1, 0.8, -0.6, 1.2][index % 4]}deg`, "view-transition-name": `patch-${piece.id}` } },
      el("button", { type: "button", "aria-expanded": String(this.opened === piece.id), "aria-controls": "sheet", onclick: () => this.toggle(piece.id) },
        el("span", { class: "cloth", "aria-hidden": "true" }),
        el("span", { class: "label" },
          el("b", {}, piece.title),
          el("span", {}, `${plural(piece.minutes, "minute")}. ${STATES[piece.state]}${notes ? `, ${plural(notes, "note")}` : ""}`))));
  }

  toggle(id) {
    this.opened = this.opened === id ? null : id;
    this.redraw();
    if (this.opened) this.focusSheet();
  }

  focusSheet() {
    requestAnimationFrame(() => $("#sheet").focus({ preventScroll: false }));
  }

  close() {
    const { opened } = this;
    this.opened = null;
    this.redraw();
    const index = this.bench.job.pieces.findIndex((piece) => piece.id === opened);
    requestAnimationFrame(() => $("#patches").children[index]?.querySelector("button").focus());
  }

  drawSheet(job) {
    const sheet = $("#sheet");
    const piece = job.pieces.find((item) => item.id === this.opened);
    sheet.hidden = !piece;
    if (!piece) {
      sheet.replaceChildren();
      return;
    }
    sheet.replaceChildren(
      el("div", { class: "sheet-head" },
        el("div", {}, el("h2", { id: "sheet-title" }, piece.title), el("p", {}, `${plural(piece.minutes, "minute")}. ${STATES[piece.state]}${piece.by ? `, by ${piece.by}` : ""}.`)),
        el("button", { type: "button", class: "plain", onclick: () => this.close() }, "Fold it away")),
      ...(piece.state === "draft" ? this.draftSheet(job, piece) : []),
      ...(piece.state === "open" ? this.openSheet(job, piece) : []),
      ...(piece.state === "back" ? this.backSheet(job, piece) : []),
      ...(piece.state === "sewn" ? [this.rows(job, piece, [])] : []),
    );
  }

  draftSheet(job, piece) {
    const save = () => this.report(this.bench.layOut({
      pieces: job.pieces.map((item) => (item.id === piece.id ? { ...item, title: title.value, note: note.value } : item)),
      heldBack: job.heldBack,
    }));
    const title = el("input", { value: piece.title, maxLength: 80, onchange: save });
    const note = el("textarea", { value: piece.note, maxLength: 300, rows: 2, onchange: save });
    return [
      el("div", { class: "pair" }, el("label", {}, "Name of this piece ", title), el("label", {}, "A note for the volunteer ", note)),
      el("ul", { class: "rows" }, this.blocksOf(job, piece).map((block) => {
        const contacts = findContacts(block.text);
        return el("li", {},
          el("p", { class: "source" }, block.text),
          el("div", {},
            contacts.length && job.kind === "translate" ? el("p", { class: "note" }, `This part has contact details: ${contacts.join(", ")}. Check that they are public before you hand it out.`) : null,
            el("label", {}, "Move this part to ", this.mover(job, piece, block))));
      })),
    ];
  }

  /** A list of places a block can go: another piece, a new one, or back to the organization. */
  mover(job, piece, block) {
    const options = [
      ...job.pieces.map((item) => el("option", { value: item.id, selected: item.id === piece.id }, item.title)),
      el("option", { value: "new" }, "A new piece"),
      el("option", { value: "hold" }, "Hold back, I’ll do it myself"),
    ];
    return el("select", {
      onchange: (event) => {
        const to = event.target.value;
        const pieces = job.pieces.map((item) => ({ ...item, blocks: item.blocks.filter((id) => id !== block.id) }));
        const target = pieces.find((item) => item.id === to);
        if (target) target.blocks.push(block.id);
        if (to === "new") pieces.push({ title: block.text.slice(0, 40), blocks: [block.id], note: "" });
        const heldBack = to === "hold" ? [...job.heldBack, { block: block.id, reason: "Held back by hand" }] : job.heldBack;
        const result = this.bench.layOut({ pieces: pieces.filter((item) => item.blocks.length), heldBack });
        this.report(result);
        if (!result.ok) event.target.value = piece.id;
      },
    }, options);
  }

  openSheet(job, piece) {
    const field = el("input", { readOnly: true, "aria-label": "Link for the volunteer", onfocus: (event) => event.target.select() });
    const visit = el("a", { class: "plain" }, "See what the volunteer sees");
    this.bench.pieceLink(piece.id).then((link) => {
      field.value = link;
      visit.href = link;
    });
    return [
      el("p", {}, piece.asks?.length ? `You asked for: ${piece.asks[0]}` : "Send this link to one person. The work is inside the link, and what they finish comes back to you as another link. Open that one in this browser."),
      el("div", { class: "actions" }, field, this.copyButton(() => field.value, "Copy the link"), visit),
      this.rows(job, piece, []),
    ];
  }

  backSheet(job, piece) {
    const notes = [...reviewPiece(job, piece), ...piece.notes.map((note) => ({ ...note, message: `From the assistant: ${note.message}` }))];
    const ask = el("input", { maxLength: 400, placeholder: "The last bus is at 8:15, not 8:45." });
    return [
      el("p", {}, notes.length ? `${plural(notes.length, "thing")} to look at, beside the text.` : "Numbers, addresses and agreed words all match. Read it once yourself before you sew it in."),
      this.rows(job, piece, notes),
      el("div", { class: "actions" }, el("button", { type: "button", class: "patch-button", onclick: () => this.confirmSew(piece.id) }, "Sew it in")),
      el("form", { class: "ask", onsubmit: (event) => {
        event.preventDefault();
        const result = this.bench.sendBack(piece.id, ask.value);
        this.report(result);
        if (result.ok) this.say("There is a new link for this piece below. The old one no longer works.");
      } }, el("label", {}, "Or ask for a change ", ask), el("button", { type: "submit", class: "plain" }, "Make a new link")),
    ];
  }

  blocksOf(job, piece) {
    return job.blocks.filter((block) => piece.blocks.includes(block.id));
  }

  /** The original beside what came back, with the notes about each part. */
  rows(job, piece, notes) {
    const answers = new Map((piece.answers ?? []).map((answer) => [answer.block, answer]));
    return el("ul", { class: "rows" }, this.blocksOf(job, piece).map((block) => {
      const answer = answers.get(block.id);
      return el("li", {},
        el("p", { class: "source" }, block.text),
        el("div", {},
          answer?.verdict ? el("p", {}, el("b", {}, VERDICTS[answer.verdict])) : null,
          answer?.text ? el("p", { class: "answer" }, answer.text) : null,
          notes.filter((note) => note.block === block.id).map((note) => el("p", { class: "note" }, note.message))));
    }));
  }

  drawWords(job) {
    const section = $("#words");
    section.hidden = job.kind !== "translate" || Boolean(this.opened) || (job.opened && !job.words.length);
    if (section.hidden) return;
    const body = job.opened
      ? el("dl", {}, job.words.map((entry) => el("div", {}, el("dt", {}, entry.term), el("dd", {}, entry.use))))
      : this.wordEditor(job);
    section.replaceChildren(el("h2", { id: "words-title" }, "Words everyone uses"), el("p", {}, `So that ${plural(job.pieces.length, "person", "people")} can sound like one. Each volunteer sees the words that are in their piece.`), body);
  }

  wordEditor(job) {
    const area = el("textarea", { rows: Math.max(3, job.words.length + 1), value: job.words.map((entry) => `${entry.term} = ${entry.use}`).join("\n"), placeholder: "supper = cena" });
    return el("form", { onsubmit: (event) => {
      event.preventDefault();
      const words = area.value.split("\n").filter((line) => line.trim()).map((line) => {
        const [term, ...use] = line.split("=");
        return { term, use: use.join("=") };
      });
      const result = this.bench.setWords(words);
      this.report(result);
      if (result.ok) this.say("The word list is saved.");
    } }, el("label", {}, "One on each line: the original word, an equals sign, then the word to use ", area), el("button", { type: "submit", class: "plain" }, "Save the word list"));
  }

  // The volunteer's side

  drawVolunteer() {
    const { task } = this.bench;
    const { job, piece, blocks, words } = task;
    const how = job.kind === "translate"
      ? `Write each part in ${job.language}. Your work is saved in this browser as you go.`
      : "Phone each entry, ask if the details are still right and mark what you hear. Your work is saved in this browser as you go.";
    const name = el("input", { value: task.by, maxLength: 80, autocomplete: "name", oninput: (event) => this.bench.signTask(event.target.value) });
    this.taskRows = new Map();
    $("#volunteer").replaceChildren(
      el("section", { class: "task-head", style: { "--cloth": patchImage(Number(piece.id.slice(1)) - 1, false) } },
        el("div", {},
          el("h1", {}, piece.title),
          el("p", {}, `About ${plural(piece.minutes, "minute")} for ${job.org || "the person who sent you this"}. It is one piece of “${job.title}”.`),
          el("p", {}, how))),
      el("section", { class: "sheet" },
        piece.asks?.length ? el("p", { class: "note" }, `Still to do: ${piece.asks[0]}`) : null,
        piece.note ? el("p", { class: "from-org" }, piece.note) : null,
        words.length ? el("div", { class: "words" }, el("h2", {}, "Words everyone uses"), el("dl", {}, words.map((entry) => el("div", {}, el("dt", {}, entry.term), el("dd", {}, entry.use))))) : null,
        el("ul", { class: "rows" }, blocks.map((block) => this.taskRow(job, block))),
        el("form", { class: "finish", onsubmit: (event) => {
          event.preventDefault();
          this.finishTask();
        } },
        el("label", {}, "Your name, if you’d like to be thanked ", name),
        el("button", { type: "submit", class: "patch-button" }, "Finish this piece"),
        el("p", { class: "error", id: "task-error", role: "alert", hidden: true })),
        el("div", { id: "task-done", tabIndex: -1 })),
      ...(job.sample ? [el("button", { type: "button", class: "plain", onclick: () => this.leaveTask() }, "Go to the organization’s side")] : []),
    );
    this.drawTaskNotes(false);
  }

  taskRow(job, block) {
    const answer = this.bench.task.answers.find((item) => item.block === block.id);
    const notes = el("div", { class: "notes" });
    this.taskRows.set(block.id, notes);
    const write = (change) => {
      this.bench.writeAnswer(block.id, change);
      this.drawTaskNotes(false);
    };
    const text = el("textarea", {
      value: answer?.text ?? "",
      rows: block.heading ? 1 : 3,
      "aria-label": job.kind === "translate" ? `In ${job.language}: ${block.text.slice(0, 60)}` : `What changed at ${block.text.slice(0, 60)}`,
      placeholder: job.kind === "translate" ? `In ${job.language}` : "What changed, if anything",
      oninput: (event) => write({ text: event.target.value }),
    });
    const verdicts = job.kind === "check"
      ? el("fieldset", { class: "verdicts" }, el("legend", { class: "hidden" }, "What did you find?"), Object.entries(VERDICTS).map(([value, label]) => el("label", {}, el("input", { type: "radio", name: `verdict-${block.id}`, value, checked: answer?.verdict === value, onchange: () => write({ verdict: value }) }), ` ${label}`)))
      : null;
    return el("li", {}, el("p", { class: "source" }, block.text), el("div", {}, verdicts, text, notes));
  }

  /** Show what the checks notice. Empty parts are only named once the volunteer tries to finish. */
  drawTaskNotes(finishing) {
    const notes = this.bench.taskNotes();
    const started = new Set(this.bench.task.answers.filter((answer) => answer.text || answer.verdict).map((answer) => answer.block));
    for (const [block, node] of this.taskRows) {
      const messages = notes.filter((note) => note.block === block && (finishing || started.has(block)));
      node.replaceChildren(...messages.map((note) => el("p", { class: "note" }, note.message)));
    }
    return notes;
  }

  async finishTask() {
    this.drawTaskNotes(true);
    const { task } = this.bench;
    const answered = new Set(task.answers.filter((answer) => (task.job.kind === "check" ? answer.verdict : answer.text.trim())).map((answer) => answer.block));
    const gaps = task.blocks.filter((block) => !answered.has(block.id)).length;
    const error = $("#task-error");
    error.hidden = !gaps;
    if (gaps) {
      error.textContent = `${plural(gaps, "part")} still empty. The rest is saved.`;
      return;
    }
    const link = await this.bench.finishLink();
    const field = el("input", { readOnly: true, value: link, "aria-label": "Link with your finished work", onfocus: (event) => event.target.select() });
    $("#task-done").replaceChildren(
      el("h2", {}, "Thank you. One last step."),
      el("p", {}, `Your finished work is inside this link. ${task.job.replyTo ? `Send it to ${task.job.replyTo}.` : "Send it to the person who gave you this piece."}`),
      el("div", { class: "actions" }, field, this.copyButton(() => link, "Copy the link"), task.job.sample ? el("a", { class: "plain", href: link }, "Bring it to the organization’s side") : null));
    $("#task-done").focus();
  }

  leaveTask() {
    history.replaceState(null, "", location.pathname + location.search);
    this.bench.leaveTask();
  }

  // Dialogs

  wireDialogs() {
    for (const button of document.querySelectorAll("[data-open]")) {
      button.addEventListener("click", () => document.getElementById(button.dataset.open).showModal());
    }
    for (const button of document.querySelectorAll("[data-close]")) {
      button.addEventListener("click", () => button.closest("dialog").close());
    }
  }

  wireForm() {
    const form = $("#job-form");
    const { elements } = form;
    const showKind = () => {
      const kind = KINDS[elements.kind.value];
      const translate = elements.kind.value === "translate";
      form.querySelector("[data-for=translate]").hidden = !translate;
      $("#text-label").firstChild.data = translate ? "The document’s text " : "The list, one entry on each line ";
      $("#rate-unit").textContent = kind.unit;
      elements.rate.value = kind.rate;
      elements.rate.min = kind.minRate;
      elements.rate.max = kind.maxRate;
    };
    for (const radio of elements.kind) radio.addEventListener("change", showKind);
    showKind();
    $("#use-sample").addEventListener("click", () => {
      elements.kind.value = "translate";
      showKind();
      for (const [name, value] of Object.entries(FRESH_GUIDE)) if (name !== "kind") elements[name].value = value;
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      this.opened = null;
      const result = this.bench.startJob(Object.fromEntries(new FormData(form)));
      const error = $("#form-error");
      error.hidden = result.ok;
      if (!result.ok) {
        error.textContent = result.reason;
        elements[result.field]?.focus?.();
        return;
      }
      form.reset();
      showKind();
      $("#new-job").close();
      this.say("Your job is cut. Ask the Bee to group the pieces better and suggest a word list, or change them by hand.");
    });
  }

  /** Ask before something that can't be undone. The assistant's tools get the same question. */
  ask({ title, sentence, details = {}, confirm, decline }) {
    return new Promise((resolve) => {
      const heading = el("h2", { id: "ask-title", tabIndex: -1, autofocus: true }, title);
      const dialog = el("dialog", { class: "ask-dialog", "aria-labelledby": "ask-title", onclose: () => {
        dialog.remove();
        resolve(dialog.returnValue === "confirm");
      } },
      heading,
      el("p", {}, sentence),
      el("dl", {}, Object.entries(details).map(([term, value]) => el("div", {}, el("dt", {}, term), el("dd", {}, value)))),
      el("div", { class: "actions" },
        el("button", { type: "button", class: "patch-button", onclick: () => dialog.close("confirm") }, confirm),
        el("button", { type: "button", class: "plain", onclick: () => dialog.close("decline") }, decline)));
      document.body.append(dialog);
      dialog.showModal();
    });
  }

  askOpen() {
    const { job } = this.bench;
    return this.ask({
      title: `Hand out ${plural(job.pieces.length, "piece")}?`,
      sentence: "This makes a link for each piece. Nothing is sent until you share a link, but the cut and the word list are fixed from here.",
      details: {
        Job: job.title,
        Pieces: job.pieces.map((piece) => `${piece.title} (${piece.minutes} min)`).join(", "),
        ...(job.heldBack.length && { "Held back for you": plural(job.heldBack.length, "part") }),
      },
      confirm: "Hand them out",
      decline: "Keep changing them",
    });
  }

  askSew(check) {
    const { piece, notes } = check;
    const open = notes.length + piece.notes.length;
    return this.ask({
      title: `Sew in “${piece.title}”?`,
      sentence: "You are saying you have read it. It becomes part of the finished work.",
      details: { "Done by": piece.by || "Someone who left no name", "Notes still showing": open ? [...notes, ...piece.notes].map((note) => note.message).join(" ") : "None" },
      confirm: "Sew it in",
      decline: "Not yet",
    });
  }

  async confirmOpen() {
    const check = this.bench.checkOpen();
    if (!check.ok) this.report(check);
    else if (await this.askOpen()) this.report(this.bench.openPieces());
  }

  async confirmSew(pieceId) {
    const check = this.bench.checkSew(pieceId);
    if (!check.ok) {
      this.report(check);
      return;
    }
    if (!(await this.askSew(check))) return;
    const result = this.bench.sew(pieceId);
    this.report(result);
    if (result.ok) this.say(`“${check.piece.title}” is sewn in.`);
  }

  showJoined() {
    const { job } = this.bench;
    const result = join(job);
    if (!result.ok) {
      this.report(result);
      return;
    }
    const thanks = result.people.length ? `Done by ${new Intl.ListFormat("en").format(result.people)}.` : "";
    this.showText(job.title, `Every piece is sewn in. ${thanks}`, result.text, `${job.title}.txt`, "text/plain");
  }

  async showBoard() {
    const board = await this.bench.board();
    this.showText("Put the open pieces on your website", "Save this file as open-pieces.json beside your page. Visitors can pick a piece there, and with the board kit, assistants on other sites can find one for them too.", JSON.stringify(board, null, 2), "open-pieces.json", "application/json");
  }

  showText(title, sentence, text, name, type) {
    const dialog = el("dialog", { "aria-labelledby": "text-title", onclose: () => dialog.remove() },
      el("h2", { id: "text-title" }, title),
      el("p", {}, sentence),
      el("textarea", { readOnly: true, rows: 14, value: text, "aria-label": title }),
      el("div", { class: "actions" },
        this.copyButton(() => text, "Copy it"),
        el("a", { class: "plain", href: URL.createObjectURL(new Blob([text], { type })), download: name }, "Save as a file"),
        el("button", { type: "button", class: "plain", onclick: () => dialog.close() }, "Close")));
    document.body.append(dialog);
    dialog.showModal();
  }

  copyButton(read, label) {
    const button = el("button", { type: "button", class: "patch-button", onclick: async () => {
      try {
        await navigator.clipboard.writeText(read());
        button.textContent = "Copied";
      } catch {
        button.textContent = "Select the text and copy it";
      }
      setTimeout(() => {
        button.textContent = label;
      }, 2500);
    } }, label);
    return button;
  }

  report(result) {
    this.say(result.ok ? "" : result.reason);
  }
}

/** The page object that site-actions.js and site.js share. */
export const App = { page: new Page() };
await App.page.start();
