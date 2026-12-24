-- Coverage weighted by kind of dish. The weights live in src/lib/coverage.ts
-- only, so the dashboard gets the numbers they apply to: per kind, how many
-- dishes there are and how many servings can reach a plate (one of each dish
-- per guest). Changing a weight later needs no migration.
--
-- Only adds `plates` to what potluck_my_events returns, for example
-- {"main": {"dishes": 3, "servings": 34}, "drink": {"dishes": 1, "servings": 5}}.
-- `plateServings` stays for pages that were already open. No table changes;
-- `create or replace` keeps the existing grants.

create or replace function public.potluck_my_events(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := potluck.auth_user_id(p_token);
begin
  if v_user is null then
    raise exception 'not_signed_in';
  end if;

  return coalesce(
    (
      select jsonb_agg(
        potluck.event_json(e, true) || jsonb_build_object(
          'dishCount', s.dish_count,
          'totalServings', s.total_servings,
          'plateServings', s.plate_servings,
          'plates', s.plates,
          'unclaimedCount', s.unclaimed_count
        )
        order by e.created_at desc, e.id desc
      )
      from potluck.events e
      cross join lateral (
        select coalesce(sum(k.dish_count), 0) as dish_count,
               coalesce(sum(k.total_servings), 0) as total_servings,
               coalesce(sum(k.plate_servings), 0) as plate_servings,
               coalesce(sum(k.unclaimed_count), 0) as unclaimed_count,
               coalesce(
                 jsonb_object_agg(
                   k.category,
                   jsonb_build_object('dishes', k.dish_count, 'servings', k.plate_servings)
                 ),
                 '{}'::jsonb
               ) as plates
        from (
          select d.category,
                 count(*) as dish_count,
                 sum(d.servings) as total_servings,
                 sum(least(d.servings, e.guest_count)) as plate_servings,
                 count(*) filter (where d.brought_by is null) as unclaimed_count
          from potluck.dishes d
          where d.event_id = e.id
          group by d.category
        ) k
      ) s
      where e.host_user_id = v_user
    ),
    '[]'::jsonb
  );
end;
$$;
