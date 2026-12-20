from app.models import Level
from app.services import scoring


def test_static_score_bounds():
    assert scoring.compute_static_score(500, 50, 0) == 0     # zone très sûre
    assert scoring.compute_static_score(0, 0, 10) == 85      # zone très exposée : 30 + 30 + 25


def test_zone_score_formula_of_the_dossier():
    # score = min(100, s0 + min(20, 5 x N))
    assert scoring.compute_zone_score(64, 0) == 64
    assert scoring.compute_zone_score(64, 1) == 69
    assert scoring.compute_zone_score(64, 4) == 84
    assert scoring.compute_zone_score(64, 5) == 84     # bonus plafonné à +20
    assert scoring.compute_zone_score(64, 12) == 84
    assert scoring.compute_zone_score(85, 4) == 100    # score plafonné à 100
    assert scoring.compute_zone_score(30, -1) == 30    # N négatif ignoré


def test_probability_is_amplified_by_zone_score():
    low = scoring.compute_probability(60, 0)
    high = scoring.compute_probability(60, 100)
    assert low == 0.3 and high == 0.6


def test_probability_is_capped():
    assert scoring.compute_probability(1000, 100) == 1.0


def test_levels():
    assert scoring.level_for(0.1) == Level.GREEN
    assert scoring.level_for(0.3) == Level.YELLOW
    assert scoring.level_for(0.6) == Level.ORANGE
    assert scoring.level_for(0.9) == Level.RED
