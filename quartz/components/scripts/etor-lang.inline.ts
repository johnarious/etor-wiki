// Etor: Greek / English. The switch itself is a plain link in every page's toolbar
// (renderPage.tsx). This script remembers the language a visitor picked with it, and takes them
// to the same page in that language when they open the site or follow a link to the other one.
// It runs in <head>, before the page is drawn. Nobody who has not picked is ever moved.
const KEY = "etor-lang"

const src = (document.currentScript as HTMLScriptElement | null)?.src
const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined

if (src && nav?.type !== "back_forward") {
  const here = document.documentElement.lang === "en" ? "en" : "el"
  let picked: string | null = null
  try {
    picked = localStorage.getItem(KEY)
  } catch {
    // storage blocked: every page opens in its own language
  }
  if ((picked === "el" || picked === "en") && picked !== here) {
    const own = new URL(".", src).href
    const page = location.href.slice(own.length)
    if (location.href.startsWith(own)) {
      location.replace((picked === "en" ? own + "en/" : new URL("..", own).href) + page)
    }
  }
}

document.addEventListener("click", (e) => {
  const link = (e.target as Element | null)?.closest?.("a.etor-lang")
  if (!link) return
  try {
    localStorage.setItem(KEY, link.getAttribute("hreflang") ?? "el")
  } catch {
    // storage blocked: the link still works
  }
})

// For tsc only: componentResources imports this file as the script text (a string).
// The inline-script loader deletes the two keywords below, leaving a harmless expression.
export default "" as string
