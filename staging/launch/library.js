window.MysticLibrary=(()=>{
  const games={
    memory:['Memory Garden','£2.99','Find matching pairs and grow your garden.',
      'Turn over two tiles at a time. Remember their positions and match every pair to finish the board.'],
    treasures:['Mystic Treasures','£2.99','Collect treasures in matching sets of three.',
      'Choose uncovered treasures. Collect three alike to clear them before your tray fills up.'],
    mosaics:['Mystic Mosaics','£2.49','Shatter and restore jewel mosaics.',
      'Select an available front vessel to collect matching gems. Keep space for returning vessels. In Restore, send the gems back to rebuild the design.']
  };
  async function api(path,body){
    const response=await fetch('/games-api/'+path,{cache:'no-store',redirect:'error',
      headers:{'X-Mystic-Stage':'2','Content-Type':'application/json'},
      ...(body?{method:'POST',body:JSON.stringify(body)}:{})});
    if(path==='me'&&response.status===401)return null;
    if(!response.ok)throw Error('Unable to verify your account. Check your details and retry.');
    return response.json();
  }
  async function owned(){
    const state=await api('commerce');
    return new Set(state.ownership.filter(item=>item.world==='life').map(item=>item.game));
  }
  async function finish(game,linked,replay){
    const panel=document.createElement('dialog');
    panel.style='max-width:min(90vw,410px);border:2px solid #ecc686;border-radius:18px;color:#ffe4ae;background:#123438;padding:24px;font:18px Georgia;text-align:center';
    panel.innerHTML='<h2>Journey complete</h2><p>Your progress is safe.</p>';
    function action(text,fn){
      const button=document.createElement('button');
      button.style='display:block;position:static;width:100%;height:auto;margin:10px 0;padding:12px;border-radius:18px;background:#ffe4ae;color:#143238;font:17px Georgia;cursor:pointer';
      button.textContent=text;button.onclick=()=>{panel.close();fn()};panel.append(button);
    }
    action('Replay from level 6',replay);
    action('Return home',()=>location.assign('/'));
    document.body.append(panel);panel.showModal();
    try{
      const library=linked?await owned():new Set();
      for(const [id,[name]] of Object.entries(games)){
        if(id!==game&&!library.has(id))action('Discover '+name,()=>location.assign('/?play='+id));
      }
    }catch{ /* Unverified ownership suppresses recommendations. */ }
  }
  return {games,api,owned,finish};
})();
