-- =====================================================================
--  GUIDES (downloadable guides / PDFs)
--  Existing project: paste this whole file into Supabase > SQL Editor >
--  New query > Run. (New projects already get it from schema.sql.)
--
--  How access works:
--   * guides          public info: title, summary, cover, price
--   * guide_content   the guide itself. Only visible to people who have
--                     access to that guide (and to you, the admin).
--   * guide_access    who has access to which guide.
--  A free guide (price 0) is unlocked by the visitor with one click.
--  A paid guide can NOT be unlocked from the website: later, your
--  payment provider will add the access row after a successful payment.
-- =====================================================================

create table if not exists public.guides (
  id              uuid primary key default gen_random_uuid(),
  title           text not null,
  slug            text not null unique,
  summary         text,
  cover_image_url text,
  price_cents     integer not null default 0 check (price_cents >= 0),
  status          text not null default 'draft' check (status in ('draft', 'published')),
  published_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.guide_content (
  guide_id uuid primary key references public.guides (id) on delete cascade,
  content  text not null default ''
);

create table if not exists public.guide_access (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  guide_id   uuid not null references public.guides (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, guide_id)
);

create index if not exists guides_status_published_idx on public.guides (status, published_at desc);

drop trigger if exists guides_set_updated_at on public.guides;
create trigger guides_set_updated_at
  before update on public.guides
  for each row execute function public.set_updated_at();

alter table public.guides        enable row level security;
alter table public.guide_content enable row level security;
alter table public.guide_access  enable row level security;

-- GUIDES: everyone sees published ones; admin manages all
drop policy if exists "Anyone reads published guides" on public.guides;
create policy "Anyone reads published guides" on public.guides
  for select to anon, authenticated using (status = 'published' or public.is_admin());

drop policy if exists "Admin manages guides" on public.guides;
create policy "Admin manages guides" on public.guides
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- GUIDE CONTENT: only people with access (and the admin)
drop policy if exists "Access holders read guide content" on public.guide_content;
create policy "Access holders read guide content" on public.guide_content
  for select to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.guide_access a
               where a.guide_id = guide_content.guide_id and a.user_id = auth.uid())
  );

drop policy if exists "Admin manages guide content" on public.guide_content;
create policy "Admin manages guide content" on public.guide_content
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- GUIDE ACCESS: you see your own; you can add yourself ONLY to a free, published guide
drop policy if exists "Users read own guide access" on public.guide_access;
create policy "Users read own guide access" on public.guide_access
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Users unlock free guides" on public.guide_access;
create policy "Users unlock free guides" on public.guide_access
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.guides g
                where g.id = guide_id and g.price_cents = 0 and g.status = 'published')
  );

drop policy if exists "Admin manages guide access" on public.guide_access;
create policy "Admin manages guide access" on public.guide_access
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select on public.guides to anon, authenticated;
grant insert, update, delete on public.guides to authenticated;
grant select, insert, update, delete on public.guide_content to authenticated;
grant select, insert, update, delete on public.guide_access to authenticated;
