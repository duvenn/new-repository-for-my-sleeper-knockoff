// What the two people calling the game say. The first voice calls the plays, the second one talks about them.
// "@" is the player's name, spoken as its own clip so one line works for everybody. Lines are grouped by what happened;
// commentary.js picks one that fits and hasn't been heard lately. Changing a line's words makes the dev menu ask for a
// new recording of it, because clips are filed under their text.
export const VOICES={play:{name:'Play-by-play',about:'Calls what happens. Pick somebody quick with energy.'},color:{name:'Analyst',about:'Talks between plays. Pick somebody relaxed.'}};
// group: [voice, how much it matters (1-5), lines]
export const CALLS={
 tip:['play',4,['Here we go. The ball is up, and we are under way.','Everybody is on their feet for the opening tip.','Good evening, everybody. Let’s get this one started.']],
 tipwon:['play',2,['@ wins the tip.','@ gets the first touch.']],
 park:['play',4,['Next five are up at the park. No referees, no excuses.','It’s a full park today, and everybody wants this court.','Winners stay. Losers find a bench.']],
 threes:['play',4,['Three on three, first to twenty-one. Protect your house.','The cage is packed. Three on three, let’s run it.']],
 bring:['play',1,['@ brings it up.','@ takes his time.','@ walks it over half court.','@ surveys the floor.','@ on the attack.']],
 size:['play',1,['@ sizing him up.','@ with the dribble.','@ looking for an opening.','@ dancing with it.']],
 swing:['play',1,['Good ball movement.','They’re sharing it.','Around the horn it goes.','They keep it moving.']],
 post:['play',2,['@ goes to work down low.','@ backing his man down.','@ wants it on the block.','@ with a big body on his hip.']],
 drop:['play',2,['@ spins baseline.','@ with the drop step.']],
 three:['play',3,['@ for three. Got it.','@ from deep. Good.','@ lets it fly, and it goes.','@ from the corner. Yes, sir.','Nothing but net from downtown.','That one was good the moment it left his hand.','He buries the three.','@ makes them pay from outside.']],
 deepthree:['play',5,['@ from way out there. Are you serious?','@ from the parking lot, and it’s good.','He pulled that from the logo.','How far was that? It doesn’t matter. It counts.']],
 mid:['play',2,['@ pulls up. Good.','@ with the jumper. Money.','@ knocks it down.','The midrange is alive and well.','@ rises and scores.','Soft touch from the elbow.']],
 fade:['play',3,['@ falling away. Got it.','@ over the shoulder. What a shot.','You can’t defend that.']],
 hook:['play',3,['@ with the hook. Good.','@ over the top, and it drops.','Old school. That still works.']],
 layup:['play',2,['@ lays it in.','@ gets to the rim and scores.','@ finishes at the basket.','@ slices right through them.','Easy two.','@ off the glass and in.']],
 euro:['play',3,['@ steps around him and scores.','@ left, right, and in.','He side-stepped the whole defense.']],
 floater:['play',2,['@ floats it in.','@ drops it over the big man.','Up and over, with a feather touch.']],
 step:['play',3,['@ got him in the air and stepped right under him.','The fake got him. Beautiful footwork.']],
 dunk:['play',4,['@ throws it down.','@ hammers it home.','@ with the slam.','@ rattles the rim.','He took off and finished it.','Get out of the way.']],
 poster:['play',5,['Oh, my. @ just put him on a poster.','@ right over the top of him.','Somebody call his family. He did not deserve that.','That one is going on a wall somewhere.']],
 oop:['play',5,['Up top, and @ finishes the lob.','They threw it up, and he went and got it.','The alley-oop, and this building is shaking.']],
 and1:['play',4,['@ scores, and he’s going to the line.','It goes, and there’s a whistle.','Count it. And one more.']],
 missed:['play',1,['No good.','It rims out.','Off the mark.','Short.','That one won’t go.','Front of the rim.']],
 wideopen:['play',2,['He was all alone, and he missed it.','Wide open. You have to make that.']],
 airball:['play',4,['Nothing but air.','That one never had a chance.']],
 board:['play',1,['@ with the rebound.','@ cleans it up.','@ pulls it down.','@ controls the glass.']],
 oboard:['play',2,['@ keeps it alive.','Second chance. @ has it.','@ wanted that one more.']],
 block:['play',4,['Blocked by @.','@ sends it back.','@ says no.','Not in here. @ with the block.','@ met him at the top.']],
 steal:['play',3,['@ picks his pocket.','Stolen by @.','@ read that all the way.','@ takes it away.','Turnover, and here comes @.']],
 ankles:['play',5,['Oh, he put him on the floor.','Somebody help that man up.','@ broke him down completely.','He went looking for his shoes.']],
 clock:['play',3,['The shot clock got them.','They ran out of time.']],
 foul:['play',2,['There’s the whistle. Foul on @.','@ gets there late, and he’ll hear about it.','Too much contact on @.']],
 bonus:['play',2,['They’re in the bonus. Every foul is free throws now.']],
 line:['play',1,['@ at the line.','@ will shoot two.']],
 ftmade:['play',1,['Good.','He makes it.','Right down the middle.']],
 ftmiss:['play',2,['Off the rim.','He leaves one at the line.']],
 fire:['play',4,['@ is on fire.','@ has caught it. Somebody get a hand up.','You can feel it. @ has got it going.']],
 streak:['play',4,['@ can’t miss right now.','That’s three straight for @.']],
 run:['play',4,['That’s a big run, and they need to stop it.','They’ve scored eight straight.','This is getting away from them.']],
 timeout:['play',3,['Timeout. They need to talk about it.','A timeout on the floor.']],
 lead:['play',3,['And that gives them the lead.','We have a lead change.']],
 tie:['play',3,['And we are all tied up.','Tie game.']],
 quarter:['play',3,['That’s the end of the quarter.','And there’s the horn.']],
 half:['play',3,['That’s halftime. Catch your breath.']],
 overtime:['play',5,['We are going to overtime.','Forty-eight minutes was not enough. Overtime.']],
 clutch:['play',4,['One minute left, and nobody is sitting down.','This is what you play for.','It all comes down to this.']],
 gamepoint:['play',4,['Next basket wins it.','Game point.']],
 winner:['play',5,['That’s the ball game.','And that will do it. Good night.','It’s over. What a finish.']],
 blowout:['play',4,['This one was never close.','A statement tonight, start to finish.']],
 buzzer:['play',5,['At the horn. It’s good. It’s good.','He beat the clock, and they win it.','I do not believe what I just saw.']],
 // The analyst.
 c_three:['color',2,['You cannot leave him that open. Not him.','His feet were set before the ball got there.','That’s a tough close-out, and he shot it anyway.','When he’s in rhythm, that’s automatic.','Go under that screen, and that’s what you get.']],
 c_dunk:['color',2,['Nobody wanted any part of that.','Good decision to get out of the way.','I felt that one up here.','That’s two points, but it feels like five.']],
 c_drive:['color',2,['Nobody stepped in to help. That’s a layup line.','He got a shoulder past him, and it was over.','That’s just wanting it more.','Great angle to the basket.']],
 c_mid:['color',2,['Everybody forgot that shot. He didn’t.','Two dribbles, stop, rise. They teach that one.','That’s a pro’s shot right there.']],
 c_post:['color',2,['He felt him leaning, and he went the other way.','That’s footwork you learn at six in the morning.','You need a bigger body on him.']],
 c_stop:['color',2,['He stayed down on the fake, and that’s why he got it.','Great defense starts with your feet.','You have to protect the ball better than that.','Timing. That’s all it is.']],
 c_bad:['color',2,['He rushed it. He had more time than he thought.','I didn’t love that shot.','Take the open one, not the hard one.','He was leaning. You could see it was off.']],
 c_run:['color',2,['Somebody needs to call a timeout.','They’ve stopped talking on defense.','One stop. That’s all they need. One stop.']],
 c_tired:['color',2,['He’s breathing heavy. That’s when legs leave your jumper.','He needs a minute on the bench.']],
 c_close:['color',2,['Whoever gets the next two stops wins this game.','You want the ball in your best player’s hands right now.','Don’t foul. Whatever you do, don’t foul.']],
 c_win:['color',2,['They earned that one.','That’s how you close a game.','They’ll sleep fine tonight.']],
 c_ankle:['color',3,['I’d stay down there for a minute, too.','That’s going to be on everybody’s phone by dinner.']],
 c_heat:['color',2,['Give him the ball and stand somewhere else.','When you’re that hot, the rim looks like a swimming pool.']],
 // The three-point contest.
 k_start:['play',4,['Seventy seconds on the clock. Here he goes.','Eight shooters, one trophy. Let’s see it.']],
 k_make:['play',1,['Good.','Got it.','Yes.','That’s in.']],k_miss:['play',1,['No.','Just short.','Rimmed out.']],
 k_money:['play',2,['The money ball. Good.','There’s two.']],k_deep:['play',3,['From way back. Three points.','The deep ball drops.']],
 k_streak:['play',3,['He’s found it now.','That’s five in a row.','He’s emptying the rack.']],k_ten:['play',3,['Ten seconds.','He’s running out of time.']],
 // New Year's.
 newyear:['play',4,['Happy New Year, everybody. Let’s play some basketball.','First game of the year. Make it a good one.']],
};
// Every clip there is to record, in order: [id, voice, words]. "@" lines are recorded without the name.
export const clipId=text=>{let a=0x811c9dc5,b=0x1000193;for(const c of text){a=Math.imul(a^c.charCodeAt(0),16777619)>>>0;b=Math.imul(b+c.charCodeAt(0),2246822519)>>>0;}return (a.toString(36)+b.toString(36)).slice(0,12);};
export const partsOf=text=>text.split('@').map(part=>part.replace(/^[\s,.]+(?=[A-Za-z])/,'').trim()).map(part=>/[A-Za-z]/.test(part)?part.charAt(0).toUpperCase()+part.slice(1):'');
export function allClips(){const out=[],seen=new Set();for(const [voice,,lines] of Object.values(CALLS))for(const line of lines)for(const part of line.includes('@')?partsOf(line):[line]){if(!part)continue;const id=clipId(part);if(seen.has(voice+id))continue;seen.add(voice+id);out.push({id,voice,text:part});}return out;}
export const nameClip=name=>({id:'n-'+clipId(name),voice:'play',text:name+'.'});
