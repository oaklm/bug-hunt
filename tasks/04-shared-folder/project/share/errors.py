class ShareError(Exception):
    status = 500


class Forbidden(ShareError):
    status = 403


class NotFound(ShareError):
    status = 404
