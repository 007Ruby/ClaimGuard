from audit.models import AuditLog


def record_audit(actor, action, entity, *, company=None, **changes):
    """Add a history entry. Call inside the same transaction as the change it describes.

    Changes made by Threadline itself, such as a received email, have no actor and pass the company.
    Staff acting on another company's record pass that company, so it appears in that company's history.
    """
    return AuditLog.objects.create(
        company=company or actor.company,
        actor_user=actor,
        action=action,
        entity_type=entity._meta.label_lower,
        entity_id=str(entity.pk),
        before_after=changes,
    )
