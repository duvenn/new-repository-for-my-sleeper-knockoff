insert into public.release_notes (version,released_on,position,category,area,title,body,audience) values
('0.18.3','2026-12-27',1,'feature','HardwoodVault','First in-game card photos','Bucks Giannis and Mavericks Luka cards use a real game photo in the right jersey. Open a card to see who took it.','tester'),
('0.18.3','2026-12-27',2,'backend','HardwoodVault','Photos by team','Card photos are matched by player and franchise in src/data/teamPhotos.js, with the photographer’s credit. A card with no photo for its team keeps the faceshot and jersey cover.','developer')
on conflict (version,title) do update set released_on=excluded.released_on, position=excluded.position, category=excluded.category, area=excluded.area, body=excluded.body, audience=excluded.audience;
