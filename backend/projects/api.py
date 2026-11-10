from django.contrib.auth import get_user_model
from django.shortcuts import get_object_or_404
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from projects import services
from projects.access import get_manageable_project, get_member_project
from projects.models import Project, ProjectMembership
from projects.serializers import AddMemberSerializer, MembershipSerializer, ProjectSerializer


class ProjectListView(APIView):
    def get(self, request):
        projects = Project.objects.for_company(request.user.company)
        if request.user.role != User.Role.ADMIN:
            projects = projects.filter(memberships__user=request.user)
        serializer = ProjectSerializer(projects.order_by("name"), many=True, context={"request": request})
        return Response(serializer.data)

    def post(self, request):
        serializer = ProjectSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        project = services.create_project(request.user, **serializer.validated_data)
        return Response(ProjectSerializer(project, context={"request": request}).data, status=201)


class ProjectDetailView(APIView):
    def get(self, request, project_id):
        project = get_member_project(request.user, project_id)
        return Response(ProjectSerializer(project, context={"request": request}).data)

    def patch(self, request, project_id):
        project = get_manageable_project(request.user, project_id)
        serializer = ProjectSerializer(project, data=request.data, partial=True, context={"request": request})
        serializer.is_valid(raise_exception=True)
        project = services.update_project(request.user, project, **serializer.validated_data)
        return Response(ProjectSerializer(project, context={"request": request}).data)


class MemberListView(APIView):
    def get(self, request, project_id):
        project = get_manageable_project(request.user, project_id)
        memberships = project.memberships.select_related("user").order_by("user__display_name")
        return Response(MembershipSerializer(memberships, many=True).data)

    def post(self, request, project_id):
        project = get_manageable_project(request.user, project_id)
        context = {"company": request.user.company}
        serializer = AddMemberSerializer(data=request.data, context=context)
        serializer.is_valid(raise_exception=True)
        membership = services.add_member(
            request.user, project, context["user_to_add"], serializer.validated_data["role"]
        )
        return Response(MembershipSerializer(membership).data, status=201)


class MemberDetailView(APIView):
    def delete(self, request, project_id, membership_id):
        project = get_manageable_project(request.user, project_id)
        membership = get_object_or_404(ProjectMembership, pk=membership_id, project=project)
        services.remove_member(request.user, membership)
        return Response(status=204)


class CompanyUsersView(APIView):
    """People who could be added to a project, limited to the user's own company."""

    def get(self, request):
        users = get_user_model().objects.filter(company=request.user.company, is_active=True)
        return Response(
            [
                {"id": str(user.id), "display_name": user.display_name, "email": user.email}
                for user in users.order_by("display_name")
            ]
        )
