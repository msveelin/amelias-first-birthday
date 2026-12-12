"""
Replace both word banks with common, playable ones.

The first banks were written to be charming and they were not playable. The
charades prompts were little scenes — "Queueing in the wrong line", "A teapot
singing to a candlestick" — which a performer cannot start and a team cannot
shout an answer to. The Heads Up bank had `Pangolin`, `Taarab` and `Makonde
carving` in it: real words, and the kind that stop a round dead because the
room has nothing to say about them.

Both are now concrete, well-known things. The reasoning for each bank is at
the top of `apps/games/charades/prompts.py` and
`apps/games/heads_up/words.py`.

**What this migration will and will not touch.** It deletes only rows whose
English text is one of the originals listed below, so anything the owner
added or re-worded survives untouched. A charades prompt that has already
been performed is left alone as well — a round keeps the prompt it was
played with, and a party's record should not change because somebody
improved the word list afterwards.

A row whose English text was left alone but whose Swahili was corrected will
be replaced, and that correction lost. That is the one case this cannot tell
apart from an untouched row, and at the point this runs the banks are two
days old and nobody has edited them.

On a fresh install, migration 0011 already seeds the new Heads Up words
(it reads the live `words.py`), so the Heads Up half of this finds nothing to
do and nothing to add. The charades half still has work: 0003 carries its own
copy of the old prompts, as an applied migration should.
"""
from django.db import migrations

#: The English text of every charades prompt seeded by 0003.
OLD_PROMPTS = [
    "Drinking from a bottle",
    "Crawling across the floor",
    "Changing a nappy in the dark",
    "Rocking a baby to sleep",
    "Refusing to eat the porridge",
    "Teething on everything in reach",
    "A pram with a stuck wheel",
    "An elephant",
    "A cat washing itself",
    "A giraffe reaching a high branch",
    "A chicken that has lost its chicks",
    "A chameleon changing colour",
    "A flamingo standing on one leg",
    "A warthog digging for roots",
    "Taking a photograph of everything",
    "A superhero flying away",
    "A spy sneaking past a camera",
    "A pirate looking for treasure",
    "A robot running out of battery",
    "A film director shouting cut",
    "The slow walk away from an explosion",
    "Brushing your teeth",
    "Carrying water on your head",
    "Hanging washing in the wind",
    "Haggling at the market",
    "Squeezing onto a crowded daladala",
    "Charging a phone on three per cent",
    "Queueing in the wrong line",
    "A grandmother plaiting hair",
    "Taking a family photograph",
    "A father pretending not to be asleep",
    "Two cousins racing each other",
    "An auntie who has brought too much food",
    "Teaching a parent to use a phone",
    "Everyone talking at once at dinner",
    "Sneezing with your hands full",
    "Sitting on something wet",
    "Pretending you remember someone's name",
    "Walking into a glass door",
    "Dancing when nobody else is",
    "Reversing a car with an audience",
    "Waving at someone who was not waving at you",
    "A lion cub learning to roar",
    "A fairy sprinkling dust",
    "Losing a shoe on the stairs",
    "A mermaid trying to walk",
    "Building a snowman",
    "A teapot singing to a candlestick",
    "A wooden puppet telling a lie",
    "Greeting an elder respectfully",
    "Pounding in a mortar",
    "Tying a kitenge around your waist",
    "Roasting maize by the roadside",
    "Climbing Kilimanjaro very slowly",
    "Bargaining for a seat at Kariakoo",
    "A ngoma drummer keeping the beat",
    "Blowing out a candle",
    "Unwrapping a present",
    "Carrying a cake without dropping it",
    "Singing happy birthday out of tune",
    "Blowing up a balloon that keeps escaping",
    "A first birthday cake, eaten with both hands",
    "Hiding a surprise behind your back",
]

#: The English text of every Heads Up word seeded by 0011's first version.
OLD_WORDS = [
    "Nappy", "Bottle", "Pram", "Dummy", "High chair", "Baby blanket",
    "Teething ring", "Baby monitor", "Changing mat",
    "Lion", "Elephant", "Cat", "Giraffe", "Zebra", "Flamingo",
    "Chameleon", "Warthog", "Pangolin",
    "Strawberry", "Rice", "Banana", "Chapati", "Mango juice", "Birthday cake",
    "Ugali", "Mishkaki", "Coconut rice",
    "Mickey Mouse", "Elsa", "Simba", "Peppa Pig", "Moana", "Winnie the Pooh",
    "Baloo", "Rafiki", "Mrs Potts",
    "Kilimanjaro", "Dala dala", "Kanga", "Zanzibar", "Ngorongoro", "Bajaji",
    "Serengeti migration", "Makonde carving", "Taarab",
    "Mama", "Baba", "Grandmother", "Auntie", "Cousin", "Big brother",
    "Godmother", "Twins", "In-laws",
    "Umbrella", "Shoes", "Phone", "Washing line", "Bucket of water", "Torch",
    "Charcoal stove", "Mosquito net", "Sewing machine",
    "Sneezing", "Snoring", "Hiccups", "Dropping your ice cream",
    "Slipping on water", "Talking in your sleep",
    "Walking into a glass door", "Phone ringing in church",
    "Waving at the wrong person",
    "Drum", "Singing", "Dancing", "Guitar", "Choir", "Bongo Flava",
    "Marimba", "Wedding band", "Lullaby",
    "Balloon", "Candle", "Present", "Party hat", "Blowing out the candles",
    "Birthday song", "Piñata", "Guest book", "Cake smash",
]


def replace_banks(apps, schema_editor):
    from apps.games.charades.prompts import PROMPTS
    from apps.games.heads_up.words import flattened

    CharadesPrompt = apps.get_model("games", "CharadesPrompt")
    HeadsUpWord = apps.get_model("games", "HeadsUpWord")

    # -- charades ------------------------------------------------------------
    # Only the originals, and only those nobody has performed yet.
    CharadesPrompt.objects.filter(
        text_en__in=OLD_PROMPTS, charades_rounds__isnull=True
    ).delete()

    taken = set(CharadesPrompt.objects.values_list("text_en", flat=True))
    CharadesPrompt.objects.bulk_create(
        [
            CharadesPrompt(
                category=category, difficulty=difficulty, text_en=english, text_sw=swahili
            )
            for category, difficulty, english, swahili in PROMPTS
            if english not in taken
        ]
    )

    # -- heads up ------------------------------------------------------------
    # No round or score points at a word, so there is nothing to orphan.
    HeadsUpWord.objects.filter(text_en__in=OLD_WORDS).delete()

    held = set(HeadsUpWord.objects.values_list("text_en", flat=True))
    HeadsUpWord.objects.bulk_create(
        [
            HeadsUpWord(
                text_en=text_en, text_sw=text_sw, category=category, difficulty=difficulty
            )
            for text_en, text_sw, category, difficulty in flattened()
            if text_en not in held
        ]
    )


def leave_them(apps, schema_editor):
    """
    Reversing this does not put the old banks back.

    They were replaced because they did not work at a party, and a migration
    run backwards is not a reason to deal `A teapot singing to a candlestick`
    to somebody holding a phone. The old text is above if anybody wants it.
    """


class Migration(migrations.Migration):
    dependencies = [("games", "0011_sample_heads_up_words")]
    operations = [migrations.RunPython(replace_banks, leave_them)]
