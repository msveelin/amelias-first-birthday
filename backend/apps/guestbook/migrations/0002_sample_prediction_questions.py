"""
The four prediction questions from the design handoff (screen W7).

Seeded like the schedule's lines and the hunt's missions, and only when there
are none: a predictions page with no questions on it is a blank screen, and
the four the design draws are a good shape to edit from.

Two of them carry a placeholder rather than a sample answer, because that is
what the design shows: "Type your guess" and "Pick a month" are grey prompts
in an empty pill, not answers anybody gave.
"""
from django.db import migrations

#: text_en, text_sw, placeholder_en, placeholder_sw
QUESTIONS = [
    (
        "Her first word will be…",
        "Neno lake la kwanza litakuwa…",
        "Type your guess",
        "Andika ubashiri wako",
    ),
    (
        "When she grows up she will be…",
        "Akikua atakuwa…",
        "A pilot? A doctor?",
        "Rubani? Daktari?",
    ),
    (
        "Her favourite food will be…",
        "Chakula atakachopenda zaidi ni…",
        "Type your guess",
        "Andika ubashiri wako",
    ),
    (
        "She will take her first steps in…",
        "Atapiga hatua zake za kwanza mwezi wa…",
        "Pick a month",
        "Chagua mwezi",
    ),
]


def add_questions(apps, schema_editor):
    PredictionQuestion = apps.get_model("guestbook", "PredictionQuestion")
    if PredictionQuestion.objects.exists():
        return
    PredictionQuestion.objects.bulk_create(
        [
            PredictionQuestion(
                text_en=text_en,
                text_sw=text_sw,
                placeholder_en=placeholder_en,
                placeholder_sw=placeholder_sw,
                position=position,
                active=True,
            )
            for position, (text_en, text_sw, placeholder_en, placeholder_sw) in enumerate(
                QUESTIONS, start=1
            )
        ]
    )


def keep_them(apps, schema_editor):
    """Reversing this leaves the questions, and the answers hanging off them."""


class Migration(migrations.Migration):
    dependencies = [("guestbook", "0001_initial")]
    operations = [migrations.RunPython(add_questions, keep_them)]
