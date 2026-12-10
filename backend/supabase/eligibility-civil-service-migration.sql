BEGIN;

ALTER TABLE public.eligibility
  ADD COLUMN IF NOT EXISTS place VARCHAR(255),
  ADD COLUMN IF NOT EXISTS "licenseDate" VARCHAR(10),
  ADD COLUMN IF NOT EXISTS "notApplicable" BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS "documentPath" VARCHAR(512),
  ADD COLUMN IF NOT EXISTS "documentName" VARCHAR(255),
  ADD COLUMN IF NOT EXISTS "documentMime" VARCHAR(100);

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'pamhr-eligibility-files',
  'pamhr-eligibility-files',
  FALSE,
  5242880,
  ARRAY['application/pdf', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE
SET name = EXCLUDED.name,
    public = FALSE,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS pamhr_eligibility_files_read ON storage.objects;
CREATE POLICY pamhr_eligibility_files_read
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'pamhr-eligibility-files' AND public.has_hr_access());

DROP POLICY IF EXISTS pamhr_eligibility_files_upload ON storage.objects;
CREATE POLICY pamhr_eligibility_files_upload
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'pamhr-eligibility-files' AND public.has_hr_access());

DROP POLICY IF EXISTS pamhr_eligibility_files_delete ON storage.objects;
CREATE POLICY pamhr_eligibility_files_delete
ON storage.objects
FOR DELETE
TO authenticated
USING (bucket_id = 'pamhr-eligibility-files' AND public.current_hr_role() = 'Administrator');

COMMIT;
