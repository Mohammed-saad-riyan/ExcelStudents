BEGIN;
ALTER TABLE public.exams ALTER COLUMN course_id DROP NOT NULL;
UPDATE public.exams SET course_id = NULL
WHERE course_id IS NOT NULL AND (
  exam_type = 'google_form' OR (type = 'final' AND COALESCE(exam_type, 'final') = 'final')
);
COMMIT;
