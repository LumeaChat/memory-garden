// Source IDs refer to the unmodified developer catalog. Variants change thread
// colours and their accessible names only, so the same queues solve each pair.
const campaignSlots = [
  // Enchanted Library, after the original five
  ['tulip'], ['songbird'], ['mushroom'], ['dragonfly'], ['nature-13'],
  // Moonlit Atelier
  ['feather'], ['mythical-28'], ['nature-17'], ['nature-12'], ['nature-11'],
  ['tulip','Moderate','Moonlight'], ['nature-16'], ['nature-19'],
  ['songbird','Moderate','Robin'], ['nature-20-motif'],
  // Botanical Studio
  ['dragonfly','Moderate','Lagoon'], ['nature-14','Hard'],
  ['feather','Moderate','Autumn'], ['mythical-21','Hard'], ['mythical-25','Super Hard'],
  ['mushroom','Moderate','Amethyst'], ['nature-18','Hard'], ['mythical-24'],
  ['nature-13','Moderate','Sunrise'], ['mythical-22','Hard'],
  // Crystal Chamber
  ['nature-12','Moderate','Ice'], ['mythical-29','Hard'],
  ['nature-11','Moderate','Snow'], ['mythical-23','Hard'], ['mythical-27','Super Hard'],
  ['nature-16','Moderate','Ember'], ['nature-15'], ['mythical-26','Super Hard'],
  ['mythical-30','Hard'], ['nature-20-backdrop','Super Hard']
];
const threadPalettes = {
  Moonlight: ['43296c Violet','7857be Iris','b6a0fa Lilac','f1e4ff Pearl','124344 Pine','2e967d Jade','a3dc93 Mint'],
  Robin: ['482535 Mulberry','97554c Chestnut','db9570 Copper','ff9c40 Apricot','d64421 Vermilion','fff3cd Cream','181328 Black','fbd450 Gold'],
  Lagoon: ['123448 Midnight','136d86 Teal','23b1c2 Aqua','acf6ed Ice','924928 Bronze','ef9352 Copper','fff3d4 Ivory'],
  Autumn: ['c0984c Ochre','b54225 Rust','a86723 Amber','6b2433 Wine','ffe3a3 Cream','eb8343 Tangerine'],
  Amethyst: ['462256 Plum','8341a3 Orchid','c788dc Lilac','fff1ce Cream','d8b381 Sand','866550 Walnut'],
  Sunrise: ['ffe2ab Honey','f9a077 Peach','16989c Lagoon','c34268 Rose','166079 Ocean','421f58 Plum','922938 Ruby','ec6129 Orange','ffbb60 Apricot','fff49b Lemon'],
  Ice: ['fffdfa White','d6f1ff Frost','b3dcfa Sky','96b7e7 Periwinkle','7194ce Blue','625c89 Slate','c9baf1 Lilac','8072ce Iris','18517c Ocean','482784 Violet'],
  Snow: ['fff9ef Ivory','e3edf8 Ice','c5d5ef Mist','9dafca Slate','a58eb2 Mauve','e7a130 Gold','64719c Denim','48537c Indigo','4b365f Plum','211839 Midnight'],
  Ember: ['30132d Aubergine','582349 Wine','953661 Berry','df8098 Rose','99532c Bronze','ed812c Orange','fff4be Cream','ffce61 Gold']
};

// Queues from makePlan for the five designs without embedded spoolPlans.
const introductoryPlans = {"feather":[[["3",33],["0",28],["2",21],["1",13],["5",6],["4",18],["1",33],["3",28],["4",17],["2",13],["5",6],["0",18],["5",33],["2",28],["1",17],["3",13],["0",6],["0",18],["5",6],["0",28],["2",21],["3",4],["1",4],["2",18],["3",1],["2",11],["4",5],["0",3],["1",1],["0",2],["2",1],["4",4],["5",1]],[["4",24],["0",15],["0",12],["0",25],["2",11],["0",24],["2",15],["5",12],["5",25],["2",11],["2",24],["0",15],["2",12],["2",25],["1",11],["2",15],["1",15],["3",12],["1",25],["5",11],["1",16],["3",15],["3",12],["3",25],["4",11],["0",12],["3",15],["5",4],["4",9],["1",1]]],
  "mushroom":[[["0",10],["0",18],["5",8],["0",24],["5",8],["4",11],["1",10],["1",18],["1",8],["3",22],["0",4],["2",14],["1",10],["1",18],["3",5],["1",24],["1",11],["3",6]],[["1",10],["1",18],["1",8],["0",24],["1",13],["1",20],["1",10],["0",18],["3",8],["1",20],["0",13],["2",14],["3",10],["3",15],["4",8],["5",16],["0",1],["4",3]]],
  "dragonfly":[[["0",10],["0",18],["0",8],["0",24],["4",13],["0",14],["5",10],["4",10],["1",8],["2",24],["1",13],["1",4],["3",10],["2",3],["1",4],["3",1],["2",2],["5",2],["4",3],["6",3],["2",1],["4",1]],[["5",10],["4",18],["0",8],["1",24],["0",13],["0",20],["0",10],["2",18],["0",8],["3",10],["0",13],["4",7],["1",5],["2",12],["5",2],["0",2],["3",1],["6",3],["4",2]]],
  "tulip":[[["4",10],["0",18],["4",8],["4",24],["0",13],["5",20],["0",10],["1",18],["1",8],["2",24],["6",3],["4",9],["2",10],["3",5],["0",1],["1",1],["2",4]],[["0",10],["1",18],["2",8],["2",24],["0",13],["0",18],["1",8],["4",18],["5",8],["4",24],["4",9],["5",12],["6",3],["2",6],["3",5],["1",1],["0",1]]],
  "songbird":[[["0",10],["0",18],["0",8],["7",9],["1",13],["3",10],["5",10],["0",18],["1",8],["2",20],["4",13],["6",3],["1",10],["0",11],["5",2],["0",1],["3",3],["1",2],["2",1],["1",2],["3",1],["4",2],["3",1]],[["0",10],["1",18],["0",8],["2",21],["0",13],["1",17],["0",10],["3",15],["4",8],["0",23],["5",12],["7",9],["4",7],["6",3],["0",2]]]};

function campaignFrom(catalog){
  const originals=catalog.filter(entry=>Number.isInteger(entry.id));
  const sources=new Map(catalog.map(entry=>[entry.id,entry]));
  return originals.concat(campaignSlots.map(([source,difficulty='Moderate',variant],index)=>{
    const design=sources.get(source);
    const entry={...design,id:index+6,source,difficulty,
      spoolPlans:design.spoolPlans??introductoryPlans[source]};
    if(variant){
      const palette=threadPalettes[variant];
      entry.name=variant+' · '+design.name;
      entry.colors=palette.map(thread=>'#'+thread.slice(0,6));
      entry.names=palette.map(thread=>thread.slice(7));
    }
    return entry;
  }));
}
