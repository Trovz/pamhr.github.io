BEGIN;

ALTER TABLE public.dtr
  ADD COLUMN IF NOT EXISTS days JSONB NOT NULL DEFAULT '[]'::JSONB;

CREATE OR REPLACE FUNCTION public.validate_dtr_days()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  period_year INTEGER;
  period_month INTEGER;
  period_half TEXT;
  period_start DATE;
  period_end DATE;
  expected_count INTEGER;
  employee_row public.employees%ROWTYPE;
  schedule_row public.schedules%ROWTYPE;
  day_row JSONB;
  work_date DATE;
  day_status TEXT;
  am_in TIME;
  am_out TIME;
  pm_in TIME;
  pm_out TIME;
  day_late INTEGER;
  present_count INTEGER := 0;
  absent_count INTEGER := 0;
  late_total INTEGER := 0;
BEGIN
  IF NEW.days IS NULL THEN
    NEW.days := '[]'::JSONB;
  END IF;
  IF jsonb_typeof(NEW.days) <> 'array' THEN
    RAISE EXCEPTION 'DTR daily details must be an array.' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(NEW.days) = 0 THEN
    RETURN NEW;
  END IF;
  IF NEW."periodId" !~ '^[0-9]{4}-(0[1-9]|1[0-2])-([ab])$' THEN
    RAISE EXCEPTION 'Invalid pay period for daily DTR details.' USING ERRCODE = '22023';
  END IF;

  period_year := split_part(NEW."periodId", '-', 1)::INTEGER;
  period_month := split_part(NEW."periodId", '-', 2)::INTEGER;
  period_half := split_part(NEW."periodId", '-', 3);
  period_start := make_date(period_year, period_month, CASE WHEN period_half = 'a' THEN 1 ELSE 16 END);
  period_end := CASE WHEN period_half = 'a'
    THEN make_date(period_year, period_month, 15)
    ELSE (make_date(period_year, period_month, 1) + INTERVAL '1 month - 1 day')::DATE
  END;

  SELECT * INTO employee_row
  FROM public.employees
  WHERE id = NEW."empId";
  IF NOT FOUND THEN
    RAISE EXCEPTION 'DTR employee does not exist.' USING ERRCODE = '23503';
  END IF;
  SELECT * INTO schedule_row
  FROM public.schedules
  WHERE id = COALESCE(employee_row."schedId", (SELECT min(id) FROM public.schedules));
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Assign a work schedule before recording daily DTR times.' USING ERRCODE = '23514';
  END IF;

  SELECT count(*) INTO expected_count
  FROM generate_series(period_start, period_end, INTERVAL '1 day') AS calendar_days(calendar_day)
  WHERE extract(isodow FROM calendar_day) < 6
    AND NOT EXISTS (
      SELECT 1 FROM public.holidays h
      WHERE h."date" = to_char(calendar_day, 'YYYY-MM-DD')
    );
  IF jsonb_array_length(NEW.days) <> expected_count THEN
    RAISE EXCEPTION 'Daily DTR details must include every scheduled workday.' USING ERRCODE = '23514';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(NEW.days) AS entries(value)
    GROUP BY value->>'date'
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'A date cannot appear more than once in daily DTR details.' USING ERRCODE = '23514';
  END IF;

  FOR day_row IN SELECT value FROM jsonb_array_elements(NEW.days) LOOP
    IF COALESCE(day_row->>'date', '') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
      RAISE EXCEPTION 'Daily DTR dates must use YYYY-MM-DD.' USING ERRCODE = '22023';
    END IF;
    work_date := (day_row->>'date')::DATE;
    IF work_date < period_start OR work_date > period_end
       OR extract(isodow FROM work_date) >= 6
       OR EXISTS (
         SELECT 1 FROM public.holidays h
         WHERE h."date" = to_char(work_date, 'YYYY-MM-DD')
       ) THEN
      RAISE EXCEPTION 'Daily DTR entries must be scheduled workdays in the selected period.' USING ERRCODE = '23514';
    END IF;

    day_status := day_row->>'status';
    IF day_status = 'Present' THEN
      IF COALESCE(day_row->>'amIn', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
         OR COALESCE(day_row->>'amOut', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
         OR COALESCE(day_row->>'pmIn', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
         OR COALESCE(day_row->>'pmOut', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' THEN
        RAISE EXCEPTION 'Present DTR days require all four AM/PM times.' USING ERRCODE = '23514';
      END IF;
      am_in := (day_row->>'amIn')::TIME;
      am_out := (day_row->>'amOut')::TIME;
      pm_in := (day_row->>'pmIn')::TIME;
      pm_out := (day_row->>'pmOut')::TIME;
      IF NOT (am_in < am_out AND am_out <= pm_in AND pm_in < pm_out) THEN
        RAISE EXCEPTION 'Daily DTR times must be in chronological order.' USING ERRCODE = '23514';
      END IF;
      day_late := greatest(0, floor(extract(epoch FROM (am_in - schedule_row."amIn"::TIME)) / 60)::INTEGER)
        + greatest(0, floor(extract(epoch FROM (pm_in - schedule_row."pmIn"::TIME)) / 60)::INTEGER);
      late_total := late_total + day_late;
      present_count := present_count + 1;
    ELSIF day_status = 'Absent' THEN
      IF COALESCE(day_row->>'amIn', '') <> '' OR COALESCE(day_row->>'amOut', '') <> ''
         OR COALESCE(day_row->>'pmIn', '') <> '' OR COALESCE(day_row->>'pmOut', '') <> '' THEN
        RAISE EXCEPTION 'Absent DTR days cannot include clock times.' USING ERRCODE = '23514';
      END IF;
      absent_count := absent_count + 1;
    ELSIF day_status = 'Leave' THEN
      IF COALESCE(day_row->>'amIn', '') <> '' OR COALESCE(day_row->>'amOut', '') <> ''
         OR COALESCE(day_row->>'pmIn', '') <> '' OR COALESCE(day_row->>'pmOut', '') <> '' THEN
        RAISE EXCEPTION 'Leave DTR days cannot include clock times.' USING ERRCODE = '23514';
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM public.leaves l
        WHERE l."empId" = NEW."empId"
          AND l.status = 'Approved'
          AND l."start" <= to_char(work_date, 'YYYY-MM-DD')
          AND l."end" >= to_char(work_date, 'YYYY-MM-DD')
      ) THEN
        RAISE EXCEPTION 'A DTR day can be marked Leave only when covered by approved leave.' USING ERRCODE = '23514';
      END IF;
    ELSE
      RAISE EXCEPTION 'Daily DTR status must be Present, Absent, or approved Leave.' USING ERRCODE = '23514';
    END IF;
  END LOOP;

  IF NEW.present <> present_count OR NEW.absent <> absent_count OR NEW."lateMin" <> late_total THEN
    RAISE EXCEPTION 'DTR period totals must match the daily entries.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS validate_dtr_days_before_write ON public.dtr;
CREATE TRIGGER validate_dtr_days_before_write
BEFORE INSERT OR UPDATE
ON public.dtr
FOR EACH ROW EXECUTE FUNCTION public.validate_dtr_days();
REVOKE ALL ON FUNCTION public.validate_dtr_days() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.require_daily_dtr_for_payroll()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.dtr d
    WHERE d."empId" = NEW."empId"
      AND d."periodId" = NEW."periodId"
      AND jsonb_typeof(d.days) = 'array'
      AND jsonb_array_length(d.days) > 0
  ) THEN
    RAISE EXCEPTION 'Payroll requires a complete daily DTR for this employee and period.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS payroll_requires_daily_dtr ON public.payroll;
CREATE TRIGGER payroll_requires_daily_dtr
BEFORE INSERT OR UPDATE
ON public.payroll
FOR EACH ROW EXECUTE FUNCTION public.require_daily_dtr_for_payroll();
REVOKE ALL ON FUNCTION public.require_daily_dtr_for_payroll() FROM PUBLIC, anon, authenticated;

COMMIT;
