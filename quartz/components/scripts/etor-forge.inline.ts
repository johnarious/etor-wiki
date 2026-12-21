// Etor: Character Forge. A page with <div class="etor-forge"></div> gets a generator of
// character ideas from the world: origin, name, looks, personality, job, secret, hooks,
// a backstory seed for the class and questions from the questionnaire.
// The tables live in quartz/static/etor-forge.json (served at <base>/static/etor-forge.json),
// so only the Forge page downloads them. Everything runs in the player's browser.

type Gender = "m" | "f"
type Race = {
  names: { m: string[]; f: string[]; family?: string[] }
  skin: string[]
  height: [number, number]
  weight: [number, number]
  note?: string
}
type Origin = { id: string; name: string; world: string; text: string; races: string[]; hooks: string[]; keepsakes?: string[] }
type ClassInfo = { seeds: string[]; mentors: string[]; combat: string[]; famous: string[] }
type Question = { cat: string; q: string; hint?: string }
type Job = { job: string; why: string[] }
type ForgeData = {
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
    dataPromise = fetch(staticUrl() + "etor-forge.json")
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
  { key: "name", label: "Όνομα" },
  { key: "origin", label: "Καταγωγή" },
  { key: "looks", label: "Εμφάνιση" },
  { key: "personality", label: "Προσωπικότητα" },
  { key: "alignment", label: "Alignment" },
  { key: "heart", label: "Στον έρωτα" },
  { key: "speech", label: "Πώς μιλάει" },
  { key: "job", label: "Δουλειά πριν την περιπέτεια" },
  { key: "skills", label: "Ικανότητες" },
  { key: "seed", label: "Ιδέα για backstory" },
  { key: "mentor", label: "Ποιος σε εκπαίδευσε" },
  { key: "combat", label: "Στη μάχη" },
  { key: "secret", label: "Ένα μυστικό" },
  { key: "hook", label: "Κάτι που άκουσες" },
  { key: "carry", label: "Τι κουβαλάει" },
  { key: "famous", label: "Θυμίζει λίγο" },
  { key: "questions", label: "Ερωτήσεις για να το σκεφτείς" },
]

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
    case "looks": {
      const h = between(race.height[0], race.height[1])
      const w = between(race.weight[0], race.weight[1])
      return `${pick(race.skin)}. Ύψος ${h} εκ., βάρος ${w} κιλά. ${pick(d.features)}.`
    }
    case "personality": {
      const [a, b] = pickSome(d.traits, 2)
      return `${a}. ${b}. Αδυναμία: ${pick(d.flaws)}.`
    }
    case "alignment":
      return pick(d.alignments)
    case "heart":
      return pick(d.orientation)
    case "speech":
      return `«${pick(d.speech)}»`
    case "job": {
      const j = pick(d.jobs)
      return `${j.job}. Γιατί: ${pick(j.why)}`
    }
    case "skills":
      return pickSome(d.skills, 3).join(" · ")
    case "seed":
      return pick(cls.seeds)
    case "mentor":
      return pick(cls.mentors)
    case "combat":
      return pick(cls.combat)
    case "secret":
      return pick(d.secrets)
    case "hook":
      return pick(c.origin.hooks.concat(d.hooks))
    case "carry": {
      const items = pickSome(d.carry, 3)
      if (c.origin.keepsakes && c.origin.keepsakes.length) items.push(pick(c.origin.keepsakes))
      return items.join(" · ")
    }
    case "famous":
      return pick(cls.famous)
    case "questions":
      return pickSome(d.questions, 3)
        .map((q) => `${q.cat}: ${q.q}${q.hint ? ` (${q.hint})` : ""}`)
        .join("\n")
  }
  return ""
}

function newChar(d: ForgeData, opts: { race: string; cls: string; origin: string; gender: string }): Char {
  const race = opts.race || pick(Object.keys(d.races))
  const cls = opts.cls || pick(Object.keys(d.classes))
  const gender: Gender = opts.gender === "m" || opts.gender === "f" ? opts.gender : pick(["m", "f"] as Gender[])
  let origin = d.origins.find((o) => o.id === opts.origin)
  if (!origin) {
    const fits = d.origins.filter((o) => o.races.includes("*") || o.races.includes(race))
    origin = pick(fits.length ? fits : d.origins)
  }
  const c: Char = { race, gender, cls, origin, values: {} }
  for (const f of FIELDS) c.values[f.key] = roll(d, c, f.key)
  return c
}

function charText(d: ForgeData, c: Char): string {
  const lines = [`${c.values.name}: ${c.race} ${c.cls}, ${d.genders[c.gender]}`]
  for (const f of FIELDS) if (f.key !== "name") lines.push(`${f.label}: ${c.values[f.key]}`)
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

function renderResult(box: HTMLElement, d: ForgeData, c: Char) {
  box.replaceChildren()
  const head = el("div", "etor-forge-head")
  head.append(el("div", "etor-forge-name", c.values.name))
  head.append(el("div", "etor-forge-sub", `${c.race} · ${c.cls} · ${d.genders[c.gender]}`))
  box.append(head)

  const dl = el("dl", "etor-forge-list")
  for (const f of FIELDS) {
    if (f.key === "name") continue
    const row = el("div", "etor-forge-row")
    const dt = el("dt")
    dt.append(el("span", undefined, f.label))
    const again = el("button", "etor-forge-reroll", "↻")
    again.type = "button"
    again.title = "Άλλη ιδέα"
    again.setAttribute("aria-label", `Άλλη ιδέα: ${f.label}`)
    again.addEventListener("click", () => {
      c.values[f.key] = roll(d, c, f.key)
      dd.textContent = c.values[f.key]
      if (f.key === "name") head.querySelector(".etor-forge-name")!.textContent = c.values.name
    })
    dt.append(again)
    const dd = el("dd", undefined, c.values[f.key])
    row.append(dt, dd)
    dl.append(row)
  }
  box.append(dl)

  const bar = el("div", "etor-forge-bar")
  const nameAgain = el("button", "etor-forge-btn ghost", "↻ Άλλο όνομα")
  nameAgain.type = "button"
  nameAgain.addEventListener("click", () => {
    c.values.name = roll(d, c, "name")
    head.querySelector(".etor-forge-name")!.textContent = c.values.name
  })
  const copy = el("button", "etor-forge-btn ghost", "Αντιγραφή")
  copy.type = "button"
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(charText(d, c))
      copy.textContent = "Αντιγράφηκε ✓"
    } catch {
      copy.textContent = "Δεν έγινε αντιγραφή"
    }
    setTimeout(() => (copy.textContent = "Αντιγραφή"), 1800)
  })
  bar.append(nameAgain, copy)
  box.append(bar)
}

function renderLibrary(root: HTMLElement, d: ForgeData) {
  const tabs: [string, () => HTMLElement][] = [
    [
      "Πατρίδες",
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
      "Hooks που ίσως άκουσες",
      () => {
        const ul = el("ul")
        for (const h of d.hooks) ul.append(el("li", undefined, h))
        return ul
      },
    ],
    [
      "Ιδέες ανά class",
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
      "Ονόματα",
      () => {
        const wrap = el("div")
        for (const [name, r] of Object.entries(d.races)) {
          const card = el("div", "etor-forge-lib-item")
          card.append(el("h4", undefined, name))
          if (r.note) card.append(el("p", "etor-forge-note", r.note))
          card.append(el("p", undefined, `${d.genders.m}: ${r.names.m.join(", ")}`))
          card.append(el("p", undefined, `${d.genders.f}: ${r.names.f.join(", ")}`))
          if (r.names.family && r.names.family.length) card.append(el("p", undefined, `Επώνυμα / οίκοι: ${r.names.family.join(", ")}`))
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
  root.append(el("h3", "etor-forge-lib-title", "Όλες οι ιδέες"), nav, panel)
}

async function setupForge() {
  for (const root of Array.from(document.querySelectorAll<HTMLElement>(".etor-forge"))) {
    if (root.closest(".popover") || root.dataset.ready === "1") continue
    root.dataset.ready = "1"
    root.replaceChildren(el("p", "etor-forge-loading", "Φορτώνει…"))
    let d: ForgeData
    try {
      d = await loadData()
    } catch {
      root.replaceChildren(el("p", "etor-forge-loading", "Δεν φόρτωσαν οι ιδέες. Ανανεώστε τη σελίδα."))
      root.dataset.ready = ""
      continue
    }
    root.replaceChildren()
    const form = el("div", "etor-forge-controls")
    const raceSel = select("Race", "race", [["", "Τυχαία"], ...Object.keys(d.races).map((r) => [r, r] as [string, string])])
    const clsSel = select("Class", "cls", [["", "Τυχαία"], ...Object.keys(d.classes).map((c) => [c, c] as [string, string])])
    const originSel = select("Καταγωγή", "origin", [["", "Τυχαία"], ...d.origins.map((o) => [o.id, `${o.name} (${o.world})`] as [string, string])])
    const genderSel = select("Φύλο", "gender", [["", "Τυχαίο"], ["m", d.genders.m], ["f", d.genders.f]])
    const go = el("button", "etor-forge-btn", "✦ Σφυρηλάτησε")
    go.type = "button"
    form.append(raceSel, clsSel, originSel, genderSel, go)
    const result = el("div", "etor-forge-result")
    const value = (w: HTMLLabelElement) => w.querySelector("select")!.value
    const forge = () => {
      const c = newChar(d, { race: value(raceSel), cls: value(clsSel), origin: value(originSel), gender: value(genderSel) })
      renderResult(result, d, c)
    }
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
