from django.db import connections


def enable_row_level_security(using="default", **kwargs):
    """Block Supabase's public Data API from reading any table Django creates.

    Row level security with no policies denies Supabase's anon and authenticated
    roles. Django connects as the table owner, so it is not affected.
    """
    connection = connections[using]
    with connection.cursor() as cursor:
        cursor.execute(
            """
            SELECT c.relname FROM pg_class c
            JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' AND c.relkind = 'r'
              AND NOT c.relrowsecurity
              AND pg_get_userbyid(c.relowner) = current_user
            """
        )
        tables = [row[0] for row in cursor.fetchall()]
        for table in tables:
            cursor.execute(f"ALTER TABLE {connection.ops.quote_name(table)} ENABLE ROW LEVEL SECURITY")
