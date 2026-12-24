-- A start time for potlucks. It is the time on the host's clock, where the food
-- is, so it has no time zone, and it only means something next to a date.
--
-- `potluck_create_event` and `potluck_update_event` gain a time argument at the
-- end. They are dropped first: a second version beside the old one would leave
-- the REST gateway unable to choose. Pages that were already open keep working,
-- because the new arguments are optional, and saving from one keeps the time.

alter table potluck.events
  add column event_time time,
  add constraint events_time_valid check (
    event_time is null or (event_date is not null and event_time < time '24:00')
  );

create or replace function potluck.event_json(e potluck.events, p_is_host boolean)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', e.id,
    'slug', e.slug,
    'name', e.name,
    'date', e.event_date,
    'time', left(e.event_time::text, 5),
    'location', e.location,
    'description', e.description,
    'guestCount', e.guest_count,
    'isHost', p_is_host,
    'createdAt', e.created_at,
    'updatedAt', e.updated_at
  );
$$;

drop function public.potluck_create_event(text, text, date, text, text, integer);

create function public.potluck_create_event(
  p_token       text,
  p_name        text,
  p_date        date default null,
  p_location    text default null,
  p_description text default null,
  p_guest_count integer default 20,
  p_time        time default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := potluck.auth_user_id(p_token);
  v_name text := btrim(coalesce(p_name, ''));
  e potluck.events;
begin
  if v_user is null then
    raise exception 'not_signed_in';
  end if;
  if v_name = '' then
    raise exception 'name_required';
  end if;
  if p_time is not null and p_date is null then
    raise exception 'date_required';
  end if;
  if p_guest_count is null or p_guest_count < 0 or p_guest_count > 9999 then
    raise exception 'guest_count_out_of_range';
  end if;
  if (select count(*) from potluck.events where host_user_id = v_user) >= 25 then
    raise exception 'event_limit_reached';
  end if;

  for i in 1..5 loop
    begin
      insert into potluck.events
        (slug, name, event_date, event_time, location, description, guest_count, host_user_id)
      values (
        potluck.new_slug(),
        v_name,
        p_date,
        p_time,
        nullif(btrim(coalesce(p_location, '')), ''),
        nullif(btrim(coalesce(p_description, '')), ''),
        p_guest_count,
        v_user
      )
      returning * into e;
      return potluck.event_json(e, true);
    exception when unique_violation then
      -- astronomically unlikely slug collision; retry with a fresh one
    end;
  end loop;
  raise exception 'slug_generation_failed';
end;
$$;

drop function public.potluck_update_event(
  uuid, text, text, date, boolean, text, boolean, text, boolean, integer
);

create function public.potluck_update_event(
  p_event_id          uuid,
  p_token             text,
  p_name              text default null,
  p_date              date default null,
  p_clear_date        boolean default false,
  p_location          text default null,
  p_clear_location    boolean default false,
  p_description       text default null,
  p_clear_description boolean default false,
  p_guest_count       integer default null,
  p_time              time default null,
  p_clear_time        boolean default false
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  e potluck.events := potluck.require_event_host(p_event_id, p_token);
begin
  if p_guest_count is not null and (p_guest_count < 0 or p_guest_count > 9999) then
    raise exception 'guest_count_out_of_range';
  end if;
  if p_time is not null and not p_clear_time
     and (p_clear_date or coalesce(p_date, e.event_date) is null) then
    raise exception 'date_required';
  end if;

  update potluck.events
  set name        = coalesce(nullif(btrim(coalesce(p_name, '')), ''), name),
      event_date  = case when p_clear_date then null else coalesce(p_date, event_date) end,
      -- Taking the date away takes the time with it.
      event_time  = case when p_clear_time or p_clear_date then null
                         else coalesce(p_time, event_time) end,
      location    = case when p_clear_location then null
                         else coalesce(nullif(btrim(coalesce(p_location, '')), ''), location) end,
      description = case when p_clear_description then null
                         else coalesce(nullif(btrim(coalesce(p_description, '')), ''), description) end,
      guest_count = coalesce(p_guest_count, guest_count)
  where id = e.id
  returning * into e;

  return potluck.event_json(e, true);
end;
$$;

-- Dropping a function drops its grants. Same ones as before, for these two only.
revoke execute on function
  public.potluck_create_event(text, text, date, text, text, integer, time),
  public.potluck_update_event(uuid, text, text, date, boolean, text, boolean, text, boolean, integer, time, boolean)
from public;

grant execute on function
  public.potluck_create_event(text, text, date, text, text, integer, time),
  public.potluck_update_event(uuid, text, text, date, boolean, text, boolean, text, boolean, integer, time, boolean)
to anon, authenticated;

-- Tell the REST gateway about the new arguments right away.
notify pgrst, 'reload schema';
