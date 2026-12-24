-- Deleting a potluck keeps it for two weeks, so its host can get it back.
--
-- A deleted potluck moves out of `potluck.events` into its own table, dishes
-- included. Every other function goes on reading `potluck.events` only, so the
-- share link, the dishes and the 25-potluck limit treat it as gone without
-- having to know about deleted ones, and none of them can forget to check.
--
-- Rows are kept as JSON so this table does not have to follow every change to
-- the other two. The price: a `not null` column added to events or dishes later
-- has to be filled in here too, or restoring an older row fails.

create table potluck.deleted_events (
  id           uuid primary key,
  host_user_id uuid not null references potluck_private.users (id) on delete cascade,
  event        jsonb not null,
  dishes       jsonb not null,
  purge_at     timestamptz not null default now() + interval '14 days'
);

create index deleted_events_host_user_id on potluck.deleted_events (host_user_id);
create index deleted_events_purge_at on potluck.deleted_events (purge_at);

alter table potluck.deleted_events enable row level security;

-- Same signature as before, so pages that were already open keep working.
create or replace function public.potluck_delete_event(p_event_id uuid, p_token text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  e potluck.events := potluck.require_event_host(p_event_id, p_token);
  v_dishes jsonb;
begin
  -- Holds off dishes being added right now, so none can slip between the two
  -- deletes and be lost.
  perform 1 from potluck.events where id = e.id for update;
  if not found then
    raise exception 'event_not_found';
  end if;

  with gone as (
    delete from potluck.dishes where event_id = e.id returning *
  )
  select coalesce(jsonb_agg(to_jsonb(gone)), '[]'::jsonb) into v_dishes from gone;

  delete from potluck.events where id = e.id returning * into e;

  insert into potluck.deleted_events (id, host_user_id, event, dishes)
  values (e.id, e.host_user_id, to_jsonb(e), v_dishes);
end;
$$;

-- The host's deleted potlucks, newest first, with enough of each dish to
-- recognise it. Every dashboard visit also clears out everyone's expired ones,
-- the way signing in clears out expired sessions.
create function public.potluck_deleted_events(p_token text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := potluck.auth_user_id(p_token);
begin
  if v_user is null then
    raise exception 'not_signed_in';
  end if;

  delete from potluck.deleted_events where purge_at <= now();

  return coalesce(
    (
      select jsonb_agg(
        potluck.event_json(jsonb_populate_record(null::potluck.events, x.event), true)
        || jsonb_build_object(
          'purgeAt', x.purge_at,
          'dishes', coalesce(
            (
              select jsonb_agg(
                jsonb_build_object(
                  'id', d.id, 'name', d.name, 'servings', d.servings, 'broughtBy', d.brought_by
                )
                order by d.created_at desc, d.id desc
              )
              from jsonb_populate_recordset(null::potluck.dishes, x.dishes) d
            ),
            '[]'::jsonb
          )
        )
        order by x.purge_at desc, x.id desc
      )
      from potluck.deleted_events x
      where x.host_user_id = v_user
    ),
    '[]'::jsonb
  );
end;
$$;

-- Puts a potluck back exactly as it was: same link, same dishes, and guests can
-- still edit the ones they added.
create function public.potluck_restore_event(p_event_id uuid, p_token text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := potluck.auth_user_id(p_token);
  x potluck.deleted_events;
  e potluck.events;
begin
  if v_user is null then
    raise exception 'not_signed_in';
  end if;

  delete from potluck.deleted_events
  where id = p_event_id and host_user_id = v_user and purge_at > now()
  returning * into x;
  if not found then
    raise exception 'not_restorable';
  end if;

  -- Raising undoes the delete above, so the potluck stays restorable.
  if (select count(*) from potluck.events where host_user_id = v_user) >= 25 then
    raise exception 'event_limit_reached';
  end if;

  insert into potluck.events
  select * from jsonb_populate_record(null::potluck.events, x.event)
  returning * into e;

  insert into potluck.dishes
  select * from jsonb_populate_recordset(null::potluck.dishes, x.dishes);

  return potluck.event_json(e, true);
end;
$$;

revoke execute on function
  public.potluck_deleted_events(text),
  public.potluck_restore_event(uuid, text)
from public;

grant execute on function
  public.potluck_deleted_events(text),
  public.potluck_restore_event(uuid, text)
to anon, authenticated;

-- Tell the REST gateway about the new functions right away.
notify pgrst, 'reload schema';
