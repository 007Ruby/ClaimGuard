from datetime import timedelta


def calculate_due_date(start_date, period_days, day_basis="calendar"):
    """Calculate a due date in code, never by AI.

    An empty period means the contract gives no fixed period, so there is no due
    date. Working days skip Saturday and Sunday. Public holidays are not included.
    """
    if period_days is None:
        return None
    if day_basis == "calendar":
        return start_date + timedelta(days=period_days)
    current, remaining = start_date, period_days
    while remaining > 0:
        current += timedelta(days=1)
        if current.weekday() < 5:
            remaining -= 1
    return current
