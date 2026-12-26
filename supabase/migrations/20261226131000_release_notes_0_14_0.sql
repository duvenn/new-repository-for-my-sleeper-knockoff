-- HardwoodVault is open to testers again, so testers can read its notes. Notes about developer tools stay with developers.
update public.release_notes set audience = 'tester'
where area in ('MyTeam','HardwoodVault') and audience = 'developer' and version in ('0.9.2','0.9.3','0.10.0','0.12.0','0.13.0')
  and title not in ('Spend credits like a regular player','Card art slots');
insert into public.release_notes (version,released_on,position,category,area,title,body,audience) values
('0.14.0','2026-12-26',1,'fix','Courtside','Real season stats for every player','Most players were showing career numbers or a stand-in rating. Everyone now uses this season’s averages, or last season’s if they have played fewer than five games.','everyone'),
('0.14.0','2026-12-26',2,'fix','Courtside','Injuries show up again','The injury report now refreshes by itself about every half hour.','everyone'),
('0.14.0','2026-12-26',3,'feature','Courtside','Around the NBA','Real scores, injuries and season leaders on the main menu, with the time of the last update.','everyone'),
('0.14.0','2026-12-26',4,'ui','Courtside','Real scores in the news ticker','The main menu ticker shows NBA scores. Your franchise headlines are in MyFranchise.','everyone'),
('0.14.0','2026-12-26',5,'backend','Courtside','Faster, steadier NBA updates','Stats load in about ten requests instead of more than five hundred, and only one person’s app does the work at a time.','everyone'),
('0.14.0','2026-12-26',6,'fix','MyFranchise','Player ratings match this season','Ratings are worked out from current season averages.','everyone'),
('0.14.0','2026-12-26',7,'qol','Courtside','Generated beats removed','The music player is only your own songs now.','everyone'),
('0.14.0','2026-12-26',8,'qol','Courtside','Repeat, sorting and last song','Repeat one or all, sort by newest, title or artist, and pick up with the last song you played.','everyone'),
('0.14.0','2026-12-26',9,'feature','HardwoodVault','HardwoodVault is open to testers','Packs are free during the beta. Cards you collected before are still yours.','tester'),
('0.14.0','2026-12-26',10,'feature','HardwoodVault','Testers can play online','Create or join online games and claim live drops.','tester'),
('0.14.0','2026-12-26',11,'feature','Road to the Ring','Full career mode','Showcase games, draft night, 20-game seasons, playoffs, contracts and retirement.','developer'),
('0.14.0','2026-12-26',12,'feature','Road to the Ring','New player builder','Position, body and play style set how high each skill can go.','developer'),
('0.14.0','2026-12-26',13,'gameplay','Road to the Ring','Play your key moments','Time your shots, find teammates and pick your defense. A game you leave can be resumed.','developer'),
('0.14.0','2026-12-26',14,'gameplay','Road to the Ring','Level up between games','Train, rest, watch film or meet fans, then spend points on 15 skills.','developer'),
('0.14.0','2026-12-26',15,'gameplay','Road to the Ring','Eight badges','Earned by what you do in games, and each one gives a boost.','developer'),
('0.14.0','2026-12-26',16,'animation','Road to the Ring','Draft night reveal','Hear your pick and see your player in the new team’s colors.','developer'),
('0.14.0','2026-12-26',17,'backend','Road to the Ring','Career cloud saves','Saved to your account and on this device. Your old build is kept, and the look editor is off for now.','developer'),
('0.14.0','2026-12-26',18,'backend','Developer Tools','NBA feeds are tracked','Rosters, stats, injuries and scores each record their last good update and last error.','developer')
on conflict (version,title) do update set released_on=excluded.released_on, position=excluded.position, category=excluded.category, area=excluded.area, body=excluded.body, audience=excluded.audience;
