"""Photo validation and storage.

Never trusts the client: the declared file name and MIME type are only a first filter. The bytes
must decode as a real JPEG/PNG/WebP, are size-limited, re-encoded (which strips EXIF/GPS
metadata and any appended payload) and saved under a random server-generated name.
"""
import io
import os
import uuid
import warnings
from dataclasses import dataclass

from PIL import Image, ImageOps, UnidentifiedImageError

Image.MAX_IMAGE_PIXELS = 40_000_000  # decompression-bomb guard (~40 megapixels)

ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png", "webp"}
FORMAT_TO_EXT = {"JPEG": "jpg", "PNG": "png", "WEBP": "webp"}
EXT_TO_MIME = {"jpg": "image/jpeg", "png": "image/png", "webp": "image/webp"}
MAX_DIMENSION = 2560
SAFE_NAME_PATTERN = r"^[a-f0-9]{32}\.(jpg|png|webp)$"


class ImageRejected(ValueError):
    """The upload is not an acceptable photo. The message is safe to show to the user."""


@dataclass
class PreparedImage:
    data: bytes
    ext: str


def prepare_image(storage, max_bytes: int) -> PreparedImage:
    if storage is None or not storage.filename:
        raise ImageRejected("A photo is required.")

    declared_ext = os.path.splitext(storage.filename)[1].lower().lstrip(".")
    if declared_ext not in ALLOWED_EXTENSIONS:
        raise ImageRejected("Only JPG, PNG or WebP photos are allowed.")

    raw = storage.stream.read(max_bytes + 1)
    if not raw:
        raise ImageRejected("The photo file is empty.")
    if len(raw) > max_bytes:
        raise ImageRejected(f"The photo is larger than {max_bytes // (1024 * 1024)} MB.")

    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            image = Image.open(io.BytesIO(raw))
            fmt = image.format
            if fmt not in FORMAT_TO_EXT:
                raise ImageRejected("Only JPG, PNG or WebP photos are allowed.")
            image.load()  # fully decode now so corrupt files fail here, not later
            image = ImageOps.exif_transpose(image)
    except ImageRejected:
        raise
    except (UnidentifiedImageError, Image.DecompressionBombError, Image.DecompressionBombWarning, OSError, SyntaxError, ValueError):
        raise ImageRejected("That file isn’t a valid image, or it is too large to process.") from None

    image.thumbnail((MAX_DIMENSION, MAX_DIMENSION))
    if fmt == "JPEG" and image.mode not in ("RGB", "L"):
        image = image.convert("RGB")

    out = io.BytesIO()
    save_args = {"quality": 88, "optimize": True} if fmt in ("JPEG", "WEBP") else {"optimize": True}
    image.save(out, format=fmt, **save_args)  # no exif= argument: metadata is dropped
    return PreparedImage(out.getvalue(), FORMAT_TO_EXT[fmt])


def write_image(prepared: PreparedImage, upload_dir: str) -> str:
    os.makedirs(upload_dir, exist_ok=True)
    filename = f"{uuid.uuid4().hex}.{prepared.ext}"  # server-generated: no client input in the path
    with open(os.path.join(upload_dir, filename), "xb") as handle:
        handle.write(prepared.data)
    return filename


def delete_image(upload_dir: str, filename: str | None) -> None:
    if not filename:
        return
    try:
        os.remove(os.path.join(upload_dir, os.path.basename(filename)))
    except OSError:
        pass
