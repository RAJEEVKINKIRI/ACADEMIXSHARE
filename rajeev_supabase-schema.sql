-- AcademixShare database and private file storage setup
-- Run this entire script in Supabase Dashboard > SQL Editor.

create table if not exists public.materials (
  id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  branch text not null,
  semester smallint not null check (semester between 1 and 8),
  group_name text,
  subject text not null,
  material_type text not null,
  academic_year text,
  description text,
  file_path text not null unique,
  file_name text not null,
  file_size bigint not null check (file_size > 0 and file_size <= 26214400),
  mime_type text,
  uploader_name text,
  created_at timestamptz not null default now()
);

create index if not exists materials_created_at_idx on public.materials (created_at desc);
create index if not exists materials_branch_semester_idx on public.materials (branch, semester);
alter table public.materials enable row level security;

drop policy if exists "Authenticated users can read materials" on public.materials;
create policy "Authenticated users can read materials"
on public.materials for select to authenticated using (true);

drop policy if exists "Users can upload their own material records" on public.materials;
create policy "Users can upload their own material records"
on public.materials for insert to authenticated with check (auth.uid() = owner_id);

drop policy if exists "Owners can delete their own material records" on public.materials;
create policy "Owners can delete their own material records"
on public.materials for delete to authenticated using (auth.uid() = owner_id);

-- Create a PRIVATE bucket. Files are downloaded using short-lived signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'study-materials',
  'study-materials',
  false,
  26214400,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain',
    'image/jpeg',
    'image/png',
    'application/zip',
    'application/x-zip-compressed'
  ]
)
on conflict (id) do update set
  public = false,
  file_size_limit = 26214400;

drop policy if exists "Signed-in students can view study files" on storage.objects;
create policy "Signed-in students can view study files"
on storage.objects for select to authenticated
using (bucket_id = 'study-materials');

drop policy if exists "Students can upload into their own folder" on storage.objects;
create policy "Students can upload into their own folder"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'study-materials'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Students can delete their own files" on storage.objects;
create policy "Students can delete their own files"
on storage.objects for delete to authenticated
using (
  bucket_id = 'study-materials'
  and (storage.foldername(name))[1] = auth.uid()::text
);
