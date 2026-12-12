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
