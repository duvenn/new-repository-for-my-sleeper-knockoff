-- 0.17.0. One more public app setting: the SoundCloud playlist everyone hears. Developers set it from the Music screen.
alter table public.app_settings drop constraint if exists app_settings_key_check;
alter table public.app_settings drop constraint if exists app_settings_value_check;
alter table public.app_settings drop constraint if exists app_settings_allowed;
alter table public.app_settings add constraint app_settings_allowed check (
  (key = 'dropbox_app_key' and value ~ '^[a-z0-9]{8,40}$') or
  (key = 'soundtrack' and value ~ '^https://api\.soundcloud\.com/(playlists|tracks)/[A-Za-z0-9%:]{1,80}(\?secret_token=s-[A-Za-z0-9]{1,40})?$'));
