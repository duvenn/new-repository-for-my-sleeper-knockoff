import React,{useMemo} from 'react';
import VaultContest from '../VaultContest.jsx';
import {fieldNow} from '../../lib/threes.js';
import {oneKit,wordOf} from '../../lib/vaultKit.js';
import {TEAM_COLORS} from '../../lib/teamColors.js';

const PLACE=['','You win it','Second place','Third place'];
// All-Star weekend: the same three-point contest, against the best shooters in the league right now.
export default function RoadStars({save,card,pool,onDone,onClose}){
 const rivals=useMemo(()=>fieldNow(pool),[]),[main,trim]=TEAM_COLORS[save.team]||['#5f8a1c','#ffffff'],wearing=useMemo(()=>oneKit(save.design?{kit:save.design,word:save.design.word,colors:[save.design.main,save.design.trim]}:{code:save.team,word:wordOf(save.team)}),[save.design,save.team]),tone=useMemo(()=>({paint:main,you:'#c5f25a',cpu:trim,glow:main,ink:'#0b0d08',fans:main,fans2:trim}),[main,trim]);
 return <VaultContest card={card} rivals={rivals} wearing={wearing} tone={tone} mark="ALL-STAR" theme="ui-lime" title="All-Star weekend" photoFor={()=>card.photo} prize={r=>(PLACE[r.final?r.place:0]||'')+(r.final&&r.place===1?'. The trophy, $250K and a lot of new fans.':r.final?'. $100K and new fans.':'Everybody saw you out there. $40K.')} onFinish={onDone} onClose={onClose}/>;
}
