from django.apps import AppConfig
from django.db.models.signals import post_migrate


class CoreConfig(AppConfig):
    name = "core"

    def ready(self):
        from core.database import enable_row_level_security

        post_migrate.connect(enable_row_level_security, sender=self)
