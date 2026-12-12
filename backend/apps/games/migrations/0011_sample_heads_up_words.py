"""
The ninety seeded Heads Up words.

Loaded only when the bank is empty, like the schedule's lines and the hunt's
missions, so an owner who edits or deletes them keeps their edits. The list
itself is in `apps/games/heads_up/words.py`, where it can be read and added to
without opening a migration.
"""
from django.db import migrations


def add_words(apps, schema_editor):
    from apps.games.heads_up.words import flattened

    HeadsUpWord = apps.get_model("games", "HeadsUpWord")
    if HeadsUpWord.objects.exists():
        return
    HeadsUpWord.objects.bulk_create(
        [
            HeadsUpWord(
                text_en=text_en, text_sw=text_sw, category=category, difficulty=difficulty
            )
            for text_en, text_sw, category, difficulty in flattened()
        ]
    )


def keep_them(apps, schema_editor):
    """Reversing this leaves the bank alone; an owner's own words are in it."""


class Migration(migrations.Migration):
    dependencies = [("games", "0010_headsupscore_headsupword")]
    operations = [migrations.RunPython(add_words, keep_them)]
