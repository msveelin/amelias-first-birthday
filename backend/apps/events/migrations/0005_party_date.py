"""
Moves the party to Saturday 12 December 2026, 1:00 pm to 4:00 pm.

It was Sunday the 13th at 10:00 am, running to about half past two. Both the
day and the hours changed, so the start, the two date lines and the whole
running order move together here: a schedule that still began at 10:00 would
sit three hours before the party it belongs to.

Why a migration and not just the seed in `Event.seed()`: the date lives in
the database because FR-A5 lets the owner move the party from the dashboard,
so the seed only ever ran on first use. The row 0003 created still holds the
old instant and has to be moved.

`starts_at` is set unconditionally — the party moved, and the countdown on
every guest's phone reads from it. The date lines and the schedule times are
only rewritten where they still read as they were seeded, the same care 0004
took: wording or a time the owner has already changed on the dashboard is
theirs, and this leaves it alone.

The three hours are tighter than the four and a half they replace, so the
afternoon is re-spaced rather than merely shifted. The order the owner
settled on in 0004 is kept exactly: welcome, cake, games, lunch, goodbyes.
Cake stays in the first half hour, while she is fresh and everyone is still
in one place; the arcade takes the long middle; the food lands at 14:45; and
half an hour is left for goodbyes before four.
"""
from datetime import time

from django.db import migrations

MOVED = {
    "starts_at": "2026-12-12T10:00:00+00:00",  # 1:00 pm East Africa Time
    "date_line_en": "Saturday 12 December \u00b7 1:00 pm \u2013 4:00 pm \u00b7 Arusha",
    "date_line_sw": "Jumamosi 12 Desemba \u00b7 Saa 7:00 mchana \u2013 10:00 jioni \u00b7 Arusha",
}

WAS = {
    "starts_at": "2026-12-13T07:00:00+00:00",  # 10:00 am East Africa Time
    "date_line_en": "Sunday 13 December \u00b7 10:00 am \u00b7 Arusha",
    "date_line_sw": "Jumapili 13 Desemba \u00b7 Saa 4:00 asubuhi \u00b7 Arusha",
}

# title_en -> time of day. The positions are 0004's and do not change.
NEW_TIMES = {
    "Welcome to the garden": time(13, 0),
    "Cake for Amelia": time(13, 30),
    "Strawberry Arcade": time(14, 0),
    "Lunch": time(14, 45),
    "Goodbyes and photos": time(15, 30),
}

OLD_TIMES = {
    "Welcome to the garden": time(10, 0),
    "Cake for Amelia": time(11, 0),
    "Strawberry Arcade": time(11, 30),
    "Lunch": time(13, 0),
    "Goodbyes and photos": time(14, 30),
}


def move(to, was, times, old_times):
    def run(apps, schema_editor):
        Event = apps.get_model("events", "Event")
        ScheduleItem = apps.get_model("events", "ScheduleItem")

        for event in Event.objects.all():
            event.starts_at = to["starts_at"]
            for field in ("date_line_en", "date_line_sw"):
                if getattr(event, field) == was[field]:
                    setattr(event, field, to[field])
            event.save(update_fields=["starts_at", "date_line_en", "date_line_sw"])

        for title, at in times.items():
            ScheduleItem.objects.filter(title_en=title, at=old_times[title]).update(at=at)

    return run


class Migration(migrations.Migration):
    dependencies = [("events", "0004_running_order")]

    operations = [
        migrations.RunPython(
            move(MOVED, WAS, NEW_TIMES, OLD_TIMES),
            move(WAS, MOVED, OLD_TIMES, NEW_TIMES),
        )
    ]
