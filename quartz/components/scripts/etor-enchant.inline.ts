// Etor: enchantment shops. A page with <div class="etor-enchant" data-max="major"></div> gets a
// roller for weapon and armor enchantments. data-max is the best tier the shopkeeper can do
// (lesser, medium or major): change it on the page when the players help him get better.
// Prices and tables live in quartz/static/etor-enchant.json, built by _Corvin/wiki-tools/enchant.
import { button, copyButton, el, mount, say, select, tabbed } from "./etor-ui"

type Tier = "lesser" | "medium" | "major"
type Item = "weapon" | "armor"
// n: the highest number of the result; free: needs no attunement; twice: roll two more times;
// two: brings two drawbacks of that tier; again: a free reroll if the item already has it.
type Entry = { n: number; t: string; name?: string; free?: 1; twice?: 1; two?: Tier; again?: 1 }
// free: free rerolls; first: price of the first reroll; again: of each one after; nudge: of a
// reroll that may also move to the number just above or below.
type Price = { cost: number; drawback?: Tier | ""; level?: number; free?: number; first?: number; again: number; nudge?: number }
type Tables = {
  prices: Record<Item, Record<Tier, { chosen?: number; options: Price[] }>>
  magical: { base: number; step: number; per: number; max: Record<string, number> }
  weapon: Record<Tier, Entry[]>
  armor: Record<Tier, Entry[]>
  drawback: Record<Tier, Entry[]>
}
// One roll on one table. before: the numbers it had earlier; sub: rolls that it brought along;
// options: numbers to choose from after a nudge reroll.
type Slot = { table: Entry[]; label: string; n: number; before: number[]; sub: Slot[]; options: number[]; chosen?: boolean }
type Job = { title: string; item: Item; tier: Tier; price: Price; paid: number; rerolls: number; slots: Slot[]; chance?: { need: number; got: number } }

const TIERS: Tier[] = ["lesser", "medium", "major"]
const TIER_NAME: Record<string, string> = { lesser: "Lesser", medium: "Medium", major: "Major", legendary: "Legendary" }
const ITEM_NAME: Record<Item, string> = { weapon: say("Όπλο", "Weapon"), armor: say("Πανοπλία", "Armor") }
const WEAPONS: [string, string][] = [
  ["", say("Χωρίς enchantment", "Not enchanted")],
  ["magic", say("Ήδη μαγικό", "Already magical")],
  ["veryrare", say("Ήδη μαγικό, Very Rare", "Already magical, Very Rare")],
  ["legendary", say("Ήδη μαγικό, Legendary", "Already magical, Legendary")],
]
const gp = (n: number) => `${n.toLocaleString("en-US")} gp`
const drawbackName = (t?: Tier | "") => (t ? TIER_NAME[t] : say("Κανένα", "None"))

const die = (sides: number) => {
  const limit = Math.floor(2 ** 32 / sides) * sides
  const box = new Uint32Array(1)
  do crypto.getRandomValues(box)
  while (box[0] >= limit)
  return (box[0] % sides) + 1
}
const size = (table: Entry[]) => table[table.length - 1].n
const at = (table: Entry[], n: number) => table.find((e) => n <= e.n)!

function rollSlot(d: Tables, table: Entry[], label: string, nested = false, not?: Entry): Slot {
  let n = die(size(table))
  while (nested && (at(table, n).twice || at(table, n) === not)) n = die(size(table))
  const slot: Slot = { table, label, n, before: [], sub: [], options: [] }
  bring(d, slot)
  return slot
}

// The rolls that a result brings with it.
function bring(d: Tables, slot: Slot) {
  const e = at(slot.table, slot.n)
  slot.sub = []
  const [table, label] = e.two ? [d.drawback[e.two], drawbackLabel(e.two)] : [slot.table, slot.label]
  if (!e.twice && !e.two) return
  const one = rollSlot(d, table, label, true)
  slot.sub = [one, rollSlot(d, table, label, true, at(table, one.n))]
}
const drawbackLabel = (t: Tier) => say(`Μειονέκτημα (${TIER_NAME[t]})`, `Drawback (${TIER_NAME[t]})`)

function again(d: Tables, slot: Slot, nested: boolean, nudge: boolean) {
  slot.before.push(slot.n)
  slot.options = []
  do slot.n = die(size(slot.table))
  while (nested && at(slot.table, slot.n).twice)
  if (nudge) {
    const near = [slot.n - 1, slot.n, slot.n + 1].filter((n) => n >= 1 && n <= size(slot.table) && !(nested && at(slot.table, n).twice))
    slot.options = near.filter((n) => n === slot.n || at(slot.table, n) !== at(slot.table, slot.n))
  }
  bring(d, slot)
}

// The price of the next reroll. The free ones and the cheap first one are for the whole enchantment.
function nextPrice(job: Job): number {
  const { free = 0, first, again } = job.price
  if (job.rerolls < free) return 0
  return first !== undefined && job.rerolls === 0 ? first : again
}

function needsAttunement(job: Job): boolean {
  const all = (list: Slot[]): Slot[] => list.flatMap((s) => [s, ...all(s.sub)])
  return job.item === "weapon" && all(job.slots).some((s) => !at(s.table, s.n).free)
}

function jobText(job: Job): string {
  const out = [job.title]
  if (job.chance) out.push(`${say("Επιτυχία", "Success")} ${job.chance.need}%: d100 = ${job.chance.got}`)
  const add = (list: Slot[], pad: string) => {
    for (const s of list) {
      const e = at(s.table, s.n)
      const roll = s.chosen ? say("επιλογή", "chosen") : `d${size(s.table)}: ${[...s.before, s.n].join(" → ")}`
      out.push(`${pad}${s.label} [${roll}] ${e.name ? e.name + ". " : ""}${e.t}`)
      add(s.sub, pad + "  ")
    }
  }
  add(job.slots, "")
  if (needsAttunement(job)) out.push(say("Θέλει attunement.", "Requires attunement."))
  if (job.price.level) out.push(say(`Θέλει level ${job.price.level} για attunement.`, `Requires level ${job.price.level} to attune.`))
  out.push(`${say("Σύνολο", "Total")}: ${gp(job.paid)}`)
  return out.join("\n")
}

function renderJob(box: HTMLElement, d: Tables, job: Job) {
  const redraw = () => renderJob(box, d, job)
  box.replaceChildren()
  const head = el("div", "etor-forge-head")
  head.append(el("div", `etor-forge-name etor-tier-${job.tier}`, `${TIER_NAME[job.tier]} enchantment`), el("div", "etor-forge-sub", job.title))
  box.append(head)

  const list = el("div", "etor-ench-list")
  if (job.chance) {
    const { need, got } = job.chance
    const ok = got <= need
    const row = el("div", "etor-ench-row")
    row.append(el("div", "etor-ench-die", String(got)))
    const text = el("div")
    text.append(el("div", "etor-ench-label", say(`Το όπλο ήταν ήδη μαγικό: επιτυχία ${need}%`, `The weapon was already magical: ${need}% success`)))
    text.append(el("p", undefined, ok ? say("Έπιασε.", "It took.") : say("Δεν έπιασε. Για το χρυσάφι σας, ρωτήστε τον DM.", "It didn't take. Ask the DM about your gold.")))
    row.append(text)
    list.append(row)
  }
  const draw = (slot: Slot, into: HTMLElement, nested: boolean) => {
    const e = at(slot.table, slot.n)
    const row = el("div", "etor-ench-row")
    row.append(el("div", "etor-ench-die", slot.chosen ? "✓" : String(slot.n)))
    const text = el("div")
    text.append(el("div", "etor-ench-label", slot.label))
    const p = el("p")
    if (e.name) p.append(el("strong", undefined, e.name + ". "))
    p.append(e.t)
    text.append(p)
    if (slot.before.length) text.append(el("div", "etor-ench-before", `${say("Πριν", "Before")}: ${slot.before.join(", ")}`))
    const bar = el("div", "etor-ench-bar")
    if (slot.options.length > 1) {
      bar.append(el("span", undefined, say("Κρατάτε το", "Keep")))
      for (const n of slot.options)
        bar.append(
          button(String(n), "etor-forge-tab" + (n === slot.n ? " active" : ""), () => {
            if (n === slot.n) return
            slot.n = n
            bring(d, slot)
            redraw()
          }),
        )
    }
    if (!slot.chosen) {
      const reroll = (cost: number, nudge: boolean, counts = true) => {
        job.paid += cost
        if (counts) job.rerolls++
        again(d, slot, nested, nudge)
        redraw()
      }
      const cost = nextPrice(job)
      const left = (job.price.free ?? 0) - job.rerolls
      if (e.again) bar.append(button(say("↻ Το έχει ήδη", "↻ Already has it"), "etor-forge-btn ghost", () => reroll(0, false, false)))
      bar.append(button(cost ? `↻ ${gp(cost)}` : say(`↻ Δωρεάν (${left})`, `↻ Free (${left})`), "etor-forge-btn ghost", () => reroll(cost, false)))
      const nudge = job.price.nudge
      if (nudge && job.rerolls > 0) bar.append(button(`↻ ${gp(nudge)} (±1)`, "etor-forge-btn ghost", () => reroll(nudge, true)))
    }
    if (bar.childNodes.length) text.append(bar)
    row.append(text)
    into.append(row)
    if (slot.sub.length) {
      const sub = el("div", "etor-ench-sub")
      for (const s of slot.sub) draw(s, sub, true)
      into.append(sub)
    }
  }
  for (const s of job.slots) draw(s, list, false)
  box.append(list)

  if (needsAttunement(job)) box.append(el("p", "etor-forge-note", say("Θέλει attunement.", "Requires attunement.")))
  if (job.price.level) box.append(el("p", "etor-forge-note", say(`Θέλει level ${job.price.level} για attunement.`, `Requires level ${job.price.level} to attune.`)))
  const bar = el("div", "etor-forge-bar etor-ench-total")
  bar.append(el("strong", undefined, `${say("Σύνολο", "Total")}: ${gp(job.paid)}`), copyButton(() => jobText(job)))
  box.append(bar)
}

function priceTable(d: Tables, item: Item, tiers: Tier[]): HTMLElement {
  const wrap = el("div", "table-container")
  const table = el("table")
  const row = (cells: string[], tag: "th" | "td") => {
    const tr = el("tr")
    for (const c of cells) tr.append(el(tag, undefined, c))
    return tr
  }
  const head = el("thead")
  head.append(row([ITEM_NAME[item], say("Μειονέκτημα", "Drawback"), say("Τυχαίο", "Random"), say("Διαλέγετε εσείς", "You choose"), "Reroll"], "th"))
  const body = el("tbody")
  for (const t of tiers)
    for (const o of d.prices[item][t].options) {
      const rerolls = [
        o.free ? say(`${o.free} δωρεάν, μετά ${gp(o.again)}`, `${o.free} free, then ${gp(o.again)}`) : say(`το πρώτο ${gp(o.first!)}, μετά ${gp(o.again)}`, `the first ${gp(o.first!)}, then ${gp(o.again)}`),
        o.nudge ? say(`ή ${gp(o.nudge)} με ±1`, `or ${gp(o.nudge)} with ±1`) : "",
      ].filter(Boolean)
      const drawback = drawbackName(o.drawback) + (o.level ? say(`, θέλει level ${o.level}`, `, requires level ${o.level}`) : "")
      body.append(row([TIER_NAME[t], drawback, gp(o.cost), d.prices[item][t].chosen ? gp(d.prices[item][t].chosen!) : "–", rerolls.join(", ")], "td"))
    }
  table.append(head, body)
  wrap.append(table)
  return wrap
}

function library(d: Tables, tiers: Tier[]): HTMLElement[] {
  const list = (table: Entry[]) => {
    const ul = el("ul", "etor-ench-table")
    let from = 1
    for (const e of table) {
      const li = el("li")
      li.append(el("b", undefined, from === e.n ? String(e.n) : `${from}–${e.n}`), " ")
      if (e.name) li.append(el("strong", undefined, e.name + ". "))
      li.append(e.t)
      ul.append(li)
      from = e.n + 1
    }
    return ul
  }
  const tabs: [string, () => HTMLElement][] = [
    [
      say("Τιμές και κανόνες", "Prices and rules"),
      () => {
        const wrap = el("div")
        const { base, step, per, max } = d.magical
        const rules = el("ul")
        for (const r of [
          say(`Όπλο που είναι ήδη μαγικό: το enchantment πιάνει με ${base}%, και +${step}% για κάθε ${gp(per)} που βάζετε παραπάνω. Σε Very Rare όπλο φτάνει ως ${max.veryrare}%, σε Legendary ως ${max.legendary}%.`, `A weapon that is already magical: the enchantment takes with ${base}%, and +${step}% for every ${gp(per)} you add. For a Very Rare weapon it goes up to ${max.veryrare}%, for a Legendary one up to ${max.legendary}%.`),
          say("Οι κορυφαίες πανοπλίες (studded leather, plate κλπ.) δεν παίρνουν enchantment.", "The top armors (studded leather, plate etc.) can't be enchanted."),
          ...(tiers.includes("major") ? [say("Reroll με ±1: μετά το ζάρι, μπορείτε να κρατήσετε τον αριθμό, τον προηγούμενο ή τον επόμενο.", "Reroll with ±1: after the die, you may keep the number, the one before it or the one after it.")] : []),
        ])
          rules.append(el("li", undefined, r))
        wrap.append(priceTable(d, "weapon", tiers), priceTable(d, "armor", tiers), rules)
        return wrap
      },
    ],
  ]
  for (const item of ["weapon", "armor"] as Item[])
    for (const t of tiers) tabs.push([`${say(item === "weapon" ? "Όπλα" : "Πανοπλίες", item === "weapon" ? "Weapons" : "Armor")}: ${TIER_NAME[t]}`, () => list(d[item][t])])
  if (tiers.includes("major")) for (const t of TIERS) tabs.push([`${say("Μειονεκτήματα", "Drawbacks")}: ${TIER_NAME[t]}`, () => list(d.drawback[t])])
  return tabbed(tabs)
}

function render(root: HTMLElement, d: Tables) {
  const best = Math.max(0, TIERS.indexOf((root.dataset.max ?? "major") as Tier))
  const open = TIERS.slice(0, best + 1)

  const itemSel = select(say("Τι μαγεύετε", "What you enchant"), "item", Object.entries(ITEM_NAME))
  const tierSel = select(say("Επίπεδο", "Tier"), "tier", ["lesser", "medium", "major", "legendary"].map((t) => [t, TIER_NAME[t] + (open.includes(t as Tier) ? "" : " 🔒")] as [string, string]))
  const field = (w: HTMLLabelElement) => w.querySelector("select")!
  for (const o of Array.from(field(tierSel).options)) o.disabled = !open.includes(o.value as Tier)
  const howSel = select(say("Πώς", "How"), "how", [])
  const drawSel = select(say("Μειονέκτημα", "Drawback"), "drawback", [])
  const stateSel = select(say("Το όπλο είναι", "The weapon is"), "state", WEAPONS)
  const extraSel = select(say("Επιπλέον χρυσάφι", "Extra gold"), "extra", [])
  const go = button("", "etor-forge-btn", () => start())
  const form = el("div", "etor-forge-controls")
  form.append(itemSel, tierSel, howSel, drawSel, stateSel, extraSel, go)
  const result = el("div", "etor-forge-result")
  result.hidden = true

  const fill = (w: HTMLLabelElement, options: [string, string][]) => {
    const s = field(w)
    const had = s.value
    s.replaceChildren(...options.map(([v, t]) => new Option(t, v)))
    if (options.some(([v]) => v === had)) s.value = had
  }
  const read = () => {
    const item = field(itemSel).value as Item
    const tier = field(tierSel).value as Tier
    const { chosen, options } = d.prices[item][tier]
    const price = options[Number(field(drawSel).value) || 0] ?? options[0]
    const how = field(howSel).value
    const state = item === "weapon" ? field(stateSel).value : ""
    const extra = state ? Number(field(extraSel).value) : 0
    const need = Math.min(d.magical.max[state] ?? 100, d.magical.base + (d.magical.step * extra) / d.magical.per)
    return { item, tier, price, how, state, extra, need, cost: (how ? chosen! : price.cost) + extra }
  }
  // Every choice opens or closes the ones after it.
  const update = () => {
    const item = field(itemSel).value as Item
    const tier = field(tierSel).value as Tier
    const { chosen, options } = d.prices[item][tier]
    const random: [string, string] = ["", say("Τυχαίο", "Random")]
    let from = 1
    const picks = d[item][tier].flatMap((e, i): [string, string][] => {
      const range = from === e.n ? String(e.n) : `${from}–${e.n}`
      from = e.n + 1
      return e.twice ? [] : [[String(i + 1), `${range}. ${e.name ?? e.t}`]]
    })
    fill(howSel, chosen ? [random, ...picks] : [random])
    fill(drawSel, options.map((o, i) => [String(i), `${drawbackName(o.drawback)} (${gp(o.cost)})`]))
    drawSel.hidden = options.length < 2
    stateSel.hidden = item !== "weapon"
    const state = item === "weapon" ? field(stateSel).value : ""
    const steps = state ? Math.max(0, Math.ceil((d.magical.max[state] - d.magical.base) / d.magical.step)) : 0
    fill(extraSel, Array.from({ length: steps + 1 }, (_, i) => [String(i * d.magical.per), i ? `+${gp(i * d.magical.per)}` : "0 gp"]))
    extraSel.hidden = !steps
    const now = read()
    go.textContent = `${say("✦ Μάγεψέ το", "✦ Enchant it")} · ${gp(now.cost)}${now.state ? ` · ${now.need}%` : ""}`
  }
  const start = () => {
    const { item, tier, price, how, state, need, cost } = read()
    const kind = state ? ` (${WEAPONS.find(([v]) => v === state)![1]})` : ""
    const shop = document.querySelector(".article-title")?.textContent?.trim()
    const job: Job = { title: [shop, ITEM_NAME[item] + kind, TIER_NAME[tier]].filter(Boolean).join(" · "), item, tier, price: how ? { cost, again: 0 } : price, paid: cost, rerolls: 0, slots: [] }
    if (state) job.chance = { need, got: die(100) }
    if (!job.chance || job.chance.got <= need) {
      const table = d[item][tier]
      const label = say("Ιδιότητα", "Property")
      if (how) job.slots.push({ table, label, n: table[Number(how) - 1].n, before: [], sub: [], options: [], chosen: true })
      else job.slots.push(rollSlot(d, table, label))
      if (!how && price.drawback) job.slots.push(rollSlot(d, d.drawback[price.drawback], drawbackLabel(price.drawback)))
    }
    result.hidden = false
    renderJob(result, d, job)
  }
  form.addEventListener("change", update)
  update()
  root.append(form, result, ...library(d, open))
}

const setup = () => mount<Tables>("etor-enchant", "etor-enchant", render)
document.addEventListener("nav", setup)
setup()

// For tsc only: see etor-forge.inline.ts.
export default "" as string
