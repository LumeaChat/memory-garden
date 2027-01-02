// Permanent reward slots (not route ordinals), in the supplied sheet order.
const MosaicTreasures=(()=>{
  const items=[
    ['forest','1','acorn','Enchanted Acorn'],
    ['forest','woodland-leaf-3','leaf','Amber Leaf'],
    ['forest','tree-of-life-4','lantern','Fairy Lantern'],
    ['forest','5','butterfly','Golden Butterfly'],
    ['forest','tropical-parrot-4','mushroom','Mystic Mushroom'],
    ['forest','owl-3','woodland-amulet','Woodland Amulet'],
    ['celestial','2','moon','Moon Pendant'],
    ['celestial','unicorn-5','star','Fallen Star'],
    ['celestial','phoenix-3','feather','Phoenix Feather'],
    ['celestial','celestial-hourglass-5','hourglass','Celestial Hourglass'],
    ['celestial','sun-and-moon-4','sunstone','Sunstone'],
    ['celestial','celestial-lion-5','orb','Cosmic Orb'],
    ['crystal','crystal-geode-4','amethyst','Amethyst Cluster'],
    ['crystal','enchanted-heart-3','heart','Emerald Heart'],
    ['crystal','royal-crown-2','crown','Golden Crown'],
    ['crystal','enchanted-key-5','key','Mystic Key'],
    ['crystal','magical-harp-3','lotus','Crystal Lotus'],
    ['crystal','crystal-castle-4','prism','Enchanted Prism'],
    ['waters','sea-turtle-1','pearl','Ocean Pearl'],
    ['waters','enchanted-seahorse-3','seahorse','Golden Seahorse'],
    ['waters','seashell-5','shell','Mystic Shell'],
    ['waters','royal-swan-4','coral-crown','Coral Crown'],
    ['waters','mermaid-5','tear',"Mermaid's Tear"],
    ['waters','sea-turtle-9','ocean-amulet','Ocean Amulet']
  ].map(([realm,id,file,name])=>({realm,id,src:'treasures/'+file+'.png',name}));
  const bySlot=new Map(items.map(item=>[item.id,item]));
  // Earlier Shatter wins prove that every tile was cleared. Display those
  // treasures without writing a synthetic receipt or paying retroactive gems.
  const collected=(w,id)=>w.found.includes(id)||w.shattered.includes(id)||w.completed.includes(id);
  function discovery(w,id,positions,cells){
    const mapped=bySlot.has(id);
    if(mapped&&collected(w,id))return false;
    const tile=MosaicEconomy.hiddenTile(id,positions,mapped);
    return tile>=0&&cells[tile]===null;
  }
  return {items,bySlot,collected,discovery};
})();

function installTreasures(){
  const {items,collected}=MosaicTreasures;
  const gallery=$('treasureGallery');
  const button=$('homeTreasures');
  button.hidden=false;
  button.onclick=()=>{
    if(!wallet)return;
    const count=list=>list.filter(item=>collected(wallet,item.id)).length+' / '+list.length;
    $('treasureTotal').textContent=count(items);
    const shelves=$('treasureShelves');
    shelves.replaceChildren();
    for(const [realm,title] of realmArt){
      const group=items.filter(item=>item.realm===realm);
      const section=document.createElement('section');
      section.className=realm;
      section.innerHTML='<h3>'+title.replace(/ Realm$/,'')+'<span>'+count(group)+'</span></h3>';
      for(const item of group){
        const open=collected(wallet,item.id);
        const card=document.createElement('figure');
        card.className=open?'discovered':'locked';
        card.innerHTML='<img alt="" src="'+item.src+'"><figcaption></figcaption>';
        card.lastChild.textContent=open?item.name:'Undiscovered';
        section.append(card);
      }
      shelves.append(section);
    }
    gallery.showModal();
    gallery.scrollTop=0;
  };
  $('treasureBack').onclick=()=>gallery.close();
}

let treasureTimeout;
function revealTreasure(item,note){
  const pop=$('treasureReveal');
  clearTimeout(treasureTimeout);
  pop.replaceChildren();
  const image=new Image();
  image.src=item.src;
  image.alt='';
  const caption=document.createElement('span');
  caption.textContent=item.name+' · '+note;
  pop.append(image,caption);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    for(let i=0;i<16;i++){
      const dust=document.createElement('i');
      const angle=i*Math.PI/8, radius=52+i%3*12;
      dust.style.setProperty('--dx',Math.cos(angle)*radius+'px');
      dust.style.setProperty('--dy',Math.sin(angle)*radius+'px');
      dust.style.animationDelay=(i%5)*55+'ms';
      pop.append(dust);
    }
  }
  pop.hidden=false;
  treasureTimeout=setTimeout(()=>pop.hidden=true,2400);
}
