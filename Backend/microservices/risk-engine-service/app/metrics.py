import time
from collections import Counter
from threading import Lock

_started = time.time()
_lock = Lock()
_requests: Counter = Counter()  # clé : code HTTP


def record_request(status_code: int) -> None:
    with _lock:
        _requests[status_code] += 1


def requests_total() -> int:
    with _lock:
        return sum(_requests.values())


def requests_by_status() -> dict[str, int]:
    with _lock:
        return {str(k): v for k, v in sorted(_requests.items())}


def uptime_seconds() -> float:
    return round(time.time() - _started, 1)
