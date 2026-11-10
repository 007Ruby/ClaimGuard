from audit.models import AuditLog


def record_audit(actor, action, entity, **changes):
    """Add a history entry. Call inside the same transaction as the change it describes."""
    return AuditLog.objects.create(
        company=actor.company,
        actor_user=actor,
        action=action,
        entity_type=entity._meta.label_lower,
        entity_id=str(entity.pk),
        before_after=changes,
    )
