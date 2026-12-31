import mimetypes
import os
from dataclasses import dataclass, field

from .errors import NotFound, ShareError
from .listing import folder_page
from .paths import locate


@dataclass
class Response:
    status: int
    headers: dict = field(default_factory=dict)
    body: bytes = b""


class App:
    def __init__(self, folder):
        self.folder = folder

    def handle(self, method, link):
        if method not in ("GET", "HEAD"):
            return Response(405, {"Allow": "GET, HEAD"})
        try:
            response = self._show(link)
        except ShareError as error:
            return Response(error.status)
        response.headers["Content-Length"] = str(len(response.body))
        if method == "HEAD":
            response.body = b""
        return response

    def _show(self, link):
        path = locate(self.folder, link)
        if os.path.isdir(path):
            page = folder_page(path, link).encode("utf-8", "surrogateescape")
            return Response(200, {"Content-Type": "text/html; charset=utf-8"}, page)
        try:
            with open(path, "rb") as file:
                body = file.read()
        except (FileNotFoundError, NotADirectoryError):
            raise NotFound(link) from None
        kind = mimetypes.guess_type(path)[0] or "application/octet-stream"
        return Response(200, {"Content-Type": kind}, body)
