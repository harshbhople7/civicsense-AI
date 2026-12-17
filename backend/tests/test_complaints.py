import io
import os

from sqlalchemy import text

from app.extensions import db

from .conftest import png_bytes, submit


def test_submit_complaint_end_to_end(citizen, app):
    r = submit(citizen)
    assert r.status_code == 201
    c = r.get_json()["data"]
    assert c["id"].startswith("CS-") and c["category"] == "pothole" and c["status"] == "pending"
    assert c["location"] == {"lat": 12.9784, "lng": 77.6408, "address": "80 Feet Rd, Indiranagar"}
    assert c["priorityScore"] == 55 and c["duplicateCount"] == 0
    assert c["aiConfidence"] is None and c["detectedCategory"] is None and c["aiStatus"] == "pending"  # no fake AI
    assert [h["status"] for h in c["history"]] == ["pending"] and c["history"][0]["by"] == "Citizen"

    # the image path is saved in MySQL and the file exists on disk
    with app.app_context():
        path = db.session.execute(text("SELECT image_path FROM complaints")).scalar()
        analysis = db.session.execute(text("SELECT detected_category, confidence, priority_score FROM ai_analysis")).one()
    assert os.path.isfile(os.path.join(app.config["UPLOAD_DIR"], path))
    assert tuple(analysis) == (None, None, 55)
    assert c["photoUrl"] == f"/api/uploads/{path}"


def test_submit_validation_reports_every_bad_field(citizen):
    r = submit(citizen, category="road", description="short", latitude="95", longitude="abc", photo=None)
    assert r.status_code == 422
    assert set(r.get_json()["error"]["fields"]) == {"category", "description", "latitude", "longitude", "photo"}


def test_submit_rejects_nan_and_infinity_coordinates(citizen):
    for bad in ("nan", "inf", "-inf", "1e999"):
        assert submit(citizen, latitude=bad).status_code == 422, bad


def test_submit_requires_multipart(citizen):
    r = citizen.post("/api/complaints", json={"category": "pothole"})
    assert r.status_code == 415


def test_failed_submission_leaves_no_file_and_no_row(citizen, app):
    submit(citizen, description="x")  # invalid
    with app.app_context():
        assert db.session.execute(text("SELECT COUNT(*) FROM complaints")).scalar() == 0
    assert os.listdir(app.config["UPLOAD_DIR"]) == []


def test_sql_and_html_in_text_fields_are_stored_inertly(citizen, app):
    nasty = "'); DROP TABLE complaints;-- <script>alert(1)</script>"
    r = submit(citizen, description=nasty + " pothole", address=nasty[:100])
    assert r.status_code == 201
    assert r.get_json()["data"]["description"].startswith("'); DROP TABLE")  # returned as plain JSON text
    with app.app_context():
        assert db.session.execute(text("SELECT COUNT(*) FROM complaints")).scalar() == 1


def test_citizen_sees_only_their_own_complaints(citizen, other_citizen):
    mine = submit(citizen).get_json()["data"]["id"]
    theirs = submit(other_citizen, latitude="13.5", longitude="77.0").get_json()["data"]["id"]
    ids = [c["id"] for c in citizen.get("/api/complaints/mine").get_json()["data"]]
    assert ids == [mine] and theirs not in ids
    assert "history" in citizen.get("/api/complaints/mine").get_json()["data"][0]


def test_get_by_id_accepts_prefixed_or_numeric_ids(citizen):
    cid = submit(citizen).get_json()["data"]["id"]
    number = cid.split("-")[1]
    for form in (cid, cid.lower(), number):
        r = citizen.get(f"/api/complaints/{form}")
        assert r.status_code == 200 and r.get_json()["data"]["id"] == cid


def test_get_unknown_complaint_is_404(citizen):
    r = citizen.get("/api/complaints/CS-424242")
    assert r.status_code == 404 and r.get_json()["error"]["code"] == "not_found"


def test_complaint_details_do_not_expose_the_reporter(citizen, other_citizen):
    cid = submit(citizen).get_json()["data"]["id"]
    body = other_citizen.get(f"/api/complaints/{cid}").get_json()["data"]
    assert "email" not in str(body) and "user" not in " ".join(body.keys()).lower()


def test_admin_list_filters_and_pagination(citizen, admin):
    submit(citizen, category="pothole", latitude="12.90", longitude="77.50")
    submit(citizen, category="garbage", latitude="12.95", longitude="77.55", description="Bins overflowing onto the lane again.")
    submit(citizen, category="streetlight", latitude="13.00", longitude="77.60", address="Park Avenue", description="Three lamps are dark near the park.")
    everything = admin.get("/api/admin/complaints").get_json()
    assert everything["meta"]["total"] == 3 and len(everything["data"]) == 3
    assert [c["priorityScore"] for c in everything["data"]] == sorted([c["priorityScore"] for c in everything["data"]], reverse=True)

    assert len(admin.get("/api/admin/complaints?category=garbage").get_json()["data"]) == 1
    assert len(admin.get("/api/admin/complaints?priority=medium").get_json()["data"]) == 3  # 55/40/45 -> 40-69 is medium
    assert len(admin.get("/api/admin/complaints?priority=high").get_json()["data"]) == 0
    assert len(admin.get("/api/admin/complaints?q=park").get_json()["data"]) == 1
    page = admin.get("/api/admin/complaints?limit=2&page=2").get_json()
    assert len(page["data"]) == 1 and page["meta"] == {"total": 3, "page": 2, "limit": 2}


def test_admin_list_rejects_bad_filters(admin):
    for qs in ("status=bogus", "category=x", "priority=urgent", "limit=0", "limit=999", "page=-1"):
        assert admin.get(f"/api/admin/complaints?{qs}").status_code == 422, qs


def test_admin_search_treats_wildcards_literally(citizen, admin):
    submit(citizen)
    assert admin.get("/api/admin/complaints?q=%25").get_json()["meta"]["total"] == 0  # '%' is not a wildcard


def test_nearby_excludes_own_and_resolved_and_sorts_by_distance(citizen, other_citizen, admin):
    submit(citizen)  # own: excluded
    far = submit(other_citizen, latitude="12.9900", longitude="77.6408", description="Another large pothole on the main road.").get_json()["data"]["id"]
    near = submit(other_citizen, category="garbage", latitude="12.9790", longitude="77.6410", description="Garbage pile growing beside the wall.").get_json()["data"]["id"]
    done = submit(other_citizen, category="streetlight", latitude="12.9785", longitude="77.6409", description="Lamp replaced already, was broken.").get_json()["data"]["id"]
    admin.patch(f"/api/complaints/{done}/status", json={"status": "resolved"})
    r = citizen.get("/api/complaints/nearby?lat=12.9784&lng=77.6408")
    data = r.get_json()["data"]
    assert [c["id"] for c in data] == [near, far]
    assert data[0]["distanceKm"] < data[1]["distanceKm"]
    assert citizen.get("/api/complaints/nearby?lat=999&lng=1").status_code == 422


def test_upload_image_replaces_photo_and_deletes_old_file(citizen, app):
    created = submit(citizen).get_json()["data"]
    old_file = created["photoUrl"].rsplit("/", 1)[1]
    r = citizen.put(f"/api/complaints/{created['id']}/image", data={"photo": (io.BytesIO(png_bytes(80, 60, (200, 10, 10))), "new.png")}, content_type="multipart/form-data")
    assert r.status_code == 200
    new_file = r.get_json()["data"]["photoUrl"].rsplit("/", 1)[1]
    assert new_file != old_file
    files = os.listdir(app.config["UPLOAD_DIR"])
    assert files == [new_file]
    with app.app_context():
        assert db.session.execute(text("SELECT image_path FROM complaints")).scalar() == new_file


def test_only_owner_or_admin_can_replace_image(citizen, other_citizen, admin):
    cid = submit(citizen).get_json()["data"]["id"]
    body = lambda: {"photo": (io.BytesIO(png_bytes()), "x.png")}  # noqa: E731
    assert other_citizen.put(f"/api/complaints/{cid}/image", data=body(), content_type="multipart/form-data").status_code == 403
    assert admin.put(f"/api/complaints/{cid}/image", data=body(), content_type="multipart/form-data").status_code == 200


def test_replace_image_with_invalid_file_keeps_original(citizen, app):
    created = submit(citizen).get_json()["data"]
    r = citizen.put(f"/api/complaints/{created['id']}/image", data={"photo": (io.BytesIO(b"not an image"), "x.png")}, content_type="multipart/form-data")
    assert r.status_code == 422 and "photo" in r.get_json()["error"]["fields"]
    assert os.listdir(app.config["UPLOAD_DIR"]) == [created["photoUrl"].rsplit("/", 1)[1]]
