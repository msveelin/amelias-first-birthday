"""
The five missions from the design handoff, as a starting point.

They ship seeded for the same reason the schedule's five lines do: an empty
hunt gives the owner nothing to look at and no example of the shape a mission
takes. They run only when there are no missions at all, so editing or deleting
them is permanent — this migration will not put them back.

They are also *the design's* missions, which means they are placeholders with
real wording rather than real content. The Swahili here is a first pass and
needs a native speaker, like the rest of the copy written for this build.
"""
from django.db import migrations

#: title_en, title_sw, description_en, description_sw, points
MISSIONS = [
    (
        "The Sweetest Hug",
        "Kumbatio tamu",
        "Hug someone you just met",
        "Mkumbatie mtu uliyemkutana leo",
        10,
    ),
    (
        "Strawberry Spotting",
        "Kuona stroberi",
        "Find five strawberries in one shot",
        "Pata stroberi tano katika picha moja",
        10,
    ),
    (
        "Catch the Giggle",
        "Nasa kicheko",
        "Photograph Amelia laughing",
        "Mpige picha Amelia akicheka",
        10,
    ),
    (
        "Berry Besties",
        "Marafiki wa stroberi",
        "Two guests in matching colours",
        "Wageni wawili wenye rangi zinazofanana",
        10,
    ),
    (
        "Strike a Pose",
        "Piga staili",
        "Your best birthday pose",
        "Staili yako bora ya sherehe",
        10,
    ),
]


def add_missions(apps, schema_editor):
    HuntMission = apps.get_model("games", "HuntMission")
    if HuntMission.objects.exists():
        return
    HuntMission.objects.bulk_create(
        [
            HuntMission(
                title_en=title_en,
                title_sw=title_sw,
                description_en=description_en,
                description_sw=description_sw,
                points=points,
                position=position,
                active=True,
            )
            for position, (title_en, title_sw, description_en, description_sw, points) in enumerate(
                MISSIONS, start=1
            )
        ]
    )


def keep_them(apps, schema_editor):
    """
    Reversing this does not delete the missions.

    By the time anybody runs it backwards there may be photographs attached to
    them, and a migration is the wrong thing to lose a party's photos to.
    """


class Migration(migrations.Migration):
    dependencies = [("games", "0008_huntmission_huntentry")]
    operations = [migrations.RunPython(add_missions, keep_them)]
