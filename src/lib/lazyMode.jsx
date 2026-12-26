import React,{Component,lazy} from 'react';
import {flushBeforeRefresh,loadLatestBuild} from './release.js';

const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
// After a new version ships, an old tab can ask for a file that no longer exists.
// Try twice, then offer a refresh instead of showing a broken screen.
class LoadBoundary extends Component{
 state={failed:false};
 static getDerivedStateFromError(error){if(!error?.modeLoad)throw error;return {failed:true};}
 render(){return this.state.failed?<section className="ui-empty"><b>This mode didn’t load</b><p>Check your connection, or refresh to get the latest version.</p><button type="button" className="ui-btn" onClick={()=>flushBeforeRefresh().catch(()=>{}).then(loadLatestBuild)}>Refresh</button></section>:this.props.children;}
}
export function lazyMode(load){
 const Mode=lazy(()=>load().catch(()=>wait(900).then(load)).catch(error=>{const problem=new Error(error?.message||'load failed');problem.modeLoad=true;throw problem;}));
 return function LazyMode(props){return <LoadBoundary><Mode {...props}/></LoadBoundary>;};
}
