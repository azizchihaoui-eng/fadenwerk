-- Read-only staff role and the last sign-in time per user (shown to admins on the Team page)
alter type user_role add value if not exists 'viewer';
alter table users add column last_login_at timestamptz;
