import io
import os
import re

from PIL import Image

from .conftest import png_bytes, submit


def _photo(client, content, filename):
    return submit(client, photo=(io.BytesIO(content), filename))


def test_accepts_jpeg_png_and_webp(citizen):
    for fmt, name in (("JPEG", "a.jpg"), ("PNG", "a.png"), ("WEBP", "a.webp")):
        r = _photo(citizen, png_bytes(fmt=fmt), name)
        assert r.status_code == 201, (fmt, r.get_json())


def test_rejects_disallowed_extensions_even_with_valid_image_bytes(citizen):
    for name in ("shell.php", "x.svg", "x.gif", "x.bmp", "x.exe", "noextension"):
        r = _photo(citizen, png_bytes(), name)
        assert r.status_code == 422, name
        assert "photo" in r.get_json()["error"]["fields"]


def test_rejects_non_image_content_disguised_as_png(citizen):
    for payload in (b"<?php system($_GET['c']); ?>", b"<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>", b"GIF89a....", b"%PDF-1.4 fake"):
        r = _photo(citizen, payload, "innocent.png")
        assert r.status_code == 422, payload[:12]


def test_rejects_empty_and_truncated_files(citizen):
    assert _photo(citizen, b"", "empty.png").status_code == 422
    assert _photo(citizen, png_bytes()[:40], "cut.png").status_code == 422


def test_rejects_gif_even_when_named_png(citizen):
    buffer = io.BytesIO()
    Image.new("RGB", (10, 10), "red").save(buffer, format="GIF")
    assert _photo(citizen, buffer.getvalue(), "sneaky.png").status_code == 422


def test_rejects_file_over_the_size_limit(citizen, app):
    app.config["MAX_IMAGE_BYTES"] = 5 * 1024
    try:
        noisy = io.BytesIO()
        Image.frombytes("RGB", (200, 200), os.urandom(200 * 200 * 3)).save(noisy, format="PNG")  # incompressible
        r = _photo(citizen, noisy.getvalue(), "big.png")
        assert r.status_code == 422 and "larger than" in r.get_json()["error"]["fields"]["photo"]
    finally:
        app.config["MAX_IMAGE_BYTES"] = 8 * 1024 * 1024


def test_rejects_request_body_over_the_hard_cap_with_413(citizen, app):
    app.config["MAX_CONTENT_LENGTH"] = 50 * 1024
    try:
        r = _photo(citizen, b"0" * (200 * 1024), "huge.png")
        assert r.status_code == 413 and r.get_json()["success"] is False
    finally:
        app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024


def test_stored_filename_is_random_and_ignores_client_name(citizen, app):
    for evil in ("../../etc/passwd.png", "..\\..\\windows\\evil.png", "a b;rm -rf.png", "%2e%2e%2fx.png", "ünïcode.png"):
        assert _photo(citizen, png_bytes(), evil).status_code == 201, evil
    stored = os.listdir(app.config["UPLOAD_DIR"])
    assert len(stored) == 5
    assert all(re.fullmatch(r"[a-f0-9]{32}\.png", name) for name in stored)
    assert not os.path.exists(os.path.join(app.config["UPLOAD_DIR"], "..", "..", "etc"))


def test_exif_gps_metadata_is_stripped(citizen, app):
    image = Image.new("RGB", (40, 40), "blue")
    exif = Image.Exif()
    exif[0x010F] = "SecretCameraMaker"
    exif[0x8825] = {1: "N", 2: (12.0, 58.0, 42.0)}  # GPS IFD
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", exif=exif)
    assert b"SecretCameraMaker" in buffer.getvalue()
    assert _photo(citizen, buffer.getvalue(), "gps.jpg").status_code == 201
    saved = open(os.path.join(app.config["UPLOAD_DIR"], os.listdir(app.config["UPLOAD_DIR"])[0]), "rb").read()
    assert b"SecretCameraMaker" not in saved and len(Image.open(io.BytesIO(saved)).getexif()) == 0


def test_large_images_are_downscaled(citizen, app):
    r = _photo(citizen, png_bytes(3000, 2000), "wide.png")
    assert r.status_code == 201
    saved = Image.open(os.path.join(app.config["UPLOAD_DIR"], os.listdir(app.config["UPLOAD_DIR"])[0]))
    assert max(saved.size) == 2560


def test_decompression_bomb_is_rejected(citizen):
    bomb = io.BytesIO()
    Image.new("1", (12000, 12000)).save(bomb, format="PNG")  # 144 MP of nothing: tiny file, huge when decoded
    assert len(bomb.getvalue()) < 1_000_000
    r = _photo(citizen, bomb.getvalue(), "bomb.png")
    assert r.status_code == 422


def test_uploads_are_served_to_signed_in_users_only(citizen, client, app):
    url = submit(citizen).get_json()["data"]["photoUrl"]
    assert client.get(url).status_code == 401
    r = citizen.get(url)
    assert r.status_code == 200 and r.mimetype == "image/png" and r.headers["X-Content-Type-Options"] == "nosniff"
    Image.open(io.BytesIO(r.data)).verify()


def test_uploads_route_blocks_traversal_and_unknown_names(citizen, app):
    secret = os.path.join(os.path.dirname(app.config["UPLOAD_DIR"]), "secret.txt")
    open(secret, "w").write("top secret")
    for path in ("/api/uploads/../secret.txt", "/api/uploads/..%2Fsecret.txt", "/api/uploads/secret.txt", "/api/uploads/" + "a" * 32 + ".png", "/api/uploads/" + "a" * 32 + ".php"):
        assert citizen.get(path).status_code == 404, path
