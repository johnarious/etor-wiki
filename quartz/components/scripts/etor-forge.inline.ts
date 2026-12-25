// Etor: Character Forge. A page with <div class="etor-forge"></div> gets a generator of
// character ideas from the world: origin, name, looks, personality, past, secret, hooks,
// a backstory for the class and questions from the questionnaire.
// Most answers join two or three short texts (a mark and its place, a job, why and how it ended),
// so the same idea hardly ever comes twice.
// The tables live in quartz/static/etor-forge.json (served at <base>/static/etor-forge.json),
// so only the Forge page downloads them, and in English in etor-forge.en.json. They are made by
// _Corvin/wiki-tools/forge/build.js, outside this repository.
// Everything runs in the player's browser.

import { button, copyButton, el, mount, say, select, tabbed } from "./etor-ui"

type Gender = "m" | "f"
type Race = {
  names: { m: string[]; f: string[]; family?: string[] }
  style: string // of nameStyles
  surnames?: string // of surnames
  skin: string[]
  height: [number, number]
  weight: [number, number]
  note?: string
  group: string
  lore?: string
  arrival?: string // only races from other worlds: how they reached Etor
}
// Races come in groups. odds: how often one comes up at random; explain: the text of the group
// also goes on the character (where the Awakened and the elemental races come from); home: the
// only world they come from at random, unless an origin names the race.
type RaceGroup = { id: string; name: string; text: string; odds: number; explain?: boolean; home?: string }
type Origin = { id: string; name: string; world: string; text: string; races: string[]; hooks: string[]; keepsakes?: string[]; strict?: boolean }
type ClassInfo = {
  seeds: string[] // whole backstories; starts + turns + aims make the rest
  starts: string[]
  mentors: string[]
  combat: string[] // whole answers; styles + weaknesses make the rest
  styles: string[]
  subclasses: string[]
  famous: string[]
}
type Question = { cat: string; q: string; hint?: string }
type Job = { job: string; why: string[]; background: string } // without its own reasons: whys
// New names: a + m or a + f, one of the words (with a number for the warforged), or x and y.
type NameStyle = { a?: string[]; m?: string[]; f?: string[]; words?: string[]; number?: boolean; pairs?: boolean; x?: string[]; y?: string[] }
type ForgeData = {
  oldWorld: Record<string, number[]> // positions of the texts that only fit someone from Zyrraketh
  raceGroups: RaceGroup[]
  races: Record<string, Race>
  nameStyles: Record<string, NameStyle>
  surnames: Record<string, [string[], string[]]>
  origins: Origin[]
  leads: Record<string, string[]> // personal hooks for anyone from that world
  classes: Record<string, ClassInfo>
  genders: Record<Gender, string>
  alignments: string[]
  meaning: Record<string, string[]> // what the alignment looks like
  jobs: Job[]
  questions: Question[]
} & Record<TextList, string[]>
type TextList =
  | "nicknames" | "features" | "marks" | "places" | "builds" | "clothes"
  | "traits" | "flaws" | "habits" | "faith" | "goals" | "fears" | "orientation" | "voices" | "speech"
  | "turns" | "aims" | "whys" | "ends" | "mentors" | "manners" | "bonds" | "states" | "secrets" | "secretIdeas" | "knowers"
  | "weaknesses" | "skills" | "carry" | "objects" | "stories" | "hooks" | "tellers" | "links" | "gossip"

type Char = {
  race: string
  gender: Gender
  cls: string
  origin: Origin
  values: Record<string, string>
}

const rnd = (n: number) => Math.floor(Math.random() * n)
const pick = <T,>(a: T[]): T => a[rnd(a.length)]
const between = (lo: number, hi: number) => lo + rnd(hi - lo + 1)
function pickSome<T>(a: T[], n: number): T[] {
  const copy = a.slice()
  const out: T[] = []
  while (copy.length && out.length < n) out.push(copy.splice(rnd(copy.length), 1)[0])
  return out
}

// Texts carry {masculine|feminine} word pairs; pick the one that fits the character.
const gx = (text: string, g: Gender) => text.replace(/\{([^{}|]+)\|([^{}|]+)\}/g, (_m, a: string, b: string) => (g === "f" ? b : a))

const chance = (p: number) => Math.random() < p
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
const quoted = (s: string) => say("«", "“") + s + say("»", "”")

// The fields of a character, in display order. Each can be rolled again on its own; the facts of
// the race and the origin (fixed) cannot.
type Field = { key: string; label: string; fixed?: boolean }
const SECTIONS: { title: string; fields: Field[] }[] = [
  {
    title: say("Ποιος είναι", "Who they are"),
    fields: [
      { key: "nickname", label: say("Παρατσούκλι", "Nickname") },
      { key: "origin", label: say("Καταγωγή", "Origin"), fixed: true },
      { key: "lore", label: say("Το race στον κόσμο", "The race in the world"), fixed: true },
      { key: "arrival", label: say("Πώς έφτασαν στην Etor", "How they reached Etor"), fixed: true },
      { key: "looks", label: say("Εμφάνιση", "Looks") },
      { key: "clothes", label: say("Ρούχα", "Clothes") },
    ],
  },
  {
    title: say("Χαρακτήρας", "Character"),
    fields: [
      { key: "personality", label: say("Προσωπικότητα", "Personality") },
      { key: "habit", label: say("Συνήθεια", "Habit") },
      { key: "speech", label: say("Πώς μιλάει", "Way of speaking") },
      { key: "alignment", label: "Alignment" },
      { key: "goal", label: say("Τι θέλει", "What they want") },
      { key: "fear", label: say("Τι φοβάται", "What they fear") },
      { key: "faith", label: say("Πίστη", "Faith") },
      { key: "heart", label: say("Στον έρωτα", "In love") },
    ],
  },
  {
    title: say("Το παρελθόν", "The past"),
    fields: [
      { key: "seed", label: say("Ιδέα για backstory", "Backstory idea") },
      { key: "job", label: say("Δουλειά πριν την περιπέτεια", "Work before adventuring") },
      { key: "mentor", label: say("Ποιος σε εκπαίδευσε", "Who trained you") },
      { key: "bond", label: say("Ένας άνθρωπος που μετράει", "Someone who matters") },
      { key: "secret", label: say("Ένα μυστικό", "A secret") },
    ],
  },
  {
    title: say("Στην περιπέτεια", "On the adventure"),
    fields: [
      { key: "subclass", label: say("Ιδέα για subclass", "Subclass idea") },
      { key: "combat", label: say("Στη μάχη", "In battle") },
      { key: "skills", label: say("Ικανότητες", "Skills") },
      { key: "carry", label: say("Τι κουβαλάει", "What they carry") },
      { key: "lead", label: say("Προσωπικό νήμα", "A personal thread") },
      { key: "hook", label: say("Κάτι που άκουσες", "Something you heard") },
      { key: "link", label: say("Με την ομάδα", "With the party") },
      { key: "gossip", label: say("Τι λένε πίσω από την πλάτη", "What people whisper") },
      { key: "famous", label: say("Θυμίζει λίγο", "A bit like") },
      { key: "questions", label: say("Ερωτήσεις για να το σκεφτείς", "Questions to think about") },
    ],
  },
]
const FIELDS: Field[] = SECTIONS.flatMap((s) => s.fields)

const groupOf = (d: ForgeData, race: string) => d.raceGroups.find((g) => g.id === d.races[race].group)

// What the world says about a race; empty for the well-known ones.
function raceLore(d: ForgeData, race: string): string {
  const group = groupOf(d, race)
  return [d.races[race].lore, group?.explain ? group.text : ""].filter(Boolean).join(" ")
}

// Races from other worlds never come from Zyrraketh, and a strict origin is only for its own races.
function canBeFrom(d: ForgeData, o: Origin, race: string): boolean {
  if (o.strict) return o.races.includes(race)
  return !(d.races[race].arrival && o.world === "Zyrraketh")
}

// The texts of a list that fit where the character comes from.
function fitting<T>(d: ForgeData, c: Char, key: string, list: T[]): T[] {
  const skip = c.origin.world === "Zyrraketh" ? [] : d.oldWorld[key] || []
  return list.filter((_, i) => !skip.includes(i))
}

// Whether a race can come from an origin, when the player leaves it to chance.
function livesIn(d: ForgeData, o: Origin, race: string): boolean {
  if (!canBeFrom(d, o, race)) return false
  const home = groupOf(d, race)?.home
  return o.races.includes(race) || (o.races.includes("*") && (!home || home === o.world))
}

// At random, the rare races come up less often than the well-known ones.
function randomRace(d: ForgeData, among: string[]): string {
  const odds = among.map((race) => groupOf(d, race)?.odds ?? 1)
  let left = Math.random() * odds.reduce((a, b) => a + b, 0)
  for (let i = 0; i < among.length; i++) if ((left -= odds[i]) < 0) return among[i]
  return among[among.length - 1]
}

// Two parts of a name, without the letter they share (Rag + grim, Mir + riel).
const joinName = (a: string, b: string) => a + (a.slice(-1).toLowerCase() === b.charAt(0) ? b.slice(1) : b)

// A name the race's own way: one of the known names now and then, else a new one.
function makeName(d: ForgeData, raceName: string, gender: Gender): string {
  const race = d.races[raceName]
  const style = d.nameStyles[race.style]
  let first: string
  if (chance(0.2)) first = pick(race.names[gender])
  else if (style.pairs) first = `${pick(style.x!)} ${pick(style.y!)}`
  else if (style.words) first = pick(style.words) + (style.number ? `-${between(1, 14)}` : "")
  else first = joinName(pick(style.a!), pick(style[gender]!))
  const known = race.names.family || []
  if (!race.surnames) return known.length ? `${first} ${pick(known)}` : first
  const [x, y] = d.surnames[race.surnames]
  return `${first} ${known.length && chance(0.2) ? pick(known) : joinName(pick(x), pick(y))}`
}

// Another answer for a field; never the one it already has.
function roll(d: ForgeData, c: Char, key: string): string {
  let text = ""
  for (let i = 0; i < 6; i++) {
    text = gx(rollRaw(d, c, key), c.gender)
    if (text !== c.values[key]) break
  }
  return text
}

function rollRaw(d: ForgeData, c: Char, key: string): string {
  const race = d.races[c.race]
  const cls = d.classes[c.cls]
  // One text of a list that fits where the character comes from.
  const one = (list: TextList) => pick(fitting(d, c, list, d[list]))
  switch (key) {
    case "name":
      return makeName(d, c.race, c.gender)
    case "nickname":
      return quoted(one("nicknames"))
    case "origin":
      return `${c.origin.name} (${c.origin.world}). ${c.origin.text}`
    case "lore":
      return raceLore(d, c.race)
    case "arrival":
      return race.arrival || ""
    case "looks": {
      const h = between(race.height[0], race.height[1])
      const w = between(race.weight[0], race.weight[1])
      const size = say(`Ύψος ${h} εκ., βάρος ${w} κιλά`, `Height ${h} cm, weight ${w} kg`)
      const mark = chance(0.5) ? `${one("marks")}, ${one("places")}` : one("features")
      return `${pick(race.skin)}. ${one("builds")}. ${size}. ${mark}.`
    }
    case "clothes":
      return `${one("clothes")}.`
    case "personality": {
      const [a, b] = pickSome(fitting(d, c, "traits", d.traits), 2)
      return `${a}. ${b}. ${say("Αδυναμία", "Weakness")}: ${one("flaws")}.`
    }
    case "habit":
      return `${one("habits")}.`
    case "alignment": {
      const name = pick(d.alignments)
      return `${name}. ${pick(d.meaning[name])}`
    }
    case "goal":
      return `${one("goals")}.`
    case "fear":
      return `${one("fears")}.`
    case "faith":
      return `${one("faith")}.`
    case "heart":
      return one("orientation")
    case "speech":
      return `${one("voices")}. ${quoted(one("speech"))}`
    case "seed":
      // The whole stories of the class now and then, else one in three parts.
      if (chance(0.15)) return pick(fitting(d, c, `seeds.${c.cls}`, cls.seeds))
      return `${pick(fitting(d, c, `starts.${c.cls}`, cls.starts))} ${one("turns")} ${one("aims")}`
    case "job": {
      const j = pick(fitting(d, c, "jobs", d.jobs))
      const why = j.why.length ? pick(fitting(d, c, `jobs.${d.jobs.indexOf(j)}.why`, j.why)) : one("whys")
      return `${j.job}. ${say("Γιατί", "Why")}: ${lowerFirst(why)} ${one("ends")}\n${say("Ταιριάζει το background", "Background that fits")}: ${j.background}`
    }
    case "mentor":
      if (chance(0.15)) return `${pick(fitting(d, c, `mentors.${c.cls}`, cls.mentors)).replace(/\.$/, "")}.`
      return `${one("mentors")}. ${one("manners")}`
    case "bond":
      return `${one("bonds")}. ${one("states")}`
    case "secret":
      return chance(0.25) ? one("secrets") : `${one("secretIdeas")} ${one("knowers")}`
    case "subclass":
      return pick(cls.subclasses)
    case "combat":
      if (chance(0.15)) return pick(cls.combat)
      return `${pick(cls.styles)}. ${say("Αδυναμία", "Weakness")}: ${one("weaknesses")}.`
    case "skills":
      return pickSome(fitting(d, c, "skills", d.skills), 3).join(" · ")
    case "carry": {
      const [a, b] = pickSome(d.objects, 2)
      const [s, t] = pickSome(d.stories, 2)
      const own = c.origin.keepsakes && c.origin.keepsakes.length ? c.origin.keepsakes : d.carry
      return [pick(own), `${a} ${s}`, `${b} ${t}`].join(" · ")
    }
    case "lead":
      return pick(c.origin.hooks.concat(d.leads[c.origin.world] || []))
    case "hook":
      return `${one("tellers")}: ${quoted(one("hooks"))}`
    case "link":
      return one("links")
    case "gossip":
      return `${say("Λένε", "They say")} ${one("gossip")}.`
    case "famous": {
      const other = pick(d.classes[pick(Object.keys(d.classes))].famous).replace(/^(Ο|Η|Το) /, "")
      const first = pick(cls.famous)
      return first.endsWith(other) ? first : `${first}. ${say("Με μια δόση από", "With a touch of")}: ${other}`
    }
    case "questions": {
      const hinted = fitting(d, c, "hints", d.questions)
      return pickSome(fitting(d, c, "questions", d.questions), 3)
        .map((q) => `${q.cat}: ${q.q}${q.hint && hinted.includes(q) ? ` (${q.hint})` : ""}`)
        .join("\n")
    }
  }
  return ""
}

function newChar(d: ForgeData, opts: { race: string; cls: string; origin: string; gender: string }): Char {
  const chosen = d.origins.find((o) => o.id === opts.origin)
  const locals = Object.keys(d.races).filter((name) => !chosen || livesIn(d, chosen, name))
  const race = opts.race || randomRace(d, locals)
  const cls = opts.cls || pick(Object.keys(d.classes))
  const gender: Gender = opts.gender === "m" || opts.gender === "f" ? opts.gender : pick(["m", "f"] as Gender[])
  let origin = chosen
  if (!origin) {
    const fits = d.origins.filter((o) => livesIn(d, o, race))
    // A less common race comes from its own homeland half of the time.
    const homes = d.races[race].group === "common" ? [] : fits.filter((o) => o.races.includes(race))
    origin = homes.length && Math.random() < 0.5 ? pick(homes) : pick(fits.length ? fits : d.origins)
  }
  const c: Char = { race, gender, cls, origin, values: {} }
  for (const key of ["name", ...FIELDS.map((f) => f.key)]) c.values[key] = roll(d, c, key)
  return c
}

function charText(d: ForgeData, c: Char): string {
  const lines = [`${c.values.name}: ${c.race} ${c.cls}, ${d.genders[c.gender]}`]
  for (const s of SECTIONS) {
    lines.push("", s.title.toUpperCase().normalize("NFD").replace(/\u0301/g, "").normalize("NFC"))
    for (const f of s.fields) if (c.values[f.key]) lines.push(`${f.label}: ${c.values[f.key]}`)
  }
  return lines.join("\n")
}

// The races, in the groups of the data.
function raceSelect(d: ForgeData, start = ""): HTMLLabelElement {
  const wrap = select("Race", "race", start ? [] : [["", say("Τυχαία", "Random")]])
  const s = wrap.querySelector("select")!
  for (const g of d.raceGroups) {
    const group = el("optgroup")
    group.label = g.name
    for (const [name, r] of Object.entries(d.races)) if (r.group === g.id) group.append(el("option", undefined, name))
    s.append(group)
  }
  s.value = start
  return wrap
}

function renderResult(box: HTMLElement, d: ForgeData, c: Char) {
  box.replaceChildren()
  const head = el("div", "etor-forge-head")
  head.append(el("div", "etor-forge-name", c.values.name))
  head.append(el("div", "etor-forge-sub", `${c.race} · ${c.cls} · ${d.genders[c.gender]}`))
  box.append(head)

  const again = (what: string, onClick: () => void) => {
    const b = button("↻", "etor-forge-reroll", onClick)
    b.title = say("Άλλη ιδέα", "Another idea")
    b.setAttribute("aria-label", `${b.title}: ${what}`)
    return b
  }
  for (const s of SECTIONS) {
    const shown = new Map<string, HTMLElement>()
    const reroll = (f: Field) => {
      c.values[f.key] = roll(d, c, f.key)
      shown.get(f.key)!.textContent = c.values[f.key]
    }
    const title = el("h3", "etor-forge-section")
    title.append(el("span", undefined, s.title), again(s.title, () => s.fields.filter((f) => !f.fixed).forEach(reroll)))
    const dl = el("dl", "etor-forge-list")
    for (const f of s.fields) {
      if (!c.values[f.key]) continue
      const row = el("div", "etor-forge-row")
      const dt = el("dt")
      dt.append(el("span", undefined, f.label))
      if (!f.fixed) dt.append(again(f.label, () => reroll(f)))
      const dd = el("dd", undefined, c.values[f.key])
      shown.set(f.key, dd)
      row.append(dt, dd)
      dl.append(row)
    }
    box.append(title, dl)
  }

  const bar = el("div", "etor-forge-bar")
  const nameAgain = button(say("↻ Άλλο όνομα", "↻ Another name"), "etor-forge-btn ghost", () => {
    c.values.name = roll(d, c, "name")
    head.querySelector(".etor-forge-name")!.textContent = c.values.name
  })
  bar.append(nameAgain, copyButton(() => charText(d, c)))
  box.append(bar)
}

// Lists that open and close, so that the long ones do not fill the page.
function folds(lists: [string, string[]][]): HTMLElement {
  const wrap = el("div")
  for (const [title, texts] of lists) {
    const fold = el("details", "etor-forge-fold")
    fold.append(el("summary", undefined, `${title} (${texts.length})`))
    // filled when it opens
    fold.addEventListener("toggle", () => {
      if (fold.childElementCount > 1) return
      const ul = el("ul")
      for (const x of texts) ul.append(el("li", undefined, gx(x, "m")))
      fold.append(ul)
    })
    wrap.append(fold)
  }
  return wrap
}

// The Names tab: a dozen new names for a race, and the known ones below.
function renderNames(d: ForgeData): HTMLElement {
  const wrap = el("div")
  const form = el("div", "etor-forge-controls")
  const raceSel = raceSelect(d, Object.keys(d.races)[0])
  const genderSel = select(say("Φύλο", "Gender"), "gender", [["m", d.genders.m], ["f", d.genders.f]])
  const list = el("p", "etor-forge-names")
  const note = el("p", "etor-forge-note")
  const known = el("p")
  const show = () => {
    const race = raceSel.querySelector("select")!.value
    const gender = genderSel.querySelector("select")!.value as Gender
    const r = d.races[race]
    const made = new Set<string>()
    for (let i = 0; i < 60 && made.size < 12; i++) made.add(makeName(d, race, gender))
    list.replaceChildren(...[...made].map((name) => el("span", undefined, name)))
    note.textContent = r.note || ""
    const family = r.names.family && r.names.family.length ? ` · ${say("Επώνυμα / οίκοι", "Surnames / houses")}: ${r.names.family.join(", ")}` : ""
    known.textContent = `${say("Γνωστά ονόματα", "Known names")}: ${r.names[gender].join(", ")}${family}`
  }
  raceSel.addEventListener("change", show)
  genderSel.addEventListener("change", show)
  form.append(raceSel, genderSel, button(say("↻ Άλλα δώδεκα", "↻ Twelve more"), "etor-forge-btn", show))
  wrap.append(form, list, note, known)
  show()
  return wrap
}

function renderLibrary(root: HTMLElement, d: ForgeData) {
  const tabs: [string, () => HTMLElement][] = [
    [
      say("Πατρίδες", "Homelands"),
      () => {
        const wrap = el("div")
        for (const o of d.origins) {
          const card = el("div", "etor-forge-lib-item")
          card.append(el("h4", undefined, `${o.name} · ${o.world}`))
          card.append(el("p", undefined, gx(o.text, "m")))
          if (o.hooks.length) {
            const ul = el("ul")
            for (const h of o.hooks) ul.append(el("li", undefined, gx(h, "m")))
            card.append(ul)
          }
          wrap.append(card)
        }
        return wrap
      },
    ],
    [
      "Races",
      () => {
        const wrap = el("div")
        for (const g of d.raceGroups) {
          const card = el("div", "etor-forge-lib-item")
          card.append(el("h4", undefined, g.name), el("p", undefined, g.text))
          const races = Object.entries(d.races).filter(([, r]) => r.group === g.id)
          const known = races.filter(([, r]) => !r.lore).map(([name]) => name)
          if (known.length) card.append(el("p", undefined, known.join(" · ")))
          const ul = el("ul")
          for (const [name, r] of races) {
            if (!r.lore) continue
            const li = el("li")
            li.append(el("strong", undefined, name + ". "), r.lore)
            if (r.arrival) li.append(el("span", "etor-forge-arrival", r.arrival))
            ul.append(li)
          }
          if (ul.childElementCount) card.append(ul)
          wrap.append(card)
        }
        return wrap
      },
    ],
    [
      say("Χαρακτήρας", "Character"),
      () =>
        folds([
          [say("Χαρακτηριστικά", "Traits"), d.traits],
          [say("Αδυναμίες", "Weaknesses"), d.flaws],
          [say("Συνήθειες", "Habits"), d.habits],
          [say("Τι θέλει", "Goals"), d.goals],
          [say("Τι φοβάται", "Fears"), d.fears],
          [say("Πίστη", "Faith"), d.faith],
          [say("Στον έρωτα", "In love"), d.orientation],
          [say("Φωνή", "Voice"), d.voices],
          [say("Ατάκες", "Lines"), d.speech],
          ...d.alignments.map((a) => [a, d.meaning[a]] as [string, string[]]),
        ]),
    ],
    [
      say("Εμφάνιση", "Looks"),
      () =>
        folds([
          [say("Κάτι που ξεχωρίζει", "Something that stands out"), d.features],
          [say("Σημάδια", "Marks"), d.marks],
          [say("Παράστημα", "Bearing"), d.builds],
          [say("Ρούχα", "Clothes"), d.clothes],
          [say("Παρατσούκλια", "Nicknames"), d.nicknames],
        ]),
    ],
    [
      say("Backstory ανά class", "Backstory by class"),
      () => {
        const wrap = el("div")
        wrap.append(el("p", undefined, say("Μια αρχή από την class σας, μια στιγμή που τα άλλαξε όλα, και τι θέλετε τώρα.", "A beginning from your class, a moment that changed everything, and what you want now.")))
        wrap.append(folds([[say("Η στιγμή που τα άλλαξε όλα", "The moment that changed everything"), d.turns], [say("Τι θέλεις τώρα", "What you want now"), d.aims]]))
        for (const [name, c] of Object.entries(d.classes)) {
          const card = el("div", "etor-forge-lib-item")
          card.append(el("h4", undefined, name))
          card.append(el("p", "etor-forge-note", c.subclasses.join(" · ")))
          card.append(
            folds([
              [say("Αρχές", "Beginnings"), c.starts],
              [say("Ολόκληρες ιδέες", "Whole ideas"), c.seeds],
              [say("Ποιος σε εκπαίδευσε", "Who trained you"), c.mentors],
              [say("Στη μάχη", "In battle"), c.styles.concat(c.combat)],
              [say("Θυμίζει λίγο", "A bit like"), c.famous],
            ]),
          )
          wrap.append(card)
        }
        return wrap
      },
    ],
    [
      say("Παρελθόν", "Past"),
      () =>
        folds([
          [say("Δουλειές", "Jobs"), d.jobs.map((j) => `${j.job} (${j.background})`)],
          [say("Γιατί την έκανες", "Why you did it"), d.whys],
          [say("Πώς τελείωσε", "How it ended"), d.ends],
          [say("Δάσκαλοι", "Teachers"), d.mentors],
          [say("Τι δάσκαλος ήταν", "What kind of teacher"), d.manners],
          [say("Άνθρωποι που μετράνε", "People who matter"), d.bonds],
          [say("Τι τρέχει με αυτούς", "How things stand with them"), d.states],
          [say("Μυστικά", "Secrets"), d.secrets.concat(d.secretIdeas)],
          [say("Ποιος το ξέρει", "Who knows"), d.knowers],
        ]),
    ],
    [
      say("Στην περιπέτεια", "On the adventure"),
      () =>
        folds([
          [say("Hooks που ίσως άκουσες", "Hooks you may have heard"), d.hooks],
          [say("Προσωπικά νήματα, από τη Zyrraketh", "Personal threads, from Zyrraketh"), d.leads.Zyrraketh],
          [say("Προσωπικά νήματα, από την Etor", "Personal threads, from Etor"), d.leads.Etor],
          [say("Με την ομάδα", "With the party"), d.links],
          [say("Τι λένε πίσω από την πλάτη", "What people whisper"), d.gossip],
          [say("Ικανότητες", "Skills"), d.skills],
          [say("Αντικείμενα", "Objects"), d.carry.concat(d.objects)],
          [say("Η ιστορία του αντικειμένου", "The story of the object"), d.stories],
          [say("Αδυναμίες στη μάχη", "Weaknesses in battle"), d.weaknesses],
        ]),
    ],
    [
      say("Ερωτήσεις", "Questions"),
      () => {
        const cats = [...new Set(d.questions.map((q) => q.cat))]
        return folds(cats.map((cat) => [cat, d.questions.filter((q) => q.cat === cat).map((q) => q.q)] as [string, string[]]))
      },
    ],
    [say("Ονόματα", "Names"), () => renderNames(d)],
  ]
  root.append(el("h3", "etor-forge-lib-title", say("Όλες οι ιδέες", "All the ideas")), ...tabbed(tabs))
}

function render(root: HTMLElement, d: ForgeData) {
  const form = el("div", "etor-forge-controls")
  const raceSel = raceSelect(d)
  const clsSel = select("Class", "cls", [["", say("Τυχαία", "Random")], ...Object.keys(d.classes).map((c) => [c, c] as [string, string])])
  const originSel = select(say("Καταγωγή", "Origin"), "origin", [["", say("Τυχαία", "Random")], ...d.origins.map((o) => [o.id, `${o.name} (${o.world})`] as [string, string])])
  const genderSel = select(say("Φύλο", "Gender"), "gender", [["", say("Τυχαίο", "Random")], ["m", d.genders.m], ["f", d.genders.f]])
  const go = el("button", "etor-forge-btn", say("✦ Σφυρηλάτησε", "✦ Forge"))
  go.type = "button"
  form.append(raceSel, clsSel, originSel, genderSel, go)
  const result = el("div", "etor-forge-result")
  const value = (w: HTMLLabelElement) => w.querySelector("select")!.value
  const forge = () => {
    const c = newChar(d, { race: value(raceSel), cls: value(clsSel), origin: value(originSel), gender: value(genderSel) })
    renderResult(result, d, c)
  }
  // The race decides which homelands are open; one that no longer fits goes back to random.
  raceSel.addEventListener("change", () => {
    const origins = originSel.querySelector("select")!
    const race = value(raceSel)
    for (const option of Array.from(origins.options)) {
      const o = d.origins.find((x) => x.id === option.value)
      option.disabled = !!o && !!race && !canBeFrom(d, o, race)
    }
    if (origins.selectedOptions[0]?.disabled) origins.value = ""
  })
  go.addEventListener("click", forge)
  root.append(form, result)
  forge()
  renderLibrary(root, d)
}

const setupForge = () => mount<ForgeData>("etor-forge", "etor-forge", render)
document.addEventListener("nav", setupForge)
setupForge()

// For tsc only: componentResources imports this file as the script text (a string).
// The inline-script loader deletes the two keywords below, leaving a harmless expression.
export default "" as string
