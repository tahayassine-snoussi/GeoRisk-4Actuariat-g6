import time
from collections import Counter
from threading import Lock

_started = time.time()
_lock = Lock()
_requests: Counter = Counter()  # clé : code HTTP
_by_route: dict[tuple[str, str, int], list[float]] = {}  # (méthode, route, code) -> [nombre, durée totale]


def record_request(status_code: int, method: str = "", uri: str = "UNKNOWN", seconds: float = 0.0) -> None:
    with _lock:
        _requests[status_code] += 1
        entry = _by_route.setdefault((method, uri, status_code), [0, 0.0])
        entry[0] += 1
        entry[1] += seconds


def requests_by_route() -> list[tuple[str, str, int, int, float]]:
    with _lock:
        return [(m, u, s, int(n), t) for (m, u, s), (n, t) in sorted(_by_route.items())]


def requests_total() -> int:
    with _lock:
        return sum(_requests.values())


def requests_by_status() -> dict[str, int]:
    with _lock:
        return {str(k): v for k, v in sorted(_requests.items())}


def uptime_seconds() -> float:
    return round(time.time() - _started, 1)
