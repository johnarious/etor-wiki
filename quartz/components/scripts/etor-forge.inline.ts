// Etor: Character Forge. A page with <div class="etor-forge"></div> gets a generator of
// character ideas from the world: origin, name, looks, personality, job, secret, hooks,
// a backstory seed for the class and questions from the questionnaire.
// The tables live in quartz/static/etor-forge.json (served at <base>/static/etor-forge.json),
// so only the Forge page downloads them, and in English in etor-forge.en.json.
// Everything runs in the player's browser.

// The English site is built from the same script: pick the text by the page's language.
const say = (el: string, en: string) => (document.documentElement.lang === "en" ? en : el)

type Gender = "m" | "f"
type Race = {
  names: { m: string[]; f: string[]; family?: string[] }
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
type ClassInfo = { seeds: string[]; mentors: string[]; combat: string[]; famous: string[] }
type Question = { cat: string; q: string; hint?: string }
type Job = { job: string; why: string[] }
type ForgeData = {
  oldWorld: Record<string, number[]> // positions of the texts that only fit someone from Zyrraketh
  raceGroups: RaceGroup[]
  races: Record<string, Race>
  origins: Origin[]
  classes: Record<string, ClassInfo>
  genders: Record<Gender, string>
  orientation: string[]
  traits: string[]
  flaws: string[]
  features: string[]
  alignments: string[]
  speech: string[]
  jobs: Job[]
  skills: string[]
  secrets: string[]
  hooks: string[]
  carry: string[]
  questions: Question[]
}

type Char = {
  race: string
  gender: Gender
  cls: string
  origin: Origin
  values: Record<string, string>
}

let dataPromise: Promise<ForgeData> | null = null

// data-basepath is "" at the site root, else e.g. "/etor-wiki" (no trailing slash).
function staticUrl(): string {
  const base = document.body.dataset.basepath ?? ""
  return new URL(base.replace(/\/+$/, "") + "/static/", location.href).href
}

function loadData(): Promise<ForgeData> {
  if (!dataPromise) {
    dataPromise = fetch(staticUrl() + say("etor-forge.json", "etor-forge.en.json"))
      .then((r) => {
        if (!r.ok) throw new Error("HTTP " + r.status)
        return r.json() as Promise<ForgeData>
      })
      .catch((e) => {
        dataPromise = null
        throw e
      })
  }
  return dataPromise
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

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

// The fields of a character, in display order. Each can be rolled again on its own.
const FIELDS: { key: string; label: string }[] = [
  { key: "name", label: say("Όνομα", "Name") },
  { key: "origin", label: say("Καταγωγή", "Origin") },
  { key: "lore", label: say("Το race στον κόσμο", "The race in the world") },
  { key: "arrival", label: say("Πώς έφτασαν στην Etor", "How they reached Etor") },
  { key: "looks", label: say("Εμφάνιση", "Looks") },
  { key: "personality", label: say("Προσωπικότητα", "Personality") },
  { key: "alignment", label: "Alignment" },
  { key: "heart", label: say("Στον έρωτα", "In love") },
  { key: "speech", label: say("Πώς μιλάει", "Way of speaking") },
  { key: "job", label: say("Δουλειά πριν την περιπέτεια", "Work before adventuring") },
  { key: "skills", label: say("Ικανότητες", "Skills") },
  { key: "seed", label: say("Ιδέα για backstory", "Backstory idea") },
  { key: "mentor", label: say("Ποιος σε εκπαίδευσε", "Who trained you") },
  { key: "combat", label: say("Στη μάχη", "In battle") },
  { key: "secret", label: say("Ένα μυστικό", "A secret") },
  { key: "hook", label: say("Κάτι που άκουσες", "Something you heard") },
  { key: "carry", label: say("Τι κουβαλάει", "What they carry") },
  { key: "famous", label: say("Θυμίζει λίγο", "A bit like") },
  { key: "questions", label: say("Ερωτήσεις για να το σκεφτείς", "Questions to think about") },
]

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

function roll(d: ForgeData, c: Char, key: string): string {
  return gx(rollRaw(d, c, key), c.gender)
}

function rollRaw(d: ForgeData, c: Char, key: string): string {
  const race = d.races[c.race]
  const cls = d.classes[c.cls]
  switch (key) {
    case "name": {
      const first = pick(race.names[c.gender])
      return race.names.family && race.names.family.length ? `${first} ${pick(race.names.family)}` : first
    }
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
      return `${pick(race.skin)}. ${size}. ${pick(fitting(d, c, "features", d.features))}.`
    }
    case "personality": {
      const [a, b] = pickSome(d.traits, 2)
      return `${a}. ${b}. ${say("Αδυναμία", "Weakness")}: ${pick(d.flaws)}.`
    }
    case "alignment":
      return pick(d.alignments)
    case "heart":
      return pick(fitting(d, c, "orientation", d.orientation))
    case "speech":
      return say("«", "“") + pick(fitting(d, c, "speech", d.speech)) + say("»", "”")
    case "job": {
      const j = pick(fitting(d, c, "jobs", d.jobs))
      const why = pick(fitting(d, c, `jobs.${d.jobs.indexOf(j)}.why`, j.why))
      return `${j.job}. ${say("Γιατί", "Why")}: ${why}`
    }
    case "skills":
      return pickSome(d.skills, 3).join(" · ")
    case "seed":
      return pick(fitting(d, c, `seeds.${c.cls}`, cls.seeds))
    case "mentor":
      return pick(fitting(d, c, `mentors.${c.cls}`, cls.mentors))
    case "combat":
      return pick(cls.combat)
    case "secret":
      return pick(fitting(d, c, "secrets", d.secrets))
    case "hook":
      return pick(c.origin.hooks.concat(d.hooks))
    case "carry": {
      const items = pickSome(d.carry, 3)
      if (c.origin.keepsakes && c.origin.keepsakes.length) items.push(pick(c.origin.keepsakes))
      return items.join(" · ")
    }
    case "famous":
      return pick(cls.famous)
    case "questions": {
      const hinted = fitting(d, c, "hints", d.questions)
      return pickSome(d.questions, 3)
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
  for (const f of FIELDS) c.values[f.key] = roll(d, c, f.key)
  return c
}

function charText(d: ForgeData, c: Char): string {
  const lines = [`${c.values.name}: ${c.race} ${c.cls}, ${d.genders[c.gender]}`]
  for (const f of FIELDS) if (f.key !== "name" && c.values[f.key]) lines.push(`${f.label}: ${c.values[f.key]}`)
  return lines.join("\n")
}

function select(label: string, name: string, options: [string, string][]): HTMLLabelElement {
  const wrap = el("label", "etor-forge-field")
  wrap.append(el("span", "etor-forge-field-label", label))
  const s = el("select")
  s.name = name
  for (const [value, text] of options) {
    const o = el("option", undefined, text)
    o.value = value
    s.append(o)
  }
  wrap.append(s)
  return wrap
}

// The races, in the groups of the data.
function raceSelect(d: ForgeData): HTMLLabelElement {
  const wrap = select("Race", "race", [["", say("Τυχαία", "Random")]])
  const s = wrap.querySelector("select")!
  for (const g of d.raceGroups) {
    const group = el("optgroup")
    group.label = g.name
    for (const [name, r] of Object.entries(d.races)) if (r.group === g.id) group.append(el("option", undefined, name))
    s.append(group)
  }
  return wrap
}

function renderResult(box: HTMLElement, d: ForgeData, c: Char) {
  box.replaceChildren()
  const head = el("div", "etor-forge-head")
  head.append(el("div", "etor-forge-name", c.values.name))
  head.append(el("div", "etor-forge-sub", `${c.race} · ${c.cls} · ${d.genders[c.gender]}`))
  box.append(head)

  const dl = el("dl", "etor-forge-list")
  for (const f of FIELDS) {
    if (f.key === "name" || !c.values[f.key]) continue
    const row = el("div", "etor-forge-row")
    const dt = el("dt")
    dt.append(el("span", undefined, f.label))
    const again = el("button", "etor-forge-reroll", "↻")
    again.type = "button"
    again.title = say("Άλλη ιδέα", "Another idea")
    again.setAttribute("aria-label", `${again.title}: ${f.label}`)
    again.addEventListener("click", () => {
      c.values[f.key] = roll(d, c, f.key)
      dd.textContent = c.values[f.key]
      if (f.key === "name") head.querySelector(".etor-forge-name")!.textContent = c.values.name
    })
    if (f.key !== "lore" && f.key !== "arrival") dt.append(again)
    const dd = el("dd", undefined, c.values[f.key])
    row.append(dt, dd)
    dl.append(row)
  }
  box.append(dl)

  const bar = el("div", "etor-forge-bar")
  const nameAgain = el("button", "etor-forge-btn ghost", say("↻ Άλλο όνομα", "↻ Another name"))
  nameAgain.type = "button"
  nameAgain.addEventListener("click", () => {
    c.values.name = roll(d, c, "name")
    head.querySelector(".etor-forge-name")!.textContent = c.values.name
  })
  const copy = el("button", "etor-forge-btn ghost", say("Αντιγραφή", "Copy"))
  copy.type = "button"
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(charText(d, c))
      copy.textContent = say("Αντιγράφηκε ✓", "Copied ✓")
    } catch {
      copy.textContent = say("Δεν έγινε αντιγραφή", "Could not copy")
    }
    setTimeout(() => (copy.textContent = say("Αντιγραφή", "Copy")), 1800)
  })
  bar.append(nameAgain, copy)
  box.append(bar)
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
      say("Hooks που ίσως άκουσες", "Hooks you may have heard"),
      () => {
        const ul = el("ul")
        for (const h of d.hooks) ul.append(el("li", undefined, h))
        return ul
      },
    ],
    [
      say("Ιδέες ανά class", "Ideas for each class"),
      () => {
        const wrap = el("div")
        for (const [name, c] of Object.entries(d.classes)) {
          const card = el("div", "etor-forge-lib-item")
          card.append(el("h4", undefined, name))
          const ul = el("ul")
          for (const s of c.seeds) ul.append(el("li", undefined, gx(s, "m")))
          card.append(ul)
          wrap.append(card)
        }
        return wrap
      },
    ],
    [
      say("Ονόματα", "Names"),
      () => {
        const wrap = el("div")
        for (const [name, r] of Object.entries(d.races)) {
          const card = el("div", "etor-forge-lib-item")
          card.append(el("h4", undefined, name))
          if (r.note) card.append(el("p", "etor-forge-note", r.note))
          card.append(el("p", undefined, `${d.genders.m}: ${r.names.m.join(", ")}`))
          card.append(el("p", undefined, `${d.genders.f}: ${r.names.f.join(", ")}`))
          if (r.names.family && r.names.family.length) card.append(el("p", undefined, `${say("Επώνυμα / οίκοι", "Surnames / houses")}: ${r.names.family.join(", ")}`))
          wrap.append(card)
        }
        return wrap
      },
    ],
  ]
  const nav = el("div", "etor-forge-tabs")
  nav.setAttribute("role", "tablist")
  const panel = el("div", "etor-forge-panel")
  tabs.forEach(([label, build], i) => {
    const b = el("button", "etor-forge-tab", label)
    b.type = "button"
    b.setAttribute("role", "tab")
    b.addEventListener("click", () => {
      nav.querySelectorAll(".etor-forge-tab").forEach((t) => t.classList.remove("active"))
      b.classList.add("active")
      panel.replaceChildren(build())
    })
    nav.append(b)
    if (i === 0) {
      b.classList.add("active")
      panel.append(build())
    }
  })
  root.append(el("h3", "etor-forge-lib-title", say("Όλες οι ιδέες", "All the ideas")), nav, panel)
}

async function setupForge() {
  for (const root of Array.from(document.querySelectorAll<HTMLElement>(".etor-forge"))) {
    if (root.closest(".popover") || root.dataset.ready === "1") continue
    root.dataset.ready = "1"
    root.replaceChildren(el("p", "etor-forge-loading", say("Φορτώνει…", "Loading…")))
    let d: ForgeData
    try {
      d = await loadData()
    } catch {
      root.replaceChildren(el("p", "etor-forge-loading", say("Δεν φόρτωσαν οι ιδέες. Ανανεώστε τη σελίδα.", "The ideas did not load. Refresh the page.")))
      root.dataset.ready = ""
      continue
    }
    root.replaceChildren()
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
}

document.addEventListener("nav", () => {
  setupForge()
})
setupForge()

// For tsc only: componentResources imports this file as the script text (a string).
// The inline-script loader deletes the two keywords below, leaving a harmless expression.
export default "" as string
