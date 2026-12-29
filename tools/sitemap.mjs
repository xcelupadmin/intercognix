#!/usr/bin/env node
// Rebuild sitemap.xml from whatever is actually in the repository.
//
//   node tools/sitemap.mjs
//
// Run it after adding a specimen. A sitemap is the only thing that tells a search engine a page
// exists without waiting for it to crawl there, and with fifty-odd specimens reachable only from
// the catalogue, the deep ones are the last to be found and the first to be dropped.
//
// lastmod comes from the file's last commit, not its mtime: a fresh clone gives every file today's
// date, and a sitemap that claims everything changed today is worse than one with no dates at all.

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..");
const SITE = "https://intercognix.com";

const gitDate = (file) => {
  try {
    const out = execFileSync("git", ["log", "-1", "--format=%cs", "--", file], { cwd: ROOT, encoding: "utf8" }).trim();
    return out || null;
  } catch { return null; }
};

const pages = [];
const add = (file, priority, changefreq) => {
  if (!fs.existsSync(path.join(ROOT, file))) return;
  pages.push({ file, priority, changefreq, lastmod: gitDate(file) });
};

// The folio first, then the public pages, then the catalogue, then every specimen newest-numbered first.
add("index.html", "1.0", "weekly");
add("how-it-works.html", "0.9", "monthly");
add("about.html", "0.7", "monthly");
add("partners.html", "0.7", "monthly");
add("contact.html", "0.7", "monthly");
add("specimens.html", "0.9", "daily");

const specimens = fs.readdirSync(ROOT)
  .filter((f) => /^intercognix-\d+\.html$/.test(f))
  .sort((a, b) => b.localeCompare(a));
for (const f of specimens) add(f, "0.8", "monthly");

const url = (p) => [
  "  <url>",
  `    <loc>${SITE}/${p.file === "index.html" ? "" : p.file}</loc>`,
  p.lastmod ? `    <lastmod>${p.lastmod}</lastmod>` : null,
  `    <changefreq>${p.changefreq}</changefreq>`,
  `    <priority>${p.priority}</priority>`,
  "  </url>",
].filter(Boolean).join("\n");

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemap.org/schemas/sitemap/0.9">
${pages.map(url).join("\n")}
</urlset>
`.replace("www.sitemap.org", "www.sitemaps.org");

fs.writeFileSync(path.join(ROOT, "sitemap.xml"), xml);

fs.writeFileSync(path.join(ROOT, "robots.txt"), `User-agent: *
Allow: /

Sitemap: ${SITE}/sitemap.xml
`);

console.log(`sitemap.xml: ${pages.length} pages (${specimens.length} specimens), robots.txt points at it`);
