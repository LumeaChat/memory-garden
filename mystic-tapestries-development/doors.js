// A door belongs to a lane, never to the vessel travelling to the dock.
const doors=[];
function stopDoors(){
  for(const d of doors)clearTimeout(d.timer);
  doors.length=0;
}
function startDoors(covered){
  stopDoors();
  if(!adaptive)return;
  const override=developerTest?new URLSearchParams(location.search).get('doors'):null;
  const count=/^[0-4]$/.test(override)?Number(override):level.id-1;
  for(let i=0;i<count;i++){
    doors.push({closed:covered?.[i]??(i%2===0)});
    scheduleDoor(i,1400+i*790);
  }
}
function scheduleDoor(i,delay){
  const d=doors[i];
  clearTimeout(d.timer);
  d.timer=setTimeout(()=>{
    if(paused||won||!queue[i].length)return;
    if(document.hidden||document.querySelector('dialog[open]'))return scheduleDoor(i,400);
    if(d.opening)d.opening=false;
    else {
      d.closed=!d.closed;
      d.opening=!d.closed&&!motionPreference.matches;
    }
    drawDoors();
    scheduleDoor(i,d.opening?300:d.closed?1700+210*i:3900+270*i);
  },delay);
}
function coverReplacement(i){
  if(!doors[i])return;
  doors[i].closed=true;
  scheduleDoor(i,1900+i*230);
}
function drawDoors(){
  doors.forEach(({closed,opening},i)=>{
    const button=$('queue').children[i]?.firstElementChild;
    if(!button)return;
    if(!button.dataset.available){
      button.dataset.available=String(!button.disabled);
      button.classList.add('magic-door');
    }
    button.classList.toggle('covered',closed);
    button.disabled=closed||!!opening||button.dataset.available!=='true';
    button.setAttribute('aria-label',closed||opening?'Magic sliding doors closed':queueLabel(queue[i][0]));
  });
}
