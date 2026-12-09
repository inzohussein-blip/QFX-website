-- =====================================================================
-- الروابط المتتبَّعة (/go و /r) + نقراتها، وتنبيهات الأسعار الخاصة بالأعضاء
-- =====================================================================

create table public.tracked_links (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  kind        text not null default 'go' check (kind in ('go', 'ref')),
  -- go: الوجهة الخارجية (رابط الوسيط/الحساب). ref: مسار داخلي يُفتح بعد حفظ الإحالة
  target_url  text not null check (char_length(target_url) between 1 and 1000),
  label       text not null default '' check (char_length(label) <= 120),
  channel     text not null default 'other' check (char_length(channel) <= 40),
  active      boolean not null default true,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);

-- نقرات بلا بيانات شخصية: لا IP ولا معرّف جهاز — الدولة ونوع الجهاز ونطاق المُحيل فقط
create table public.link_clicks (
  id         bigint generated always as identity primary key,
  link_id    uuid not null references public.tracked_links (id) on delete cascade,
  country    text check (char_length(country) <= 2),
  device     text check (device in ('mobile', 'desktop', 'bot')),
  referrer   text check (char_length(referrer) <= 120),
  created_at timestamptz not null default now()
);
create index link_clicks_link_idx on public.link_clicks (link_id, created_at desc);
create index link_clicks_created_idx on public.link_clicks (created_at);

alter table public.tracked_links enable row level security;
alter table public.link_clicks enable row level security;
-- الموقع يقرأ الروابط النشطة (للتحويل) والطاقم يديرها؛ النقرات تُكتب بمفتاح الخدمة فقط
create policy "tracked_links: public read active" on public.tracked_links for select using (active);
create policy "tracked_links: staff read"  on public.tracked_links for select to authenticated using (public.is_staff());
create policy "tracked_links: editor write" on public.tracked_links for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy "link_clicks: staff read" on public.link_clicks for select to authenticated using (public.is_staff());

-- ===================== تنبيهات أسعار الأعضاء =====================
create table public.member_alerts (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid not null references public.profiles (id) on delete cascade,
  symbol       text not null check (symbol ~ '^[A-Z0-9]{3,12}$'),
  direction    text not null check (direction in ('above', 'below')),
  price        numeric not null check (price > 0),
  active       boolean not null default true,
  triggered_at timestamptz,
  created_at   timestamptz not null default now()
);
create index member_alerts_active_idx on public.member_alerts (symbol) where active;
create index member_alerts_profile_idx on public.member_alerts (profile_id, created_at desc);

alter table public.member_alerts enable row level security;
create policy "member_alerts: own read"   on public.member_alerts for select to authenticated using (profile_id = auth.uid());
create policy "member_alerts: own insert" on public.member_alerts for insert to authenticated with check (profile_id = auth.uid());
create policy "member_alerts: own update" on public.member_alerts for update to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy "member_alerts: own delete" on public.member_alerts for delete to authenticated using (profile_id = auth.uid());

-- حد أقصى 10 تنبيهات نشطة لكل عضو (يحمي حصة أسعار Twelve Data)
create or replace function public.member_alerts_limit() returns trigger
language plpgsql set search_path = public as $$
begin
  if (select count(*) from public.member_alerts where profile_id = new.profile_id and active) >= 10 then
    raise exception 'الحد الأقصى 10 تنبيهات نشطة';
  end if;
  return new;
end $$;
create trigger member_alerts_limit before insert on public.member_alerts
  for each row execute function public.member_alerts_limit();

-- قائمة المتابعة الخاصة بالعضو (مزامنة اختيارية مع المتصفح)
alter table public.profiles add column if not exists watchlist text[] not null default '{}';

-- إشعارات المتصفح للأعضاء أيضاً (تنبيهات الأسعار الخاصة)؛ إشعارات الفريق تبقى للفريق فقط
alter table public.push_subscriptions add column if not exists scope text not null default 'staff' check (scope in ('staff', 'member'));
drop policy if exists "push: own rows" on public.push_subscriptions;
create policy "push: own rows" on public.push_subscriptions for all to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid() and (scope = 'member' or public.is_staff()));

-- العضو يحدّث قائمة متابعته فقط (إضافة للأعمدة المسموحة سابقاً)
grant update (watchlist) on public.profiles to authenticated;
