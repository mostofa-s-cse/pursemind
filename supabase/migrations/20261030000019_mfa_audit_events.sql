-- Two-step sign-in (docs/SECURITY_PLAN.md task 4): the security log records turning it on and off and each successful
-- code check, so a user can see when it happened.
alter table public.audit_log drop constraint audit_log_event_check;
alter table public.audit_log add constraint audit_log_event_check
  check (event in ('signup', 'login', 'logout_all', 'password_changed', 'export', 'backup_download', 'restore', 'terms_accepted',
                   'mfa_enabled', 'mfa_disabled', 'mfa_verified'));
