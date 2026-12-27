insert into public.release_notes (version,released_on,position,category,area,title,body,audience) values
('0.18.2','2026-12-26',1,'feature','Courtside','A new music player','One soundtrack, the same for everyone, that plays right in Courtside with shuffle, repeat and search. The SoundCloud player is gone.','everyone'),
('0.18.2','2026-12-26',2,'qol','Courtside','Adding your own songs is gone','The Music screen no longer takes songs from your device or Dropbox. It’s all one soundtrack now.','everyone'),
('0.18.2','2026-12-26',3,'fix','Courtside','Controllers don’t cover the scoreboard','The message that pops up when a controller connects shows at the bottom during a game instead of on top of the clock.','everyone'),
('0.18.2','2026-12-26',4,'fix','Courtside','The update message shows up everywhere','It used to hide behind menus, and closing it once could hide the next update too. During a game it waits until you’re done.','everyone'),
('0.18.2','2026-12-26',5,'gameplay','HardwoodVault','3 on 3 goes to 21','Games of 3 on 3 are first to 21 now, up from 11.','tester'),
('0.18.2','2026-12-26',6,'fix','HardwoodVault','No more wrong jerseys','There’s one photo per player, so older cards could show him in another team’s jersey. Those cards cover it with the right team’s color now. All 18,135 cards were checked for the right player, team and year.','tester'),
('0.18.2','2026-12-26',7,'feature','Developer','Add songs from the dev menu','Upload MP3s in the Soundtrack panel and everyone hears them. Listen, rename or remove them there too. Up to 20 MB each.','developer')
on conflict (version,title) do update set released_on=excluded.released_on, position=excluded.position, category=excluded.category, area=excluded.area, body=excluded.body, audience=excluded.audience;
