BEGIN;
ALTER TABLE public.exams ADD COLUMN quiz_course_ids text[] NOT NULL DEFAULT '{}';
UPDATE public.exams
SET quiz_course_ids = ARRAY[course_id], course_id = NULL
WHERE course_id IS NOT NULL AND (
  exam_type = 'google_form' OR (type = 'final' AND COALESCE(exam_type, 'final') = 'final')
);
COMMIT;
