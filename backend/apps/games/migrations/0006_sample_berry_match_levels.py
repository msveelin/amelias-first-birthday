"""
Five Berry Match levels, so the game is playable the day it is installed.

Level 01 is the design's: 500 points in 18 moves. The rest raise the goal and
leave the moves alone, because the moves are what the HUD counts down and a
level that also shortens them gets hard in two directions at once.

**These five numbers are a first guess and want playing, not reading.** A
design mockup showing 320 points after seven moves puts an average move at
somewhere near 46, which is where the ladder comes from — but the ladder is
only as good as that one screenshot, and the honest way to tune it is to play
level five and see whether anybody ever finishes it. The Django admin is where
to change them until the games config screen (AD4) exists.

Like the sample schedule, this runs only into an empty table, so editing or
deleting any of it is final.
"""
from django.db import migrations

# (number, goal, moves, kinds)
LEVELS = [
    (1, 500, 18, 6),
    (2, 620, 18, 6),
    (3, 740, 18, 6),
    (4, 860, 18, 6),
    (5, 980, 18, 6),
]


def seed(apps, schema_editor):
    Level = apps.get_model("games", "BerryMatchLevel")
    if not Level.objects.exists():
        Level.objects.bulk_create(
            [
                Level(number=number, goal=goal, moves=moves, kinds=kinds)
                for number, goal, moves, kinds in LEVELS
            ]
        )


def unseed(apps, schema_editor):
    """Remove only the rows this migration put there, by their number."""
    apps.get_model("games", "BerryMatchLevel").objects.filter(
        number__in=[number for number, *_ in LEVELS]
    ).delete()


class Migration(migrations.Migration):
    dependencies = [("games", "0005_berrymatchlevel_berrymatchscore")]
    operations = [migrations.RunPython(seed, unseed)]
