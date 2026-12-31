// Loaded only by the disposable account build. Guest and developer pages bypass it.
const stageSync = (() => {
  let debounce, charging=false, pendingSpell=false;
  let version=0, trace=[], ticket, phase, busy=false, latest, failed=false;
  async function api(path, body, method='POST'){
    const response=await fetch('/games-api/stage2/'+path+'/mosaics',{
      method:body?method:'GET', credentials:'same-origin', cache:'no-store',redirect:'error',
      headers:{'X-Mystic-Stage':'2','Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined});
    if(!response.ok)throw Error(path+' '+response.status);
    return response.json();
  }
  function stop(error){
    failed=true;
    console.error('Stage 2 sync stopped',error.message);
    showPanel('conflict','Account save needs review. Keep this tab open.');
  }
  async function boot(){
    if(!/^\?account=1(&route=[123])?$/.test(location.search) || developerTest || relaxedEntry)throw Error("Account preview only");
    fullJourney=(await api('access')).owned;
    if(routeVersion!==await api('route'))throw Error('Use assigned journey');
    const saved=await api('saves'), balance=await api('wallet');
    version=saved.version;
    if(saved.progress){
      if(saved.progress.format!=='stage2-trace-v1'||saved.progress.snapshot.routeVersion!==routeVersion)throw Error('Legacy evidence requires review');
      ({trace,ticket,phase}=saved.progress);
      stageCopy=saved.progress.snapshot;
    }
    return balance;
  }
  async function flush(){
    if(busy||failed)return;
    busy=true;
    try{
      while(latest){
        const save=latest;latest=null;
        if(!ticket||phase!==save.phase){
          ({ticket}=await api('rounds',{level:save.snapshot.id,mode:save.phase}));
          phase=save.phase;
        }
        const body={format:'stage2-trace-v1',snapshot:save.snapshot,trace:save.trace,phase,ticket};
        const saved=await api('saves',{expected:version,highest:save.snapshot.highestLevel||1,progress:body},'PUT');
        version=saved.version;
      }
    }catch(error){stop(error)}finally{busy=false}
  }
  return {boot,stop, api,
    record(...args){trace.push(args);if(args[0]>=4&&args[0]<=7)pendingSpell=true},
    reset(){trace=[];phase=null;pendingSpell=false},
    async commit(){
      if(charging||failed)return false;
      charging=true;
      const preventClose=e=>e.preventDefault();
      magicMenu.addEventListener('cancel',preventClose);
      $('magicCancel').disabled=true;
      clearTimeout(debounce);
      const before=epoch;
      try{
        while(busy)await new Promise(r=>setTimeout(r,20));
        if(failed||before!==epoch||!ticket)throw Error('Stale spell');
        const result=await api('replay',{ticket,actions:trace,charge:true,
          checkpoint:{expected:version,snapshot:stageCopy}});
        version=result.version;
        if(before!==epoch)throw Error('Reload the confirmed spell');
        return true;
      }catch(error){
        magicMenu.close();
        stop(error);
        return false;
      }finally{
        magicMenu.removeEventListener('cancel',preventClose);
        $('magicCancel').disabled=false;
        charging=false;pendingSpell=false;
      }
    },
    queue(snapshot){
      clearTimeout(debounce);
      if(won||charging)return;
      if(pendingSpell)return;
      latest={snapshot:structuredClone(snapshot),trace:trace.slice(),phase:mode==='weave'?'restore':'shatter'};
      if(!reserved.size || !ticket || snapshot.changed.length%50===0)void flush();
      else debounce=setTimeout(flush,250);
    },
    async settle(advance){
      while(busy)await new Promise(r=>setTimeout(r,20));
      if(failed)return;
      try{
        const result=await api('replay',{ticket,actions:trace,
          checkpoint:{expected:version,snapshot:stageCopy}});
        version=result.version;
        trace=[];ticket=null;
        advance();
      }catch(error){stop(error)}
    },
    get idle(){return !busy&&!failed&&!charging},get revision(){return version}
  };
})();
let stageCopy=null;
