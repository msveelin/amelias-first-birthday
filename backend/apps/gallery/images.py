"""
Turning a photograph off a guest's phone into something this site can keep.

Two features upload pictures: the photo scavenger hunt (FR-H5) and the gallery
(FR-W6), and the memory timeline (FR-W5) uses the same path. A photo is a
photo, so there is one pipeline, and it lives in the app that owns guest
photographs rather than inside any one feature.

**Every upload is kept three times, and the reason is that two jobs were in
conflict.** The site has to move photographs over a garden's wifi to a
television and into a grid of a hundred tiles on a phone, which wants them
small. The family has to be able to download the photographs afterwards and
still have the photographs, which wants them untouched. One file cannot do
both, so there are three:

- `original` — full resolution, no quality thrown away. This is the keepsake,
  and the only one a download link should ever point at.
- `display` — the longest edge capped at 1600. Everything on screen uses this:
  the TV's largest polaroid is 420px wide on a 1280px screen, so 1600 is twice
  over on a high-density panel, and it is a tenth of the bytes.
- `thumb` — 480, for the gallery grid and the mission rows.

**"No quality thrown away" means exactly that, where the format allows it.** A
JPEG that needs no rotation never goes through an encoder at all: its metadata
segments are cut out of the byte stream and the compressed scan data is copied
over untouched, so the file that comes back is the file that went in, minus the
metadata. A PNG stays a PNG. Only a photo that must be rotated, or that arrives
in some other format, is re-encoded — at quality 95 with no chroma subsampling,
which is the closest thing to free that re-encoding offers.

Pillow's `quality="keep"` is the obvious way to do this and is not good enough:
it decodes the image and runs the DCT again, and even reusing the original
quantization tables the round trip is not bit-exact. On a detailed photograph
it moves pixels and drops about a fifth of the file.

**What is removed from the original is the metadata, not the picture.** A
photo taken on a phone carries EXIF, and that routinely includes the exact
GPS coordinates where it was taken, the device and its serial number. This one
was taken at a family's home and will be downloadable by anyone with the link.
Writing a new container without those segments is the point of the exercise;
stripping named tags would not do, because formats carry the same information
in several places and that list is not ours to keep up with.

**Orientation is applied before the metadata goes.** A phone does not rotate
the pixels it saves; it records "this is sideways" in the very EXIF tag we are
about to throw away. Strip first and every portrait photo at the party comes
out on its side. This is also the one case that costs an original a re-encode,
which is a trade worth making: a sideways keepsake is not a keepsake.

**The files are given a random name.** Django serves `MEDIA_ROOT` as plain
files, so a photo's URL is readable by anybody who knows it. The hunt holds
photos back until the host has approved them, and the gallery holds uploads
back until an admin has — but an API that refuses to name a file cannot stop a
file whose name can be guessed. `mission-3-grace.jpg` can be guessed.

The size and pixel caps are NFR-6: an upload is checked before it is decoded,
because deciding whether to trust a file by decoding it first is not a check.
"""
import uuid
from dataclasses import dataclass
from io import BytesIO

from django.conf import settings
from django.core.files.base import ContentFile
from PIL import Image, ImageOps, UnidentifiedImageError

#: The longest edge of the on-screen copy, and of the thumbnail. The original
#: is not resized at all.
DISPLAY_EDGE = 1600
THUMB_EDGE = 480

#: What the resized copies are written at. 86 is visually clean at 1600px and
#: a third of the bytes of 95; these are the copies nobody downloads.
DISPLAY_QUALITY = 86
THUMB_QUALITY = 80

#: What an original is re-encoded at, in the cases where it must be.
#:
#: `subsampling=0` keeps full chroma resolution. The default 4:2:0 throws away
#: three quarters of the colour detail, which nobody notices in a 1600px
#: display copy and which is exactly the sort of quiet loss an archive copy
#: exists to avoid.
ORIGINAL_QUALITY = 95
ORIGINAL_SUBSAMPLING = 0

#: The EXIF tag that says which way up the picture is. 1 means "as stored".
ORIENTATION_TAG = 0x0112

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
    """A photograph ready to be saved, in three renditions.

    `width` and `height` are the **original's**, after any rotation: the true
    shape of the picture. The display copy and the thumbnail share that shape,
    so a template reserving space can use these for any of the three.
    """

    original: ContentFile
    display: ContentFile
    thumb: ContentFile
    width: int
    height: int


def _stem() -> str:
    return uuid.uuid4().hex


def _needs_rotating(image: Image.Image) -> bool:
    """Does this photo carry an EXIF orientation that moves its pixels?"""
    try:
        orientation = image.getexif().get(ORIENTATION_TAG, 1)
    except Exception:  # a malformed EXIF block is not a reason to refuse a photo
        return False
    return orientation not in (1, None)


def _resized(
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


#: JPEG segments carrying metadata rather than picture.
#:
#: APP1 is EXIF and XMP — where the GPS is. APP13 is the Photoshop/IPTC block.
#: FE is a free-text comment.
#:
#: APP2 is deliberately **not** here: that is the ICC colour profile, and
#: dropping it changes how the photograph renders. Keeping it is part of
#: "quality intact".
_METADATA_SEGMENTS = {0xE1, 0xED, 0xFE}

#: Markers that stand alone, with no length field after them.
_STANDALONE = {0x01, *range(0xD0, 0xDA)}


def _jpeg_without_metadata(data: bytes) -> bytes | None:
    """
    The same JPEG with its metadata segments removed and nothing else touched.

    This is the only way to keep a photograph *exactly*. Pillow's
    `quality="keep"` sounds like it does this and does not: saving through
    Pillow decodes the image and runs the DCT again, and although it reuses
    the original quantization tables, the round trip is not bit-exact. On a
    detailed photograph it shifts pixels and loses about a fifth of the file.
    That is a small loss, and a keepsake is the one place not to take it.

    So the compressed scan data is copied over byte for byte and only the
    metadata segments are dropped. Returns None if the file is not a JPEG we
    recognise, in which case the caller re-encodes instead — a photograph we
    cannot parse is still a photograph we must keep.
    """
    if not data.startswith(b"\xff\xd8"):
        return None

    out = bytearray(b"\xff\xd8")
    i = 2
    end = len(data)

    while i < end:
        if data[i] != 0xFF:
            return None  # not where a marker should be; do not guess
        # Markers may be padded with any number of 0xFF bytes.
        while i < end and data[i] == 0xFF:
            i += 1
        if i >= end:
            return None
        marker = data[i]
        i += 1

        if marker == 0xD9:  # end of image
            out += b"\xff\xd9"
            return bytes(out)

        if marker in _STANDALONE:
            out += bytes((0xFF, marker))
            continue

        if i + 2 > end:
            return None
        length = int.from_bytes(data[i : i + 2], "big")
        if length < 2 or i + length > end:
            return None
        segment = data[i : i + length]
        i += length

        if marker == 0xDA:  # start of scan: the rest is entropy-coded data
            out += bytes((0xFF, marker)) + segment + data[i:]
            return bytes(out)

        if marker in _METADATA_SEGMENTS:
            continue  # the part we are here to remove

        out += bytes((0xFF, marker)) + segment

    return None


def _original(
    source: Image.Image, upright: Image.Image, data: bytes, rotated: bool, stem: str
) -> ContentFile:
    """
    The keepsake copy: full resolution, and genuinely untouched where the
    format allows it.

    `source` is the image as it was opened, `data` the bytes it was opened
    from, and `upright` the same picture after any rotation.
    """
    buffer = BytesIO()

    if source.format == "JPEG" and not rotated:
        kept = _jpeg_without_metadata(data)
        if kept is not None:
            return ContentFile(kept, name=f"{stem}-full.jpg")
        # Unparseable, so fall through and re-encode rather than lose it.

    if source.format == "PNG":
        # PNG is lossless, so the honest archive of a PNG is a PNG.
        upright.save(buffer, format="PNG", optimize=True)
        return ContentFile(buffer.getvalue(), name=f"{stem}-full.png")

    # A rotated JPEG, or something that arrived as neither: re-encoded once,
    # at the highest quality that is still a sane file size.
    keepable = upright if upright.mode in ("RGB", "L") else upright.convert("RGB")
    keepable.save(
        buffer,
        format="JPEG",
        quality=ORIGINAL_QUALITY,
        subsampling=ORIGINAL_SUBSAMPLING,
        optimize=True,
    )
    return ContentFile(buffer.getvalue(), name=f"{stem}-full.jpg")


def process(upload) -> Processed:
    """
    Check an uploaded file and return the three renditions to store.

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
        source = Image.open(BytesIO(data))
    except (UnidentifiedImageError, OSError, ValueError, SyntaxError):
        raise BadPhoto("not_an_image") from None

    width, height = source.size
    if width * height > MAX_PIXELS:
        raise BadPhoto("image_too_large")

    rotated = _needs_rotating(source)
    # Before the metadata goes: the rotation is in it.
    upright = ImageOps.exif_transpose(source)

    stem = _stem()
    original = _original(source, upright, data, rotated, stem)

    # The on-screen copies are always JPEG, whatever arrived: they exist to be
    # small, and a palette or an alpha channel is not something JPEG takes.
    shown = upright if upright.mode in ("RGB", "L") else upright.convert("RGB")
    display, _ = _resized(shown, DISPLAY_EDGE, DISPLAY_QUALITY, f"{stem}.jpg")
    thumb, _ = _resized(shown, THUMB_EDGE, THUMB_QUALITY, f"{stem}-thumb.jpg")

    return Processed(
        original=original,
        display=display,
        thumb=thumb,
        width=upright.width,
        height=upright.height,
    )
