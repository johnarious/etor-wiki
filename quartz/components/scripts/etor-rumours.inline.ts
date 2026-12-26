// Etor: random rumour. A page with <div class="etor-rumour-roll"></div> gets a button that
// picks one rumour from the lists that follow it on the same page, and shows the heading
// it sits under. The rumours stay in the markdown, so the page itself is the only source.
// A rumour that ends in a link to a notice ([[Black Keep Quests#^q-roc|→ …]]) can be followed:
// the notice is read from the page it is on and shown under the rumour, as it is there today.
// Notices are folded on their own page, so a link to one of them opens it.
import { button, el, say } from "./etor-ui"

const NOTICE = 'a[href*="#^q-"]'
type Rumour = { text: string; where: string; notice: string }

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
      const copy = node.cloneNode(true) as HTMLElement
      copy.querySelector(NOTICE)?.remove()
      const text = (copy.textContent ?? "").trim()
      if (text) pool.push({ text, where, notice: node.querySelector<HTMLAnchorElement>(NOTICE)?.href ?? "" })
    }
  }
  return pool
}

// The pages with the notices, each downloaded once per visit.
const boards = new Map<string, Promise<Document>>()
function readBoard(page: string, cache: RequestCache): Promise<Document> {
  const board = fetch(page, { cache }).then(async (r) => {
    if (!r.ok) throw new Error("HTTP " + r.status)
    return new DOMParser().parseFromString(await r.text(), "text/html")
  })
  board.catch(() => boards.delete(page))
  boards.set(page, board)
  return board
}

function unfold(notice: HTMLElement) {
  notice.classList.remove("is-collapsed")
  notice.querySelector(".callout-fold")?.classList.remove("is-collapsed")
  const content = notice.querySelector<HTMLElement>(":scope > .callout-content")
  if (content) content.style.gridTemplateRows = "1fr"
}

// The notice the address points to (…#^q-roc).
function openLinked() {
  const id = decodeURIComponent(location.hash.slice(1))
  if (!id.startsWith("^q-")) return
  const notice = document.getElementById(id)
  if (!notice?.classList.contains("is-collapsed")) return
  unfold(notice)
  notice.scrollIntoView({ behavior: "instant" })
}

async function readNotice(address: string): Promise<HTMLElement> {
  const url = new URL(address)
  const id = decodeURIComponent(url.hash.slice(1)) // "^q-roc", as Quartz writes the id of a block
  const page = url.origin + url.pathname
  const kept = await (boards.get(page) ?? readBoard(page, "default")).catch(() => undefined)
  // The browser may still hold a copy from before the notice was posted: ask the site once more.
  const found = kept?.getElementById(id) ?? (await readBoard(page, "reload")).getElementById(id)
  if (!found) throw new Error("no notice " + id)
  const notice = document.importNode(found, true)
  notice.removeAttribute("id")
  // here it is always open: there is nothing to click
  notice.classList.remove("is-collapsible", "is-collapsed")
  notice.querySelector(".fold-callout-icon")?.remove()
  unfold(notice)
  // the links are written for the address of the page they are on
  for (const a of Array.from(notice.querySelectorAll("a[href]"))) a.setAttribute("href", new URL(a.getAttribute("href")!, page).href)
  return notice
}

function setupRumours() {
  for (const root of Array.from(document.querySelectorAll<HTMLElement>(".etor-rumour-roll"))) {
    if (root.closest(".popover") || root.dataset.ready === "1") continue
    const pool = collect(root)
    if (!pool.length) continue
    root.dataset.ready = "1"

    const card = el("div", "etor-rumour-card")
    card.hidden = true
    const where = el("p", "etor-rumour-where")
    const text = el("p", "etor-rumour-text")
    const ask = el("div", "etor-rumour-ask")
    const result = el("div", "etor-rumour-notice")
    result.setAttribute("aria-live", "polite")

    let last = -1
    const follow = button(say("🧭 Ναι, δείξε μου την αγγελία", "🧭 Yes, show me the notice"), "etor-forge-btn", async () => {
      const turn = last
      const { notice: address } = pool[turn]
      follow.disabled = true
      let shown: HTMLElement[]
      try {
        const board = el("a", "internal", say("Όλες οι αγγελίες →", "All the notices →"))
        board.href = address.split("#")[0]
        const next = el("p", "etor-rumour-next", say("Για να την πάρετε, πείτε το στον DM. ", "To take it, tell the DM. "))
        next.append(board)
        shown = [await readNotice(address), next]
      } catch {
        const p = el("p", "etor-rumour-next", say("Η αγγελία δεν φόρτωσε. ", "The notice did not load. "))
        const a = el("a", "internal", say("Δείτε τη στο Questboard →", "See it on the Questboard →"))
        a.href = address
        p.append(a)
        shown = [p]
      }
      follow.disabled = false
      if (turn !== last) return // another rumour came up in the meantime
      ask.hidden = true
      result.replaceChildren(...shown)
      show(result)
    })
    ask.append(el("p", undefined, say("Θέλετε να την ακολουθήσετε;", "Do you want to follow it?")), follow)
    card.append(where, text, ask)

    const show = (box: HTMLElement) => {
      box.classList.remove("etor-rumour-in")
      void box.offsetWidth
      box.classList.add("etor-rumour-in")
    }
    const roll = button(say("🎲 Άκου μια φήμη", "🎲 Hear a rumour"), "etor-forge-btn", () => {
      let i = Math.floor(Math.random() * pool.length)
      if (pool.length > 1 && i === last) i = (i + 1) % pool.length
      last = i
      where.textContent = pool[i].where
      text.textContent = pool[i].text
      ask.hidden = !pool[i].notice
      result.replaceChildren()
      card.hidden = false
      roll.textContent = say("🎲 Άλλη μία", "🎲 Another one")
      show(card)
    })
    root.replaceChildren(roll, card, result)
  }
}

document.addEventListener("nav", () => {
  setupRumours()
  openLinked()
})
window.addEventListener("hashchange", openLinked)
// a link to a notice on the same page: the router changes the address without a hashchange
document.addEventListener("click", (e) => {
  if ((e.target as Element | null)?.closest?.(NOTICE)) setTimeout(openLinked)
})
setupRumours()

// For tsc only: componentResources imports this file as the script text (a string).
// The inline-script loader deletes the two keywords below, leaving a harmless expression.
export default "" as string
