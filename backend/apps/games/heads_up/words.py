"""
The seeded Heads Up word bank: ten categories, nine words each.

Three per difficulty per category. That shape is deliberate rather than tidy:
a round widens to its whole category when the chosen difficulty runs thin
(see `HeadsUpWord.deck`), so nine words in a category is nine words a round
can reach, and the difficulty chosen decides which three come first.

**Every word is a thing a room full of people can describe out loud.** That is
the whole rule, and it is narrower than it sounds. The bank this replaced had
`Pangolin`, `Taarab` and `Makonde carving` in it — all real, all Tanzanian,
and all words that stop a round dead because the person shouting clues has
nothing to shout. A word earns its place here only if a guest who has never
played before can start describing it within a second of reading it.

So: animals people have seen, food people have eaten, objects in the house,
cartoon characters children name without thinking. "Difficulty" is how long
it takes to describe, not how obscure it is — `Mosquito net` is harder than
`Dog` because it takes more words, not because fewer people know it.

**These are nouns, not actions.** A Heads Up word is described out loud by a
room of people to somebody who cannot see it; a charades prompt is mimed in
silence. The two banks are written to the same standard of "common" but they
are not the same list, because the test is different — `Sugar` is easy to
describe and almost impossible to mime. See
`apps/games/charades/prompts.py` for the other half.

The Swahili is a first pass by a non-native writer and needs a review before
the party. Where a word has no everyday Swahili equivalent — the cartoon
characters, mostly — the English name is kept, because a name is a name.
"""

#: category -> difficulty -> [(english, swahili), ...]
WORDS: dict[str, dict[str, list[tuple[str, str]]]] = {
    "baby_things": {
        "easy": [("Nappy", "Nepi"), ("Milk bottle", "Chupa ya maziwa"), ("Teddy bear", "Dubu la kuchezea")],
        "medium": [("Pram", "Kigari cha mtoto"), ("Dummy", "Chuchu ya mtoto"), ("Baby socks", "Soksi za mtoto")],
        "hard": [
            ("High chair", "Kiti cha kulia cha mtoto"),
            ("Baby blanket", "Shuka la mtoto"),
            ("Bib", "Kitambaa cha shingoni"),
        ],
    },
    "animals": {
        "easy": [("Lion", "Simba"), ("Dog", "Mbwa"), ("Cow", "Ng'ombe")],
        "medium": [("Elephant", "Tembo"), ("Giraffe", "Twiga"), ("Snake", "Nyoka")],
        "hard": [("Crocodile", "Mamba"), ("Butterfly", "Kipepeo"), ("Frog", "Chura")],
    },
    "food": {
        "easy": [("Banana", "Ndizi"), ("Rice", "Wali"), ("Bread", "Mkate")],
        "medium": [("Mango", "Embe"), ("Egg", "Yai"), ("Chapati", "Chapati")],
        "hard": [("Ugali", "Ugali"), ("Beans", "Maharage"), ("Sugar cane", "Miwa")],
    },
    "cartoons": {
        "easy": [("Mickey Mouse", "Mickey Mouse"), ("Tom and Jerry", "Tom and Jerry"), ("Spider-Man", "Spider-Man")],
        "medium": [("Elsa", "Elsa"), ("Simba the lion cub", "Simba mtoto wa simba"), ("Peppa Pig", "Peppa Pig")],
        "hard": [("Winnie the Pooh", "Winnie the Pooh"), ("Donald Duck", "Donald Duck"), ("SpongeBob", "SpongeBob")],
    },
    "tanzania": {
        "easy": [("Kilimanjaro", "Kilimanjaro"), ("Kanga", "Kanga"), ("Dala dala", "Dala dala")],
        "medium": [("Zanzibar", "Zanzibar"), ("Ngoma", "Ngoma"), ("Bajaji", "Bajaji")],
        "hard": [("Serengeti", "Serengeti"), ("Kitenge", "Kitenge"), ("Kariakoo", "Kariakoo")],
    },
    "family": {
        "easy": [("Mama", "Mama"), ("Baba", "Baba"), ("Grandmother", "Bibi")],
        "medium": [("Big brother", "Kaka mkubwa"), ("Big sister", "Dada mkubwa"), ("Auntie", "Shangazi")],
        "hard": [("Cousin", "Binamu"), ("Uncle", "Mjomba"), ("Twins", "Mapacha")],
    },
    "everyday": {
        "easy": [("Shoes", "Viatu"), ("Umbrella", "Mwavuli"), ("Phone", "Simu")],
        "medium": [("Bucket", "Ndoo"), ("Broom", "Ufagio"), ("Key", "Ufunguo")],
        "hard": [("Mirror", "Kioo"), ("Torch", "Tochi"), ("Mosquito net", "Chandarua")],
    },
    "funny": {
        "easy": [("Sneezing", "Kupiga chafya"), ("Snoring", "Kukoroma"), ("Hiccups", "Kwikwi")],
        "medium": [("Tickling", "Kutekenya"), ("Yawning", "Kupiga miayo"), ("Burping", "Kubeua")],
        "hard": [
            ("Slipping on water", "Kuteleza kwenye maji"),
            ("Talking in your sleep", "Kuongea usingizini"),
            ("Laughing too loudly", "Kucheka kwa sauti kubwa"),
        ],
    },
    "music": {
        "easy": [("Drum", "Ngoma ya kupiga"), ("Singing", "Kuimba"), ("Dancing", "Kucheza")],
        "medium": [("Guitar", "Gitaa"), ("Radio", "Redio"), ("Choir", "Kwaya")],
        "hard": [("Piano", "Kinanda"), ("Whistle", "Filimbi"), ("Lullaby", "Bembelezi")],
    },
    "birthday": {
        "easy": [("Balloon", "Puto"), ("Cake", "Keki"), ("Candle", "Mshumaa")],
        "medium": [("Present", "Zawadi"), ("Party hat", "Kofia ya sherehe"), ("Photograph", "Picha")],
        "hard": [
            ("Birthday song", "Wimbo wa kuzaliwa"),
            ("Surprise", "Mshangao"),
            ("Decorations", "Mapambo"),
        ],
    },
}


def flattened() -> list[tuple[str, str, str, str]]:
    """Every word as (text_en, text_sw, category, difficulty)."""
    return [
        (text_en, text_sw, category, difficulty)
        for category, bands in WORDS.items()
        for difficulty, pairs in bands.items()
        for text_en, text_sw in pairs
    ]
