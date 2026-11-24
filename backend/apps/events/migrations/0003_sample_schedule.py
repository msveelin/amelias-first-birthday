"""
Seeds the schedule with the design's sample lines.

The handoff states that the schedule times are sample content to be replaced
from the admin, so this is a starting point to edit, not a fixed timetable: the
owner changes or deletes these on the dashboard. It runs only when the
schedule is empty, so it will not reappear after being cleared out.

The Swahili here was written for this build and has had no native speaker's
review.
"""
from datetime import time

from django.db import migrations

SAMPLE = [
    (
        time(10, 0),
        "Welcome to the garden",
        "Karibu bustanini",
        "Come into the decorated party tents and say hello to the birthday girl.",
        "Ingia kwenye mahema yaliyopambwa na umsalimie mtoto wa sherehe.",
    ),
    (
        time(10, 45),
        "Strawberry Arcade",
        "Strawberry Arcade",
        "Nappy Dash, Charades and Guess That Song on the TV.",
        "Nappy Dash, Charades na Guess That Song kwenye TV.",
    ),
    (
        time(12, 30),
        "Lunch",
        "Chakula cha mchana",
        "Food is served in the party tents.",
        "Chakula kinapakuliwa kwenye mahema ya sherehe.",
    ),
    (
        time(13, 30),
        "Cake for Amelia",
        "Keki ya Amelia",
        "Happy birthday song and candle.",
        "Wimbo wa heri ya siku ya kuzaliwa na mshumaa.",
    ),
    (
        time(14, 30),
        "Goodbyes and photos",
        "Kwaheri na picha",
        "One last picture by the strawberry arch.",
        "Picha ya mwisho kando ya upinde wa strawberry.",
    ),
]


def add_sample_schedule(apps, schema_editor):
    Event = apps.get_model("events", "Event")
    ScheduleItem = apps.get_model("events", "ScheduleItem")

    if ScheduleItem.objects.exists():
        return

    # `Event.current()` is not available on a historical model, so the row is
    # created here the same way, with the details the SRS states.
    event, _ = Event.objects.get_or_create(
        pk=1,
        defaults={
            "child_name": "Amelia",
            "starts_at": "2026-12-13T07:00:00+00:00",
            "city": "Arusha",
            "date_line_en": "Sunday 13 December · 10:00 am · Arusha",
            "date_line_sw": "Jumapili 13 Desemba · Saa 4:00 asubuhi · Arusha",
        },
    )

    ScheduleItem.objects.bulk_create(
        ScheduleItem(
            event=event,
            at=at,
            position=position,
            title_en=title_en,
            title_sw=title_sw,
            description_en=description_en,
            description_sw=description_sw,
        )
        for position, (at, title_en, title_sw, description_en, description_sw) in enumerate(SAMPLE)
    )


def remove_sample_schedule(apps, schema_editor):
    """Only the sample lines, matched on their English titles."""
    ScheduleItem = apps.get_model("events", "ScheduleItem")
    ScheduleItem.objects.filter(title_en__in=[row[1] for row in SAMPLE]).delete()


class Migration(migrations.Migration):
    dependencies = [("events", "0002_event_site_base_url_scheduleitem")]

    operations = [migrations.RunPython(add_sample_schedule, remove_sample_schedule)]
