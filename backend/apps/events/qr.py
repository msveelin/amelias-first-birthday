"""
QR codes for the printed cards around the party.

Guests arrive, see a card by the cake table and scan it. The codes are built
from the site address the admin configures, not from whatever host the request
happened to arrive on — a code printed in the wrong week pointing at
`localhost` is a card nobody can use.

The target is a name from a fixed list, never a URL from the query string, so
this cannot be made to print a code for someone else's site.
"""
from io import BytesIO

import qrcode
import qrcode.image.svg

# Each destination a printed card can point at, as a path on our own site.
QR_TARGETS: dict[str, str] = {
    "home": "/",
    "schedule": "/schedule",
    "gallery": "/gallery",
    "guestbook": "/guestbook",
    "wishes": "/wishes",
    "arcade": "/arcade",
}


def target_url(base: str, target: str) -> str:
    """Join the configured site address to a known target path."""
    return f"{base.rstrip('/')}{QR_TARGETS[target]}"


def svg_for(url: str) -> bytes:
    """
    An SVG, so a printed card stays sharp at any size.

    Error correction is set high: these cards sit outdoors at a party, and a
    code that still scans with a thumbprint or a crease on it is worth the
    extra density.
    """
    code = qrcode.QRCode(
        error_correction=qrcode.constants.ERROR_CORRECT_H,
        box_size=10,
        border=2,
        image_factory=qrcode.image.svg.SvgPathImage,
    )
    code.add_data(url)
    buffer = BytesIO()
    code.make_image().save(buffer)
    return buffer.getvalue()
