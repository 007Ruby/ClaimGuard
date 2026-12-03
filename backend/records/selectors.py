"""All reads for the API. Every function starts from a project, so results stay inside it."""
from datetime import date, timedelta

from django.db.models import Count, F, Max, Min, OuterRef, Prefetch, Q, Subquery

from records.models import AISuggestion, Deadline, Event, Item, ItemEventLink

ACTIVE_LINK = Q(item_links__unlinked_at__isnull=True)
OPEN_DEADLINE = Q(deadlines__status=Deadline.Status.OPEN)


def events_with_summary(project):
    return Event.objects.filter(project=project).annotate(
        item_count=Count("item_links", filter=ACTIVE_LINK, distinct=True),
        last_activity=Max("item_links__item__occurred_at", filter=ACTIVE_LINK),
        next_due=Min("deadlines__due_date", filter=OPEN_DEADLINE),
    )


PLACEMENT_TYPES = ["existing_event", "new_event", "not_relevant"]


def inbox_items(project):
    active = ItemEventLink.objects.filter(item=OuterRef("pk"), unlinked_at__isnull=True)
    suggestions = (
        AISuggestion.objects.filter(type__in=PLACEMENT_TYPES).exclude(status=AISuggestion.Status.REJECTED)
        .select_related("event").order_by("-created_at")
    )
    return (
        Item.objects.filter(project=project, type__in=[Item.Type.MANUAL, Item.Type.EMAIL])
        .select_related("email")
        .prefetch_related(Prefetch("suggestions", queryset=suggestions, to_attr="placement_suggestions"))
        .annotate(
            active_event_id=Subquery(active.values("event_id")[:1]),
            active_event_title=Subquery(active.values("event__title")[:1]),
        )
        .order_by("-occurred_at", "-added_at")
    )


def item_tab(item):
    """Every item lands in exactly one tab. Email reply states join this with Outlook."""
    if item.active_event_id:
        return "filed"
    return "not_relevant" if item.not_relevant else "action"


def build_timeline(event):
    """Everything on an event as one list, newest first, ordered by when it happened."""
    links = event.item_links.filter(unlinked_at__isnull=True).select_related("item")
    entries = [
        {
            "id": str(link.item_id),
            "kind": link.item.type,
            "date": link.item.occurred_at.date(),
            "title": link.item.title,
            "body": link.item.body,
            "responds_to_id": str(link.item.responds_to_id) if link.item.responds_to_id else None,
            "status": None,
        }
        for link in links
    ]
    for deadline in event.deadlines.exclude(due_date=None):
        entries.append(
            {
                "id": str(deadline.pk),
                "kind": "deadline",
                "date": deadline.due_date,
                "title": deadline.action,
                "body": f"{deadline.period_days} {deadline.get_day_basis_display().lower()} from {deadline.start_date}.",
                "responds_to_id": None,
                "status": deadline.status,
            }
        )
    return sorted(entries, key=lambda entry: entry["date"], reverse=True)


def morning_brief(project, today):
    items = inbox_items(project)
    return {
        "new_today": items.filter(occurred_at__date=today).count(),
        "decisions_needed": items.filter(active_event_id__isnull=True, not_relevant=False).count(),
        "due_soon": Deadline.objects.filter(
            event__project=project,
            status=Deadline.Status.OPEN,
            due_date__range=(today, today + timedelta(days=7)),
        ).count(),
    }


def calendar_month(project, year, month):
    """Group a month's activity by date. Due dates come first, as they matter most."""
    first = date(year, month, 1)
    last = (first + timedelta(days=32)).replace(day=1) - timedelta(days=1)
    days = {}

    def day(value):
        return days.setdefault(value.isoformat(), {"entries": [], "items": []})

    deadlines = Deadline.objects.filter(
        event__project=project, status=Deadline.Status.OPEN, due_date__range=(first, last)
    )
    for deadline in deadlines:
        day(deadline.due_date)["entries"].append(
            {"id": str(deadline.pk), "kind": "due", "label": f"Due: {deadline.action}", "event_id": str(deadline.event_id)}
        )
    for event in Event.objects.filter(project=project, occurred_on__range=(first, last)):
        day(event.occurred_on)["entries"].append(
            {"id": str(event.pk), "kind": "event", "label": f"Event: {event.title}", "event_id": str(event.pk)}
        )
    actions = ItemEventLink.objects.filter(
        item__project=project,
        item__type=Item.Type.ACTION,
        item__occurred_at__date__range=(first, last),
        unlinked_at__isnull=True,
    ).annotate(item_title=F("item__title"), occurred_at=F("item__occurred_at"))
    for link in actions:
        day(link.occurred_at.date())["entries"].append(
            {"id": str(link.item_id), "kind": "action", "label": link.item_title, "event_id": str(link.event_id)}
        )
    for item in inbox_items(project).filter(occurred_at__date__range=(first, last)):
        day(item.occurred_at.date())["items"].append(
            {"id": str(item.pk), "title": item.title, "event_id": str(item.active_event_id) if item.active_event_id else None}
        )
    return days
