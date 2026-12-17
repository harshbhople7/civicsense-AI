import re

from flask import Blueprint, current_app, send_from_directory

from ..errors import ApiError
from ..security import login_required
from ..services.images import EXT_TO_MIME, SAFE_NAME_PATTERN

uploads_bp = Blueprint("uploads", __name__, url_prefix="/uploads")
_SAFE_NAME = re.compile(SAFE_NAME_PATTERN)


@uploads_bp.get("/<filename>")
@login_required
def serve(filename):
    # Only names this server generated (32 hex chars + known extension) are ever served: no path tricks.
    if not _SAFE_NAME.fullmatch(filename):
        raise ApiError(404, "not_found", "Image not found.")
    response = send_from_directory(current_app.config["UPLOAD_DIR"], filename, mimetype=EXT_TO_MIME[filename.rsplit(".", 1)[1]], max_age=3600)
    response.headers["Cache-Control"] = "private, max-age=3600"
    return response
