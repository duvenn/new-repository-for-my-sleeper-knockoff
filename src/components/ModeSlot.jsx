import {useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
// Lets a mode put its own things (credits, a team, a season) in the app's top bar instead of stacking a second one.
export default function ModeSlot({children}){const [node,setNode]=useState(null);useEffect(()=>setNode(document.getElementById('mode-slot')),[]);return node?createPortal(children,node):null;}
