ALTER TABLE public.projects
  ADD COLUMN category text
  CONSTRAINT projects_category_check CHECK (category IN ('Games', 'Web experiences', 'Objects'));