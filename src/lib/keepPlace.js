import {useLayoutEffect,useRef} from 'react';
// A screen that's taken down while something plays over it comes back scrolled to where it was.
export function useKeepPlace(away){
 const at=useRef(0),was=useRef(false);
 if(away&&!was.current&&typeof window!=='undefined')at.current=window.scrollY;
 useLayoutEffect(()=>{if(!away&&was.current)window.scrollTo(0,at.current);was.current=away;},[away]);
}
