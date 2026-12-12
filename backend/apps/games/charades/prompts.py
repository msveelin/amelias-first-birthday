"""
The seeded charades bank: nine categories, seven prompts each.

Two easy, three medium and two hard per category, which is enough that no
category on the host screen is greyed out on a fresh install.

**Every prompt is a thing one person can mime and a team can shout.** That is
a stricter test than it looks, and the bank this replaced failed it. It was
full of little scenes — `Queueing in the wrong line`, `Waving at someone who
was not waving at you`, `A teapot singing to a candlestick` — which are funny
to read and impossible to play. The performer spends the first twenty seconds
working out where to start, and the team has no word to shout even when they
understand exactly what is being acted.

So a prompt here is a concrete, well-known thing with a shape or a movement:
an elephant, a bicycle, a broom. The team's answer is one or two words, and
they either have it or they do not.

**Difficulty is how hard it is to mime**, not how obscure the thing is. Every
prompt in this bank is something a guest of any age at this party will know
by name; `Sewing machine` is hard because it needs two hands doing different
jobs, not because anybody present has failed to see one.

**These are mimeable things; Heads Up's are describable ones.** The two banks
are written to the same standard of "common" and are deliberately not the same
list, because the test differs: `Sugar` is easy to describe out loud and
hopeless to act in silence. See `apps/games/heads_up/words.py`.

The Swahili is a first pass by a non-native writer. It is read off a phone by
a guest, mid-party, with their team watching, so it wants a review.
"""

#: (category, difficulty, English, Kiswahili)
PROMPTS: list[tuple[str, str, str, str]] = [
    # -- baby things ---------------------------------------------------------
    ("baby_things", "easy", "Nappy", "Nepi"),
    ("baby_things", "easy", "Baby bottle", "Chupa ya mtoto"),
    ("baby_things", "medium", "Pram", "Kigari cha mtoto"),
    ("baby_things", "medium", "Teddy bear", "Dubu la kuchezea"),
    ("baby_things", "medium", "Baby blanket", "Shuka la mtoto"),
    ("baby_things", "hard", "High chair", "Kiti cha kulia cha mtoto"),
    ("baby_things", "hard", "Rattle", "Njuga"),
    # -- animals -------------------------------------------------------------
    ("animals", "easy", "Elephant", "Tembo"),
    ("animals", "easy", "Cat", "Paka"),
    ("animals", "medium", "Giraffe", "Twiga"),
    ("animals", "medium", "Chicken", "Kuku"),
    ("animals", "medium", "Snake", "Nyoka"),
    ("animals", "hard", "Crocodile", "Mamba"),
    ("animals", "hard", "Butterfly", "Kipepeo"),
    # -- movies --------------------------------------------------------------
    # Roles and objects rather than titles: a film's name cannot be mimed, but
    # everybody can act a superhero.
    ("movies", "easy", "Superhero", "Shujaa"),
    ("movies", "easy", "Camera", "Kamera"),
    ("movies", "medium", "Pirate", "Haramia"),
    ("movies", "medium", "Robot", "Roboti"),
    ("movies", "medium", "Dinosaur", "Dinosaria"),
    ("movies", "hard", "Spy", "Jasusi"),
    ("movies", "hard", "King", "Mfalme"),
    # -- everyday ------------------------------------------------------------
    ("everyday", "easy", "Umbrella", "Mwavuli"),
    ("everyday", "easy", "Shoes", "Viatu"),
    ("everyday", "medium", "Bicycle", "Baiskeli"),
    ("everyday", "medium", "Broom", "Ufagio"),
    ("everyday", "medium", "Bucket of water", "Ndoo ya maji"),
    ("everyday", "hard", "Sewing machine", "Cherehani"),
    ("everyday", "hard", "Wheelbarrow", "Toroli"),
    # -- family --------------------------------------------------------------
    ("family", "easy", "Grandmother", "Bibi"),
    ("family", "easy", "Newborn baby", "Mtoto mchanga"),
    ("family", "medium", "Father", "Baba"),
    ("family", "medium", "Twins", "Mapacha"),
    ("family", "medium", "Teacher", "Mwalimu"),
    ("family", "hard", "Bride", "Bibi harusi"),
    ("family", "hard", "Neighbour", "Jirani"),
    # -- funny ---------------------------------------------------------------
    # The one category where an action is the thing itself, and every one of
    # these is a movement the whole room recognises instantly.
    ("funny", "easy", "Sneezing", "Kupiga chafya"),
    ("funny", "easy", "Hiccups", "Kwikwi"),
    ("funny", "medium", "Snoring", "Kukoroma"),
    ("funny", "medium", "Tickling", "Kutekenya"),
    ("funny", "medium", "Yawning", "Kupiga miayo"),
    ("funny", "hard", "An itchy back", "Mgongo unaowasha"),
    ("funny", "hard", "Slipping on water", "Kuteleza kwenye maji"),
    # -- disney --------------------------------------------------------------
    ("disney", "easy", "Mickey Mouse", "Mickey Mouse"),
    ("disney", "easy", "Snowman", "Mtu wa theluji"),
    ("disney", "medium", "Mermaid", "Nguva"),
    ("disney", "medium", "Elsa", "Elsa"),
    ("disney", "medium", "Lion cub", "Mtoto wa simba"),
    ("disney", "hard", "Genie", "Jini"),
    ("disney", "hard", "Pinocchio", "Pinocchio"),
    # -- tanzanian culture ---------------------------------------------------
    ("tanzanian", "easy", "Kanga", "Kanga"),
    ("tanzanian", "easy", "Ugali", "Ugali"),
    ("tanzanian", "medium", "Dala dala", "Dala dala"),
    ("tanzanian", "medium", "Drum", "Ngoma"),
    ("tanzanian", "medium", "Kilimanjaro", "Kilimanjaro"),
    ("tanzanian", "hard", "Mortar and pestle", "Kinu na mchi"),
    ("tanzanian", "hard", "Fishing net", "Wavu wa samaki"),
    # -- birthday ------------------------------------------------------------
    ("birthday", "easy", "Balloon", "Puto"),
    ("birthday", "easy", "Candle", "Mshumaa"),
    ("birthday", "medium", "Birthday cake", "Keki ya sherehe"),
    ("birthday", "medium", "Present", "Zawadi"),
    ("birthday", "medium", "Party hat", "Kofia ya sherehe"),
    ("birthday", "hard", "Birthday card", "Kadi ya sherehe"),
    ("birthday", "hard", "Blowing out one candle", "Kuzima mshumaa mmoja"),
]
