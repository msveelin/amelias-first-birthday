"""
Turning a photograph off a guest's phone into something this site can keep.

Two features upload pictures: the photo scavenger hunt (FR-H5) and the gallery
(FR-W6). A photo is a photo, so there is one pipeline, and it lives in the app
that owns guest photographs rather than inside either feature.

Three things happen to every upload, and each of them matters for a reason
worth writing down.

**It is re-encoded rather than stored as it arrived.** A photo taken on a
phone carries EXIF metadata, and that metadata routinely includes the exact
GPS coordinates where it was taken, the device, and its serial number. This one
would be taken at a family's home, shown on a television, and kept afterwards
as a keepsake anyone with the link can open. Re-encoding through Pillow writes
a new file from the pixels alone, so none of that survives. Stripping specific
tags would not: formats carry the same information in several places, and the
list of places is not ours to keep up with.

**Orientation is applied before the metadata goes.** A phone does not rotate
the pixels it saves; it records "this is sideways" in the very EXIF tag we are
about to throw away. Strip first and every portrait photo at the party comes
out on its side.

**The file is given a random name.** Django serves `MEDIA_ROOT` as plain files,
so a photo's URL is readable by anybody who knows it. The hunt holds photos
back until the host has approved them, and the gallery holds uploads back until
an admin has — but an API that refuses to name a file cannot stop a file whose
name can be guessed. `mission-3-grace.jpg` can be guessed. A random name is
what actually makes "not public until approved" true.

The size and pixel caps are NFR-6: an upload is checked before it is decoded,
because deciding whether to trust a file by decoding it first is not a check.
"""
import uuid
from dataclasses import dataclass
from io import BytesIO

from django.conf import settings
from django.core.files.base import ContentFile
from PIL import Image, ImageOps, UnidentifiedImageError

#: The longest edge we keep, and the longest edge of the thumbnail.
#:
#: 1600 is enough for the TV's polaroid wall (its largest photo is 420px wide
#: on a 1280px screen, so twice over on a high-density panel) and for a
#: full-screen look on a phone. Keeping the original 4000px frame would mean
#: storing twenty times the bytes for pixels nothing in this site can show.
FULL_EDGE = 1600
THUMB_EDGE = 480

#: What a re-encoded photo is written as. JPEG at 86 is visually clean at these
#: sizes and a third of the bytes of 95.
QUALITY = 86
THUMB_QUALITY = 80

#: An upper bound on the pixels we will decode, whatever the file says.
#:
#: A few hundred kilobytes of PNG can describe a 30,000 x 30,000 image, which
#: becomes gigabytes of memory the moment it is decoded. The byte cap alone
#: does not catch that.
MAX_PIXELS = 50_000_000


class BadPhoto(Exception):
    """An upload we will not accept. The message is the code, not prose."""


@dataclass(frozen=True)
class Processed:
    """A photograph ready to be saved, in two sizes.

    `width` and `height` are the stored photo's, not the upload's: a template
    that reserves space for a picture has to be told the shape of the picture
    it will actually be given.
    """

    full: ContentFile
    thumb: ContentFile
    width: int
    height: int


def _stem() -> str:
    return uuid.uuid4().hex


def _encode(
    image: Image.Image, edge: int, quality: int, name: str
) -> tuple[ContentFile, tuple[int, int]]:
    """One JPEG, no larger than `edge` on its longest side, and its size."""
    copy = image.copy()
    copy.thumbnail((edge, edge), Image.Resampling.LANCZOS)
    buffer = BytesIO()
    # `optimize` costs a little time once and saves bytes on every view. The
    # photos go out over a garden's wifi to a television.
    copy.save(buffer, format="JPEG", quality=quality, optimize=True, progressive=True)
    return ContentFile(buffer.getvalue(), name=name), copy.size


def process(upload) -> Processed:
    """
    Check an uploaded file and return the two JPEGs to store.

    Raises `BadPhoto` with one of `too_big`, `not_an_image` or `image_too_large`.
    """
    size = getattr(upload, "size", None)
    if size is not None and size > settings.MAX_UPLOAD_BYTES:
        raise BadPhoto("too_big")

    data = upload.read()
    if len(data) > settings.MAX_UPLOAD_BYTES:
        # A file object that lied about its size, or did not know it.
        raise BadPhoto("too_big")
    if not data:
        raise BadPhoto("not_an_image")

    # `verify()` only reads the header, and it leaves the file unusable
    # afterwards, so the real open happens on a second copy of the bytes.
    try:
        Image.open(BytesIO(data)).verify()
        image = Image.open(BytesIO(data))
    except (UnidentifiedImageError, OSError, ValueError, SyntaxError):
        raise BadPhoto("not_an_image") from None

    width, height = image.size
    if width * height > MAX_PIXELS:
        raise BadPhoto("image_too_large")

    # Before the metadata goes: the rotation is in it.
    image = ImageOps.exif_transpose(image)
    # A phone may send HEIC-flavoured RGBA or a palette; JPEG takes neither.
    if image.mode not in ("RGB", "L"):
        image = image.convert("RGB")

    stem = _stem()
    full, kept = _encode(image, FULL_EDGE, QUALITY, f"{stem}.jpg")
    thumb, _ = _encode(image, THUMB_EDGE, THUMB_QUALITY, f"{stem}-thumb.jpg")
    return Processed(full=full, thumb=thumb, width=kept[0], height=kept[1])
