-- Coverage from one guest's seat. The dashboard needs, per event, how many
-- servings can reach a plate: one of each dish per guest, so spare servings of
-- one dish never hide a shortage of another. Same rule as src/lib/coverage.ts.
--
-- Only adds `plateServings` to what potluck_my_events returns. No table
-- changes; `create or replace` keeps the existing grants.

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
          'unclaimedCount', s.unclaimed_count
        )
        order by e.created_at desc, e.id desc
      )
      from potluck.events e
      cross join lateral (
        select count(*) as dish_count,
               coalesce(sum(d.servings), 0) as total_servings,
               coalesce(sum(least(d.servings, e.guest_count)), 0) as plate_servings,
               count(*) filter (where d.brought_by is null) as unclaimed_count
        from potluck.dishes d
        where d.event_id = e.id
      ) s
      where e.host_user_id = v_user
    ),
    '[]'::jsonb
  );
end;
$$;
