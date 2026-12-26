-- MyTeam is developer-only again, so its notes are too.
update public.release_notes set audience='developer' where area='MyTeam' and audience in ('tester','everyone');
update public.release_notes set body='MyNBA finishes saving before the page reloads. If a save fails, you are told before anything reloads.' where version='0.11.0' and title='REFRESH saves your progress first';
update public.release_notes set body='The update prompt waits until a Live Sim or pop-up is closed.' where version='0.11.0' and title='No interruptions mid-game';

insert into public.release_notes (version,released_on,position,category,area,title,body,audience) values
('0.12.0','2026-12-26',1,'gameplay','MyNBA','Morale','Every player on your team has a mood. A happy team finishes more of its chances, and an unhappy one finishes fewer.','everyone'),
('0.12.0','2026-12-26',2,'feature','MyNBA','Team meetings and player talks','Praise, challenge or make a promise to a player. A challenge can backfire, and a broken promise hurts most.','everyone'),
('0.12.0','2026-12-26',3,'gameplay','MyNBA','Trades affect the locker room','Trading away one of your top two players upsets the rest of the team.','everyone'),
('0.12.0','2026-12-26',4,'ui','MyNBA','Player faces in Live Sim','The scorer pops up on the court, in the play-by-play, in the leaders and in the box score.','everyone'),
('0.12.0','2026-12-26',5,'animation','Courtside','New Courtside opening','A basketball drops, bounces and flies through the screen while the app loads.','everyone'),
('0.12.0','2026-12-26',6,'animation','MyNBA','New MyNBA opening','All 30 team logos orbit in and collapse into the title.','everyone'),
('0.12.0','2026-12-26',7,'animation','Fantasy','New Fantasy opening','Draft picks slam onto the board when you open a league.','everyone'),
('0.12.0','2026-12-26',8,'qol','Courtside','Openings can be skipped','Tap anywhere to skip. Reduce motion shows a short still version.','everyone'),
('0.12.0','2026-12-26',9,'feature','Courtside','Messages from the Courtside team','A developer message can pop up on your screen while you play.','everyone'),
('0.12.0','2026-12-26',10,'ui','Events','Events are view only','You can see every event. Only the Courtside team can create or remove them.','everyone'),
('0.12.0','2026-12-26',11,'backend','Security','Testers have MyNBA, Fantasy and events','MyTeam, MyCareer, Wager, Developer Tools and developer notes are off for testers. MyTeam saves and event editing are also blocked in the database. Tester cards are kept.','developer'),
('0.12.0','2026-12-26',12,'feature','Developer Tools','Live events','Start boosted odds, free packs, credit drops or a screen message, see what is running, and stop it early.','developer'),
('0.12.0','2026-12-26',13,'backend','Developer Tools','Live events are checked on the server','Only developer accounts can start or stop one. Each drop can be claimed once per person.','developer'),
('0.12.0','2026-12-26',14,'feature','Wager','Wager Mode is open to developers','Virtual credits only.','developer'),
('0.12.0','2026-12-26',15,'gameplay','MyTeam','Play games with your five','Five-on-five against the CPU, first to 15. Pick the shot, time the release and read the defense.','developer'),
('0.12.0','2026-12-26',16,'gameplay','MyTeam','Four difficulty levels','Rookie, Pro, All-Star and Legend, with bigger credit rewards for harder games.','developer'),
('0.12.0','2026-12-26',17,'gameplay','MyTeam','Win streaks and pack rewards','Streaks add up to 50% more credits, and every fifth win earns a free Prime Time pack.','developer'),
('0.12.0','2026-12-26',18,'ui','MyTeam','Player faces for scorers','The scorer jumps off the court and joins a row of everyone who has scored.','developer'),
('0.12.0','2026-12-26',19,'feature','MyTeam','Christmas Cheer pack','Seven cards, no Bronze, with a guaranteed Diamond or better.','developer'),
('0.12.0','2026-12-26',20,'feature','MyTeam','New Years Special pack','Seven cards, no Bronze, with a guaranteed Galaxy.','developer'),
('0.12.0','2026-12-26',21,'feature','MyTeam','Starting Five pack','One card for each position.','developer'),
('0.12.0','2026-12-26',22,'feature','MyTeam','Prime Time pack','Four cards, all Gold or better.','developer'),
('0.12.0','2026-12-26',23,'feature','MyTeam','Perfect 99 pack','One card that is always a 99 OVR.','developer'),
('0.12.0','2026-12-26',24,'gameplay','MyTeam','More 99 OVR cards','Any Galaxy player can now come out as a 99. The chance is shown on every pack.','developer'),
('0.12.0','2026-12-26',25,'animation','MyTeam','Openings scale with rarity','Bronze flips. Gold bursts. Diamond brings lightning and teases the player. Galaxy goes to warp speed, and a 99 has its own finish.','developer'),
('0.12.0','2026-12-26',26,'qol','MyTeam','Spend credits like a regular player','Developers can turn off free packs to test the credit economy.','developer'),
('0.12.0','2026-12-26',27,'backend','MyTeam','Card art slots','A transparent photo added to the card art folder shows on that player’s cards with its credit.','developer'),
('0.12.0','2026-12-26',28,'animation','MyTeam','New MyTeam opening','Fly down a hallway of cards.','developer'),
('0.12.0','2026-12-26',29,'animation','MyCareer','New MyCareer opening','Your player walks out of the tunnel wearing your number.','developer')
on conflict (version,title) do update set released_on=excluded.released_on, position=excluded.position, category=excluded.category, area=excluded.area, body=excluded.body, audience=excluded.audience;
