-- =====================================================================
--  BLOG DATABASE SETUP
--  Paste this whole file into Supabase > SQL Editor > New query > Run.
--  It is safe to read top to bottom; every section is commented.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. TABLES
-- ---------------------------------------------------------------------

-- One profile per registered user (created automatically at signup, see section 3)
create table if not exists public.profiles (
  id                    uuid primary key references auth.users (id) on delete cascade,
  username              text not null,
  email                 text,
  newsletter_consent    boolean not null default false,
  newsletter_consent_at timestamptz,
  created_at            timestamptz not null default now(),
  constraint username_format check (username ~ '^[A-Za-z0-9_]{3,30}$')
);

-- Usernames must be unique, ignoring upper/lower case
create unique index if not exists profiles_username_lower_idx
  on public.profiles (lower(username));

-- The list of administrators (only you). Nobody can read or edit this
-- table from the website; it is changed only here in the SQL Editor.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table if not exists public.categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  slug       text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.posts (
  id              uuid primary key default gen_random_uuid(),
  title           text not null,
  slug            text not null unique,
  excerpt         text,
  content         text not null default '',
  cover_image_url text,
  category_id     uuid references public.categories (id) on delete set null,
  status          text not null default 'draft' check (status in ('draft', 'published')),
  published_at    timestamptz,
  author_id       uuid references auth.users (id) on delete set null default auth.uid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists posts_status_published_idx
  on public.posts (status, published_at desc);

-- Messages sent through the Contact page
create table if not exists public.contact_messages (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 100),
  email      text not null check (char_length(email) between 3 and 200),
  message    text not null check (char_length(message) between 1 and 5000),
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);


-- ---------------------------------------------------------------------
-- 2. HELPER FUNCTIONS
-- ---------------------------------------------------------------------

-- True if the logged-in user is listed in the admins table
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- Lets the signup form check if a username is free (works before login)
create or replace function public.username_available(name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (select 1 from public.profiles where lower(username) = lower(name));
$$;

-- Keeps posts.updated_at current
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists posts_set_updated_at on public.posts;
create trigger posts_set_updated_at
  before update on public.posts
  for each row execute function public.set_updated_at();


-- ---------------------------------------------------------------------
-- 3. AUTOMATIC PROFILE CREATION AT SIGNUP
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  consent boolean := coalesce((new.raw_user_meta_data ->> 'newsletter_consent')::boolean, false);
begin
  insert into public.profiles (id, username, email, newsletter_consent, newsletter_consent_at)
  values (
    new.id,
    new.raw_user_meta_data ->> 'username',
    new.email,
    consent,
    case when consent then now() else null end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- ---------------------------------------------------------------------
-- 4. SECURITY RULES (Row Level Security)
--    These rules are what really protect your data. The website code
--    cannot bypass them.
-- ---------------------------------------------------------------------
alter table public.profiles         enable row level security;
alter table public.admins           enable row level security;
alter table public.categories       enable row level security;
alter table public.posts            enable row level security;
alter table public.contact_messages enable row level security;

-- PROFILES: each user sees and edits only their own; admin can read all
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- CATEGORIES: everyone reads, only admin writes
drop policy if exists "Anyone reads categories" on public.categories;
create policy "Anyone reads categories" on public.categories
  for select to anon, authenticated using (true);

drop policy if exists "Admin manages categories" on public.categories;
create policy "Admin manages categories" on public.categories
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- POSTS: everyone reads PUBLISHED posts; admin reads/writes everything
drop policy if exists "Anyone reads published posts" on public.posts;
create policy "Anyone reads published posts" on public.posts
  for select to anon, authenticated
  using (status = 'published' or public.is_admin());

drop policy if exists "Admin manages posts" on public.posts;
create policy "Admin manages posts" on public.posts
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- CONTACT MESSAGES: anyone can send one, only admin can read them
drop policy if exists "Anyone sends contact message" on public.contact_messages;
create policy "Anyone sends contact message" on public.contact_messages
  for insert to anon, authenticated with check (true);

drop policy if exists "Admin reads contact messages" on public.contact_messages;
create policy "Admin reads contact messages" on public.contact_messages
  for select to authenticated using (public.is_admin());

drop policy if exists "Admin updates contact messages" on public.contact_messages;
create policy "Admin updates contact messages" on public.contact_messages
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin deletes contact messages" on public.contact_messages;
create policy "Admin deletes contact messages" on public.contact_messages
  for delete to authenticated using (public.is_admin());

-- (admins table: RLS is on and there are no policies, so it is invisible
--  to the website. Only the SQL Editor can change it.)


-- ---------------------------------------------------------------------
-- 5. PERMISSIONS (which roles may touch which tables at all)
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

revoke all on public.admins from anon, authenticated;

grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;

grant select on public.posts to anon, authenticated;
grant insert, update, delete on public.posts to authenticated;

grant insert on public.contact_messages to anon, authenticated;
grant select, update, delete on public.contact_messages to authenticated;

-- Profiles: users may only change their newsletter choice (not email/username)
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (newsletter_consent, newsletter_consent_at) on public.profiles to authenticated;

grant execute on function public.username_available(text) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;


-- ---------------------------------------------------------------------
-- 6. IMAGE STORAGE (public bucket; only admin can upload or delete)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'blog-images', 'blog-images', true, 5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do nothing;

drop policy if exists "Admin uploads blog images" on storage.objects;
create policy "Admin uploads blog images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'blog-images' and public.is_admin());

drop policy if exists "Admin updates blog images" on storage.objects;
create policy "Admin updates blog images" on storage.objects
  for update to authenticated
  using (bucket_id = 'blog-images' and public.is_admin());

drop policy if exists "Admin deletes blog images" on storage.objects;
create policy "Admin deletes blog images" on storage.objects
  for delete to authenticated
  using (bucket_id = 'blog-images' and public.is_admin());


-- ---------------------------------------------------------------------
-- 7. STARTER CATEGORIES (rename or delete them later in the admin area)
-- ---------------------------------------------------------------------
insert into public.categories (name, slug) values
  ('News', 'news'),
  ('Guides', 'guides')
on conflict do nothing;


-- ---------------------------------------------------------------------
-- 8. GUIDES (downloadable guides)
-- ---------------------------------------------------------------------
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


-- ---------------------------------------------------------------------
-- 9. READY-MADE PDF FOR A GUIDE
-- ---------------------------------------------------------------------
alter table public.guides add column if not exists pdf_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('guide-pdfs', 'guide-pdfs', false, 52428800, array['application/pdf'])
on conflict (id) do update
  set public = false, file_size_limit = 52428800, allowed_mime_types = array['application/pdf'];

drop policy if exists "Admin manages guide pdfs" on storage.objects;
create policy "Admin manages guide pdfs" on storage.objects
  for all to authenticated
  using (bucket_id = 'guide-pdfs' and public.is_admin())
  with check (bucket_id = 'guide-pdfs' and public.is_admin());

-- A PDF is stored as <guide id>/guide.pdf, so the first folder name is the guide id
drop policy if exists "Access holders read guide pdfs" on storage.objects;
create policy "Access holders read guide pdfs" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'guide-pdfs'
    and exists (select 1 from public.guide_access a
                where a.user_id = auth.uid() and a.guide_id::text = (storage.foldername(name))[1])
  );
