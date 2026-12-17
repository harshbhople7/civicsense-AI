from sqlalchemy import text

from app.extensions import db
from app.services.priority import compute_priority

from .conftest import submit


def _data(r):
    assert r.status_code in (200, 201), r.get_json()
    return r.get_json()["data"]


def test_priority_formula():
    assert compute_priority("pothole", 0) == 55
    assert compute_priority("garbage", 0) == 40
    assert compute_priority("streetlight", 0) == 45
    assert compute_priority("pothole", 1) == 67
    assert compute_priority("pothole", 2) == 79
    assert compute_priority("pothole", 10) == 90  # bonus is capped at 35


def test_nearby_same_category_report_is_merged_as_duplicate(citizen, other_citizen, admin, app):
    primary = _data(submit(citizen))
    dupe = _data(submit(other_citizen, latitude="12.97855", longitude="77.64085"))  # ~10 m away
    assert dupe["duplicateOf"] == primary["id"]
    refreshed = _data(admin.get(f"/api/complaints/{primary['id']}"))
    assert refreshed["duplicateCount"] == 1 and refreshed["duplicateOf"] is None
    assert refreshed["priorityScore"] == 67 and dupe["priorityScore"] == 67  # score shared across the group
    with app.app_context():
        row = db.session.execute(text("SELECT complaint_id, primary_complaint_id FROM duplicate_groups")).one()
    assert f"CS-{row[1]}" == primary["id"] and f"CS-{row[0]}" == dupe["id"]


def test_each_new_duplicate_raises_the_group_priority(citizen, other_citizen, admin):
    primary = _data(submit(citizen))
    for _ in range(2):
        _data(submit(other_citizen))
    group = _data(admin.get(f"/api/complaints/{primary['id']}"))
    assert group["duplicateCount"] == 2 and group["priorityScore"] == 79


def test_different_category_or_far_away_is_not_a_duplicate(citizen, other_citizen):
    _data(submit(citizen))
    assert _data(submit(other_citizen, category="garbage"))["duplicateOf"] is None
    assert _data(submit(other_citizen, latitude="12.9800"))["duplicateOf"] is None  # ~180 m away


def test_resolved_complaints_do_not_absorb_new_reports(citizen, other_citizen, admin):
    old = _data(submit(citizen))
    admin.patch(f"/api/complaints/{old['id']}/status", json={"status": "resolved"})
    assert _data(submit(other_citizen))["duplicateOf"] is None


def test_duplicates_attach_to_the_primary_not_to_other_duplicates(citizen, other_citizen):
    primary = _data(submit(citizen))
    first = _data(submit(other_citizen))
    second = _data(submit(other_citizen))
    assert first["duplicateOf"] == second["duplicateOf"] == primary["id"]


def test_update_status_records_history(citizen, admin, app):
    cid = _data(submit(citizen))["id"]
    r = admin.patch(f"/api/complaints/{cid}/status", json={"status": "in_progress", "note": "Crew dispatched."})
    body = _data(r)
    assert body["status"] == "in_progress"
    last = body["history"][-1]
    assert last["status"] == "in_progress" and last["note"] == "Crew dispatched." and last["by"] == "Authority"
    with app.app_context():
        rows = db.session.execute(text("SELECT old_status, new_status FROM status_history ORDER BY history_id")).all()
    assert [tuple(x) for x in rows] == [(None, "pending"), ("pending", "in_progress")]
    assert _data(citizen.get(f"/api/complaints/{cid}"))["status"] == "in_progress"  # citizen sees the change


def test_status_default_note_and_trimmed_note(citizen, admin):
    cid = _data(submit(citizen))["id"]
    assert _data(admin.patch(f"/api/complaints/{cid}/status", json={"status": "resolved", "note": "   "}))["history"][-1]["note"] == "Status changed to resolved."


def test_status_validation(citizen, admin):
    cid = _data(submit(citizen))["id"]
    assert admin.patch(f"/api/complaints/{cid}/status", json={"status": "deleted"}).status_code == 422
    assert admin.patch(f"/api/complaints/{cid}/status", json={}).status_code == 422
    assert admin.patch(f"/api/complaints/{cid}/status", json={"status": "resolved", "note": "x" * 501}).status_code == 422
    assert admin.patch(f"/api/complaints/{cid}/status", json={"status": ["resolved"]}).status_code == 422
    assert admin.patch(f"/api/complaints/{cid}/status", data="status=resolved").status_code == 415


def test_setting_the_same_status_is_a_conflict(citizen, admin):
    cid = _data(submit(citizen))["id"]
    r = admin.patch(f"/api/complaints/{cid}/status", json={"status": "pending"})
    assert r.status_code == 409 and r.get_json()["error"]["code"] == "conflict"


def test_status_of_unknown_complaint_is_404(admin):
    assert admin.patch("/api/complaints/CS-777777/status", json={"status": "resolved"}).status_code == 404


def test_resolving_primary_resolves_merged_duplicates_with_history(citizen, other_citizen, admin):
    primary = _data(submit(citizen))
    dupe = _data(submit(other_citizen))
    _data(admin.patch(f"/api/complaints/{primary['id']}/status", json={"status": "resolved", "note": "Patched."}))
    after = _data(other_citizen.get(f"/api/complaints/{dupe['id']}"))
    assert after["status"] == "resolved"
    assert "Updated together with" in after["history"][-1]["note"]


def test_stats_reflect_real_data(citizen, other_citizen, admin):
    a = _data(submit(citizen))
    _data(submit(other_citizen))  # duplicate of a
    g = _data(submit(citizen, category="garbage", latitude="13.0", longitude="77.0", description="Garbage heap near the lake shore."))
    admin.patch(f"/api/complaints/{g['id']}/status", json={"status": "resolved"})
    admin.patch(f"/api/complaints/{a['id']}/status", json={"status": "in_progress"})
    s = _data(admin.get("/api/admin/stats"))
    assert s["totals"] == {"total": 3, "pending": 0, "inProgress": 2, "resolved": 1, "highPriority": 0}
    assert {x["category"]: x["count"] for x in s["byCategory"]} == {"pothole": 2, "garbage": 1, "streetlight": 0}
    assert {x["status"]: x["count"] for x in s["byStatus"]} == {"pending": 0, "in_progress": 2, "resolved": 1}
    assert len(s["trend"]) == 8 and sum(w["reports"] for w in s["trend"]) == 3 and sum(w["resolved"] for w in s["trend"]) == 1
    assert s["trend"][-1]["reports"] == 3


def test_high_priority_counts_open_issues_only(citizen, other_citizen, admin):
    a = _data(submit(citizen))
    _data(submit(other_citizen))
    _data(submit(other_citizen))  # group of 3 -> score 79
    assert _data(admin.get("/api/admin/stats"))["totals"]["highPriority"] == 3
    admin.patch(f"/api/complaints/{a['id']}/status", json={"status": "resolved"})
    assert _data(admin.get("/api/admin/stats"))["totals"]["highPriority"] == 0


def test_public_impact_is_real_and_public(client, citizen, other_citizen, admin):
    empty = _data(client.get("/api/public/impact"))
    assert empty == {"reports": 0, "resolved": 0, "avgResponseHours": None, "duplicatesMerged": 0}
    a = _data(submit(citizen))
    _data(submit(other_citizen))
    admin.patch(f"/api/complaints/{a['id']}/status", json={"status": "resolved"})
    impact = _data(client.get("/api/public/impact"))
    assert impact["reports"] == 2 and impact["resolved"] == 2 and impact["duplicatesMerged"] == 1
    assert impact["avgResponseHours"] == 0  # resolved seconds after submission
