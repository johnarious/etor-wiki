// Etor: small pieces shared by the interactive pages (Character Forge, enchantment shops).

// The English site is built from the same scripts: pick the text by the page's language.
export const say = (el: string, en: string) => (document.documentElement.lang === "en" ? en : el)

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

export function select(label: string, name: string, options: [string, string][]): HTMLLabelElement {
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

export function button(text: string, cls: string, onClick: () => void): HTMLButtonElement {
  const b = el("button", cls, text)
  b.type = "button"
  b.addEventListener("click", onClick)
  return b
}

export function copyButton(text: () => string): HTMLButtonElement {
  const label = say("Αντιγραφή", "Copy")
  const b = button(label, "etor-forge-btn ghost", async () => {
    try {
      await navigator.clipboard.writeText(text())
      b.textContent = say("Αντιγράφηκε ✓", "Copied ✓")
    } catch {
      b.textContent = say("Δεν έγινε αντιγραφή", "Could not copy")
    }
    setTimeout(() => (b.textContent = label), 1800)
  })
  return b
}

// Tabs over one panel; the panel of a tab is built when it opens. The first tab starts open.
export function tabbed(tabs: [string, () => HTMLElement][]): HTMLElement[] {
  const nav = el("div", "etor-forge-tabs")
  const panel = el("div", "etor-forge-panel")
  tabs.forEach(([name, build], i) => {
    const b = button(name, "etor-forge-tab", () => {
      nav.querySelectorAll(".active").forEach((x) => x.classList.remove("active"))
      b.classList.add("active")
      panel.replaceChildren(build())
    })
    nav.append(b)
    if (i === 0) {
      b.classList.add("active")
      panel.append(build())
    }
  })
  return [nav, panel]
}

// quartz/static/<name>.json, or <name>.en.json on the English site. Downloaded once per visit.
// data-basepath is "" at the site root, else e.g. "/etor-wiki" (no trailing slash).
const loads = new Map<string, Promise<unknown>>()
export function loadTables<T>(name: string): Promise<T> {
  const file = `${name}${say("", ".en")}.json`
  let load = loads.get(file)
  if (!load) {
    const base = (document.body.dataset.basepath ?? "").replace(/\/+$/, "")
    load = fetch(new URL(`${base}/static/${file}`, location.href)).then((r) => {
      if (!r.ok) throw new Error("HTTP " + r.status)
      return r.json()
    })
    load.catch(() => loads.delete(file))
    loads.set(file, load)
  }
  return load as Promise<T>
}

// Fill every <div class="…"> of the page once its tables are here (not inside popovers).
export async function mount<T>(cls: string, tables: string, render: (root: HTMLElement, data: T) => void) {
  for (const root of Array.from(document.querySelectorAll<HTMLElement>("." + cls))) {
    if (root.closest(".popover") || root.dataset.ready === "1") continue
    root.dataset.ready = "1"
    root.replaceChildren(el("p", "etor-forge-loading", say("Φορτώνει…", "Loading…")))
    let data: T
    try {
      data = await loadTables<T>(tables)
    } catch {
      root.replaceChildren(el("p", "etor-forge-loading", say("Δεν φόρτωσαν οι πίνακες. Ανανεώστε τη σελίδα.", "The tables did not load. Refresh the page.")))
      root.dataset.ready = ""
      continue
    }
    root.replaceChildren()
    render(root, data)
  }
}
