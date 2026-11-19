-- =============================================================
--  COOL PERFUMES — Primeras 10 fotos de entregas
--  Ejecútalo UNA VEZ en: Supabase -> SQL Editor -> New query -> Run
--  (Antes tiene que estar corrido supabase/entregas.sql)
--
--  Estas fotos viajan con la web, en /public/entregas/, así que no
--  ocupan espacio de Supabase y cargan desde el CDN. Las que suba el
--  cliente desde el panel de ahora en adelante sí van al bucket.
--  Para la tienda son iguales: en los dos casos se guarda una URL.
--
--  Se pueden reordenar, describir y borrar desde el panel como las demás.
--
--  El "where not exists" evita duplicados si se vuelve a ejecutar.
-- =============================================================

insert into public.entregas (imagen, texto, orden)
select * from (values
  ('/entregas/ent-01.webp', null::text,  10),
  ('/entregas/ent-03.webp', null::text,  20),
  ('/entregas/ent-07.webp', null::text,  30),
  ('/entregas/ent-02.webp', null::text,  40),
  ('/entregas/env-05.webp', null::text,  50),
  ('/entregas/env-06.webp', null::text,  60),
  ('/entregas/env-07.webp', null::text,  70),
  ('/entregas/env-01.webp', null::text,  80),
  ('/entregas/env-03.webp', null::text,  90),
  ('/entregas/env-04.webp', null::text, 100)
) as nuevas(imagen, texto, orden)
where not exists (
  select 1 from public.entregas e where e.imagen = nuevas.imagen
);
