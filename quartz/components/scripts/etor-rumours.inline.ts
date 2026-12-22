// Etor: random rumour. A page with <div class="etor-rumour-roll"></div> gets a button that
// picks one rumour from the lists that follow it on the same page, and shows the heading
// it sits under. The rumours stay in the markdown, so the page itself is the only source.

// The English site is built from the same script: pick the text by the page's language.
const say = (el: string, en: string) => (document.documentElement.lang === "en" ? en : el)

type Rumour = { text: string; where: string }

function collect(root: HTMLElement): Rumour[] {
  const article = root.closest("article")
  if (!article) return []
  const pool: Rumour[] = []
  let where = ""
  let after = false
  for (const node of Array.from(article.querySelectorAll<HTMLElement>(".etor-rumour-roll, h2, li"))) {
    if (node === root) {
      after = true
      continue
    }
    if (!after) continue
    if (node.tagName === "H2") where = (node.textContent ?? "").trim()
    else if (node.tagName === "LI") {
      const text = (node.textContent ?? "").trim()
      if (text) pool.push({ text, where })
    }
  }
  return pool
}

function setupRumours() {
  for (const root of Array.from(document.querySelectorAll<HTMLElement>(".etor-rumour-roll"))) {
    if (root.closest(".popover") || root.dataset.ready === "1") continue
    const pool = collect(root)
    if (!pool.length) continue
    root.dataset.ready = "1"

    const btn = document.createElement("button")
    btn.type = "button"
    btn.className = "etor-forge-btn"
    btn.textContent = say("🎲 Άκου μια φήμη", "🎲 Hear a rumour")
    const card = document.createElement("div")
    card.className = "etor-rumour-card"
    card.hidden = true
    const where = document.createElement("p")
    where.className = "etor-rumour-where"
    const text = document.createElement("p")
    text.className = "etor-rumour-text"
    card.append(where, text)

    let last = -1
    btn.addEventListener("click", () => {
      let i = Math.floor(Math.random() * pool.length)
      if (pool.length > 1 && i === last) i = (i + 1) % pool.length
      last = i
      where.textContent = pool[i].where
      text.textContent = pool[i].text
      card.hidden = false
      btn.textContent = say("🎲 Άλλη μία", "🎲 Another one")
      card.classList.remove("etor-rumour-in")
      void card.offsetWidth
      card.classList.add("etor-rumour-in")
    })
    root.replaceChildren(btn, card)
  }
}

document.addEventListener("nav", () => {
  setupRumours()
})
setupRumours()

// For tsc only: componentResources imports this file as the script text (a string).
// The inline-script loader deletes the two keywords below, leaving a harmless expression.
export default "" as string
