// Test runs get independent saves. Use the existing Daisy board for combined
// mechanics so the opening order and every dependency can be checked together.
const trialQuery=new URLSearchParams(location.search);
const trialName=trialQuery.get('dev')==='1' ? trialQuery.get('test') ||
  (trialQuery.get('doors')==='4'?'doors':trialQuery.get('gates')==='4'?'gates':'') : '';
const obstacleTest=['doors','gates','example','shift','seals','rainbow','key'].includes(trialName)?trialName:'';
let doors=[];
function stopDoors(){doors=[]}

function prepareQueue(plan,stitching,snapshot,lanes){
  if(snapshot?.queue){
    queue=snapshot.queue;
    doors=snapshot.barriers?.map(d=>({...d}))||[];
    return;
  }
  const test=adaptive&&level.id===1?obstacleTest:'';
  let order=[0,1,2,3], layout='';
  if(test==='doors'||test==='gates')layout=test==='doors'?'dDdD':'gGgG';
  if(test==='example'){
    layout='DDd-';
    order=[2,0,3,1];
  }
  if(test==='seals'){
    layout='dGdG';
    // The verified order alternates lanes 0/2 with 1/3. Neither ice
    // counter depends on the later ribbon or on selecting itself.
    freeze(plan[2],2);
    freeze(plan[5],stitching?3:5);
    Object.assign(plan[7],{kind:'Enchanted',key:stitching?'1':'0'});
  }
  if(test==='shift'){
    // Keep a different-colour reserve sealed until every other vessel is
    // selected. The door is open on the penultimate turn in either phase.
    const reserve=plan.pop(), changing=plan.pop();
    if(changing.c===reserve.c)throw Error('Missing contrasting reserve');
    freeze(reserve,plan.length+1);
    layout=plan.length%2?'S---':'s---';
    queue=[[changing],[reserve],plan,[]];
  }else{
    if(test==='rainbow')plan=rainbowPlan(stitching,Math.random,plan);
    plan.forEach((m,i)=>queue[lanes?.[i]??order[i%4]].push(m));
  }
  doors=Array.from(layout,ch=>({type:ch.toLowerCase(),closed:ch!=='-'&&ch===ch.toUpperCase()}));
}
function selectedVessel(){
  advanceObstacles(doors,queue);
}
function advanceObstacles(doors,queue){
  for(const d of doors){
    if(d.type==='-')continue;
    d.closed=!d.closed;
    if(d.type==='s'&&!d.closed&&queue[0].length){
      const a=queue[0][0],b=queue[1][0];
      for(const field of ['c','cap','n'])[a[field],b[field]]=[b[field],a[field]];
    }
  }
  for(const m of queue.flat())if(m.ice)m.ice--;
}
function drawDoors(safe){
  Array.from($('queue').children).forEach((lane,i)=>{
    const {type,closed}=doors[i]||{};
    let fixture=lane.querySelector('.fixture');
    if(!type||type==='-'){
      fixture?.remove();
      return;
    }
    const gate=type==='g';
    if(!fixture){
      fixture=document.createElement('span');
      fixture.setAttribute('aria-hidden','true');
    }
    fixture.className='fixture '+(gate?'magic-gate':'magic-door')+
      (type==='s'?' changing':'')+(closed?' covered':'');
    if(!fixture.parentNode)lane.append(fixture);
    const button=lane.querySelector('button');
    if(!button)return;
    button.disabled=closed||won||ordinaryCount()>=limit()||!safe[i];
    button.setAttribute('aria-label',closed&&!gate?'Closed magic door':
      (closed?'Raised gate. ':'')+queueLabel(queue[i][0]));
  });
}

// Switching configurations never overwrites another developer run.
function addObstacleTests(){
  const label=document.createElement('label');
  label.textContent='Daisy test ';
  const select=document.createElement('select');
  for(const [id,title] of Object.entries({'':'Normal campaign',doors:'Four doors',gates:'Four gates',example:'Three doors',shift:'Colour change',seals:'Ice and ribbon',rainbow:'Rainbow',key:'Hidden golden key'})){
    select.add(new Option(title,id,false,id===obstacleTest));
  }
  select.onchange=()=>{
    const url=new URL(location.href);
    url.searchParams.delete('doors');
    url.searchParams.delete('gates');
    url.searchParams.set('test',select.value);
    location.assign(url);
  };
  label.append(select);
  const options=document.createElement('details');
  const summary=document.createElement('summary');
  summary.textContent='Daisy obstacle tests';
  summary.setAttribute('autofocus','');
  options.append(summary,label);
  $('setup').prepend(options);
}
