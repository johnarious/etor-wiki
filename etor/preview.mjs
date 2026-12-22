// Etor: look at both languages before publishing. Builds the Greek and the English site and
// serves them as GitHub Pages does, at http://localhost:8090/etor-wiki/ (restart to rebuild).
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { spawnSync } from "node:child_process"

const ROOT = path.resolve(import.meta.dirname, "..")
const PUBLIC = path.join(ROOT, "public")
const BASE = "/etor-wiki/"
const PORT = Number(process.env.PORT ?? 8090)

for (const args of [["quartz/bootstrap-cli.mjs", "build"], ["etor/en.mjs", "build"]]) {
  const r = spawnSync(process.execPath, args, { cwd: ROOT, stdio: "inherit" })
  if (r.status) process.exit(r.status)
}

const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json",
  ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".xml": "application/xml",
}
const send = (res, status, file) => {
  res.writeHead(status, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream", "cache-control": "no-store" })
  fs.createReadStream(file).pipe(res)
}
http
  .createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, "http://localhost").pathname)
    if (!url.startsWith(BASE)) return res.writeHead(302, { location: BASE }).end()
    const file = path.join(PUBLIC, url.slice(BASE.length))
    const inside = file === PUBLIC + path.sep || file.startsWith(PUBLIC + path.sep) || file === PUBLIC
    const found = inside && [file, file + ".html", path.join(file, "index.html")].find((f) => fs.statSync(f, { throwIfNoEntry: false })?.isFile())
    send(res, found ? 200 : 404, found || path.join(PUBLIC, "404.html"))
  })
  .listen(PORT, "127.0.0.1", () => console.log(`Ready: http://localhost:${PORT}${BASE}`))
