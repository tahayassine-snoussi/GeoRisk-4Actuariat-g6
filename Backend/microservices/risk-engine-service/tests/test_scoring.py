from app.models import Level
from app.services import scoring


def test_zone_score_bounds():
    assert scoring.compute_zone_score(500, 50, 0, 0) == 0            # zone très sûre
    assert scoring.compute_zone_score(0, 0, 10, 10_000_000) == 100   # zone très exposée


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
