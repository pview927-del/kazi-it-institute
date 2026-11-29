-- =====================================================================
-- KAZI IT AND INSTITUTE — ONE consolidated, idempotent migration
-- Run this ONCE in: Supabase Dashboard -> SQL Editor -> New query -> Run
-- It replaces running the old separate files in an unknown order:
--   supabase-setup.sql, supabase-upgrade.sql, supabase-home-album-upgrade.sql,
--   supabase-course-logo-upgrade.sql, student-photo-setup.sql,
--   push-notification-setup.sql
-- Those old files remain in the repo for history only. Do NOT run them
-- after this file — in particular student-photo-setup.sql redefines
-- student_portal_lookup with fewer columns and breaks the portal.
-- Safe to re-run: everything uses IF NOT EXISTS / OR REPLACE / DROP POLICY
-- IF EXISTS. No service_role key is used or stored in the website.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'student' check (role in ('admin','staff','student')),
  student_id text unique,
  full_name text, phone text, father_name text, mother_name text,
  course text, branch text, profile_photo_url text,
  created_at timestamptz not null default now(),
  joined_at timestamptz not null default now()
);

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  occupation text not null default '',
  age integer not null default 18,
  gender text not null default '',
  address text not null default '',
  course text not null,
  branch text not null,
  status text not null default 'approved',
  student_id text unique,
  father_name text not null default '',
  mother_name text not null default '',
  profile_id uuid references auth.users(id) on delete set null,
  profile_photo_data text,
  created_at timestamptz not null default now()
);
alter table public.applications drop constraint if exists applications_status_check;
alter table public.applications add constraint applications_status_check
  check (status in ('pending','approved','rejected','blocked'));
alter table public.applications drop constraint if exists applications_age_check;
-- (age range is validated in submit_kazi_application)

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  title_bn text not null,
  description text not null default '',
  curriculum text not null default '',
  fee text not null default 'অফিস থেকে নিশ্চিত করুন',
  duration text not null default 'ব্যাচ অনুযায়ী নিশ্চিত করুন',
  conditions text not null default 'ভর্তির আগে অফিস থেকে নিশ্চিত করুন',
  image_url text,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.courses add column if not exists curriculum text not null default '';
alter table public.courses add column if not exists image_url text;
alter table public.courses add column if not exists sort_order integer not null default 0;

create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  title text not null, body text not null,
  active boolean not null default true,
  student_id text,
  created_at timestamptz not null default now()
);
alter table public.notices add column if not exists student_id text;

create table if not exists public.banners (
  id uuid primary key default gen_random_uuid(),
  title text not null default '', image_url text not null, target_url text not null,
  active boolean not null default true, created_at timestamptz not null default now()
);

create table if not exists public.photo_album (
  id uuid primary key default gen_random_uuid(),
  title text not null default '', image_url text not null,
  target_url text not null default 'about.html',
  active boolean not null default true, pinned boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.site_content (
  key text primary key, value text not null default '',
  updated_at timestamptz not null default now()
);

-- Enrollments: which student is enrolled in which course.
-- This is what protects Zoom links. A row is created automatically when a
-- student registers for a course (see submit_kazi_application), and admins
-- can add/remove rows from the SQL editor or a future dashboard action.
create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id text not null,
  course_slug text not null,
  course_title text not null default '',
  status text not null default 'enrolled' check (status in ('enrolled','completed','cancelled')),
  created_at timestamptz not null default now(),
  unique (student_id, course_slug)
);

-- Classes: per-course online classes. zoom_url is NEVER exposed by a public
-- table policy — it is only returned by student_my_classes() after the
-- Student ID + phone check and an enrollment check.
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  course_slug text not null,
  title text not null,
  schedule_text text not null default '',
  starts_at timestamptz,
  zoom_url text not null default '',
  zoom_passcode text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_security_settings (
  id integer primary key check (id = 1), code_hash text not null
);

create sequence if not exists public.kazi_student_id_seq start 1;

-- ---------------------------------------------------------------------
-- 2. Row Level Security
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.applications enable row level security;
alter table public.courses enable row level security;
alter table public.notices enable row level security;
alter table public.banners enable row level security;
alter table public.photo_album enable row level security;
alter table public.site_content enable row level security;
alter table public.enrollments enable row level security;
alter table public.classes enable row level security;
alter table public.admin_security_settings enable row level security;
revoke all on public.admin_security_settings from anon, authenticated;

create or replace function public.is_kazi_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$;

-- profiles
drop policy if exists "profile self read" on public.profiles;
create policy "profile self read" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_kazi_admin());
drop policy if exists "admin manages profiles" on public.profiles;
create policy "admin manages profiles" on public.profiles for all to authenticated
  using (public.is_kazi_admin()) with check (public.is_kazi_admin());
drop policy if exists "students update own profile" on public.profiles;
create policy "students update own profile" on public.profiles for update to authenticated
  using (id = auth.uid() and role = 'student') with check (id = auth.uid() and role = 'student');

-- applications (students register through the RPC below, not direct insert)
drop policy if exists "public can submit applications" on public.applications;
create policy "public can submit applications" on public.applications for insert to anon, authenticated
  with check (length(trim(full_name)) > 1 and length(trim(phone)) >= 10);
drop policy if exists "admins read applications" on public.applications;
create policy "admins read applications" on public.applications for select to authenticated using (public.is_kazi_admin());
drop policy if exists "admins update applications" on public.applications;
create policy "admins update applications" on public.applications for update to authenticated
  using (public.is_kazi_admin()) with check (public.is_kazi_admin());
drop policy if exists "admins delete applications" on public.applications;
create policy "admins delete applications" on public.applications for delete to authenticated using (public.is_kazi_admin());
drop policy if exists "students read own applications" on public.applications;
create policy "students read own applications" on public.applications for select to authenticated
  using (profile_id = auth.uid() or public.is_kazi_admin());

-- courses / notices / banners / album / site_content: public read, admin write
drop policy if exists "public reads active courses" on public.courses;
create policy "public reads active courses" on public.courses for select to anon, authenticated
  using (active = true or public.is_kazi_admin());
drop policy if exists "admins manage courses" on public.courses;
create policy "admins manage courses" on public.courses for all to authenticated
  using (public.is_kazi_admin()) with check (public.is_kazi_admin());

drop policy if exists "public reads active notices" on public.notices;
drop policy if exists "public reads general notices" on public.notices;
create policy "public reads general notices" on public.notices for select to anon
  using (active = true and student_id is null);
drop policy if exists "students read own notices" on public.notices;
drop policy if exists "students read general and own notices" on public.notices;
create policy "students read general and own notices" on public.notices for select to authenticated
  using ((active = true and (student_id is null or student_id = (select p.student_id from public.profiles p where p.id = auth.uid()))) or public.is_kazi_admin());
drop policy if exists "admins create notices" on public.notices;
create policy "admins create notices" on public.notices for insert to authenticated with check (public.is_kazi_admin());
drop policy if exists "admins update notices" on public.notices;
create policy "admins update notices" on public.notices for update to authenticated
  using (public.is_kazi_admin()) with check (public.is_kazi_admin());
drop policy if exists "admins delete notices" on public.notices;
create policy "admins delete notices" on public.notices for delete to authenticated using (public.is_kazi_admin());

drop policy if exists "public reads active banners" on public.banners;
create policy "public reads active banners" on public.banners for select to anon, authenticated
  using (active = true or public.is_kazi_admin());
drop policy if exists "admins manage banners" on public.banners;
create policy "admins manage banners" on public.banners for all to authenticated
  using (public.is_kazi_admin()) with check (public.is_kazi_admin());

drop policy if exists "public reads active photo album" on public.photo_album;
create policy "public reads active photo album" on public.photo_album for select to anon, authenticated
  using (active = true or public.is_kazi_admin());
drop policy if exists "admins manage photo album" on public.photo_album;
create policy "admins manage photo album" on public.photo_album for all to authenticated
  using (public.is_kazi_admin()) with check (public.is_kazi_admin());

drop policy if exists "public reads site content" on public.site_content;
create policy "public reads site content" on public.site_content for select to anon, authenticated using (true);
drop policy if exists "admins manage site content" on public.site_content;
create policy "admins manage site content" on public.site_content for all to authenticated
  using (public.is_kazi_admin()) with check (public.is_kazi_admin());

-- enrollments & classes: NO public/anon access at all. Admins manage them;
-- students only reach class data through student_my_classes().
drop policy if exists "admins manage enrollments" on public.enrollments;
create policy "admins manage enrollments" on public.enrollments for all to authenticated
  using (public.is_kazi_admin()) with check (public.is_kazi_admin());
drop policy if exists "admins manage classes" on public.classes;
create policy "admins manage classes" on public.classes for all to authenticated
  using (public.is_kazi_admin()) with check (public.is_kazi_admin());

grant select on public.courses, public.notices, public.banners, public.photo_album, public.site_content to anon, authenticated;
grant insert on public.applications to anon, authenticated;
grant select, insert, update, delete on public.applications, public.courses, public.notices, public.banners, public.photo_album, public.site_content, public.enrollments, public.classes to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;

-- ---------------------------------------------------------------------
-- 3. Student ID + registration + portal (THE single definitions)
-- ---------------------------------------------------------------------
create or replace function public.kazi_new_student_id()
returns text language plpgsql security definer set search_path = public as $$
begin
  return 'KII-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.kazi_student_id_seq')::text, 6, '0');
end; $$;

create or replace function public.submit_kazi_application(
  p_full_name text, p_phone text, p_father_name text, p_mother_name text,
  p_email text, p_occupation text, p_age integer, p_gender text,
  p_address text, p_course text, p_branch text
) returns table(student_id text)
language plpgsql security definer set search_path = public as $$
declare generated_id text; v_slug text;
begin
  if length(trim(coalesce(p_full_name,''))) < 2
     or length(regexp_replace(coalesce(p_phone,''),'[^0-9]','','g')) < 10 then
    raise exception 'নাম ও সঠিক মোবাইল নম্বর দিন';
  end if;
  if p_age is null or p_age < 5 or p_age > 100 then raise exception 'সঠিক বয়স দিন'; end if;
  generated_id := public.kazi_new_student_id();
  insert into public.applications(full_name,phone,father_name,mother_name,occupation,age,gender,address,course,branch,status,student_id)
  values(trim(p_full_name),trim(p_phone),trim(coalesce(p_father_name,'')),trim(coalesce(p_mother_name,'')),
         trim(coalesce(p_occupation,'')),p_age,trim(coalesce(p_gender,'')),trim(coalesce(p_address,'')),
         trim(p_course),trim(p_branch),'approved',generated_id);
  -- Auto-enroll in the chosen course when it exists in the courses table.
  select c.slug into v_slug from public.courses c
   where lower(c.title) = lower(trim(p_course)) or lower(c.title_bn) = lower(trim(p_course)) limit 1;
  if v_slug is not null then
    insert into public.enrollments(student_id, course_slug, course_title, status)
    values(generated_id, v_slug, trim(p_course), 'enrolled')
    on conflict (student_id, course_slug) do nothing;
  end if;
  return query select generated_id;
end; $$;
revoke all on function public.submit_kazi_application(text,text,text,text,text,text,integer,text,text,text,text) from public;
grant execute on function public.submit_kazi_application(text,text,text,text,text,text,integer,text,text,text,text) to anon, authenticated;

-- Portal lookup: FULL shape used by app.js. Only 'approved' students can log
-- in — 'blocked', 'pending' and 'rejected' cannot (fixes blocked-login hole).
drop function if exists public.student_portal_lookup(text, text);
create function public.student_portal_lookup(p_student_id text, p_phone text)
returns table(full_name text, phone text, occupation text, age integer, gender text,
              address text, course text, branch text, status text, student_id text,
              created_at timestamptz, profile_photo_data text)
language sql stable security definer set search_path = public as $$
  select a.full_name, a.phone, a.occupation, a.age, a.gender, a.address,
         a.course, a.branch, a.status, a.student_id, a.created_at, a.profile_photo_data
  from public.applications a
  where a.student_id = trim(p_student_id)
    and regexp_replace(a.phone,'[^0-9]','','g') = regexp_replace(trim(p_phone),'[^0-9]','','g')
    and a.status = 'approved'
  limit 1;
$$;
revoke all on function public.student_portal_lookup(text,text) from public;
grant execute on function public.student_portal_lookup(text,text) to anon, authenticated;

-- Profile photo: data-URL storage on the application row, max ~5 MB image.
create or replace function public.student_portal_save_photo(p_student_id text, p_phone text, p_photo_data text)
returns boolean language plpgsql security definer set search_path = public as $$
declare updated_count integer;
begin
  if p_student_id is null or length(trim(p_student_id)) < 3
     or p_phone is null or length(regexp_replace(p_phone,'[^0-9]','','g')) < 10
     or p_photo_data is null or length(p_photo_data) > 7000000
     or p_photo_data !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$' then
    return false;
  end if;
  update public.applications a set profile_photo_data = p_photo_data
   where a.student_id = trim(p_student_id)
     and regexp_replace(a.phone,'[^0-9]','','g') = regexp_replace(trim(p_phone),'[^0-9]','','g')
     and a.status = 'approved';
  get diagnostics updated_count = row_count;
  return updated_count = 1;
end; $$;
revoke all on function public.student_portal_save_photo(text,text,text) from public;
grant execute on function public.student_portal_save_photo(text,text,text) to anon, authenticated;

-- My classes: THE ONLY way a student gets a Zoom link.
-- Checks ID + phone, requires status='approved', and requires an enrollment
-- for that course. Students registered before enrollments existed are also
-- matched by their application course title, so nobody is locked out.
create or replace function public.student_my_classes(p_student_id text, p_phone text)
returns table(class_id uuid, class_title text, course_slug text, course_title text,
              schedule_text text, starts_at timestamptz, zoom_url text, zoom_passcode text)
language sql stable security definer set search_path = public as $$
  with me as (
    select a.* from public.applications a
    where a.student_id = trim(p_student_id)
      and regexp_replace(a.phone,'[^0-9]','','g') = regexp_replace(trim(p_phone),'[^0-9]','','g')
      and a.status = 'approved'
    limit 1
  )
  select cl.id, cl.title, cl.course_slug,
         coalesce(c.title_bn, c.title, cl.course_slug),
         cl.schedule_text, cl.starts_at, cl.zoom_url, cl.zoom_passcode
  from public.classes cl
  left join public.courses c on c.slug = cl.course_slug
  where cl.active = true
    and exists (select 1 from me)
    and (
      exists (select 1 from public.enrollments e, me
              where e.student_id = me.student_id and e.course_slug = cl.course_slug and e.status = 'enrolled')
      or exists (select 1 from me where lower(me.course) in (lower(coalesce(c.title,'')), lower(coalesce(c.title_bn,''))))
    )
  order by cl.starts_at nulls last, cl.created_at desc;
$$;
revoke all on function public.student_my_classes(text,text) from public;
grant execute on function public.student_my_classes(text,text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Storage buckets (ALL at 5 MB — fixes "Bucket not found" and the
--    old 3 MB student-photos limit)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
 ('site-assets','site-assets',true,5242880,array['image/jpeg','image/png','image/webp']),
 ('site-banners','site-banners',true,5242880,array['image/jpeg','image/png','image/webp']),
 ('site-album','site-album',true,5242880,array['image/jpeg','image/png','image/webp']),
 ('student-photos','student-photos',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

-- Public read for the three site buckets; admins write.
drop policy if exists "public can view site assets" on storage.objects;
create policy "public can view site assets" on storage.objects for select using (bucket_id in ('site-assets','site-banners','site-album','student-photos'));
drop policy if exists "public can view site banners" on storage.objects;
drop policy if exists "public can view site album" on storage.objects;
drop policy if exists "public can view student photos" on storage.objects;
drop policy if exists "admins write site buckets" on storage.objects;
create policy "admins write site buckets" on storage.objects for all to authenticated
  using (bucket_id in ('site-assets','site-banners','site-album') and public.is_kazi_admin())
  with check (bucket_id in ('site-assets','site-banners','site-album') and public.is_kazi_admin());
drop policy if exists "admins upload site banners" on storage.objects;
drop policy if exists "admins update site banners" on storage.objects;
drop policy if exists "admins delete site banners" on storage.objects;
drop policy if exists "admins upload site assets" on storage.objects;
drop policy if exists "admins update site assets" on storage.objects;
drop policy if exists "admins delete site assets" on storage.objects;
drop policy if exists "admins upload site album" on storage.objects;
drop policy if exists "admins update site album" on storage.objects;
drop policy if exists "admins delete site album" on storage.objects;
-- Authenticated students may manage only their own folder in student-photos.
drop policy if exists "students manage own photos" on storage.objects;
create policy "students manage own photos" on storage.objects for all to authenticated
  using (bucket_id = 'student-photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'student-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "students upload own profile photo" on storage.objects;
drop policy if exists "students update own profile photo" on storage.objects;
drop policy if exists "students delete own profile photo" on storage.objects;

-- ---------------------------------------------------------------------
-- 5. Default site content (Our Approach is fully editable from Admin:
--    section title, description, image URL, button text/link + 4 items)
-- ---------------------------------------------------------------------
insert into public.site_content(key, value) values
 ('hero_title','দক্ষতা শিখুন। সম্ভাবনা বাড়ান।'),
 ('hero_tagline','আপনার ডিজিটাল ভবিষ্যতের শুরু'),
 ('courses_heading','আপনার লক্ষ্য অনুযায়ী কোর্স বেছে নিন'),
 ('approach_title','Learn it. Practice it. Use it.'),
 ('approach_description',''),
 ('approach_image_url',''),
 ('approach_button_text','আমাদের সম্পর্কে'),
 ('approach_button_url','about.html'),
 ('approach_1_title','Clear Lessons'), ('approach_1_desc','সহজ ব্যাখ্যা'), ('approach_1_url',''),
 ('approach_2_title','Practical Tasks'), ('approach_2_desc','বাস্তব অনুশীলন'), ('approach_2_url',''),
 ('approach_3_title','Skill Development'), ('approach_3_desc','দক্ষতা উন্নয়ন'), ('approach_3_url',''),
 ('approach_4_title','Guided Learning'), ('approach_4_desc','ধাপে ধাপে শেখা'), ('approach_4_url','')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- 6. Data cleanup for the live project (safe, slug only)
-- The one live course had slug 'Microsoft Excel ' (spaces/capital letters),
-- which breaks course-details links. Normalise it.
-- ---------------------------------------------------------------------
update public.courses
   set slug = 'microsoft-excel'
 where slug = 'Microsoft Excel ' and not exists (select 1 from public.courses where slug = 'microsoft-excel');

-- ---------------------------------------------------------------------
-- 7. FIRST ADMIN (do this manually, once)
-- a) Dashboard -> Authentication -> Users -> Add user: an email + strong
--    password for the admin auth account (this email is only used by the
--    kazi-admin-login Edge Function secret KAZI_ADMIN_AUTH_EMAIL — it is
--    never shown on the website login form, which asks Username + Code).
-- b) Copy that user's UUID and run:
--    insert into public.profiles (id, role) values ('PASTE_UUID_HERE','admin')
--    on conflict (id) do update set role = 'admin';
--    Without this row you get "Admin permission নেই" / profiles errors.
-- c) Deploy the Edge Functions and set their secrets — see SETUP-GUIDE.md.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 8. Push notifications (compatible with the existing send-notification
--    Edge Function and install-app.html — unchanged from the old setup)
-- ---------------------------------------------------------------------
create table if not exists public.push_subscriptions (
  id bigint generated always as identity primary key,
  endpoint text not null unique, p256dh text not null, auth text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated, public;
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if p_endpoint is null or p_endpoint !~ '^https://' or length(p_endpoint) > 2048
     or p_p256dh is null or length(p_p256dh) < 20 or length(p_p256dh) > 256
     or p_auth is null or length(p_auth) < 10 or length(p_auth) > 256 then return false; end if;
  insert into public.push_subscriptions(endpoint,p256dh,auth) values(p_endpoint,p_p256dh,p_auth)
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, updated_at = now();
  return true;
end; $$;
revoke all on function public.save_push_subscription(text,text,text) from public;
grant execute on function public.save_push_subscription(text,text,text) to anon, authenticated;
