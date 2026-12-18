-- =============================================================
--  COOL PERFUMES — Disponibilidad: "En stock" / "Preventa"
--  Ejecútalo UNA VEZ en: Supabase -> SQL Editor -> New query -> Run
--  Es seguro correrlo aunque ya exista (no duplica ni borra nada).
--
--  Qué hace:
--    false = En stock  (lo tienes contigo, entrega inmediata)
--    true  = Preventa  (lo traes sobre pedido)
--
--  La tienda muestra esa etiqueta en la tarjeta y en la ficha.
--  Todos los perfumes arrancan en "En stock"; el cliente marca a mano
--  los que sean preventa desde el panel.
--
--  Por qué una columna NUEVA y no reutilizar "open_box":
--    "Open Box / Sellado" hablaba del ESTADO DEL FRASCO (caja abierta o
--    sellada de fábrica); esto habla de DISPONIBILIDAD, que es otra cosa.
--    Reusar la columna habría dejado un nombre que miente. La vieja
--    queda sin uso: estaba en false en los 35 productos, así que no se
--    pierde nada. No se borra para no tocar datos a ciegas.
-- =============================================================

alter table public.productos
  add column if not exists preventa boolean not null default false;
