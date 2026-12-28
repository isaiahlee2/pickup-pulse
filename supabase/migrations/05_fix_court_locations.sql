-- ============================================================
-- PICKUP PULSE — move courts to where they really are
-- The starter coordinates in 01 were rough guesses. Some were over a mile off,
-- which puts pins in the wrong place on the map and makes check-ins (150 m) fail.
-- These come from each place's Google Maps listing. Safe to re-run.
-- A park's listing marks the PARK, not the court itself: still walk the courts and fine-tune.
-- ============================================================
UPDATE public.locations l SET lat = v.lat, lng = v.lng
FROM (VALUES
  ('Dixon Rec Center',       44.56314, -123.27864),
  ('McAlexander Fieldhouse', 44.56398, -123.27539),
  ('OSU Intramural Fields',  44.56274, -123.28079),
  ('Sunset Park',            44.54682, -123.30219),
  ('Willamette Park',        44.54266, -123.24912)
) AS v(name, lat, lng)
WHERE l.name = v.name;

-- NOT touched, because I couldn't confirm them: 'Highland Park Courts', 'Riverfront Fields', 'Pioneer Park'.
SELECT name, lat, lng, sport_types FROM public.locations ORDER BY name;
