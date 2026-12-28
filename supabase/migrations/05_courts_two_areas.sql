-- ============================================================
-- PICKUP PULSE — courts for two areas: Corvallis (fixed) and the Eastside (new)
-- Replaces the old 05_fix_court_locations.sql. Safe to run more than once.
--
-- Positions come from OpenStreetMap (© OpenStreetMap contributors) and Google Maps listings.
-- A check-in must be within 150 m of the pin, so each court only lists sports whose
-- court or field is that close. Walk them when you can and fine-tune lat/lng.
-- ============================================================
BEGIN;

-- 1. Gone. Old games there keep their name; they just stop pointing at a court page.
DELETE FROM public.locations WHERE name IN ('Highland Park Courts', 'Riverfront Fields');

-- 2. Every court: moves it if it's already there, adds it if not
CREATE TEMP TABLE court_list (name text, address text, lat float8, lng float8, sports text[], amenities text[], surface text, indoor boolean, info text) ON COMMIT DROP;
INSERT INTO court_list VALUES
  -- Corvallis
  ('Dixon Rec Center',       '425 SW 26th St, Corvallis, OR', 44.56314, -123.27864, '{Basketball,Volleyball}',        '{indoor,water,locker_rooms}', 'hardwood', true,  NULL),
  ('McAlexander Fieldhouse', 'SW 26th St, Corvallis, OR',     44.56398, -123.27539, '{Basketball,Volleyball}',        '{indoor}',        'hardwood', true,  NULL),
  ('OSU Intramural Fields',  'Oregon State, Corvallis, OR',   44.56280, -123.28120, '{Football,Soccer,Softball,Ultimate}', '{outdoor}',  'turf',     false, NULL),
  ('Sunset Park',            'Corvallis, OR',                 44.54664, -123.30248, '{Basketball}',                   '{outdoor}',       'asphalt',  false, NULL),
  ('Willamette Park',        'SE Goodnight Ave, Corvallis, OR', 44.54525, -123.24939, '{Soccer}',                     '{outdoor}',       'grass',    false, NULL),
  ('Pioneer Park',           'Corvallis, OR',                 44.55557, -123.26994, '{Softball}',                     '{outdoor}',       'grass',    false, NULL),
  ('Riverbend Park',         'Corvallis, OR',                 44.53045, -123.26098, '{Basketball,Tennis,Pickleball}', '{outdoor}',       'asphalt',  false, NULL),
  ('Chintimini Park',        'Corvallis, OR',                 44.57405, -123.28072, '{Volleyball,Pickleball}',        '{outdoor,sand_courts}', 'sand', false, NULL),
  ('Porter Park',            'Corvallis, OR',                 44.58158, -123.27271, '{Basketball}',                   '{outdoor}',       'asphalt',  false, NULL),
  -- Redmond
  ('Grass Lawn Park',        'Redmond, WA',   47.66871, -122.14415, '{Basketball,Tennis,Soccer}',               '{outdoor}', 'asphalt', false, NULL),
  ('Hartman Park',           'Redmond, WA',   47.69056, -122.11043, '{Basketball,Softball}',                    '{outdoor}', 'asphalt', false, NULL),
  ('Perrigo Park',           'Redmond, WA',   47.68350, -122.08200, '{Basketball,Tennis,Pickleball,Volleyball,Soccer}', '{outdoor,sand_courts}', 'asphalt', false, NULL),
  ('Marymoor Park',          'Redmond, WA',   47.66590, -122.11890, '{Soccer}',                                 '{outdoor}', 'turf',    false, NULL),
  ('Meadow Park',            'Redmond, WA',   47.69573, -122.12613, '{Basketball,Pickleball}',                  '{outdoor}', 'asphalt', false, NULL),
  ('Sixty Acres North',      'Redmond, WA',   47.70550, -122.13980, '{Soccer}',                                 '{outdoor}', 'grass',   false, NULL),
  ('Sixty Acres South',      'Redmond, WA',   47.70290, -122.13920, '{Soccer}',                                 '{outdoor}', 'grass',   false, NULL),
  ('Redmond Senior & Community Center', 'Redmond, WA', 47.68044, -122.13122, '{Basketball,Volleyball,Pickleball}', '{indoor}', 'hardwood', true, 'Drop-in times vary. Pass needed.'),
  -- Kirkland
  ('Peter Kirk Park',        'Kirkland, WA',  47.67745, -122.20179, '{Basketball,Tennis}',                      '{outdoor}', 'asphalt', false, NULL),
  ('Everest Park',           'Kirkland, WA',  47.67237, -122.19240, '{Basketball,Pickleball,Softball}',         '{outdoor}', 'asphalt', false, NULL),
  ('Juanita Beach Park',     'Kirkland, WA',  47.70490, -122.21640, '{Volleyball,Tennis}',                      '{outdoor,sand_courts}', 'sand', false, NULL),
  ('Crestwoods Park',        'Kirkland, WA',  47.69160, -122.19740, '{Soccer,Softball}',                        '{outdoor}', 'grass',   false, NULL),
  -- Bellevue
  ('Crossroads Park',        'Bellevue, WA',  47.61990, -122.12800, '{Basketball,Tennis}',                      '{outdoor}', 'asphalt', false, NULL),
  ('Robinswood Park',        'Bellevue, WA',  47.58960, -122.14100, '{Soccer,Softball}',                        '{outdoor}', 'turf',    false, NULL),
  ('Hidden Valley Sports Park', 'Bellevue, WA', 47.63085, -122.19348, '{Basketball,Tennis,Pickleball}',        '{outdoor}', 'asphalt', false, NULL),
  ('Lake Hills Park',        'Bellevue, WA',  47.59951, -122.12208, '{Basketball,Softball}',                    '{outdoor}', 'asphalt', false, NULL),
  ('South Bellevue Community Center', '14509 SE Newport Way, Bellevue, WA', 47.56905, -122.14599, '{Basketball,Volleyball,Pickleball}', '{indoor}', 'hardwood', true, 'Drop-in times vary. Small fee.'),
  ('Crossroads Community Center', 'Bellevue, WA', 47.61937, -122.12770, '{Basketball}',                       '{indoor}',  'hardwood', true, 'Drop-in times vary. Small fee.'),
  -- Woodinville
  ('Woodin Creek Park',      'Woodinville, WA', 47.75074, -122.16373, '{Basketball,Tennis,Pickleball}',         '{outdoor}', 'asphalt', false, NULL),
  ('Woodinville Sports Fields', 'Woodinville, WA', 47.75350, -122.16430, '{Soccer,Softball}',                   '{outdoor}', 'turf',    false, 'Leagues rent these. Check before you go.'),
  ('Northshore Athletic Fields', 'Woodinville, WA', 47.73510, -122.14520, '{Softball}',                        '{outdoor}', 'grass',   false, 'Leagues rent these. Check before you go.'),
  ('Cottage Lake Park',      'Woodinville, WA', 47.75657, -122.08585, '{Basketball,Pickleball}',                '{outdoor}', 'asphalt', false, NULL),
  ('Northshore YMCA',        'Bothell, WA',   47.75383, -122.16321, '{Basketball,Pickleball}',                  '{indoor}',  'hardwood', true, 'YMCA members. Open gym times vary.');

UPDATE public.locations l
   SET lat = c.lat, lng = c.lng, address = c.address, sport_types = c.sports, amenities = c.amenities,
       surface_type = c.surface, is_indoor = c.indoor, hours_info = c.info
  FROM court_list c WHERE l.name = c.name;
INSERT INTO public.locations (name, address, lat, lng, sport_types, amenities, surface_type, is_indoor, hours_info, verified)
SELECT c.name, c.address, c.lat, c.lng, c.sports, c.amenities, c.surface, c.indoor, c.info, true
  FROM court_list c WHERE NOT EXISTS (SELECT 1 FROM public.locations l WHERE l.name = c.name);

COMMIT;

-- You should see 9 Corvallis and 23 Eastside
SELECT CASE WHEN lat < 46 THEN 'Corvallis' ELSE 'Eastside' END AS area, count(*) FROM public.locations GROUP BY 1 ORDER BY 1;
