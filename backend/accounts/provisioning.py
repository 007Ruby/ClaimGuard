"""Turn a verified Microsoft sign-in into a local company and user."""
from django.db import transaction

from accounts.models import Company, User

# Microsoft's fixed tenant ID for personal accounts such as outlook.com.
PERSONAL_ACCOUNT_TENANT = "9188040d-6c67-4c5b-b112-36a304b66dad"


class PersonalAccountError(Exception):
    pass


class DisabledAccountError(Exception):
    pass


def _company_name(email):
    return email.partition("@")[2] or "My company"


@transaction.atomic
def provision_user(claims):
    tenant_id, user_id = claims.get("tid"), claims.get("oid")
    if not tenant_id or not user_id or tenant_id == PERSONAL_ACCOUNT_TENANT:
        raise PersonalAccountError

    email = claims.get("email") or claims.get("preferred_username") or ""
    company, company_created = Company.objects.get_or_create(
        entra_tenant_id=tenant_id, defaults={"name": _company_name(email)}
    )

    user = User.objects.filter(entra_user_id=user_id, company=company).first()
    if user is None:
        role = User.Role.ADMIN if company_created else User.Role.MEMBER
        user = User.objects.create_user(user_id[:30], company, email, role=role, entra_user_id=user_id)
    elif not user.is_active:
        raise DisabledAccountError

    user.email = email
    user.display_name = claims.get("name", "")
    user.save(update_fields=["email", "display_name"])
    return user
