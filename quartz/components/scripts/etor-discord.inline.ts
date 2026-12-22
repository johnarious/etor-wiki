// Etor: Discord card. A page with <div class="etor-discord"> holding a discord.gg link gets
// the server's icon, name and live member counts from Discord's public invite endpoint.
// The invite lives only in the link's href. If the call fails, the plain button stays.

// The English site is built from the same script: pick the text by the page's language.
const say = (el: string, en: string) => (document.documentElement.lang === "en" ? en : el)

type Invite = {
  guild?: { id: string; name: string; icon: string | null }
  approximate_member_count?: number
  approximate_presence_count?: number
}

async function setupDiscord() {
  for (const root of Array.from(document.querySelectorAll<HTMLElement>(".etor-discord"))) {
    if (root.closest(".popover") || root.dataset.ready === "1") continue
    const link = root.querySelector<HTMLAnchorElement>('a[href*="discord.gg/"]')
    const code = link?.href.split("discord.gg/")[1]?.replace(/[^\w-].*$/, "")
    if (!code) continue
    root.dataset.ready = "1"
    try {
      const res = await fetch(`https://discord.com/api/v10/invites/${code}?with_counts=true`)
      if (!res.ok) continue
      const invite = (await res.json()) as Invite
      if (!invite.guild) continue
      const head = document.createElement("div")
      head.className = "etor-discord-head"
      if (invite.guild.icon) {
        const img = document.createElement("img")
        img.src = `https://cdn.discordapp.com/icons/${invite.guild.id}/${invite.guild.icon}.png?size=128`
        img.alt = ""
        img.className = "etor-discord-icon"
        head.append(img)
      }
      const box = document.createElement("div")
      const name = document.createElement("div")
      name.className = "etor-discord-name"
      name.textContent = invite.guild.name
      const counts = document.createElement("div")
      counts.className = "etor-discord-counts"
      const online = invite.approximate_presence_count ?? 0
      counts.textContent =
        `${invite.approximate_member_count ?? 0} ${say("μέλη", "members")}` + (online ? ` · ${online} ${say("online τώρα", "online now")}` : "")
      box.append(name, counts)
      head.append(box)
      root.prepend(head)
    } catch {
      // offline or blocked: the button still works
    }
  }
}

document.addEventListener("nav", () => {
  setupDiscord()
})
setupDiscord()

// For tsc only: componentResources imports this file as the script text (a string).
// The inline-script loader deletes the two keywords below, leaving a harmless expression.
export default "" as string
