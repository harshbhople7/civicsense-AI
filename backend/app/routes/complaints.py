from flask import Blueprint, current_app, request

from ..errors import ApiError, validation_error
from ..extensions import db
from ..models import CATEGORIES, STATUSES
from ..responses import created, ok
from ..security import current_user, login_required, role_required
from ..services import complaints as svc
from ..services.images import ImageRejected, delete_image, prepare_image
from ..validation import Fields, json_body

complaints_bp = Blueprint("complaints", __name__, url_prefix="/complaints")


def _require_multipart():
    if request.mimetype != "multipart/form-data":
        raise ApiError(415, "unsupported_media_type", "Send the request as multipart/form-data.")


def _load(raw_id: str):
    complaint_id = svc.parse_public_id(raw_id)
    if complaint_id is None:
        raise ApiError(404, "not_found", "No complaint with that ID exists.")
    return complaint_id


@complaints_bp.post("")
@role_required("citizen")
def submit_complaint():
    """Submit a complaint with its photo in one multipart request."""
    _require_multipart()
    f = Fields(request.form)
    f.choice("category", CATEGORIES, label="issue type")
    f.text("description", min_len=10, max_len=500, label="description")
    f.number("latitude", minimum=-90, maximum=90)
    f.number("longitude", minimum=-180, maximum=180)
    f.text("address", max_len=160, required=False, label="address")

    prepared = None
    try:
        prepared = prepare_image(request.files.get("photo"), current_app.config["MAX_IMAGE_BYTES"])
    except ImageRejected as exc:
        f.errors["photo"] = str(exc)
    values = f.done()

    complaint = svc.create_complaint(
        current_user(), values, prepared, upload_dir=current_app.config["UPLOAD_DIR"], radius_m=current_app.config["DUPLICATE_RADIUS_M"]
    )
    return created(svc.serialize(complaint))


@complaints_bp.get("/mine")
@role_required("citizen")
def my_complaints():
    items = svc.list_mine(current_user().user_id)
    return ok(svc.serialize_many(items, with_history=True), meta={"count": len(items)})


@complaints_bp.get("/nearby")
@role_required("citizen")
def nearby():
    f = Fields(request.args)
    f.number("lat", minimum=-90, maximum=90)
    f.number("lng", minimum=-180, maximum=180)
    values = f.done()
    items, extra = svc.list_nearby(values["lat"], values["lng"], exclude_user_id=current_user().user_id)
    return ok(svc.serialize_many(items, extra=extra), meta={"count": len(items)})


@complaints_bp.get("/<raw_id>")
@login_required
def get_complaint(raw_id):
    return ok(svc.serialize(svc.get_complaint(_load(raw_id))))


@complaints_bp.patch("/<raw_id>/status")
@role_required("admin")
def update_status(raw_id):
    complaint = svc.get_complaint(_load(raw_id))
    body = json_body()
    f = Fields(body)
    status = f.choice("status", STATUSES)
    f.text("note", max_len=500, required=False, label="note")
    values = f.done()
    updated = svc.update_status(complaint, status, values.get("note"), current_user())
    return ok(svc.serialize(updated))


@complaints_bp.put("/<raw_id>/image")
@login_required
def upload_image(raw_id):
    """Replace a complaint's photo. Allowed for the citizen who filed it and for admins."""
    _require_multipart()
    complaint = svc.get_complaint(_load(raw_id), with_history=False)
    user = current_user()
    if user.role != "admin" and complaint.user_id != user.user_id:
        raise ApiError(403, "forbidden", "You can only change the photo of your own complaints.")
    try:
        prepared = prepare_image(request.files.get("photo"), current_app.config["MAX_IMAGE_BYTES"])
    except ImageRejected as exc:
        raise validation_error({"photo": str(exc)}) from None
    svc.replace_image(complaint, prepared, current_app.config["UPLOAD_DIR"])
    return ok(svc.serialize(svc.get_complaint(complaint.complaint_id)))
