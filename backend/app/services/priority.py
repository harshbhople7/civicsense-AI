"""Rule-based priority scoring (0-100).

score = base severity of the category + a bonus for each duplicate report merged into the issue.
This is deterministic and explainable. The image-model signal arrives in Phase 4.
"""
SEVERITY = {"pothole": 55, "streetlight": 45, "garbage": 40}
DUPLICATE_STEP = 12
DUPLICATE_CAP = 35


def duplicate_bonus(duplicate_count: int) -> int:
    return min(DUPLICATE_CAP, DUPLICATE_STEP * max(0, duplicate_count))


def compute_priority(category: str, duplicate_count: int) -> int:
    return min(100, SEVERITY[category] + duplicate_bonus(duplicate_count))


def priority_factors(category: str, duplicate_count: int) -> dict:
    """Each factor scaled 0-100 for display."""
    return {
        "severity": SEVERITY[category],
        "duplicates": round(duplicate_bonus(duplicate_count) / DUPLICATE_CAP * 100),
    }


HIGH, MEDIUM = 70, 40  # score thresholds: >= 70 high, >= 40 medium, otherwise low
