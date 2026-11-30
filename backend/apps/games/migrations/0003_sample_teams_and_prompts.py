"""
A party's worth of teams and charades prompts, so the game can be played the
day it is installed.

Both are starting points the owner is meant to edit. Teams especially: the
design's "Strawberries, Daisies, Cherries" are mockup names, and the real ones
belong to whoever turns up. Prompts run two easy, three medium and two hard in
each of the nine categories, which is enough that no category on the host
screen is greyed out on a fresh install.

Like the sample schedule, this runs only into an empty table, so editing or
deleting any of it is final.

The Swahili here was written for this build and has had no native speaker's
review. It is shown to a guest holding a phone, mid-party, so it matters.
"""
from django.db import migrations

TEAMS = ["Strawberries", "Daisies", "Cherries"]

# (category, difficulty, English, Kiswahili)
PROMPTS = [
    # -- baby things ---------------------------------------------------------
    ("baby_things", "easy", "Drinking from a bottle", "Kunywa kwa chupa"),
    ("baby_things", "easy", "Crawling across the floor", "Kutambaa sakafuni"),
    ("baby_things", "medium", "Changing a nappy in the dark", "Kubadilisha nepi gizani"),
    ("baby_things", "medium", "Rocking a baby to sleep", "Kubembeleza mtoto alale"),
    ("baby_things", "medium", "Refusing to eat the porridge", "Kukataa kula uji"),
    ("baby_things", "hard", "Teething on everything in reach", "Kuota meno na kutafuna kila kitu"),
    ("baby_things", "hard", "A pram with a stuck wheel", "Kigari cha mtoto chenye gurudumu lililokwama"),
    # -- animals -------------------------------------------------------------
    ("animals", "easy", "An elephant", "Tembo"),
    ("animals", "easy", "A cat washing itself", "Paka anajisafisha"),
    ("animals", "medium", "A giraffe reaching a high branch", "Twiga anafikia tawi la juu"),
    ("animals", "medium", "A chicken that has lost its chicks", "Kuku aliyepoteza vifaranga"),
    ("animals", "medium", "A chameleon changing colour", "Kinyonga anabadilisha rangi"),
    ("animals", "hard", "A flamingo standing on one leg", "Heroe anasimama kwa mguu mmoja"),
    ("animals", "hard", "A warthog digging for roots", "Ngiri anachimba mizizi"),
    # -- movies --------------------------------------------------------------
    ("movies", "easy", "Taking a photograph of everything", "Kupiga picha kila kitu"),
    ("movies", "easy", "A superhero flying away", "Shujaa anapaa"),
    ("movies", "medium", "A spy sneaking past a camera", "Jasusi anapita kimya mbele ya kamera"),
    ("movies", "medium", "A pirate looking for treasure", "Baharia anatafuta hazina"),
    ("movies", "medium", "A robot running out of battery", "Roboti inayoisha chaji"),
    ("movies", "hard", "A film director shouting cut", "Mkurugenzi wa filamu anapiga kelele"),
    ("movies", "hard", "The slow walk away from an explosion", "Kutembea taratibu mbele ya mlipuko"),
    # -- everyday ------------------------------------------------------------
    ("everyday", "easy", "Brushing your teeth", "Kupiga mswaki"),
    ("everyday", "easy", "Carrying water on your head", "Kubeba maji kichwani"),
    ("everyday", "medium", "Hanging washing in the wind", "Kuanika nguo kwenye upepo"),
    ("everyday", "medium", "Haggling at the market", "Kupatana bei sokoni"),
    ("everyday", "medium", "Squeezing onto a crowded daladala", "Kujibanza kwenye daladala iliyojaa"),
    ("everyday", "hard", "Charging a phone on three per cent", "Kuchaji simu yenye asilimia tatu"),
    ("everyday", "hard", "Queueing in the wrong line", "Kupanga kwenye mstari usio sahihi"),
    # -- family --------------------------------------------------------------
    ("family", "easy", "A grandmother plaiting hair", "Bibi anasuka nywele"),
    ("family", "easy", "Taking a family photograph", "Kupiga picha ya familia"),
    ("family", "medium", "A father pretending not to be asleep", "Baba anajifanya hajalala"),
    ("family", "medium", "Two cousins racing each other", "Binamu wawili wanashindana mbio"),
    ("family", "medium", "An auntie who has brought too much food", "Shangazi aliyeleta chakula kingi mno"),
    ("family", "hard", "Teaching a parent to use a phone", "Kumfundisha mzazi kutumia simu"),
    ("family", "hard", "Everyone talking at once at dinner", "Kila mtu anazungumza kwa wakati mmoja"),
    # -- funny ---------------------------------------------------------------
    ("funny", "easy", "Sneezing with your hands full", "Kupiga chafya mikono imejaa"),
    ("funny", "easy", "Sitting on something wet", "Kukaa kitu chenye maji"),
    ("funny", "medium", "Pretending you remember someone's name", "Kujifanya unakumbuka jina la mtu"),
    ("funny", "medium", "Walking into a glass door", "Kujigonga mlango wa kioo"),
    ("funny", "medium", "Dancing when nobody else is", "Kucheza wakati hakuna mtu mwingine"),
    ("funny", "hard", "Reversing a car with an audience", "Kurudisha gari watu wanatazama"),
    ("funny", "hard", "Waving at someone who was not waving at you", "Kupunga mkono kwa mtu asiyekupungia"),
    # -- disney --------------------------------------------------------------
    ("disney", "easy", "A lion cub learning to roar", "Mtoto wa simba anajifunza kunguruma"),
    ("disney", "easy", "A fairy sprinkling dust", "Dawa anamwaga vumbi la uchawi"),
    ("disney", "medium", "Losing a shoe on the stairs", "Kupoteza kiatu ngazini"),
    ("disney", "medium", "A mermaid trying to walk", "Nguva anajaribu kutembea"),
    ("disney", "medium", "Building a snowman", "Kutengeneza mtu wa theluji"),
    ("disney", "hard", "A teapot singing to a candlestick", "Birika linaimba kwa kinara cha mshumaa"),
    ("disney", "hard", "A wooden puppet telling a lie", "Kibaraka wa mbao anasema uongo"),
    # -- tanzanian culture ---------------------------------------------------
    ("tanzanian", "easy", "Greeting an elder respectfully", "Kusalimia mzee kwa heshima"),
    ("tanzanian", "easy", "Pounding in a mortar", "Kutwanga kwenye kinu"),
    ("tanzanian", "medium", "Tying a kitenge around your waist", "Kujifunga kitenge kiunoni"),
    ("tanzanian", "medium", "Roasting maize by the roadside", "Kuchoma mahindi kando ya barabara"),
    ("tanzanian", "medium", "Climbing Kilimanjaro very slowly", "Kupanda Kilimanjaro pole pole"),
    ("tanzanian", "hard", "Bargaining for a seat at Kariakoo", "Kupatana nafasi ya kukaa Kariakoo"),
    ("tanzanian", "hard", "A ngoma drummer keeping the beat", "Mpiga ngoma anashika mpigo"),
    # -- birthday ------------------------------------------------------------
    ("birthday", "easy", "Blowing out a candle", "Kuzima mshumaa"),
    ("birthday", "easy", "Unwrapping a present", "Kufungua zawadi"),
    ("birthday", "medium", "Carrying a cake without dropping it", "Kubeba keki bila kuidondosha"),
    ("birthday", "medium", "Singing happy birthday out of tune", "Kuimba heri ya kuzaliwa bila mdundo"),
    ("birthday", "medium", "Blowing up a balloon that keeps escaping", "Kupuliza puto linalokimbia"),
    ("birthday", "hard", "A first birthday cake, eaten with both hands", "Keki ya mwaka mmoja, inaliwa kwa mikono miwili"),
    ("birthday", "hard", "Hiding a surprise behind your back", "Kuficha mshangao mgongoni"),
]


def seed(apps, schema_editor):
    Team = apps.get_model("games", "Team")
    CharadesPrompt = apps.get_model("games", "CharadesPrompt")

    if not Team.objects.exists():
        Team.objects.bulk_create(
            [Team(name=name, position=index) for index, name in enumerate(TEAMS)]
        )

    if not CharadesPrompt.objects.exists():
        CharadesPrompt.objects.bulk_create(
            [
                CharadesPrompt(
                    category=category, difficulty=difficulty, text_en=english, text_sw=swahili
                )
                for category, difficulty, english, swahili in PROMPTS
            ]
        )


def unseed(apps, schema_editor):
    """Remove only what this migration put there, by its own English text."""
    apps.get_model("games", "Team").objects.filter(name__in=TEAMS).delete()
    apps.get_model("games", "CharadesPrompt").objects.filter(
        text_en__in=[english for _, _, english, _ in PROMPTS]
    ).delete()


class Migration(migrations.Migration):
    dependencies = [("games", "0002_team_charadesprompt_charadesround")]
    operations = [migrations.RunPython(seed, unseed)]
