import React from 'react';
import {Battery,Bandage} from 'lucide-react';
import {CardPhoto} from '../MyTeamCards.jsx';
import Jersey from '../Jersey.jsx';
import {teamInfo,teamLogo} from '../../lib/mynba.js';

export const Logo=({team,size=30})=><img className="fr-logo" src={teamLogo(team)} alt={teamInfo(team)[1]} style={{width:size,height:size}} onError={event=>{event.currentTarget.style.visibility='hidden';}}/>;
export const Face=({p,width=120})=>p?.headshotUrl?<span className="fr-face"><CardPhoto url={p.headshotUrl} name={p.name} width={width}/></span>:<span className="fr-face made"><Jersey team={p?.team||p?.lastTeam||null} number={p?.number??''} name={p?.name||''}/></span>;
export const Ovr=({v,big})=><b className={'fr-ovr '+(v>=90?'s':v>=84?'a':v>=77?'b':v>=71?'c':'d')+(big?' big':'')}>{v}</b>;
export const grade=v=>v>=94?'A+':v>=90?'A':v>=87?'A-':v>=84?'B+':v>=81?'B':v>=78?'B-':v>=75?'C+':v>=71?'C':'D';
export const Seg=({items,value,onChange,label})=><div className="ui-seg fr-seg" role="group" aria-label={label}>{items.map(([id,name])=><button type="button" key={id} className={value===id?'active':''} aria-pressed={value===id} onClick={()=>onChange(id)}>{name}</button>)}</div>;
export const Bar=({part,tone=''})=><span className="ui-bar"><i className={tone} style={{width:Math.max(0,Math.min(100,part*100))+'%'}}/></span>;
export const Health=({p})=>p.injury?<span className="fr-tag bad"><Bandage size={13}/>{p.injury.type}, {p.injury.days>=14?Math.round(p.injury.days/7)+' wks':p.injury.days+(p.injury.days===1?' day':' days')}</span>:p.fatigue>=55?<span className="fr-tag warn"><Battery size={13}/>Tired</span>:null;
export const Panel=({title,side,children,className=''})=><section className={'ui-panel fr-panel '+className}>{title&&<header className="ui-head"><h2>{title}</h2>{side}</header>}{children}</section>;
export const per=(row,key)=>row?.gp?(row[key]/row.gp).toFixed(1):'–';
