import uuid

from django.db import models


class CompanyQuerySet(models.QuerySet):
    def for_company(self, company):
        return self.filter(company=company)


class CompanyOwnedModel(models.Model):
    """Base for all customer data. Every row stores the company that owns it."""

    # Name of the field whose company this row inherits, such as "project".
    company_parent = None

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey("accounts.Company", on_delete=models.PROTECT, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = CompanyQuerySet.as_manager()

    class Meta:
        abstract = True

    def save(self, *args, **kwargs):
        if self.company_parent:
            self.company_id = getattr(self, self.company_parent).company_id
        super().save(*args, **kwargs)


class ProjectOwnedModel(CompanyOwnedModel):
    company_parent = "project"

    project = models.ForeignKey("projects.Project", on_delete=models.CASCADE, related_name="+")

    class Meta:
        abstract = True
