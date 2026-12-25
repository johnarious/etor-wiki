// Etor: small map of a hex and the hexes around it. A page only needs
//   <div class="etor-hexmini" data-hex="H9"></div>
// (several codes with a comma between them show together). The picture is a piece of the two
// maps of the Borderlands, and every hex that has a page is a link.
import { el, say } from "./etor-ui"

// One grid for both maps, in the columns and rows of the Stolen Lands map. On the Outer Woods
// map the same hex sits 2 columns left and 1 row up. See _Corvin/wiki-tools/hexmaps/README.md.
type Sheet = { img: string; w: number; h: number; x0: number; y0: number; dx: number; dy: number; k: number; m: number; page: string }
const OUTER: Sheet = { img: "outer-woods-hexmap.jpg", w: 530, h: 746, x0: 45, y0: 35.4, dx: 57.06, dy: 65.85, k: 2, m: 1, page: "borderlands/outer-woods/" }
const STOLEN: Sheet = { img: "stolen-lands-hexmap.jpg", w: 963, h: 655, x0: 40.25, y0: 51, dx: 79.82, dy: 92.2, k: 0, m: 0, page: "borderlands/stolen-lands/" }

const EAST = say("φήμες/ανεξερεύνητα-hexes#e3-e7-e8-και-e4--οι-ανατολικοί-λόφοι", "φήμες/ανεξερεύνητα-hexes#e3-e7-e8-and-e4--the-eastern-hills")
const CAVES = "kingdoms/caves-of-chaos/"
type Hex = { name: string; k: number; m: number; page: string; sheet: Sheet }
const outer = (name: string, k: number, m: number, page = OUTER.page + name.toLowerCase(), sheet = OUTER): Hex => ({ name, k: k + 2, m: m + 1, page, sheet })
const stolen = (name: string, k: number, m: number, page = STOLEN.page + name.toLowerCase()): Hex => ({ name, k, m, page, sheet: STOLEN })
const HEXES: Hex[] = [
  outer("H1", 3, 8), outer("H2", 2, 8), outer("H3", 2, 7), outer("H4", 3, 7), outer("H5", 4, 8),
  outer("H6", 4, 9), outer("H7", 5, 8), outer("H8", 6, 9), outer("H9", 3, 6), outer("H10", 4, 7),
  outer("H11", 5, 7), outer("H13", 6, 7), outer("H14", 5, 6), outer("O1", 2, 5), outer("O2", 3, 5),
  outer("O3", 4, 6), outer("O5", 6, 5), outer("O6", 6, 6), outer("O7", 3, 4), outer("O8", 5, 4),
  outer("O9", 5, 5), outer("O11", 4, 5),
  outer("H21", 6, 4, undefined, STOLEN), outer("O10", 6, 3, undefined, STOLEN),
  outer("Black Keep", 3, 9, "kingdoms/black-keep/"),
  outer("Caves of Chaos", 3, 3, CAVES), outer("Caves of Chaos", 5, 3, CAVES), outer("Caves of Chaos", 4, 4, CAVES),
  stolen("Breakwater", 5, 1), stolen("E1", 8, 3), stolen("E2", 9, 3), stolen("E5", 8, 2),
  stolen("E6", 9, 2), stolen("E9", 9, 1), stolen("E10", 10, 1),
  stolen("E7", 10, 3, EAST), stolen("E3", 10, 4, EAST), stolen("E8", 11, 3, EAST), stolen("E4", 11, 4, EAST),
]

const root = () => (document.body.dataset.basepath ?? "").replace(/\/+$/, "") + "/"
const samePage = (href: string) => decodeURI(new URL(href, location.href).pathname).replace(/\/$/, "") === decodeURI(location.pathname).replace(/\/$/, "")

function draw(box: HTMLElement) {
  const names = (box.dataset.hex ?? "").split(",").map((s) => s.trim()).filter(Boolean)
  const here = HEXES.filter((h) => names.includes(h.name))
  if (!here.length) return
  const s = here[0].sheet
  const centre = (h: Hex) => {
    const k = h.k - s.k
    return { x: s.x0 + s.dx * k, y: s.y0 + s.dy * (h.m - s.m) + (k % 2 ? s.dy / 2 : 0) }
  }
  const r = (s.dx * 2) / 3
  const xs = here.map((h) => centre(h).x)
  const ys = here.map((h) => centre(h).y)
  // the hex with one ring around it; for a group, a little less above and below
  const above = s.dy * (here.length > 1 ? 1 : 1.5)
  const left = Math.max(0, Math.min(...xs) - s.dx - r)
  const right = Math.min(s.w, Math.max(...xs) + s.dx + r)
  const top = Math.max(0, Math.min(...ys) - above)
  const bottom = Math.min(s.h, Math.max(...ys) + above)
  const w = right - left
  const h = bottom - top

  const map = el("div", "hexmap etor-hexmini-map")
  map.style.aspectRatio = `${w} / ${h}`
  const img = el("img")
  img.src = `${root()}images/${s.img}`
  img.alt = say(`Χάρτης: ${names.join(", ")} και τα γύρω hexes`, `Map: ${names.join(", ")} and the hexes around`)
  img.style.cssText = `width:${(s.w / w) * 100}%;left:${(-left / w) * 100}%;top:${(-top / h) * 100}%`
  map.append(img)

  // dim everything but the hex itself, and draw a ring around it
  const corners = (h: Hex) => {
    const c = centre(h)
    return [[-1, 0], [-0.5, -1], [0.5, -1], [1, 0], [0.5, 1], [-0.5, 1]].map(([a, b]) => `${(c.x + a * r - left).toFixed(1)},${(c.y + (b * s.dy) / 2 - top).toFixed(1)}`)
  }
  const rings = here.map((h) => `M${corners(h).join("L")}Z`).join("")
  const over = document.createElement("div")
  over.className = "etor-hexmini-ring"
  over.innerHTML = `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><path class="dim" fill-rule="evenodd" d="M0,0H${w}V${h}H0Z${rings}"/><path class="ring" d="${rings}"/></svg>`
  map.append(over)

  for (const hex of HEXES) {
    const c = centre(hex)
    if (c.x < left || c.x > right || c.y < top || c.y > bottom) continue
    const href = root() + hex.page
    if (samePage(href)) continue
    const a = el("a", "hex internal")
    a.href = href
    a.setAttribute("aria-label", hex.name)
    a.style.cssText = `left:${((c.x - left) / w) * 100}%;top:${((c.y - top) / h) * 100}%;width:${((2 * r) / w) * 100}%;height:${(s.dy / h) * 100}%`
    map.append(a)
  }

  const note = el("p", "etor-hexmini-note")
  const whole = el("a", "internal", say("Όλος ο χάρτης", "The whole map"))
  whole.href = root() + s.page
  whole.dataset.noPopover = "true"
  note.append(whole)
  // every hex is drawn at the same size
  box.style.setProperty("--w", `${Math.round((250 * w) / (2 * s.dx + 2 * r))}px`)
  box.replaceChildren(map, note)
}

function setup() {
  for (const box of Array.from(document.querySelectorAll<HTMLElement>(".etor-hexmini"))) {
    if (box.closest(".popover") || box.dataset.ready === "1") continue
    box.dataset.ready = "1"
    draw(box)
  }
}
// Before the other listeners of `nav`, so that the popovers find these links too.
document.addEventListener("nav", setup, { capture: true })
setup()

// For tsc only: componentResources imports this file as the script text (a string).
// The inline-script loader deletes the two keywords below, leaving a harmless expression.
export default "" as string
