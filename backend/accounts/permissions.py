from rest_framework.permissions import BasePermission


class IsStaff(BasePermission):
    """Only Threadline's own team. Everyone else gets 403."""

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_staff)
