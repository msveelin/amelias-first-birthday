"""Guess That Song: the playlist, the guesses and the shared scoreboard (FR-H4)."""
from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from ..models import CharadesRound, Team
from .models import Song, SongGuess, youtube_id_from

User = get_user_model()

SONGS = reverse("songs")
GUESSES = reverse("song-guesses")
SCOREBOARD = reverse("scoreboard")
ROUNDS = reverse("song-rounds")

# A valid-looking id that is not a real video, so no test can reach YouTube.
FAKE_ID = "aaaaaaaaaaa"


class YoutubeIdTests(APITestCase):
    def test_an_id_is_found_in_whatever_the_owner_pasted(self):
        """They will paste a link, not eleven characters."""
        for pasted in (
            "dQw4w9WgXcQ",
            "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            "https://www.youtube.com/watch?list=PL123&v=dQw4w9WgXcQ&t=42s",
            "https://youtu.be/dQw4w9WgXcQ?t=42",
            "https://www.youtube.com/embed/dQw4w9WgXcQ",
            "https://www.youtube.com/shorts/dQw4w9WgXcQ",
            "  https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ  ",
        ):
            with self.subTest(pasted=pasted):
                self.assertEqual(youtube_id_from(pasted), "dQw4w9WgXcQ")

    def test_anything_else_is_not_an_id(self):
        for pasted in ("", "   ", "not a link", "https://example.com/watch?v=short", "dQw4w9WgXc"):
            with self.subTest(pasted=pasted):
                self.assertIsNone(youtube_id_from(pasted))


class PlaylistTests(APITestCase):
    def setUp(self):
        self.host = User.objects.create_user(email="host@invalid.test", password="x")

    def test_the_playlist_is_not_public(self):
        """It is the answers. A guest reading it has been handed the game."""
        Song.objects.create(youtube_id=FAKE_ID, title="Malaika", artist="Fadhili William")

        self.assertEqual(self.client.get(SONGS).status_code, status.HTTP_401_UNAUTHORIZED)

    def test_nothing_is_seeded(self):
        """Picking the songs is the owner's call, and an open question in the SRS."""
        self.assertEqual(Song.objects.count(), 0)

    def test_an_admin_adds_a_song_by_pasting_a_link(self):
        self.client.force_authenticate(self.host)

        res = self.client.post(
            SONGS,
            {
                "youtube_id": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "title": "  Some  Song ",
                "artist": "Someone",
                "start_seconds": 45,
                "clip_seconds": 15,
            },
        )

        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data["youtube_id"], "dQw4w9WgXcQ")
        self.assertEqual(res.data["title"], "Some Song")
        self.assertEqual(res.data["embeddable"], "unknown")

    def test_something_that_is_not_a_youtube_link_is_refused(self):
        self.client.force_authenticate(self.host)

        res = self.client.post(SONGS, {"youtube_id": "my favourite song", "title": "X"})

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res.data["code"][0], "not_a_youtube_link")

    def test_the_same_song_cannot_be_added_twice(self):
        self.client.force_authenticate(self.host)
        Song.objects.create(youtube_id="dQw4w9WgXcQ", title="Already there")

        res = self.client.post(SONGS, {"youtube_id": "https://youtu.be/dQw4w9WgXcQ", "title": "X"})

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res.data["code"][0], "duplicate_song")

    def test_a_clip_of_no_seconds_is_refused(self):
        self.client.force_authenticate(self.host)

        res = self.client.post(
            SONGS, {"youtube_id": FAKE_ID, "title": "X", "clip_seconds": 0}
        )

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res.data["code"][0], "clip_empty")

    def test_the_embed_check_is_recorded_for_the_playlist_to_show(self):
        """A video that refuses to be embedded looks fine until it is tried."""
        self.client.force_authenticate(self.host)
        song = Song.objects.create(youtube_id=FAKE_ID, title="Blocked one")

        res = self.client.post(
            reverse("song-embed-check", args=[song.pk]), {"embeddable": "blocked"}
        )

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["embeddable"], "blocked")
        song.refresh_from_db()
        self.assertIsNotNone(song.embed_checked_at)

    def test_a_guest_cannot_record_an_embed_check(self):
        song = Song.objects.create(youtube_id=FAKE_ID, title="X")

        res = self.client.post(reverse("song-embed-check", args=[song.pk]), {"embeddable": "ok"})

        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)


class GuessTests(APITestCase):
    def setUp(self):
        self.host = User.objects.create_user(email="host@invalid.test", password="x")
        self.song = Song.objects.create(youtube_id=FAKE_ID, title="Malaika", artist="Fadhili")
        self.team = Team.objects.get(name="Strawberries")
        self.other = Team.objects.get(name="Daisies")

    def send(self, title="Malaika", artist="Fadhili", team=None):
        return self.client.post(
            GUESSES,
            {
                "song": self.song.pk,
                "team": (team or self.team).pk,
                "guessed_title": title,
                "guessed_artist": artist,
            },
        )

    def test_a_phone_sends_a_guess_without_signing_in(self):
        res = self.send()

        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data["outcome"], "pending")
        self.assertEqual(res.data["parts"], ["title", "artist"])

    def test_a_guess_with_nothing_in_it_is_refused(self):
        res = self.send(title="  ", artist="")

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res.data["code"][0], "guess_empty")

    def test_a_phone_cannot_award_itself_points(self):
        res = self.client.post(
            GUESSES,
            {
                "song": self.song.pk,
                "team": self.team.pk,
                "guessed_title": "Malaika",
                "outcome": "correct",
                "points": 99,
            },
        )

        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data["outcome"], "pending")
        self.assertEqual(res.data["points"], 0)

    def test_sending_again_replaces_the_guess_rather_than_adding_one(self):
        """One line per team on the host's screen, however often a phone is prodded."""
        self.send(title="Wrong one")

        res = self.send(title="Malaika")

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(SongGuess.objects.count(), 1)
        self.assertEqual(SongGuess.objects.get().guessed_title, "Malaika")

    def test_a_re_sent_guess_goes_back_to_unmarked(self):
        """The host had judged different words."""
        guess_id = self.send().data["id"]
        self.client.force_authenticate(self.host)
        self.client.post(reverse("song-guess-judge", args=[guess_id]), {"outcome": "correct"})
        self.client.force_authenticate(None)

        self.send(title="Changed our minds")

        guess = SongGuess.objects.get(pk=guess_id)
        self.assertEqual(guess.outcome, "pending")
        self.assertEqual(guess.points, 0)

    def test_the_guess_list_is_the_hosts(self):
        self.send()

        self.assertEqual(self.client.get(GUESSES).status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(self.host)
        self.assertEqual(len(self.client.get(GUESSES).data), 1)


class JudgementTests(APITestCase):
    def setUp(self):
        self.host = User.objects.create_user(email="host@invalid.test", password="x")
        self.song = Song.objects.create(youtube_id=FAKE_ID, title="Malaika", artist="Fadhili")
        self.team = Team.objects.get(name="Strawberries")

    def guess(self, title="Malaika", artist="Fadhili") -> SongGuess:
        return SongGuess.objects.create(
            song=self.song, team=self.team, guessed_title=title, guessed_artist=artist
        )

    def judge(self, guess, outcome):
        return self.client.post(reverse("song-guess-judge", args=[guess.pk]), {"outcome": outcome})

    def test_a_guest_cannot_mark_a_guess(self):
        res = self.judge(self.guess(), "correct")

        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_a_tick_scores_one_point_for_each_half_they_attempted(self):
        self.client.force_authenticate(self.host)

        both = self.judge(self.guess(), "correct")

        self.assertEqual(both.data["guess"]["points"], 2)
        self.assertEqual(
            {team["name"]: team["score"] for team in both.data["teams"]}["Strawberries"], 2
        )

    def test_a_team_that_only_had_the_artist_scores_one(self):
        self.client.force_authenticate(self.host)

        res = self.judge(self.guess(title="", artist="Fadhili"), "correct")

        self.assertEqual(res.data["guess"]["points"], 1)
        self.assertEqual(res.data["guess"]["parts"], ["artist"])

    def test_a_cross_scores_nothing(self):
        self.client.force_authenticate(self.host)

        res = self.judge(self.guess(), "wrong")

        self.assertEqual(res.data["guess"]["points"], 0)
        self.assertEqual(
            {team["name"]: team["score"] for team in res.data["teams"]}["Strawberries"], 0
        )

    def test_a_mark_can_be_taken_back(self):
        self.client.force_authenticate(self.host)
        guess = self.guess()
        self.judge(guess, "correct")

        res = self.judge(guess, "pending")

        self.assertEqual(res.data["guess"]["points"], 0)
        guess.refresh_from_db()
        self.assertIsNone(guess.judged_at)

    def test_the_round_history_says_who_scored_and_on_what(self):
        self.client.force_authenticate(self.host)
        self.judge(self.guess(), "correct")

        res = self.client.get(ROUNDS)

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        first = res.data[0]
        self.assertEqual(first["round"], 1)
        self.assertTrue(first["played"])
        self.assertEqual(first["winners"][0]["team_name"], "Strawberries")
        self.assertEqual(first["winners"][0]["parts"], ["title", "artist"])

    def test_a_song_nobody_has_heard_is_not_a_round_nobody_won(self):
        self.client.force_authenticate(self.host)

        res = self.client.get(ROUNDS)

        self.assertFalse(res.data[0]["played"])
        self.assertEqual(res.data[0]["winners"], [])


class SharedScoreboardTests(APITestCase):
    """One scoreboard, added to by every game that scores by team."""

    def setUp(self):
        self.team = Team.objects.get(name="Strawberries")
        self.song = Song.objects.create(youtube_id=FAKE_ID, title="Malaika")

    def test_it_is_public(self):
        self.assertEqual(self.client.get(SCOREBOARD).status_code, status.HTTP_200_OK)

    def test_two_games_add_up_rather_than_multiplying(self):
        """
        The bug this guards: one query annotating both games at once joins a
        team to its charades rounds and its song guesses together, so each
        game's points get counted once per row the other game has.
        """
        for _ in range(3):
            CharadesRound.objects.create(
                team=self.team, outcome=CharadesRound.Outcome.CORRECT, points=1
            )
        SongGuess.objects.create(
            song=self.song,
            team=self.team,
            guessed_title="Malaika",
            outcome=SongGuess.Outcome.CORRECT,
            points=1,
        )

        scores = {t["name"]: t["score"] for t in self.client.get(SCOREBOARD).data["teams"]}

        self.assertEqual(scores["Strawberries"], 4)
