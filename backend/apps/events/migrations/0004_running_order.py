"""
Puts the schedule in the running order the owner settled on: welcome, cake,
games, lunch, goodbyes.

0003 seeded the design's sample lines, which ran the arcade first and brought
the cake out after lunch. The cake moves to the front of the afternoon — a
one-year-old is at her best in the first hour, and the song wants everyone in
one place before they scatter into the games — and lunch moves to after the
arcade so the tents are laid while the party is busy.

Matched on the English title rather than on the primary key, so a line the
owner has already renamed on the dashboard is left exactly as they left it.
Only the time and the position change; the wording is theirs.
"""
from datetime import time

from django.db import migrations

# title_en -> (time of day, position)
ORDER = {
    "Welcome to the garden": (time(10, 0), 0),
    "Cake for Amelia": (time(11, 0), 1),
    "Strawberry Arcade": (time(11, 30), 2),
    "Lunch": (time(13, 0), 3),
    "Goodbyes and photos": (time(14, 30), 4),
}

# What 0003 seeded, so this migration can be undone.
SEEDED = {
    "Welcome to the garden": (time(10, 0), 0),
    "Strawberry Arcade": (time(10, 45), 1),
    "Lunch": (time(12, 30), 2),
    "Cake for Amelia": (time(13, 30), 3),
    "Goodbyes and photos": (time(14, 30), 4),
}


def apply(order):
    def run(apps, schema_editor):
        ScheduleItem = apps.get_model("events", "ScheduleItem")

        for title, (at, position) in order.items():
            ScheduleItem.objects.filter(title_en=title).update(at=at, position=position)

    return run


class Migration(migrations.Migration):
    dependencies = [("events", "0003_sample_schedule")]

    operations = [migrations.RunPython(apply(ORDER), apply(SEEDED))]
