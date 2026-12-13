-- Allow roster members to have no email address.
ALTER TABLE public.pcic_roster
ALTER COLUMN email DROP NOT NULL;

-- Store department and academic year from the official roster.
ALTER TABLE public.pcic_roster
ADD COLUMN department text,
ADD COLUMN academic_year text;
