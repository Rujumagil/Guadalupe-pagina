begin;
alter table public.ggp_academy_visual_images drop constraint ggp_academy_visual_images_slot_check, drop constraint ggp_academy_visual_images_storage_path_check;
alter table public.ggp_academy_visual_images add constraint ggp_academy_visual_images_slot_check check(slot in ('welcome','legado','faro','libros','ixchel')), add constraint ggp_academy_visual_images_storage_path_check check(storage_path is null or storage_path ~ ('^'||slot||'/[a-f0-9-]{36}[.]webp$'));
alter policy ggp_visual_upload on storage.objects with check(bucket_id='ggp-academy-visual' and public.ggp_academy_is_admin() and name ~ '^(welcome|legado|faro|libros|ixchel)/[a-f0-9-]{36}[.]webp$');
commit;