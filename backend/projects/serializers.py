from django.contrib.auth import get_user_model
from rest_framework import serializers

from projects.access import can_manage
from projects.models import Project, ProjectMembership


class ProjectSerializer(serializers.ModelSerializer):
    # Calculated for the requesting user, and never accepted from the request.
    my_role = serializers.SerializerMethodField()
    can_manage = serializers.SerializerMethodField()

    class Meta:
        model = Project
        fields = ["id", "name", "employer_name", "contractor_name", "engineer_name", "my_role", "can_manage"]
        read_only_fields = ["id"]

    def get_my_role(self, project):
        membership = project.memberships.filter(user=self.context["request"].user).first()
        return membership.role if membership else None

    def get_can_manage(self, project):
        return can_manage(self.context["request"].user, project)


class MembershipSerializer(serializers.ModelSerializer):
    user_id = serializers.UUIDField(source="user.id")
    display_name = serializers.CharField(source="user.display_name")
    email = serializers.CharField(source="user.email")

    class Meta:
        model = ProjectMembership
        fields = ["id", "user_id", "display_name", "email", "role"]


class AddMemberSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=ProjectMembership.Role.choices, default=ProjectMembership.Role.MEMBER)
    user_id = serializers.UUIDField()

    def validate_user_id(self, value):
        # Looking only inside the company makes other companies' users look nonexistent.
        user = get_user_model().objects.filter(pk=value, company=self.context["company"], is_active=True).first()
        if user is None:
            raise serializers.ValidationError("This person hasn't signed in to your company yet.")
        self.context["user_to_add"] = user
        return value
