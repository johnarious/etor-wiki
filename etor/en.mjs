// Etor: the English version of the wiki.
//
// The Greek pages in content/ are the source. content-en/ holds their translations, with the
// same folders and file names. The English site is built from the two together, so every Greek
// page also exists in English: a page without a translation shows the Greek text and a note.
//
//   node etor/en.mjs build    build the English site into public/en (after the Greek build)
//   node etor/en.mjs status   list pages without a translation, or changed since it was made
//   node etor/en.mjs mark     record that every translation matches its Greek page as it is now
//   node etor/en.mjs mark "Χαρακτήρες/…/Zodos.md" …   the same, for these pages only
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { createHash } from "node:crypto"
import { execFileSync, spawnSync } from "node:child_process"

const ROOT = path.resolve(import.meta.dirname, "..")
const EL = path.join(ROOT, "content")
const EN = path.join(ROOT, "content-en")
const MARKS = path.join(EN, "sources.json")

const NOTE_MISSING = "> [!info] Not translated yet\n> This page is only available in Greek for now."
const NOTE_OLDER = "> [!info] The Greek page is newer\n> It has changed since this translation was made."

const read = (f) => fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n")
const pages = (dir) =>
  fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith(".md"))
    .map((e) => path.relative(dir, path.join(e.parentPath, e.name)).split(path.sep).join("/"))
    .sort()

// Numbers that change after a session are written once, in Greek, and copied into the English
// page: a character's Plot Points badge, the second column of the party tables, the Qty column
// of the shops (matched by the item's name) and the date of the last update.
const BADGE = /(etor-pp-badge"[^>]*>[^<]*<b>)([^<]*)(<\/b>)/
const ROW = /^(\| *(?:\[\[)?([^|\]\\]+?)(?:\\\|[^\]]*)?(?:\]\])? *\| *)(\d+)( *\|)/gm

const QTY = /^(\| *([^|]+?) *\|[^|\n]*\|[^|\n]*\| *\*\*)(\d+)(\*\* *\|)/gm
const UPDATED = /^\*Τελευταία ενημέρωση: (\d+) (\S+) (\d+)\.\*$/m
const MONTHS = {
  Ιανουαρίου: "January", Φεβρουαρίου: "February", Μαρτίου: "March", Απριλίου: "April",
  Μαΐου: "May", Ιουνίου: "June", Ιουλίου: "July", Αυγούστου: "August",
  Σεπτεμβρίου: "September", Οκτωβρίου: "October", Νοεμβρίου: "November", Δεκεμβρίου: "December",
}

function syncNumbers(el, en) {
  const badge = el.match(BADGE)
  if (badge) en = en.replace(BADGE, (_m, a, _n, c) => a + badge[2] + c)
  for (const column of [ROW, QTY]) {
    const numbers = new Map([...el.matchAll(column)].map((m) => [m[2], m[3]]))
    en = en.replace(column, (m, a, name, _n, c) => (numbers.has(name) ? a + numbers.get(name) + c : m))
  }
  const date = el.match(UPDATED)
  if (date && MONTHS[date[2]])
    en = en.replace(/^\*Last updated: .*\*$/m, `*Last updated: ${date[1]} ${MONTHS[date[2]]} ${date[3]}.*`)
  return en
}

// A page's text without these numbers, so that updating them does not make it look changed.
const hash = (text) =>
  createHash("sha256")
    .update(text.replace(BADGE, "$1$3").replace(ROW, "$1$4").replace(QTY, "$1$4").replace(UPDATED, "").trim())
    .digest("hex")
    .slice(0, 16)

const marks = () => (fs.existsSync(MARKS) ? JSON.parse(read(MARKS)) : {})

function report() {
  const el = pages(EL)
  const en = new Set(pages(EN))
  const seen = marks()
  return {
    missing: el.filter((p) => !en.has(p)),
    older: el.filter((p) => en.has(p) && seen[p] !== hash(read(path.join(EL, p)))),
    orphan: [...en].filter((p) => !el.includes(p)),
    total: el.length,
  }
}

// The date shown on a page is the date of the Greek page's last commit.
function commitDates() {
  const dates = new Map()
  const git = (...args) =>
    execFileSync("git", ["-c", "core.quotePath=false", "-C", ROOT, ...args], {
      encoding: "utf8",
      maxBuffer: 1 << 28,
    })
  let date = ""
  for (const line of git("log", "--format=@%cI", "--name-only", "--", "content").split("\n")) {
    if (line.startsWith("@")) date = line.slice(1)
    else if (line && !dates.has(line)) dates.set(line, date)
  }
  return dates
}

const FRONT = /^---\n([\s\S]*?)\n---\n?/
function compose(text, { note, modified }) {
  const m = text.match(FRONT)
  let front = m ? m[1] : ""
  const body = m ? text.slice(m[0].length) : text
  if (modified && !/^modified:/m.test(front)) front += `\nmodified: ${modified}`
  return `---\n${front.trim()}\n---\n${note ? `\n${note}\n` : ""}\n${body.replace(/^\n+/, "")}`
}

function build() {
  const work = path.join(os.tmpdir(), "etor-wiki-en")
  fs.rmSync(work, { recursive: true, force: true })
  fs.cpSync(EL, work, { recursive: true, filter: (f) => !f.endsWith(".md") })
  const { missing, older, orphan, total } = report()
  const isOlder = new Set(older)
  const isMissing = new Set(missing)
  const dates = commitDates()
  for (const p of pages(EL)) {
    const el = read(path.join(EL, p))
    const modified = dates.get("content/" + p)
    const out = isMissing.has(p)
      ? compose(el, { note: NOTE_MISSING, modified })
      : compose(syncNumbers(el, read(path.join(EN, p))), {
          note: isOlder.has(p) && NOTE_OLDER,
          modified,
        })
    const file = path.join(work, p)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, out)
  }
  console.log(`English: ${total - missing.length} of ${total} pages translated, ${older.length} older than the Greek page`)
  for (const p of orphan) console.warn(`Skipped, no Greek page with this name: content-en/${p}`)
  const args = ["quartz/bootstrap-cli.mjs", "build", "-C", "quartz.config.en.yaml", "-d", work, "-o", "public/en"]
  process.exitCode = spawnSync(process.execPath, args, { cwd: ROOT, stdio: "inherit" }).status ?? 1
}

const [command, ...only] = process.argv.slice(2)
if (command === "build") build()
else if (command === "status") {
  const { missing, older, orphan, total } = report()
  console.log(`${total} Greek pages: ${missing.length} without a translation, ${older.length} changed since`)
  for (const [label, list] of [["missing", missing], ["changed", older], ["no Greek page", orphan]])
    for (const p of list) console.log(`  ${label}: ${p}`)
} else if (command === "mark") {
  const seen = marks()
  const next = {}
  const en = new Set(pages(EN))
  for (const p of pages(EL)) {
    if (!en.has(p)) continue
    next[p] = !only.length || only.includes(p) ? hash(read(path.join(EL, p))) : seen[p]
  }
  fs.writeFileSync(MARKS, JSON.stringify(next, null, 1) + "\n")
  console.log(`Marked ${only.length || Object.keys(next).length} pages`)
} else {
  console.error("Use: node etor/en.mjs build | status | mark [page …]")
  process.exitCode = 1
}
