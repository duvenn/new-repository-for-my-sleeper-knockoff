-- What changed in 0.3.2, one entry per change.
insert into public.release_notes (version, released_on, position, category, area, title, body, audience) values
('0.3.2','2026-12-30',1,'fix','Everywhere','Skin tones look right','Headshots are lit so brightly that some players came out pale and others came out orange. They have their own color in 3D now. The color you pick for your own player didn’t change.','everyone'),
('0.3.2','2026-12-30',2,'animation','Everywhere','Better beards','Goatees go around the mouth instead of making a box, mustaches follow the lip, and beards thin out at the edges.','everyone'),
('0.3.2','2026-12-30',3,'fix','Everywhere','Skin doesn’t poke through the jersey','A sliver of shoulder showed through the strap when you looked from behind.','everyone')
on conflict (version, title) do update set released_on = excluded.released_on, position = excluded.position, category = excluded.category, area = excluded.area, body = excluded.body, audience = excluded.audience;
