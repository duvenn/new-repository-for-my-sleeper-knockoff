import {useEffect,useState} from 'react';
import {unpackLibrary} from './cardLibrary.js';
// The card library is big, so it downloads the first time something needs it and is kept after that.
let ready=null,asking=null;
export const loadLibrary=()=>asking??=import('../data/cards.json').then(module=>ready=unpackLibrary(module.default||module)).catch(error=>{asking=null;throw error;});
export function useLibrary(on=true){const [library,setLibrary]=useState(ready),[failed,setFailed]=useState(false);useEffect(()=>{if(!on||library)return;let gone=false;loadLibrary().then(value=>{if(!gone)setLibrary(value);},()=>{if(!gone)setFailed(true);});return()=>{gone=true;};},[on]);return {library,failed};}
