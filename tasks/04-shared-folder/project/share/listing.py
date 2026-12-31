import html
import os

from .paths import link_to


def folder_page(path, link):
    """A page with a link to everything in a folder. Folders come first."""
    with os.scandir(path) as entries:
        found = sorted((not entry.is_dir(), entry.name) for entry in entries)
    rows = []
    for is_file, name in found:
        shown = html.escape(name if is_file else f"{name}/")
        rows.append(f'<li><a href="{html.escape(link_to(link, name))}">{shown}</a></li>')
    return "<!doctype html>\n<ul>\n" + "\n".join(rows) + "\n</ul>\n"
