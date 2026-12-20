-- Configuration options: at most one default per model and type, saved atomically.

-- The seed marks one default per model and type, so the index is safe to add.
create unique index config_options_one_default_idx
  on public.config_options (model_id, type)
  where is_default;

-- Inserts (p_id null) or updates a configuration option. Making an option the default
-- clears the previous default in the same transaction, so a failure part-way can never
-- leave two defaults (the index forbids it) or lose the old default without a new one.
-- SECURITY INVOKER: staff RLS on config_options applies; others change nothing.
create function public.save_config_option(
  p_model_id uuid,
  p_type public.option_type,
  p_name public.i18n_text,
  p_price_delta bigint,
  p_material_key text,
  p_is_default boolean,
  p_value_hex text default null,
  p_id uuid default null
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_is_default then
    update public.config_options
       set is_default = false
     where model_id = p_model_id and type = p_type and is_default
       and id is distinct from p_id;
  end if;

  if p_id is null then
    insert into public.config_options
      (model_id, type, name, price_delta, material_key, value_hex, is_default)
    values
      (p_model_id, p_type, p_name, p_price_delta, p_material_key, p_value_hex, p_is_default)
    returning id into v_id;
  else
    update public.config_options
       set type = p_type, name = p_name, price_delta = p_price_delta,
           material_key = p_material_key, value_hex = p_value_hex, is_default = p_is_default
     where id = p_id and model_id = p_model_id
    returning id into v_id;
    -- Rolls back the default cleared above.
    if v_id is null then
      raise exception 'config option not found' using errcode = 'P0002';
    end if;
  end if;
  return v_id;
end $$;

revoke all on function public.save_config_option(uuid, public.option_type, public.i18n_text, bigint, text, boolean, text, uuid)
  from public, anon;
grant execute on function public.save_config_option(uuid, public.option_type, public.i18n_text, bigint, text, boolean, text, uuid)
  to authenticated;
