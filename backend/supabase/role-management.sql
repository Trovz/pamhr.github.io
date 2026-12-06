CREATE OR REPLACE FUNCTION public.update_app_user_role(p_profile_id INTEGER, p_role TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  actor_username TEXT;
  target_profile public.app_user_profiles%ROWTYPE;
  audit_entry public.audit%ROWTYPE;
  previous_role TEXT;
BEGIN
  LOCK TABLE public.app_user_profiles IN SHARE ROW EXCLUSIVE MODE;

  IF public.current_hr_role() IS DISTINCT FROM 'Administrator' THEN
    RAISE EXCEPTION 'Only an Administrator can change user roles.' USING ERRCODE = '42501';
  END IF;
  IF p_role IS NULL OR p_role NOT IN ('Administrator', 'HR Staff') THEN
    RAISE EXCEPTION 'Invalid user role.' USING ERRCODE = '22023';
  END IF;

  SELECT profile.username INTO actor_username
  FROM public.app_user_profiles AS profile
  WHERE profile.auth_user_id = (SELECT auth.uid());
  IF actor_username IS NULL THEN
    RAISE EXCEPTION 'An authenticated PamHR profile is required.' USING ERRCODE = '42501';
  END IF;

  SELECT profile.* INTO target_profile
  FROM public.app_user_profiles AS profile
  WHERE profile.id = p_profile_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found.' USING ERRCODE = 'P0002';
  END IF;

  previous_role := target_profile.role;
  IF previous_role = 'Administrator'
     AND p_role = 'HR Staff'
     AND NOT EXISTS (
       SELECT 1
       FROM public.app_user_profiles AS profile
       WHERE profile.role = 'Administrator'
         AND profile.id <> target_profile.id
     ) THEN
    RAISE EXCEPTION 'The last Administrator cannot be changed to HR Staff.' USING ERRCODE = '23514';
  END IF;

  IF previous_role <> p_role THEN
    UPDATE public.app_user_profiles AS profile
    SET role = p_role
    WHERE profile.id = target_profile.id
    RETURNING profile.* INTO target_profile;

    INSERT INTO public.audit ("ts", "user", "action", "table", "detail")
    VALUES (
      to_char(timezone('UTC', clock_timestamp()), 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      actor_username,
      'Changed user role',
      'UserAccount',
      format('%s: %s -> %s', target_profile.username, previous_role, p_role)
    )
    RETURNING * INTO audit_entry;
  END IF;

  RETURN jsonb_build_object(
    'profile', to_jsonb(target_profile),
    'audit', CASE WHEN previous_role <> p_role THEN to_jsonb(audit_entry) ELSE NULL::JSONB END
  );
END
$$;

REVOKE ALL ON FUNCTION public.update_app_user_role(INTEGER, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_app_user_role(INTEGER, TEXT) TO authenticated;
