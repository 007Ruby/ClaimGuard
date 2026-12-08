from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsStaff
from assistant.models import ChatMessage
from audit.services import record_audit
from projects.access import ProjectAPIView
from records.models import AISuggestion, Deadline
from reports.models import AIReport
from reports.services import report, review


class ReportCreateSerializer(serializers.Serializer):
    kind = serializers.ChoiceField(choices=AIReport.Kind.choices)
    target_id = serializers.UUIDField()
    comment = serializers.CharField(required=False, allow_blank=True, max_length=4000, default="")
    escalate = serializers.BooleanField(required=False, default=False)


class MyReportSerializer(serializers.ModelSerializer):
    kind_label = serializers.CharField(source="get_kind_display")
    status_label = serializers.CharField(source="get_status_display")

    class Meta:
        model = AIReport
        fields = ["id", "kind", "kind_label", "comment", "escalated", "status", "status_label", "created_at"]


class ProjectReportView(ProjectAPIView):
    """A person's own reports in this project. Other people's stay private, as chats are private."""

    def get(self, request, project_id):
        mine = AIReport.objects.filter(project=self.project, user=request.user).order_by("-created_at")
        return Response(MyReportSerializer(mine, many=True).data)

    def post(self, request, project_id):
        serializer = ReportCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        target = {data["kind"]: self.find_target(data["kind"], data["target_id"])}
        kind = data["kind"]
        found = report(
            request.user, kind, comment=data["comment"], escalate=data["escalate"],
            deadline=target.get(AIReport.Kind.DUE_DATE_NOT_APPLICABLE) or target.get(AIReport.Kind.WRONG_SOURCE),
            suggestion=target.get(AIReport.Kind.DUE_DATE_DISMISSED),
            chat_message=target.get(AIReport.Kind.CHAT_ANSWER),
        )
        return Response(MyReportSerializer(found).data, status=201)

    def find_target(self, kind, target_id):
        """Each kind of report points at one kind of AI output, inside this project."""
        if kind in (AIReport.Kind.DUE_DATE_NOT_APPLICABLE, AIReport.Kind.WRONG_SOURCE):
            deadline = get_object_or_404(Deadline, pk=target_id, event__project=self.project)
            # Any due date can be reported as not applying. Only the AI's own sources can be reported as wrong.
            if kind == AIReport.Kind.WRONG_SOURCE and deadline.suggestion_id is None:
                raise ValidationError({"target_id": "Only due dates suggested by the AI can have a wrong source."})
            return deadline
        if kind == AIReport.Kind.DUE_DATE_DISMISSED:
            return get_object_or_404(AISuggestion, pk=target_id, project=self.project, type=AISuggestion.Type.DUE_DATE)
        # Chats are private, so only the chat's author can report its answers.
        return get_object_or_404(
            ChatMessage, pk=target_id, role=ChatMessage.Role.ASSISTANT, thread__project=self.project, thread__user=self.request.user
        )


class StaffReportSerializer(serializers.ModelSerializer):
    kind_label = serializers.CharField(source="get_kind_display")
    status_label = serializers.CharField(source="get_status_display")
    company = serializers.CharField(source="company.name")
    project_name = serializers.CharField(source="project.name")
    reporter = serializers.CharField(source="user.username")

    class Meta:
        model = AIReport
        fields = ["id", "kind", "kind_label", "comment", "status", "status_label", "company", "project_name", "reporter", "created_at"]


class StaffReportDetailSerializer(StaffReportSerializer):
    reviewed_by = serializers.CharField(source="reviewed_by.username", default=None)

    class Meta(StaffReportSerializer.Meta):
        fields = StaffReportSerializer.Meta.fields + ["snapshot", "staff_note", "reviewed_by", "reviewed_at"]


class ReviewSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=AIReport.Status.choices, required=False)
    staff_note = serializers.CharField(required=False, allow_blank=True, max_length=4000)


def escalated():
    # Staff only ever see what a person chose to escalate.
    return AIReport.objects.filter(escalated=True).select_related("company", "project", "user", "reviewed_by")


class StaffReportListView(APIView):
    permission_classes = [IsAuthenticated, IsStaff]

    def get(self, request):
        reports = escalated().order_by("-created_at")
        status = request.query_params.get("status")
        if status:
            reports = reports.filter(status=status)
        return Response(StaffReportSerializer(reports, many=True).data)


class StaffReportDetailView(APIView):
    permission_classes = [IsAuthenticated, IsStaff]

    def get(self, request, report_id):
        found = get_object_or_404(escalated(), pk=report_id)
        # Reading a customer's snapshot is recorded in that customer's history.
        record_audit(request.user, "ai_report.viewed", found, company=found.company)
        return Response(StaffReportDetailSerializer(found).data)

    def patch(self, request, report_id):
        found = get_object_or_404(escalated(), pk=report_id)
        serializer = ReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        found = review(request.user, found, **serializer.validated_data)
        return Response(StaffReportDetailSerializer(found).data)
