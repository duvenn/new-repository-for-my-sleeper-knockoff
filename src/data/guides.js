// The tours. Each step points at something real on the screen. `at` is what to light up, `tab` is where it lives, and a
// step without `at` sits in the middle. Keep every line short enough to read in one breath.
export const GUIDES={
 menu:{name:'Main menu',steps:[
  {title:'Welcome to Courtside',text:'This takes fifteen seconds. You can skip it, and it’s always under How to play.'},
  {at:'.mm-list',title:'Pick a mode',text:'Tap one, or swipe the court. Tap Play to go in.'},
  {at:'.hub-quick',title:'Everything else',text:'Events, music, how to play, what’s new and settings.'},
 ]},
 mynba:{name:'MyFranchise',tips:['Win now or build through the draft. The owner judges you on the goal you were given.','Tired and hurt players lose you games, so rest them.','Trades get easier when you give a team what it’s missing.','The team fund pays for staff and your arena. Weekly goals and full buildings fill it.','Rosters and mods, in the franchise settings, lets you change any player, team or contract, or load somebody else’s file.'],steps:[
  {tab:'home',at:'.fr-top',title:'Your franchise',text:'Your record, your seed and today’s date are always up here.'},
  {tab:'home',at:'.fr-next-game',title:'Your next game',text:'Watch it, sim it, or jump on the court and play it yourself.'},
  {tab:'home',at:'.fr-sim',title:'Skip ahead',text:'A week, the deadline, or the whole season. It stops when something needs you.'},
  {tab:'home',at:'.fr-todo',title:'Your desk',text:'A goal and a practice every week, plus trade calls, scouting, your staff and your arena.'},
  {tab:'team',at:'.fr-tabs button:nth-child(2)',title:'Your team',text:'Minutes, training, morale and contracts. Tap any player to open him.'},
  {tab:'moves',at:'.fr-tabs button:nth-child(3)',title:'Make a move',text:'Trades, free agents and picks. Ask a team what they’d give you and see.'},
  {tab:'league',at:'.fr-tabs button:nth-child(4)',title:'The league',text:'Standings, leaders, the Courtside Cup and your banners.'},
 ]},
 myteam:{name:'HardwoodVault',tips:['Real teammates in the same five make each other better.','The words after your shot tell you how open you were and if you were early or late.','Close to the basket with a big man? Hold Post up and back him down.','Playing with a card levels it up, and it keeps the level forever.','Tonight’s three jobs are the easiest free pack you’ll get.'],steps:[
  {tab:'home',at:'.vh-stage',title:'This is your five',text:'Tap anyone to open his card. Drag to look around. The ring is his card’s color.'},
  {tab:'home',at:'.vh-copy .vh-round',title:'Dress them',text:'Any team’s uniform, throwbacks too. They wear it in games.'},
  {tab:'home',at:'[data-guide=season]',title:'The season',text:'Every game moves you up it. Forty levels, each one pays, and it starts over every six weeks.'},
  {tab:'home',at:'[data-guide=park]',title:'The Park',text:'Eight courts, and everybody there is real. Stand on a spot next to one and the game starts right there.'},
  {tab:'home',at:'.vd',title:'Three jobs a night',text:'They change every day. All three gets you a pack.'},
  {tab:'packs',at:'.sh-lead',title:'Open packs',text:'Free ones wait at the top. Tap any pack to see the best cards in it and the real odds.'},
  {tab:'lineup',at:'.vl-floor',title:'Build your five',text:'Tap a spot to swap somebody. Gold lines mean they were really teammates, and that helps both.'},
  {tab:'collection',at:'.vc-gems',title:'Sixteen rarities',text:'Tap one to see only those. Sets and Trade-Up are up top.'},
  {tab:'play',at:'.vp-nights',title:'One Night Only',text:'Real moments with the real score and clock. Beat one on Legend and that card is yours.'},
  {tab:'play',at:'.vp-learn',title:'Never played?',text:'Start here. It’s a quick practice on the real court, and it comes with a free pack.'},
 ]},
 mycareer:{name:'Road to the Ring',tips:['Energy comes back a little after each game. A tired player misses more.','Badges come from doing the thing, not from points.','Your coach watches your grade. Good shots and passes raise it more than points do.','Hit two threes a game and All-Star weekend calls, halfway through the season.'],steps:[
  {tab:'home',at:'.rr-hero',title:'This is you',text:'Drag to turn him around. Scan your face, change his hair and pick his moves in the locker.'},
  {tab:'home',at:'.rr-next',title:'Your next game',text:'Big minutes is the end of every quarter. You can also play the whole game, or sim it.'},
  {tab:'home',at:'.rr-walk',title:'The Boardwalk',text:'Courts on the beach, the rec, and a gym of your own. Invite somebody over or give them your code.'},
  {tab:'home',at:'.rr-week',title:'Between games',text:'Get shots up, lift, rest, or go make a name for yourself. Each one uses energy.'},
  {tab:'skills',at:'.ui-tabs button:nth-child(2)',title:'Your skills',text:'You’re fully built, so there’s nothing to upgrade for now. Your body and play style decide how good each skill is.'},
  {tab:'badges',at:'.ui-tabs button:nth-child(3)',title:'Badges',text:'You earn these by playing, three levels each. They make you better in real games.'},
  {tab:'life',at:'.ui-tabs button:nth-child(4)',title:'Your life',text:'Money, shoe deals, your crew, and the guy who keeps getting the better of you.'},
 ]},
 fantasy:{name:'Fantasy',tips:['Set your lineup before the first game of the day.','The waiver wire wins more leagues than the draft.','You can play your matchup on the court for fun. It never changes the real score.'],steps:[
  {tab:'matchups',at:'.fan-tabs button:nth-child(2)',title:'This week’s matchup',text:'You against one manager. Real NBA games decide it.'},
  {tab:'roster',at:'.fan-tabs button:nth-child(3)',title:'Your team',text:'Move players between your lineup and your bench.'},
  {tab:'players',at:'.fan-tabs button:nth-child(4)',title:'Add players',text:'Anybody nobody owns. Search by name or sort by stats.'},
  {tab:'league',at:'.fan-tabs button:nth-child(5)',title:'The league',text:'Standings, trades, waivers, the draft and chat.'},
 ]},
 wager:{name:'Wager Mode',tips:['The credits are made up. Nothing here costs or pays real money.'],steps:[
  {at:'.wg-games',title:'Tonight’s real games',text:'Tap the team you think wins. The percent is our own guess from their records.'},
  {at:'.wg-wheel',title:'The daily wheel',text:'One free spin a day for more credits.'},
 ]},
 events:{name:'Events',steps:[{at:'.cs-events-actions',title:'What’s coming up',text:'Watch parties, tournaments and league nights. They show up here.'}]},
};
