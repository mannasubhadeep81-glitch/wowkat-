import { mkdir, copyFile, rm } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const out = new URL("../www/", import.meta.url);
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const file of ["index.html", "app.js", "styles.css", "supabase.js"]) {
  await copyFile(new URL(file, root), new URL(file, out));
}
console.log("WOWKAT web assets prepared in www/");
