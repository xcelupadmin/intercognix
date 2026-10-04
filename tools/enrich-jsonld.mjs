#!/usr/bin/env node
// Fill in the structured data every specimen page carries.
//
//   node tools/enrich-jsonld.mjs            # rewrite every specimen's JSON-LD
//   node tools/enrich-jsonld.mjs --check    # report what is missing, change nothing
//
// The pages already declare an Article with a headline, a description and a url. What they do not
// declare is when it was published, who published it, or what it is about in machine-readable
// terms — so a search engine has no date to show beside the result, nothing to attribute it to,
// and no subject terms beyond whatever it infers from the prose.
//
// datePublished comes from the file's first commit and dateModified from its last, because those
// are facts the repository actually knows. Keywords come from the catalogue row's own search text,
// which already names both halls of the library.

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..");
const CHECK = process.argv.includes("--check");
const SITE = "https://intercognix.com";

const git = (args, fallback = null) => {
  try { return execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim() || fallback; }
  catch { return fallback; }
};
const firstCommit = (f) => git(["log", "--diff-filter=A", "--format=%cs", "-1", "--", f]);
const lastCommit = (f) => git(["log", "-1", "--format=%cs", "--", f]);

// The catalogue row carries the search text for each specimen: both disciplines and the key terms.
const catalogue = fs.readFileSync(path.join(ROOT, "specimens.html"), "utf8");
const keywordsFor = (no) => {
  const row = new RegExp(`href="intercognix-${no}\\.html"[^>]*?data-s="([^"]*)"`, "s").exec(catalogue)
    || new RegExp(`href="intercognix-${no}\\.html"[\\s\\S]{0,200}?data-s="([^"]*)"`).exec(catalogue);
  if (!row) return null;
  // data-s opens with the specimen number and its title, which say nothing a search engine does not
  // already have from the headline. What follows is the useful part: both disciplines and the terms
  // of art on each side.
  const STOP = new Set(["that","this","with","from","what","when","where","which","their","there",
    "cannot","could","would","about","into","than","then","they","have","been","over","under","only",
    "more","most","same","such","does","done","after","before","while","both","each","other","every"]);
  const raw = String(row[1]).toLowerCase();
  const head = new Set(raw.split(/\s+/).slice(1, 9));
  const words = raw.replace(/^\d+\s*/, "").split(/\s+/)
    .filter((w) => w.length > 4 && !STOP.has(w) && !head.has(w));
  return [...new Set(words)].slice(0, 12).join(", ") || null;
};

const AUTHOR = { "@type": "Organization", name: "Intercognix", url: SITE + "/" };
const PUBLISHER = {
  "@type": "Organization", name: "Intercognix", url: SITE + "/",
  logo: { "@type": "ImageObject", url: SITE + "/intercognix-mark.png" },
};

let changed = 0, missing = 0, skipped = 0;
for (const file of fs.readdirSync(ROOT).filter((f) => /^intercognix-\d+\.html$/.test(f)).sort()) {
  const no = /(\d+)/.exec(file)[1];
  const src = fs.readFileSync(path.join(ROOT, file), "utf8");
  const m = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(src);
  if (!m) { console.log(`  ${file}: no JSON-LD block, skipped`); skipped++; continue; }

  let data;
  try { data = JSON.parse(m[1]); } catch { console.log(`  ${file}: JSON-LD does not parse, skipped`); skipped++; continue; }

  const published = firstCommit(file), modified = lastCommit(file);
  const want = {
    ...data,
    datePublished: published || data.datePublished,
    dateModified: modified || data.dateModified,
    author: data.author || AUTHOR,
    publisher: data.publisher || PUBLISHER,
    inLanguage: data.inLanguage || "en",
    isAccessibleForFree: true,
    mainEntityOfPage: data.mainEntityOfPage || { "@type": "WebPage", "@id": `${SITE}/${file}` },
  };
  const kw = keywordsFor(no);
  if (kw && !want.keywords) want.keywords = kw;
  // A candidate is explicitly not a finding, and the structured data should not imply otherwise.
  want.creativeWorkStatus = "Draft";

  const before = JSON.stringify(data), after = JSON.stringify(want);
  if (before === after) continue;
  missing++;
  if (CHECK) {
    const added = Object.keys(want).filter((k) => !(k in data));
    console.log(`  ${file}: would add ${added.join(", ") || "(values only)"}`);
    continue;
  }
  const block = `<script type="application/ld+json">\n${JSON.stringify(want, null, 2)}\n</script>`;
  fs.writeFileSync(path.join(ROOT, file), src.slice(0, m.index) + block + src.slice(m.index + m[0].length));
  changed++;
}

console.log(CHECK
  ? `${missing} specimen(s) would gain fields, ${skipped} skipped`
  : `enriched ${changed} specimen(s), ${skipped} skipped`);
