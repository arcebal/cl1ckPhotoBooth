-- Allow the new auto day/night Sinulog 2027 theme in public.site_settings.

alter table public.site_settings
  drop constraint if exists site_settings_active_theme_check;

alter table public.site_settings
  add constraint site_settings_active_theme_check
  check (
    active_theme in (
      'christmas',
      'valentines',
      'birthday',
      'graduation',
      'newyear2027',
      'cny',
      'sinulog'
    )
  );
