// Etor: the two note boxes on the Player Characters pages ("Backpack / Special items" and
// "Personal notes"). What a player writes is kept only in their own browser (localStorage),
// one entry per box (data-key). Nothing leaves the device. Boxes inside a popover are ignored.
const PREFIX = "etor-note:"

function loadNotes() {
  for (const box of Array.from(document.querySelectorAll<HTMLTextAreaElement>("textarea.pc-note"))) {
    const key = box.dataset.key
    if (!key || box.closest(".popover")) continue
    let value: string | null = null
    try {
      value = localStorage.getItem(PREFIX + key)
    } catch {
      // storage blocked: the box works but forgets
    }
    box.value = value ?? ""
  }
}

document.addEventListener("input", (e) => {
  const box = e.target
  if (!(box instanceof HTMLTextAreaElement) || !box.classList.contains("pc-note")) return
  const key = box.dataset.key
  if (!key || box.closest(".popover")) return
  try {
    localStorage.setItem(PREFIX + key, box.value)
  } catch {
    // storage blocked or full
  }
})

document.addEventListener("nav", loadNotes)
loadNotes()
