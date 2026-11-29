// À exécuter une fois dans Supabase (SQL Editor) : ajoute les 2 colonnes qui
// accélèrent la liste, puis les remplit pour les mangas déjà enregistrés.
export const SETUP_SQL = `alter table mangas add column if not exists cover_image text;
alter table mangas add column if not exists volumes_count integer default 0;

update mangas m set
  volumes_count = jsonb_array_length(m.volumes),
  cover_image = coalesce(
    (select v->'coverImages'->>coalesce(m.cover_image_index,0)
       from jsonb_array_elements(m.volumes) v
      where m.cover_volume_numero is not null
        and (v->>'numero')::int = m.cover_volume_numero limit 1),
    (select v->'coverImages'->>0
       from jsonb_array_elements(m.volumes) v
      where (v->>'numero')::int = 1 limit 1),
    (select v->'coverImages'->>0
       from jsonb_array_elements(m.volumes) v
      where jsonb_array_length(v->'coverImages') > 0 limit 1)
  );`;
