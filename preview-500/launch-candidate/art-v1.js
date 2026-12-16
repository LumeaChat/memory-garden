// Staged order. Each path runs from the foreground to the horizon.
window.MysticArt = (() => {
  const paths = {
    moon: [
      [43,58,68,77,76,51,30,38,47,39],
      [54,68,65,51,34,25,44,33,24,38],
      [41,58,68,57,38,28,59,48,58,70],
      [43,60,44,35,60,48,38,66,52,68],
      [59,56,40,26,34,68,78,56,59,80],
      [46,65,68,47,38,57,64,46,62,58],
      [29,43,56,63,53,36,28,52,66,56],
      [42,53,59,42,32,52,72,55,65,75],
      [41,54,46,37,48,68,75,60,63,78],
      [58,42,33,45,65,58,36,39,65,69]
    ],
    tropical: [
      [66,62,43,32,36,63,66,38,48,75],
      [65,56,35,31,41,71,82,89,87,74],
      [55,47,42,54,49,37,60,67,48,55],
      [56,58,40,28,29,55,70,42,32,69],
      [55,63,54,36,50,67,71,44,50,70],
      [51,54,46,37,47,63,49,30,63,63],
      [40,51,54,42,29,32,66,72,43,74],
      [39,53,63,60,48,64,87,76,45,66],
      [59,43,35,52,54,31,33,69,55,63],
      [43,60,64,44,31,50,70,58,37,73]
    ],
    forest: [
      [40,53,67,55,59,76,56,69,64,76],
      [33,44,58,51,37,54,57,66,56,78],
      [50,40,55,69,54,65,54,72,68,76],
      [43,52,64,45,34,54,63,48,69,59],
      [43,54,60,41,54,64,55,69,71,80],
      [47,30,46,64,49,35,59,57,57,65],
      [37,59,49,41,57,78,68,83,73,79],
      [47,64,51,38,61,73,60,77,68,64],
      [61,43,35,55,59,36,64,51,60,73],
      [60,45,43,34,46,61,72,55,75,80]
    ]
  };
  const sets = {
    life: {name:'Tree of Life', slug:'tree-of-life',
      memory: ["seed-of-life", "golden-butterfly", "sacred-blossom", "amber-acorn", "song-of-life", "eternal-roots"],
      treasures: ["isle-of-origins", "the-hidden-pavilion", "sunstone-compass", "jade-deer-talisman", "quiet-treasure", "path-of-discovery"],
      scenes: [
        ['Meadow',857/1536],
        ['Bridge Meadow',864/1536],
        ['Woodland Stream',937/1679],
        ['Lily Pond',1536/2752],
        ['Pavilion Courtyard',937/1679],
        ['Waterfall Plateau',941/1672],
        ['Ancient Tree Grove',858/1536],
        ['Fern Terrace',941/1672],
        ['Golden Grove',937/1679],
        ['Heart of the Tree',937/1678],
      ]
    },
    moon: {name:'Moonlight Sanctuary', slug:'moonlight',
      memory: ["moonlit-pool", "lunar-cascade", "inner-light", "lunar-wisdom", "moonstone-pendant", "celestial-lantern"],
      treasures: ["the-hidden-temple", "chamber-of-moonlight", "lunar-chalice", "key-of-the-night", "hidden-treasures", "the-unseen-path"],
      scenes: [
        ['Moonlit Pavilion',1024/1536],
        ['Lotus Cascades',1086/1448],
        ['Crescent Gateway',1086/1448],
        ['Crystal Cavern',1086/1448],
        ['Celestial Bridge',1086/1448],
        ['Garden of Stars',1086/1448],
        ['Silver Woodland',1086/1448],
        ['Lunar Ruins',1086/1448],
        ['Sea of Clouds',1086/1448],
        ['Heart of the Moon',1086/1448],
      ]
    },
    tropical: {name:'Tropical Paradise', slug:'tropical-paradise',
      memory: ["paradise-lagoon", "tropical-sunset", "jewel-of-the-tropics", "golden-pineapple", "abundance", "a-moment-in-paradise"],
      treasures: ["the-sunken-palace", "the-lost-island", "pearl-of-the-ocean", "the-golden-conch", "beneath-the-surface", "oceans-of-possibility"],
      scenes: [
        ['Tropical Gateway',941/1672],
        ['Orchid Lagoon',941/1672],
        ['Temple of the Sun',941/1672],
        ['Paradise Waterfalls',941/1672],
        ['Hummingbird Garden',941/1672],
        ['Bamboo Sanctuary',941/1672],
        ['Emerald Rice Terraces',941/1672],
        ['Hidden Tropical Cove',941/1672],
        ['Sunset Pavilion',941/1672],
        ['Heavens Garden',941/1672],
      ]
    },
    forest: {name:'Enchanted Forest', slug:'enchanted-forest',
      memory: ["the-fairy-cottage", "whispering-waterfalls", "enchanted-mushroom", "woodland-gnome", "everyday-magic", "the-art-of-wonder"],
      treasures: ["the-secret-library", "the-forgotten-vault", "emerald-spellbook", "the-gnomes-golden-key", "hidden-wisdom", "beyond-the-door"],
      scenes: [
        ['Enchanted Forest 1',1199/1312],
        ['Enchanted Forest 2',1199/1312],
        ['Enchanted Forest 3',1199/1312],
        ['Enchanted Forest 4',1199/1312],
        ['Enchanted Forest 5',1199/1312],
        ['Enchanted Forest 6',1024/1536],
        ['Enchanted Forest 7',1024/1536],
        ['Enchanted Forest 8',1024/1536],
        ['Enchanted Forest 9',1024/1536],
        ['Enchanted Forest 10',1024/1536],
      ]
    },
  };
  function mapUrl(id,i) {
    return './assets/map-webp/'+sets[id].slug+'/'+String(i+1).padStart(2,'0')+'.webp';
  }
  function scene(id,i) {
    const [title,aspect] = sets[id].scenes[i];
    const heights = id === 'moon' && i === 6 ? [94,87,80,73,66,59,53,47,42,37] :
      id === 'moon' && [0,1,2,7].includes(i) ? [94,86,78,70,62,54,47,41,36,30] :
      id === 'forest' && i === 4 ? [93,86,79,70,62,54,47,39,30,22] :
      [94,86,78,70,62,54,46,38,30,22];
    return {title,aspect,lights:[],points:paths[id][i].map((x,n)=>[x,heights[n]])};
  }
  // Keep the original arrays as the shipped milestone-to-art mapping.
  const mixed = {
    life: {memory:[1,0,4,3,5,2], treasures:[2,0,4,1,3,5]},
    moon: {memory:[0,2,4,1,5,3], treasures:[4,0,2,5,1,3]},
    tropical: {memory:[4,0,2,5,1,3], treasures:[0,2,4,1,3,5]},
    forest: {memory:[0,4,2,1,5,3], treasures:[2,0,4,3,1,5]}
  };
  function cardOrder(game,id,earned = []) {
    const original = sets[id][game];
    const locked = new Set(earned.map(level => MysticLaunch.milestones.indexOf(level)));
    const remaining = mixed[id][game].filter(index => !locked.has(index));
    return original.map((slug,index) => locked.has(index) ? slug : original[remaining.shift()]);
  }
  function card(game,id,level,order = cardOrder(game,id)) {
    const set = sets[id];
    const file = order[MysticLaunch.milestones.indexOf(level)];
    const index = set[game].indexOf(file);
    const dir = game === 'memory' ? 'memory-garden' : 'mystic-treasures';
    const name = file.split('-').map((word,i)=>i && ['of','the','in'].includes(word) ? word :
      word[0].toUpperCase()+word.slice(1)).join(' ').replace('Gnomes','Gnome’s');
    return {name,titleTop:[91.5,91.5,91.5,91.5,90.5,89.5][index]+'%',src:'./assets/cards/'+set.slug+'/'+dir+'/'+file+'.png',
      effect:game === 'memory' && id === 'life' ? index : -1};
  }
  return {sets,card,cardOrder,scene,mapUrl};
})();
