"""
Game models.

Each game keeps its own models in its sub-package (SRS 3.2); they are imported
here so Django's app registry finds them, and their migrations live in
`apps/games/migrations/`.
"""
from .nappy_dash.models import NappyAttempt  # noqa: F401

__all__ = ["NappyAttempt"]
