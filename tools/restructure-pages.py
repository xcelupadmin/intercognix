#!/usr/bin/env python3
"""Apply the folio restructure chrome to specimen pages, the catalogue, and the old candidate URL."""

import html
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[1]
APP = "https://app.intercognix.com/request"

NAV = """<header class="running-head">
  <a class="mark" href="index.html"><img src="intercognix-mark.png" width="173" height="96" alt="">Intercognix</a>
  <nav aria-label="Site">
    <a href="how-it-works.html">How it works</a>
    <a href="specimens.html"{examples}>Examples</a>
    <a href="index.html#conversation">The conversation</a>
    <a href="about.html">About</a>
    <a href="partners.html">Partners</a>
    <a href="contact.html">Contact</a>
    <a class="nav-cta" href="{app}">Request access</a>
  </nav>
</header>"""

FOOT_LINKS = """  <p class="f-links">
    <a href="index.html">The folio</a>
    <a href="specimens.html">Examples</a>
    <a href="index.html#conversation">The conversation</a>
    <a href="contact.html">Contact</a>
    <a href="{app}">Request access</a>
  </p>"""


def textify(fragment: str) -> str:
    fragment = html.unescape(re.sub(r"<[^>]+>", "", fragment))
    return re.sub(r"\s+", " ", fragment).strip()


def short_hall(value: str) -> str:
    value = textify(value)
    for sep in (" — ", " – ", " ("):
        if sep in value:
            value = value.split(sep, 1)[0]
            break
    value = value.strip(" .")
    if len(value) > 52:
        value = value[:49].rsplit(" ", 1)[0]
    return value


def grab(page: str, label: str) -> str:
    match = re.search(rf"<dt>{re.escape(label)}</dt><dd>(.*?)</dd>", page, re.S)
    return textify(match.group(1)) if match else ""


def clip(value: str, limit: int = 280) -> str:
    if len(value) <= limit:
        return value
    cut = value[: limit - 1].rsplit(" ", 1)[0]
    return cut + "…"


def nav(examples: bool = False) -> str:
    return NAV.format(examples=' aria-current="page"' if examples else "", app=APP)


def ensure_css(page: str) -> str:
    if 'href="folio.css"' in page:
        return page
    return page.replace("</head>", '<link rel="stylesheet" href="folio.css">\n</head>', 1)


def replace_header(page: str, examples: bool = False) -> str:
    return re.sub(
        r"<header class=\"running-head\">.*?</header>",
        nav(examples),
        page,
        count=1,
        flags=re.S,
    )


def replace_footer_links(page: str) -> str:
    return re.sub(
        r'<p class="f-links">.*?</p>',
        FOOT_LINKS.format(app=APP),
        page,
        count=1,
        flags=re.S,
    )


def specimen_numbers():
    return list(range(1, 56))


def transform_specimen(number: int) -> None:
    path = ROOT / f"intercognix-{number:04d}.html"
    page = path.read_text()
    page = ensure_css(page)
    page = page.replace('content="website"', 'content="article"', 1)
    page = replace_header(page)
    page = replace_footer_links(page)

    hall_a = grab(page, "Hall A")
    hall_b = grab(page, "Hall B")
    bridge = grab(page, "The bridge (X)")
    question = grab(page, "Emergent question")
    status = grab(page, "Status")
    fields = f"{short_hall(hall_a)} × {short_hall(hall_b)}"

    headings = []
    ids = ["hall-a", "hall-b", "bridge", "question", "test", "record"]
    sections = list(re.finditer(r"<section(\s[^>]*)?>", page))
    # Title block is outside sections. The six specimen sections follow.
    body_sections = []
    for match in sections:
        body_sections.append(match)
    if len(body_sections) < 6:
        raise SystemExit(f"{path.name}: expected 6 sections, found {len(body_sections)}")

    # Add ids to the six content sections, from the end so offsets stay valid.
    for match, sid in zip(reversed(body_sections[:6]), reversed(ids)):
        tag = match.group(0)
        if "id=" in tag:
            continue
        new_tag = tag[:-1] + f' id="{sid}">'
        page = page[: match.start()] + new_tag + page[match.end() :]

    for sid, match in zip(ids, re.finditer(r"<h2[^>]*>(.*?)</h2>", page, re.S)):
        headings.append((sid, textify(match.group(1))))
    # The record block has no h2; add it to the contents.
    headings.append(("record", "The record"))

    toc = ['<nav class="in-page" aria-label="Contents of this specimen">',
           '<div>',
           '<span class="toc-label">Contents</span>',
           "<ol>"]
    for sid, label in headings:
        toc.append(f'<li><a href="#{sid}">{html.escape(label)}</a></li>')
    toc += ["</ol>", "</div>", "</nav>"]

    glance = f"""<aside class="glance" id="glance">
  <div class="glance-box">
    <span class="glance-kicker">At a glance</span>
    <p class="glance-fields">{html.escape(fields)}</p>
    <dl>
      <dt>Hall A</dt><dd>{html.escape(clip(hall_a, 220))}</dd>
      <dt>Hall B</dt><dd>{html.escape(clip(hall_b, 220))}</dd>
      <dt>Bridge</dt><dd>{html.escape(clip(bridge, 240))}</dd>
      <dt>Question</dt><dd>{html.escape(clip(question, 240))}</dd>
      <dt>Status</dt><dd>{html.escape(clip(status, 180))}</dd>
    </dl>
  </div>
</aside>"""

    prev_link = (
        f'<a href="intercognix-{number-1:04d}.html">← № {number-1:04d}</a>'
        if number > 1 else "<span></span>"
    )
    next_link = (
        f'<a class="grow" href="intercognix-{number+1:04d}.html">№ {number+1:04d} →</a>'
        if number < 55 else ""
    )
    pager = f"""<nav class="specimen-pager" aria-label="Catalogue">
  <a href="specimens.html">← Catalogue</a>
  {prev_link}
  {next_link}
</nav>"""

    close = f"""<section class="close-cta" id="close">
  <div class="close-cta-box">
    <span class="sc">A problem like this</span>
    <p>Have a problem like this? Request access to the Discovery Engine, or write with the field, the stuck problem, and the institution.</p>
    <p class="actions">
      <a class="btn" href="{APP}">Request access</a>
      <a class="btn-quiet" href="contact.html">Contact</a>
    </p>
  </div>
</section>"""

    page = re.sub(
        r'<aside class="id-strip">.*?</aside>',
        pager,
        page,
        count=1,
        flags=re.S,
    )

    if 'id="glance"' not in page:
        page = page.replace(
            "</div>\n\n  <!-- I. THE FIRST KNOWN THING -->",
            "</div>\n\n" + glance + "\n" + "\n".join(toc) + "\n\n  <!-- I. THE FIRST KNOWN THING -->",
            1,
        )
        if 'id="glance"' not in page:
            page = re.sub(
                r'(<div class="titleblock">.*?</div>)',
                r"\1\n\n" + glance + "\n" + "\n".join(toc),
                page,
                count=1,
                flags=re.S,
            )

    if 'id="close"' not in page:
        page = page.replace("</main>", close + "\n\n</main>", 1)

    path.write_text(page)


def transform_catalogue() -> None:
    path = ROOT / "specimens.html"
    page = path.read_text()
    page = ensure_css(page)
    page = replace_header(page, examples=True)
    page = replace_footer_links(page)
    page = re.sub(
        r'<aside class="id-strip">.*?</aside>',
        '<aside class="id-strip">The working record of the Discovery Engine. Every entry remains a candidate until scrutiny says otherwise.</aside>',
        page,
        count=1,
        flags=re.S,
    )

    # Search and filters above the chart.
    consult = re.search(r'<div class="consult">.*?</div>\s*<p class="count" id="count"></p>', page, re.S)
    tally = re.search(r'<section class="tally".*?</section>', page, re.S)
    if not consult or not tally:
        raise SystemExit("catalogue blocks missing")
    consult_html = consult.group(0)
    tally_html = tally.group(0)
    page = page.replace(consult_html, "", 1)
    page = page.replace(tally_html, consult_html + "\n\n" + tally_html, 1)

    # Normalize 0027–0055 labels from each specimen's own halls.
    def repl_row(match):
        href = match.group(1)
        number = int(re.search(r"(\d+)", href).group(1))
        if number < 27 or number > 55:
            return match.group(0)
        specimen = (ROOT / f"intercognix-{number:04d}.html").read_text()
        label = f"{short_hall(grab(specimen, 'Hall A'))} × {short_hall(grab(specimen, 'Hall B'))}"
        return re.sub(
            r'<span class="rh">.*?</span>',
            f'<span class="rh">{html.escape(label)}</span>',
            match.group(0),
            count=1,
            flags=re.S,
        )

    page = re.sub(
        r'<a class="cat-row" href="(intercognix-\d+\.html)".*?</a>',
        repl_row,
        page,
        flags=re.S,
    )

    filter_css = """
  .consult input{min-height:44px}
  .lg-item{width:100%;background:none;border:none;cursor:pointer;text-align:left;font:inherit;min-height:40px;padding:.15rem 0}
  .lg-item[aria-pressed="true"] .lg-name{color:var(--red-ink)}
  .filter-note{max-width:64rem;margin:0 auto;padding:0 clamp(1.25rem,4vw,2.5rem) .6rem;font-style:italic;color:var(--ink-faded);font-size:.95rem}
"""
    if ".lg-item[aria-pressed" not in page:
        page = page.replace("</style>", filter_css + "</style>", 1)

    if 'id="filterNote"' not in page:
        page = page.replace(
            '<p class="count" id="count"></p>',
            '<p class="count" id="count"></p>\n<p class="filter-note" id="filterNote" hidden></p>',
            1,
        )

    old_filter = """  function filter(){
    const terms = q.value.trim().toLowerCase().split(/\\s+/).filter(Boolean);
    let shown = 0;
    const all = rows();
    all.forEach(r => {
      const hay = (r.dataset.s || '') + ' ' + r.textContent.toLowerCase();
      const hit = terms.every(t => hay.includes(t));
      r.style.display = hit ? '' : 'none';
      if (hit) shown++;
    });
    cat.classList.toggle('no-match', shown === 0);
    updateCount(shown, all.length);
  }"""
    new_filter = """  let family = '';
  function filter(){
    const terms = q.value.trim().toLowerCase().split(/\\s+/).filter(Boolean);
    let shown = 0;
    const all = rows();
    all.forEach(r => {
      const hay = (r.dataset.s || '') + ' ' + r.textContent.toLowerCase();
      const cats = (r.dataset.cat || '').split(/\\s+/);
      const hit = terms.every(t => hay.includes(t)) && (!family || cats.includes(family));
      r.style.display = hit ? '' : 'none';
      if (hit) shown++;
    });
    cat.classList.toggle('no-match', shown === 0);
    updateCount(shown, all.length);
    const note = document.getElementById('filterNote');
    if (note){
      note.hidden = !family;
      note.textContent = family ? 'Showing specimens whose halls include this family. Choose the family again to clear.' : '';
    }
  }
  window.intercognixFilter = { setFamily(next){ family = family === next ? '' : next; filter(); }, current(){ return family; } };"""
    if old_filter not in page:
        raise SystemExit("catalogue filter function not found")
    page = page.replace(old_filter, new_filter, 1)

    old_legend = """      html += '<p class="lg-item">' +
              '<span class="lg-sw" style="background:' + f[2] + '"></span>' +
              '<span class="lg-name">' + f[1] + '</span>' +
              '<span class="lg-n">' + n + ' · ' + pct(n) + '%</span></p>';"""
    new_legend = """      html += '<button type="button" class="lg-item" data-family="' + f[0] + '" aria-pressed="false">' +
              '<span class="lg-sw" style="background:' + f[2] + '"></span>' +
              '<span class="lg-name">' + f[1] + '</span>' +
              '<span class="lg-n">' + n + ' · ' + pct(n) + '%</span></button>';"""
    if old_legend not in page:
        raise SystemExit("legend markup not found")
    page = page.replace(old_legend, new_legend, 1)
    page = page.replace(
        "    leg.innerHTML = html;",
        """    leg.innerHTML = html;
    leg.querySelectorAll('button[data-family]').forEach(function(btn){
      btn.addEventListener('click', function(){
        if (window.intercognixFilter) window.intercognixFilter.setFamily(btn.getAttribute('data-family'));
        var current = window.intercognixFilter ? window.intercognixFilter.current() : '';
        leg.querySelectorAll('button[data-family]').forEach(function(other){
          other.setAttribute('aria-pressed', other.getAttribute('data-family') === current ? 'true' : 'false');
        });
      });
    });""",
        1,
    )

    path.write_text(page)


def write_redirect() -> None:
    (ROOT / "intercognix-candidate-01.html").write_text("""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Moved · Intercognix № 0001</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="https://intercognix.com/intercognix-0001.html">
<meta http-equiv="refresh" content="0; url=intercognix-0001.html">
</head>
<body>
<p>This candidate is now <a href="intercognix-0001.html">Intercognix № 0001</a>.</p>
</body>
</html>
""")


def main():
    for number in specimen_numbers():
        transform_specimen(number)
    transform_catalogue()
    write_redirect()
    print("restructured 55 specimens, catalogue, and candidate redirect")


if __name__ == "__main__":
    main()
