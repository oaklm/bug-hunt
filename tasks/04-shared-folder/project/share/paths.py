"""From the link in a request to a place on the disk, and back."""

import os
from urllib.parse import quote, unquote

from .errors import Forbidden, NotFound


def locate(folder, link):
    """The full path that a link points to."""
    name = unquote(link.split("?", 1)[0]).lstrip("/")
    if "\0" in name:
        raise NotFound(link)
    folder = os.path.realpath(folder)
    path = os.path.realpath(os.path.join(folder, name))
    if not path.startswith(folder):
        raise Forbidden(link)
    return path


def link_to(link, name):
    """The link to an entry of the folder that `link` shows."""
    return f"{link.split('?', 1)[0].rstrip('/')}/{quote(name)}"
