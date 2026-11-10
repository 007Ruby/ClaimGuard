from django.core.exceptions import ValidationError
from rest_framework import serializers

from records.models import Deadline, Event, Item
from records.selectors import item_tab


class EventSerializer(serializers.ModelSerializer):
    class Meta:
        model = Event
        fields = ["id", "title", "description", "occurred_on", "status"]
        read_only_fields = ["id"]


class EventSummarySerializer(EventSerializer):
    item_count = serializers.IntegerField(read_only=True)
    last_activity = serializers.DateTimeField(read_only=True)
    next_due = serializers.DateField(read_only=True)

    class Meta(EventSerializer.Meta):
        fields = EventSerializer.Meta.fields + ["item_count", "last_activity", "next_due"]


class ProjectEventField(serializers.Field):
    """Accept an event ID only from the current project. Others look nonexistent."""

    def to_internal_value(self, value):
        try:
            return Event.objects.get(pk=value, project=self.context["project"])
        except (Event.DoesNotExist, ValueError, TypeError, ValidationError) as error:
            raise serializers.ValidationError("This event doesn't exist.") from error


class ItemWriteSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=500)
    body = serializers.CharField(required=False, allow_blank=True, default="")
    occurred_on = serializers.DateField()


class ItemSerializer(serializers.ModelSerializer):
    occurred_on = serializers.SerializerMethodField()
    event_id = serializers.SerializerMethodField()
    event_title = serializers.CharField(source="active_event_title", read_only=True)
    tab = serializers.SerializerMethodField()

    class Meta:
        model = Item
        fields = ["id", "type", "title", "body", "occurred_on", "added_at", "event_id", "event_title", "tab"]

    def get_occurred_on(self, item):
        return item.occurred_at.date()

    def get_event_id(self, item):
        return str(item.active_event_id) if item.active_event_id else None

    def get_tab(self, item):
        return item_tab(item)


class LinkSerializer(serializers.Serializer):
    event_id = ProjectEventField()


class DeadlineCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Deadline
        fields = ["action", "start_date", "period_days", "day_basis"]


class DeadlineUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Deadline
        fields = ["action", "start_date", "period_days", "day_basis", "status", "status_reason"]
        extra_kwargs = {field: {"required": False} for field in fields}


class DeadlineSerializer(serializers.ModelSerializer):
    class Meta:
        model = Deadline
        fields = ["id", "action", "start_date", "period_days", "day_basis", "due_date", "status", "status_reason"]
