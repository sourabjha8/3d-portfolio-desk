"""Refresh the two published Portfolio IV article snapshots."""

from pathlib import Path
import re
from urllib.request import Request, urlopen


ROOT = Path(__file__).resolve().parents[1]
SOURCE = "https://sourabjha.framer.website"
PAGES = {
    "vitto": ("Vitto Money", "calmify", "Calmify"),
    "calmify": ("Calmify", "vitto", "Vitto"),
}

NAVIGATION = """<header class="desk-case-header"><nav class="desk-case-nav" aria-label="Portfolio navigation">
<a class="desk-case-home" href="/" aria-label="Sourab Jha, home"><img src="/stickers/cheer.svg" alt="" width="34" height="34"></a>
<div class="desk-case-links">
<a class="desk-case-back" href="/#selected-work" aria-current="true">{case_icon}Case Study</a>
<a class="desk-case-wide" href="/#experience">{experience_icon}Experience</a>
<a class="desk-case-wide" href="/#about-me">{about_icon}About Me</a>
<a class="desk-case-other" href="/{other}/">{other_name} <span aria-hidden="true">↗</span></a>
<span class="desk-case-progress" aria-hidden="true"></span></div>
<a class="desk-case-resume" href="/sourab-jha-product-design.pdf" target="_blank" rel="noopener" aria-label="Resume (opens in a new tab)">Resume <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M4 16 16 4M5 4h11v11" fill="none" stroke="currentColor" stroke-width="1.55"/></svg></a>
</nav></header>"""


def navigation(other, other_name):
    # Pull the icons from the desktop homepage to preserve their exact shapes and colors.
    homepage = (ROOT / "index.html").read_text(encoding="utf-8")
    icons = {}
    for name, section in (
        ("case_icon", "selected-work"),
        ("experience_icon", "experience"),
        ("about_icon", "about-me"),
    ):
        match = re.search(rf'<a class="ui-link" href="#{section}">\s*(<svg.*?</svg>)', homepage, re.S)
        if not match:
            raise ValueError(f"Desktop navigation icon missing: {section}")
        icons[name] = match.group(1)
    return NAVIGATION.format(other=other, other_name=other_name, **icons)


def apply_favicon(html):
    """Keep the imported pages' browser icons aligned with the homepage."""
    homepage = (ROOT / "index.html").read_text(encoding="utf-8")
    icon_pattern = r'<link\b[^>]*\brel="(?:icon|apple-touch-icon)"[^>]*>'
    icons = re.findall(icon_pattern, homepage)
    if not icons:
        raise ValueError("Homepage favicon links missing")
    head, body = html.split("</head>", 1)
    head = re.sub(icon_pattern, "", head)
    return head + "\n".join(icon.replace("%BASE_URL%", "/") for icon in icons) + "\n</head>" + body


def import_page(slug, title, other, other_name):
    request = Request(f"{SOURCE}/{slug}", headers={"User-Agent": "Mozilla/5.0"})
    with urlopen(request, timeout=60) as response:
        html = response.read().decode("utf-8")

    if 'id="main"' not in html or 'data-framer-hydrate-v2=' not in html:
        raise ValueError(f"Expected a published Framer article at {SOURCE}/{slug}")

    html = re.sub(
        r'<script\b[^>]*src="https://events\.framer\.com/script[^"]*"[^>]*></script>',
        "",
        html,
    )
    html = re.sub(
        r"<title>[^<]*</title>",
        f"<title>{title} — Sourab Jha | Case Study</title>",
        html,
        count=1,
    )
    html = html.replace("<html>", '<html lang="en">', 1)
    html = html.replace(
        'content="Made with Framer"',
        f'content="{title} product design case study by Sourab Jha."',
        1,
    )
    html = apply_favicon(html)
    html = html.replace(
        "</head>", '<link rel="stylesheet" href="/case-studies/navigation.css">\n</head>', 1
    )
    html = re.sub(
        r"<body([^>]*)>",
        lambda match: match.group(0) + "\n" + navigation(other, other_name),
        html,
        count=1,
    )
    html = html.replace(
        "</body>", '<script src="/case-studies/navigation.js" defer></script>\n</body>', 1
    )
    return re.sub(r"(?m)^[ \t]+$", "", html)


def main():
    # Retrieve and validate both snapshots before replacing the current copies.
    snapshots = {slug: import_page(slug, *values) for slug, values in PAGES.items()}
    for slug, html in snapshots.items():
        destination = ROOT / "public" / slug / "index.html"
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_text(html, encoding="utf-8")
        print(f"Updated {destination.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
