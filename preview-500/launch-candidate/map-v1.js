const journeyScenes = [
  {file:'01-meadow.jpeg?v=c446c52', title:'Meadow', points:[[47,93],[53,84.6],[45,76],[58,67.5],[70,61],[49,54.1],[52,47.2],[66,43.5],[71,36.8],[73,28.5]], aspect:857/1536, lights:[[38,45],[34,54],[66,76],[36,19]]},
  {file:'02-bridge-meadow.jpeg', title:'Bridge Meadow', points:[[48,94],[48,86],[44,78],[53,69],[70,61],[60,54],[41,47],[43,38],[66,30],[84,23]], aspect:864/1536, lights:[[32, 50], [88, 39]]},
  {file:'03-woodland-stream.png', title:'Woodland Stream', points:[[56,95],[40,89],[43,81],[52,72],[63,66],[73,59],[60,53],[70,45],[57,36],[42,29]], aspect:937/1679, lights:[[39, 43], [68, 75]]},
  {file:'04-lily-pond.png', title:'Lily Pond', points:[[42, 94], [48, 86], [49, 78], [62, 70], [76, 63], [69, 55], [59, 48], [76, 41], [66, 34], [54, 29]], aspect:1536/2752, lights:[[69, 39], [72, 74]]},
  {file:'05-pavilion-courtyard.png', title:'Pavilion Courtyard', points:[[44, 94], [52, 86], [59, 78], [65, 70], [78, 64], [87, 56], [88, 47], [86, 39], [78, 30], [63, 26]], aspect:937/1679, lights:[[79, 64], [31, 88]]},
  {file:'06-waterfall-plateau.png', title:'Waterfall Plateau', points:[[51, 94], [47, 86], [45, 78], [57, 70], [71, 64], [59, 56], [54, 48], [71, 41], [81, 34], [71, 28]], aspect:941/1672, lights:[[87, 39], [68, 74]]},
  {file:'07-ancient-tree-grove.jpeg', title:'Ancient Tree Grove', points:[[47, 96], [43, 89], [57, 82], [67, 74], [53, 67], [30, 61], [24, 54], [46, 47], [62, 40], [50, 36]], aspect:858/1536, lights:[[29, 49], [67, 62], [15, 88]]},
  {file:'08-fern-terrace.png', title:'Fern Terrace', points:[[44, 94], [44, 86], [47, 78], [68, 70], [68, 62], [54, 55], [52, 47], [68, 41], [76, 34], [72, 27]], aspect:941/1672, lights:[[61, 14], [70, 83], [26, 87]]},
  {file:'09-golden-grove.png', title:'Golden Grove', points:[[48, 94], [48, 86], [53, 78], [69, 70], [69, 62], [54, 54], [49, 47], [66, 40], [75, 33], [78, 26]], aspect:937/1679, lights:[[83, 15], [67, 73], [34, 48]]},
  {file:'10-heart-of-the-tree.png', title:'Heart of the Tree', points:[[42, 94], [48, 88], [43, 82], [44, 76], [54, 69], [44, 63], [49, 57], [62, 53], [74, 49], [86, 44]], aspect:937/1678, lights:[[22, 25], [18, 58], [90, 89]]},
];
const leftWaterSteps = [
  ['fall','0,28.5 3,29 5.2,30.5 5.5,32.4 1,33 0,32.6',75],
  ['pool','0,32.9 5,32.2 7.8,32.7 7.4,33.5 0,34',12],
  ['fall','5,33.5 10,33.2 12.2,34.2 11.6,36 6.8,36.3',80],
  ['pool','3.8,36.5 10.4,35.8 17.9,35.8 21.3,36.8 18,37.5 12,37.6 8,38 4.5,37.6',7],
  ['fall','14.4,37.9 19.8,37.2 21.3,38.2 22,40.5 17,41 15.6,40.2',78],
  ['pool','18.4,40.8 27.5,40 34.3,40 37.4,41.2 36,43 31.7,44.1 24.7,44.9 19.4,44 16.7,42.4',-6],
  ['fall','17.1,44.4 24.7,44.7 25.9,46.6 24.2,48.1 17.4,48 16.1,47',98],
  ['pool','9,48.1 16.1,47.6 22.8,47.5 26.4,48.6 24.5,50.8 18.8,51.9 12,52.3 7,51.2 6,50',6],
  ['fall','9.9,52.2 17.1,51.8 17.5,53.8 17.1,57.4 14.5,60.3 9.2,59.7 7.5,57.6 8.2,54.1',98]
];
// These paintings share the cliff composition, with water visible through similar gaps.
const rightSeaGaps = [
  ['sea','95.1,37.3 100,34.1 100,42 98.4,42.8 96,43 96.6,44 92,44.9 91.1,46.5 93.3,46.6 91.5,47.7 92.4,49.5 90.9,50.5 85.8,50.4 88.8,47.8 91.4,45 93.2,42.4'],
  ['sea','96,49.4 100,48.8 100,55.6 96,54.3 92.6,52.3'],
  ['sea','99.6,76.4 100,76.1 100,85.6 93.3,84.6 94.2,83.5 96.5,82.1 97.3,79.7']
];
const journeyWater = [
  // Meadow cushion artwork. These masks are independent of the shared cliff composition.
  [['fall','1.6,32.0 4.4,32.6 5.6,35.7 1.2,35.8',89],
   ['pool','0.9,35.8 5.1,35.4 8.9,36.3 6.3,36.7 0.7,37.1',0],
   ['fall','5.6,37.0 10.0,36.5 11.9,37.9 10.0,39.1 6.1,39.1',91],
   ['pool','4.9,39.3 11.4,38.3 17.0,38.3 20.5,39.6 18.6,40.2 12.6,40.8 7.0,40.4',0],
   ['fall','15.4,41.1 19.8,40.6 21.4,42.6 21.4,44.4 18.2,44.9 15.9,43.9',88],
   ['pool','14.7,44.4 22.1,43.4 27.5,43.4 34.5,43.9 34.3,45.7 32.2,47.3 25.4,48.3 19.3,48.0 17.0,46.5',0],
   ['fall','18.6,48.7 24.9,47.9 27.3,48.6 26.6,50.3 24.2,51.3 19.3,51.3',94],
   ['pool','11.4,51.3 16.8,50.9 24.5,51.3 26.6,52.3 24.7,54.0 17.9,55.9 13.5,55.3 13.1,54.0 9.1,53.0',0],
   ['fall','10.3,56.2 15.9,55.9 17.0,57.0 15.6,60.8 13.8,63.2 10.0,63.4 9.1,60.7',92],
   ['sea','57.3,15.9 61.8,15.9 65.5,16.3 66.0,18.4 62.7,18.5 59.4,17.6',0],
   ['sea','94.4,15.1 99.8,15.1 99.8,18.6 97.2,18.9 94.9,18.4',0],
   ['sea','96.5,38.8 99.8,37.0 99.8,45.8 96.7,45.7 93.2,47.3 94.2,45.2',0],
   ['sea','93.0,51.8 98.8,52.5 99.8,51.8 99.8,57.7 96.7,57.2 92.3,55.6 88.6,55.9 87.2,54.7 89.7,53.9',0],
   ['sea','98.8,79.7 99.8,79.0 99.8,87.4 93.0,87.0 94.6,85.2 96.0,82.8',0]],
  // Bridge Meadow
  [['pool','35,13.4 44,12.9 48,13.3 49,14.4 53,15.4 49,16.2 44,15.9 41,15 36,14.8'],
   ['fall','45.8,16 54.4,15.5 56.4,16.7 57.4,19.7 53,20.8 47,20.6 46.5,19.3',77],
   ['stream','45.7,20.7 54,19.9 62,20.5 67,21.5 66,22.4 58.2,23.5 54,23.4 50,25 44.6,24.5 40,25 35.5,26 30,27 28.5,28.5 27,30.5 30,32.5 36.2,33.9 31.6,36.1 28.1,37.2 25.4,36 20,35.6 18.2,34 16.1,32 16,30.4 18.7,28.8 22,27 27,25.9 32,25 39,24 45,22.6',143],
   ['stream','57.4,40.8 60,40.3 69.5,42.1 73.8,43.2 80,44.5 85.6,46.3 91,47.4 99.8,48.6 100,54.8 96,54.2 91.6,52.5 88.2,53.1 83,50.6 74,50.2 69,48.5 63,48.2 57.4,47 52.3,45.3 53.6,43.4',26],
   ['sea','69,11.6 100,11.8 100,15.8 95,17.2 88,18.3 83,17.3 81,16.1 75,17.2 71,15.6'],
   ['sea','6,15.2 14,12.7 22.5,12.2 31,12.3 27,13.1 22,14.1 17,16.1 11,17.4 7,18.7 2,19.3'],
   ['sea','97,32.9 100,30.5 100,36.4 96,36.3'],
   ['sea','98,77 100,76.6 100,84.5 93,83']],
  // Woodland Stream
  [['stream','18,30.8 21,31.2 22,32.8 20.1,33.5 18,32.8',65],
   ['stream','33,34.9 40,35.5 43,36.8 39,37.4 36,36.4 32.5,35.9',32],
   ['pool','40,36.5 45,36.8 51.5,37.9 55.8,39 53.7,39.8 46,40.5 40.3,39.2'],
   ['fall','44,39.1 54.3,39.2 54.1,40.6 46.1,41.1 43.1,40.2',114],
   ['stream','32.7,40.7 36.8,41.6 34.8,43.2 33.6,44.4 29.5,45.2 26,46.1 22,46.5 15,47 14,45.5 21.4,43.7 27,42.9',135],
   ['fall','16.5,46.4 25.5,46.1 23.8,47.8 21,48.6 15.1,48.8',102],
   ['stream','10,48.8 16,48.1 22,48.8 18.9,50.1 17.7,51.6 20,53.4 25,54.4 30,55 36,56.2 41,57.3 40.5,59.5 32.4,60 26,59.7 24,58.4 18,57.5 14,55.7 11,54.2 8.4,53 8,51',36],
   ['fall','23,59.1 39.9,59.2 39,61.3 34.8,62.2 25.3,62.5 22.3,61.6',94],
   ['stream','15,61.7 27,61.5 31.4,62.5 26.5,64.7 19,65.8 17,67 13,69.2 8.5,71.5 0,74.9 0,71.6 3.5,69.3 12,65.9',147]],
  // Lily Pond, with more precise cutouts around clusters in addition to the color matte.
  [['fall','26.2,34 30.2,33 31.5,33.5 30.6,35.2 28.2,36 26.1,35.5',104],
   ['pool','2,36.4 12,35.9 20,34.1 26.3,34.1 28,36 32,36.4 33,38.3 40,38.7 47,39.8 40,41.8 31,44.6 28,47 26,50 28,52.2 30.3,54.4 34,55.8 41.5,56.9 43,58.1 39,60.7 33,63 21,66.1 14,65.5 13,63 11,60 0,58 0,54 4,51 1,48 0,44 1.8,40',0,
    '19.7,38.7 23.7,37.9 27.5,38.7 29,40.2 24.4,40.7 20.1,40.6',
    '32,39 38,38.4 41,39.7 36,40.5 33,40.2',
    '2.6,48 10,47.2 16.6,48.4 17.4,49.1 14,50.2 4,50.1',
    '0,52.2 5,51.7 10.1,52.8 15.2,52.6 18.6,54.5 17,55.6 12,56.6 5,55.9 0,55.4',
    '4,58 9.7,57.6 14.8,58.2 16.8,59.6 14.3,60.5 5,60.6',
    '16.2,56.7 20.1,55.3 23.7,55.6 24.2,57.6 19,58.8 16,58'],
   ['sea','21,12 100,11.7 100,28.8 94,29.3 87,26.8 80,26.3 74,25 75,21 72,19.3 65,18 58,18.4 55,16.5 49,16 45,17.1 41,19.2 33,20 23,19.5 16,22 12,21 13,19 6,18.5 13,17.3 18,15'],
   ['sea','92,32 100,29 100,44 97,44.3 96,46.2 90,47.2 88,50 85,50 89,47.7 93,44 95,39 94,36'],
   rightSeaGaps[2]],
  // Pavilion Courtyard
  [['fall','15.7,26.1 19.3,26.1 19.8,27.4 16.2,28',102],
   ['pool','17.5,27.5 23,27.6 26.3,28.7 26.3,29.4 22,29.8 18.6,28.8'],
   ['fall','22.8,29.5 28.8,29.1 30,30.1 29.4,33.2 25.4,34 23.2,32.4',90],
   ['pool','23,33.5 30,33.3 34.7,32.5 43,33 43.4,34 37,35.5 32,35.8 34,37.3 29,38.3 23,37.4 20,35.9'],
   ['pool','6,61.8 13.3,62.3 18.4,63.4 22.8,64.1 21.6,65.5 14.4,65 8,64.6'],
   ['fall','14,64.5 20.4,64.5 22.7,66 22.4,69.5 17.7,70.6 13.6,69.4',88],
   ['pool','11.7,70.4 17,69.1 24,69.2 33,69.3 42,71.3 48,72.8 46,74.1 42,76.2 34,78.5 27,76.8 20,76.6 13,77.9 8.4,75.2 8.9,73.4 13.7,73',0,'22,70.1 24.8,69.4 27.2,69.8 28.1,71.4 25,72.1 22.5,71.5'],
   ['sea','0,18.8 19.3,16.1 29,16.6 24.6,20 21,20.7 21.5,22.9 18.4,24.3 14.6,25.5 8,23.4 4,22.1 0,22.4'],
   ['sea','40.5,15.2 56.5,15.7 61.5,17.8 57,19.8 51.5,19.1 43,19.8 42,17.9'],
   ['sea','75,15 100,16.3 100,29.3 93,26.7 87,25.6 80,24.4 78,21.6 75,20.1'],
   ['sea','0,95 3,99.5 0,100'],['sea','96.6,95 100,90.6 100,100 96,100']],
  // Waterfall Plateau
  [...leftWaterSteps,...rightSeaGaps,
   ['stream','15,21.8 19,21.3 26,22.2 29.5,23 26,23.5 19,23.1',27],
   ['fall','19,22.9 27.1,23 29.5,24.3 31,28.5 28,30.7 23,30.9 21,29.3 19.6,26.8',82],
   ['pool','18,29.8 23,29.9 26,30.8 33,30.2 37,30.5 33,31.7 27,32 22,31.3 17,31'],
   ['sea','31,19.5 73,20.3 78,21 85,20.2 82,22 94,21.8 100,21.2 100,35.6 93,34.4 91,30.1 86,27.5 82,26.2 76,27.5 72,26.2 61,26.1 57,25.2 57,23 53,21 46,20.8 41,22.2 35,21.5']],
  // Ancient Tree Grove
  [['sea','77,35.8 100,35.7 100,44.1 93,43.8 89,40.5 83,39.6 80,38.2'],
   ['stream','91.1,44.2 97.4,43.8 100,44.3 100,45.4 96,45.7 92,45.5',-18],
   ['fall','84,47 86.4,46 87.6,46.6 87.3,50.4 85.9,51.7 84.4,50.5',95],
   ['fall','89,45.9 96.3,45.3 97.4,47.2 97.3,50.7 96.9,53.8 92,55.8 88.6,54.1 89.2,51.4',90],
   ['pool','95.4,54.1 100,53.8 100,59.3 95.7,59 93,57.4'],
   ['stream','81,59.6 87,58.8 95,58.3 100,58.9 100,60 97,60.9 90,61.1 84,62 80,61.1',159],
   ['fall','81.8,61.1 85.1,61 85.8,62.2 85.2,65.2 83.3,66.1 81.7,65.2',90],
   ['fall','87,61.1 94.8,60.7 95.4,62.7 95.4,65.8 92.4,68.6 88.2,67.8 87.2,65.2',87],
   ['pool','92,70.6 96,69.2 100,69 100,78.8 95,76.4 91,74.6 88.2,73.9',0,'85,70.7 89,69.2 92,68.8 93.4,71.5 95.3,73.5 92.7,75.4 88.7,75 85,73']],
  // Fern Terrace
  [...leftWaterSteps,...rightSeaGaps,
   ['fall','30,22.4 34,22.1 36.3,23.1 35.8,24.7 32.2,25 30.8,24',83],
   ['pool','30,24.4 37,24.2 46,24.3 50.8,24 49,25.5 44,26.6 34.8,26.7 31,26.2'],
   ['sea','4,13.3 8,12.9 15,13 21,12.1 23.5,12.2 22,15.2 17.8,16.9 13,16.8 9,17.1 7.5,15.7 2,15.1'],
   ['sea','50.6,11.3 66,11.6 67.5,13.3 66,15.3 62.2,16.1 59.4,15.4 54,16.2 50.8,15.4'],
   ['sea','94.7,11.3 100,11.3 100,17.3 96,16.9 92,16.4 94.6,14.4']],
  // Golden Grove
  [...leftWaterSteps,...rightSeaGaps,
   ['sea','8,13.8 12,13 19,12 27,11.7 42,12 65,11.7 67,13 65,15.4 58,16.2 55,18 49,17.3 44,13.7 40,13.7 37,15.3 32,15.5 28,13.7 24,13.9 21,15 20.5,17 23.9,18.3 29,18.1 31.7,17.7 30.6,20.2 24,21.5 19.8,19.9 14,18.8 9,19.9 4,21.1 1,20.8 5,18.7 10.1,17.3'],
   ['fall','12.7,13.3 13.7,13.5 12.2,16.8 11,17.1',99],
   ['fall','21.4,15.8 22.8,16 22,17.8 20.6,18.1',100]],
  // Heart of the Tree
  [['fall','41.4,32.1 43.3,32.1 44,35.6 42.6,36',89],
   ['fall','41.6,35.7 44.6,35.4 45.4,36.4 46,40 43.8,40.1 42.2,37.9',79],
   ['fall','46.5,38 48,38.4 48.8,40.6 47.6,41.1 46.5,40.2',85],
   ['stream','89,53.4 95,52.8 100,53 100,54.3 96.4,54.7 91,54.4',5],
   ['fall','92,54.1 100,53.8 100,55.8 97.2,56.9 91.2,56.5',115],
   ['stream','83.8,57.2 93,56.2 100,55.5 100,57.7 94,58.5 87,58.6 82,58.1',162],
   ['fall','78.5,59 83.8,58.1 94,57.2 97,57.5 94,58.9 90,61.5 88.8,63.4 84.5,65.9 79,66.3 76.3,65.7 77.3,62.1',101],
   ['pool','57,67.6 64,66.8 73,66.6 82,66.3 88,68.2 95,68.7 100,68.2 100,70.9 95,71.4 98.6,72.5 100,72.6 100,73.9 93,73.7 84,73.4 77.1,73.9 68.5,73.3 61,73.4 57.8,72 56.4,70.5',0,
    '58.8,69.2 64.2,68.2 69,68.2 73.1,69.9 78.9,70.7 77.8,71.7 70.7,72 66.6,71.4 60,71.8 59.4,70.9 64.5,70.3'],
   ['fall','72.2,74 77.3,73.8 78,75.5 80,77.9 78.2,78.9 76.2,77.5 74.7,75.9',77],
   ['fall','83.5,74 88,73.8 90,75.4 90.5,77.1 86.4,79 84.8,78.1 85,76.2',90],
   ['fall','90.1,74.1 100,73.6 100,80.8 97,83.5 92.2,83.7 90.3,81.4 89.5,79.8',90,
    '80.9,78.1 84.2,77.9 87.5,78.8 87.9,75.7 90.6,75.3 93.3,77 93.3,79.3 95.3,81 94.5,82.5 91,83 87.7,81.9 84,81'],
   ['pool','93.6,83.2 100,82.3 100,87 97.6,85.9 93.2,84.8']]
];

// Open corridors in artwork coordinates. Painted birds and butterflies stay stationary.
const journeyWildlife = [
  [['bird',63,5,74,8],['bird',83,5,104,8],['butterfly',8,65,28,69],['butterfly',76,59,94,64]],
  [['bird',64,4,105,10],['butterfly',4,56,24,62],['butterfly',73,54,93,60]],
  [['butterfly',9,28,30,34],['butterfly',73,46,87,52],['firefly',8,53,29,62],['firefly',71,60,87,68]],
  [['bird',31,4,94,9],['butterfly',2,45,24,52],['butterfly',72,47,94,53],['firefly',3,53,25,60]],
  [['bird',8,7,49,11],['bird',60,6,104,11],['butterfly',3,44,22,51],['butterfly',67,47,86,52],['firefly',15,68,31,76]],
  [['bird',-5,10,37,15],['bird',58,8,105,12],['butterfly',3,33,18,40],['butterfly',71,57,89,61]],
  [['bird',77,30,102,34],['butterfly',60,66,79,71],['firefly',4,54,25,61],['firefly',62,21,76,27]],
  [['bird',1,5,22,9],['bird',79,3,103,7],['butterfly',6,63,21,70],['butterfly',66,62,89,67]],
  [['bird',-4,9,21,12],['bird',39,9,66,11],['firefly',12,47,30,54],['firefly',70,51,90,58],['firefly',12,74,29,80]],
  [['bird',39,27,64,28.5],['firefly',11,44,33,50],['firefly',67,53,86,59],['butterfly',11,61,29,67]]
];

function journeyPage(level,cap) {
  return Math.floor((Math.min(level,cap)-1)/10);
}
function journeyScene(cur,segment) {
  const view=sceneAt(segment),start=segment*10+1;
  const lights=view.lights.map(([x,y],i)=>'<i style="left:'+x+'%;top:'+y+'%;--light-delay:'+(-i*2.7)+'s"></i>').join('');
  return '<section class="life-map-section magic-map-scene meadow-map-scene journey-scene" data-scene="'+(segment%10)+'" style="aspect-ratio:'+view.aspect+'" aria-label="'+view.title+', levels '+start+' to '+(start+9)+'"><img src="'+art.mapUrl(worldId,segment%10)+'" alt="'+view.title+'"><svg class="journey-water-layer" preserveAspectRatio="none" aria-hidden="true" focusable="false"></svg><canvas class="journey-wildlife" hidden aria-hidden="true"></canvas><div class="journey-lanterns" aria-hidden="true">'+lights+'</div>'+view.points.map(([x,y],i)=>{
    const level=start+i,done=state.rewards.completed.includes(level),current=level===cur;
    const card=launch.milestones.includes(level), crystal=level%25===0;
    const reward=card||crystal, rewardLabel=card&&crystal?'Collectible card and crystal':card?'Collectible card':'Crystal';
    const rewardMark=reward?'<span aria-hidden="true" style="position:absolute;left:50%;top:-12px;transform:translateX(-50%);white-space:nowrap;pointer-events:none;background:#49345e;color:#fff4ce;border:1px solid #f4d28a;border-radius:10px;padding:1px 5px;font:700 11px system-ui;line-height:14px;box-shadow:0 2px 4px #0006">'+(card?'▣':'')+(crystal?'◆':'')+'</span>':'';
    return '<button type="button" class="levelnode '+(done?'done':current?'current':'future')+(x>54?' label-left':'')+(current&&lifeRevealLevel===cur?' magic-new-level':'')+'" style="left:'+x+'%;top:'+y+'%" data-map-level="'+level+'" '+(!done&&!current?'disabled ':'')+'aria-label="Level '+level+(done?', completed':current?', current':', locked')+(reward?', '+rewardLabel:'')+'">'+rewardMark+level+(done?'<i>✓</i>':current?'<span class="youhere">Current level</span>':'<i class="lock">🔒</i>')+'</button>';
  }).join('')+'</section>';
}
const launch = MysticLaunch;
const screen = document.getElementById('screen');
const dialog = document.getElementById('modal');
const panel = document.getElementById('panel');
const navbar = document.getElementById('menunav');
let game = 'memory', state, segment = 0, lifeRevealLevel = 0, request = 0;

let stopMotion = () => {};
const covers = {
  memory: 'https://gcdn.picsart.com/picsart-mcp/ccaa57d7-0a66-4fa1-a1fb-460c60e20e9f.png',
  treasures: 'https://gcdn.picsart.com/picsart-mcp/ea69dea3-a665-4a37-ba60-906864a60028.png'
};
const art = MysticArt;
const worldId = launch.world;
const sanctuaries = launch.worlds.map(id => [art.sets[id].name, id]);
const sanctuaryThumbnail = (id, unlocked) =>
  './assets/sanctuary-thumbs/' + id + '-' + (unlocked ? 'complete' : 'empty') + '.webp';
const sceneAt = n => worldId === 'life' ? journeyScenes[n%10] : art.scene(worldId,n%10);
const goToWorld = id => location.assign(launch.candidateUrl('index',{game,world:id}));
const modeOptions = {
  memory: {classic:'Find matching pairs at your own pace.', memory:'Memorise the tiles first. No extra peeks.', timed:'Find every pair before time runs out. No peeks.'},
  treasures: {easy:'4 spaces · More moves', medium:'3 spaces · Balanced', hard:'2 spaces · Fewer moves'}
};
MysticInterface.applyMotion();
document.addEventListener('visibilitychange', () => document.body.classList.toggle('journey-hidden', document.hidden));
function renderWallet() {
  document.getElementById('crystal-count').textContent = state ? launch.crystals(state) : '—';
  document.getElementById('coin-count').textContent = state?.wallet.coins ?? '—';
  document.getElementById('balance-scope').textContent = launch.names[game] + ' balance';
}
async function loadGame(selected) {
  if (launch.cloud && selected !== launch.cloud.game) {
    location.assign(launch.cloud.library);
    return false;
  }
  const id = ++request;
  try {
    const next = await launch.snapshot(selected);
    if (id !== request) return false;
    game = selected;
    // Menus and setup are silent; round pages select their own audio.
    document.body.dataset.gameTheme = selected;
    state = next;
    renderWallet();
    return true;
  } catch {
    if (id === request && !launch.cloud) showDialog('Game storage unavailable','Allow site storage and reopen the game.');
    return false;
  }
}
const treasureCoverWater = [
  ['fall','49,2 55,2 54,9 50,9'],
  ['fall','81,34 88,35 87,56 84,62 80,62'],
  ['pool','24,72 41,71 58,71 76,70 76,76 25,76']
];
let stopCoverMotion = () => {};
function animateTreasureCover(image) {
  const wrapper = document.createElement('div');
  wrapper.className = 'moving-game-cover';
  image.before(wrapper);
  wrapper.append(image);
  let surface;
  image.decode().then(() => {
    if (!wrapper.isConnected) return;
    wrapper.style.setProperty('--cover-image-ratio', image.naturalWidth + ' / ' + image.naturalHeight);
    surface = MysticWater.mount(wrapper, treasureCoverWater, {trackVisibility:true});
  }, () => {});
  stopCoverMotion = () => MysticWater.unmount(surface);
}
function selectScreen(name) {
  ++request;
  stopMotion();
  stopCoverMotion();
  if (dialog.open) dialog.close();
  for (const button of navbar.querySelectorAll('button')) {
    const active = button.dataset.action === name;
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  window.scrollTo(0,0);
}
function showDialog(title, description = '', content = '') {
  dialog.classList.remove('gallery-viewer');
  panel.innerHTML = '<h2>' + title + '</h2>' + (description ? '<p>' + description + '</p>' : '') + content;
  if (!dialog.open) dialog.showModal();
}
function showCommerce(gameId) {
  location.assign('../platform-preview/my-games.html?intent=upgrade&game=' + gameId);
}
function checkoutSelection(selection) {
  return MysticInterface.checkout(selection).catch(error => {
    showDialog('Test checkout unavailable', '', '<p role="status"></p>');
    panel.querySelector('[role=status]').textContent = error.message;
  });
}
function buyGame(id) {
  return checkoutSelection({type:'games', games:[id]});
}
function showUpgrade(gameId = game) {
  if (launch.guest) return MysticGuestPolicy.account(Object.hasOwn(launch.names, gameId) ? gameId : game, 'upgrade');
  const account = !!launch.cloud;
  showDialog('Unlock the full game · £2.99','Continue Tree of Life through level 500 and choose one complimentary sanctuary. Keep your rewards and progress. Further sanctuaries cost £0.99 or 10 crystals each.',
    account ? '<button type="button" class="buybtn" id="confirm-game-upgrade">Upgrade · £2.99</button><p class="note">One-off ' + (document.body.dataset.releaseMode === 'production' ? 'payment' : 'test payment') + ' · No subscription</p>' :
      '<p class="note">Payments are unavailable in this preview.</p>');
  MysticPurchase.upgradeMessage(panel.querySelector('h2'));
  if (account) panel.querySelector('#confirm-game-upgrade').onclick = event => {
    event.currentTarget.disabled = true;
    void buyGame(game);
  };
}
function home() {
  if (launch.cloud) {
    location.assign(launch.cloud.library);
    return;
  }
  selectScreen('home');
  history.replaceState(null, '', launch.candidateUrl('index'));
  screen.innerHTML = pageHeading('home','Mystic Games') + '<div class="game-grid">' + Object.entries(launch.names).map(([id, name]) =>
    '<button class="gamecard" data-game="' + id + '"><img src="' + covers[id] + '" alt=""><span>' + name + '</span></button>').join('') + '</div>';
  animateTreasureCover(screen.querySelector('[data-game="treasures"] img'));
  for (const card of screen.querySelectorAll('[data-game]')) card.onclick = () => openGame(card.dataset.game);
}

function cloudDivider(boundary) {
  return `<div class="journey-clouds" data-seam="${boundary}" aria-hidden="true">
  <svg viewBox="0 0 400 140" preserveAspectRatio="none" focusable="false">
    <defs>
      <radialGradient id="cloud-light-${boundary}" cx=".38" cy=".20" r=".72">
        <stop offset="0" stop-color="white"/>
        <stop offset=".36" stop-color="#fcfdff"/>
        <stop offset=".82" stop-color="#d5e0f0"/>
        <stop offset="1" stop-color="#b8cce1"/>
      </radialGradient>
      <filter id="cloud-soft-${boundary}" x="-10%" y="-25%" width="120%" height="150%">
        <feTurbulence type="fractalNoise" baseFrequency=".048" numOctaves="3" seed="7" result="detail"/>
        <feDisplacementMap in="SourceGraphic" in2="detail" scale="18" xChannelSelector="R" yChannelSelector="G"/>
        <feGaussianBlur stdDeviation="1.9"/>
      </filter>
      <g id="meadow-cloud-art-${boundary}" filter="url(#cloud-soft-${boundary})" fill="url(#cloud-light-${boundary})">
        <g class="cloud-overhang">
          <ellipse cx="-58" cy="55" rx="56" ry="26"/>
          <ellipse cx="-63" cy="87" rx="57" ry="29"/>
          <ellipse cx="451" cy="55" rx="48" ry="25"/>
          <ellipse cx="470" cy="84" rx="55" ry="28"/>
        </g>
        <ellipse cx="9" cy="51" rx="50" ry="35"/>
        <ellipse cx="64" cy="49" rx="41" ry="25"/>
        <ellipse cx="112" cy="58" rx="47" ry="22"/>
        <ellipse cx="160" cy="48" rx="33" ry="26"/>
        <ellipse cx="207" cy="50" rx="48" ry="39"/>
        <ellipse cx="259" cy="53" rx="38" ry="24"/>
        <ellipse cx="313" cy="53" rx="42" ry="20"/>
        <ellipse cx="362" cy="47" rx="41" ry="32"/>
        <ellipse cx="405" cy="50" rx="31" ry="22"/>
        <ellipse cx="4" cy="84" rx="53" ry="28"/>
        <ellipse cx="47" cy="85" rx="31" ry="27"/>
        <ellipse cx="95" cy="82" rx="47" ry="38"/>
        <ellipse cx="143" cy="89" rx="36" ry="25"/>
        <ellipse cx="199" cy="89" rx="50" ry="23"/>
        <ellipse cx="245" cy="88" rx="37" ry="29"/>
        <ellipse cx="295" cy="86" rx="45" ry="36"/>
        <ellipse cx="344" cy="84" rx="38" ry="26"/>
        <ellipse cx="398" cy="80" rx="47" ry="32"/>
      </g>
    </defs>
    <use class="cloud-drift cloud-drift-lead" href="#meadow-cloud-art-${boundary}"/>
    <use class="cloud-drift cloud-drift-copy" href="#meadow-cloud-art-${boundary}"/>
  </svg></div>`;
}

function flyAcrossCloud(cloud, finish) {
  const rand = (min,max) => min + Math.random() * (max-min);
  const count = Math.random() < .25 ? 2 : 1;
  const start = rand(32,68);
  const climb = Math.random() < .8 ? 1 : -1;
  const startY = rand(46,83) * climb;
  const dx = rand(35,95) * (Math.random() < .5 ? -1 : 1);
  const dy = -rand(125,170) * climb;
  const duration = rand(11,14);
  const heading = Math.atan2(dx,-dy) * 180 / Math.PI;
  const flock = document.createElement('div');
  flock.className = 'seam-flock';
  flock.innerHTML = Array.from({length:count}, (_,i) => {
    const x = start - Math.sign(dx) * i * 5;
    const y = startY + climb * i * 9;
    return `
    <svg class="seam-bird" viewBox="-10 -5 20 10" focusable="false" fill="currentColor"
      style="--bird-x:${x}%;--start-y:${y}px;--end-x:${dx}px;--end-y:${y+dy}px;--heading:${heading}deg;
        --flight-time:${(duration+i*.24).toFixed(2)}s;--flight-delay:${i*130}ms;--wing-delay:${i*-110}ms;
        --start-scale:${climb > 0 ? 1 : .55};--end-scale:${climb > 0 ? .45 : .95}">
      <path d="M-8 0Q-4-4 0 1V3Q-3-1-8 0Z"/>
      <path d="M0 1Q4-4 8 0Q3-1 0 3Z"/>
    </svg>`;
  }).join('');
  flock.lastElementChild.addEventListener('animationend',event=>{
    if (event.animationName === 'seam-flight') finish(flock);
  });
  cloud.append(flock);
  return flock;
}

function renderMap() {
  stopMotion();
  const current = state.next;
  // Browser history must not restore a stale scroll offset over the new level.
  history.scrollRestoration = 'manual';
  const last = state.cap/10-1;
  screen.innerHTML = '<div class="maphead"><h1>'+launch.names[game]+'</h1>'+
    '<label class="worldselect"><span>Sanctuary</span><select id="map-world">'+
    sanctuaries.map(([name],i)=>'<option value="'+launch.worlds[i]+'" '+
      (launch.worlds[i]===worldId?'selected ':'')+(state.limits[i]?'':'disabled')+'>'+name+
      (state.limits[i]?'':' · Locked')+'</option>').join('')+'</select></label></div>'+
    '<div class="journey-scroll" data-world="'+worldId+'" tabindex="0" role="region" aria-label="Scroll up for later levels, down for earlier levels">'+
    Array.from({length:last+1},(_,i)=>'<div class="journey-slot '+(sceneAt(last-i).aspect>0.8?'compact':'')+'" data-segment="'+(last-i)+
      '" style="aspect-ratio:'+sceneAt(last-i).aspect+'"></div>').join('')+'</div>'+
    '<div class="magic-map-pages"><button id="previous" aria-label="Earlier levels">↓</button>'+
    '<span aria-live="polite"></span><button id="next-landscape" aria-label="Later levels">↑</button></div>'+
    (current ? '<button id="map-play" class="buybtn mapplay">Play level '+current+'</button>' :
      state.cap===100 ? '<button id="cap-upgrade" class="buybtn mapplay">Free journey complete · Upgrade</button>' :
      '<p class="note">Sanctuary complete · Select any level to replay</p>')+
    (launch.cloud && state.limits[0] === 500 && !state.limits.slice(1).some(Boolean)
      ? '<button id="complimentary-sanctuary" type="button" class="buybtn mapplay">Choose your free sanctuary</button>' : '')+
    '<p class="note mapnote">'+state.rewards.completed.length+' / '+state.cap+' levels complete</p>'+
    (!launch.dev && worldId==='life' && game==='memory' && launch.storage.getItem('memory-garden-v1')
      ? '<p class="note mapnote"><a href="./index.html">Continue original Memory Gardens save</a></p>' : '');
  const rail = screen.querySelector('.journey-scroll');
  // Keep the shortest landscapes tall enough to reach both end segments.
  const fitRail = () => {
    rail.style.maxHeight = Math.floor(rail.clientWidth / Math.max(...Array.from({length:10},(_,i)=>sceneAt(i).aspect)))+'px';
  };
  fitRail();
  const slots = [...rail.children].reverse();
  const previous = screen.querySelector('#previous'), later = screen.querySelector('#next-landscape');
  let stopScene = () => {}, frame, active = -1;
  const clouds = new Map();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const visibleClouds = new Set();
  let flock;
  function clearFlock() {
    flock?.remove();
    flock = undefined;
  }
  function refreshFlock() {
    if (document.hidden || reducedMotion.matches || !MysticInterface.motion()) {
      clearFlock();
      return;
    }
    if (visibleClouds.has(flock?.parentNode)) return;
    clearFlock();
    const [cloud] = visibleClouds;
    if (!cloud) return;
    flock = flyAcrossCloud(cloud, finished => {
      if (flock !== finished) return;
      clearFlock();
      refreshFlock();
    });
  }
  // With the viewport as root, the rail clips the observed cloud along with the page.
  const cloudObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const cloud = entry.target.parentElement;
      if (cloud?.parentElement !== rail) continue;
      if (entry.intersectionRatio > 0) visibleClouds.add(cloud);
      else visibleClouds.delete(cloud);
    }
    refreshFlock();
  }, {threshold:[0,.01]});
  const motionObserver = new MutationObserver(refreshFlock);
  motionObserver.observe(document.body, {attributes:true, attributeFilter:['class']});
  document.addEventListener('visibilitychange',refreshFlock);
  reducedMotion.addEventListener('change',refreshFlock);
  function mountClouds(n) {
    for (const [i, cloud] of clouds) {
      if (i === n || i === n - 1) continue;
      if (flock?.parentNode === cloud) clearFlock();
      cloudObserver.unobserve(cloud.firstElementChild);
      visibleClouds.delete(cloud);
      cloud.remove();
      clouds.delete(i);
    }
    for (const i of [n - 1,n]) {
      if (i < 0 || i >= last || clouds.has(i)) continue;
      slots[i].insertAdjacentHTML('beforebegin', cloudDivider((i + 1) * 10));
      const cloud = slots[i].previousElementSibling;
      clouds.set(i, cloud);
      cloudObserver.observe(cloud.firstElementChild);
    }
  }
  function activate(n) {
    if (active===n) return;
    stopScene();
    active = segment = n;
    slots.forEach((slot,i)=>{
      if (Math.abs(i-n)>1) {
        if (slot.firstChild) slot.replaceChildren();
      } else if (!slot.firstChild) slot.innerHTML = journeyScene(current,i);
      slot.classList.toggle('nearby',i!==n);
    });
    const scene = slots[n].firstElementChild;
    const wildlife = worldId==='moon' ? 'firefly' : 'butterfly';
    const index = n % 10;
    const zones = worldId === 'life' ? journeyWater[index] : MysticMapWater[worldId]?.[index] || [];
    const corridors = worldId === 'life' ? journeyWildlife[index] :
      [[wildlife,8,36,23,42],['firefly',74,63,90,71]];
    const stopWildlife = startTreeWater(scene,zones,corridors);
    const stopSurf = worldId==='tropical' ? MysticSurf.mountMap(scene,n%10) : () => {};
    stopScene = () => { stopWildlife(); stopSurf(); };
    previous.disabled = !n;
    later.disabled = n===last;
    screen.querySelector('.magic-map-pages span').textContent =
      sceneAt(n).title+' · '+(n*10+1)+'–'+(n*10+10);
    mountClouds(n);
  }
  function position(n, level) {
    activate(n);
    const slot = slots[n];
    const node = level && slot.querySelector('[data-map-level="'+level+'"]');
    const center = node ? node.offsetTop : slot.offsetHeight/2;
    const inset = Math.min(Math.max(0,slot.offsetHeight-rail.clientHeight),Math.max(0,center-rail.clientHeight/2));
    rail.scrollTop = slot.offsetTop+inset;
  }
  rail.onscroll = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(()=>{
      const mid = rail.scrollTop + rail.clientHeight/2;
      const n = slots.findIndex(slot=>slot.offsetTop<=mid && slot.offsetTop+slot.offsetHeight>mid);
      if (n>=0 && n!==active) activate(n);
    });
  };
  rail.onclick = e => {
    const node = e.target.closest('[data-map-level]');
    if (node && !node.disabled) setup(Number(node.dataset.mapLevel));
  };
  rail.onkeydown = e => {
    if (e.key==='PageUp' || e.key==='PageDown') {
      e.preventDefault();
      position(Math.min(last,Math.max(0,segment+(e.key==='PageUp'?1:-1))));
    }
  };
  previous.onclick = () => position(segment-1);
  later.onclick = () => position(segment+1);
  screen.querySelector('#map-world').onchange = e=>goToWorld(e.target.value);
  screen.querySelector('#cap-upgrade')?.addEventListener('click',showUpgrade);
  screen.querySelector('#complimentary-sanctuary')?.addEventListener('click',openSanctuaries);
  screen.querySelector('#map-play')?.addEventListener('click',()=>setup(current));
  position(segment,current || state.cap);
  // Developer links can center a boundary by the lower landscape's final level.
  const testSeam = Number(query.get('seam'));
  const boundary = testSeam === 1 ? 10 : testSeam;
  if (launch.dev && boundary >= 10 && boundary < state.cap && boundary % 10 === 0) {
    const index = boundary / 10 - 1;
    activate(index + 1);
    rail.scrollTop = clouds.get(index).offsetTop - rail.clientHeight / 2;
  }
  let width = rail.clientWidth;
  const resize = () => {
    if (rail.clientWidth === width) return;
    width = rail.clientWidth;
    fitRail();
    position(segment,journeyPage(current || state.cap,state.cap)===segment ? current : null);
  };
  window.addEventListener('resize',resize);
  stopMotion = () => {
    window.removeEventListener('resize',resize);
    cancelAnimationFrame(frame);
    rail.onscroll=null;
    cloudObserver.disconnect();
    visibleClouds.clear();
    clearFlock();
    for (const cloud of clouds.values()) cloud.remove();
    motionObserver.disconnect();
    document.removeEventListener('visibilitychange',refreshFlock);
    reducedMotion.removeEventListener('change',refreshFlock);
    stopScene();
  };
}
async function openGame(selected, from = 0) {
  if (!await loadGame(selected)) return;
  selectScreen('garden');
  if (!state.cap) { await openSanctuaries(); return; }
  segment = journeyPage(state.next ?? state.cap,state.cap);
  lifeRevealLevel = from && state.next === from + 1 && state.rewards.completed.includes(from) ? state.next : 0;
  history.replaceState(null, '', launch.candidateUrl('index',{game}));
  renderMap();
}

function setup(level, selectedMode = launch.preference(game)) {
  if (!launch.canPlay(state, level)) return;
  const saved = launch.loadRound(game, level) || launch.legacyMemory(game, level, state);
  const timedUnavailable = launch.guest || (launch.cloud && !launch.cloud.timedAvailable);
  const title = 'Level ' + level;
  const resume = saved ? '<button id="resume-level" type="button" class="buybtn setupstart" data-saved-mode="' + saved.mode + '">' +
    (saved.won ? 'Finish saving result' : 'Resume · ' + launch.games[game][saved.mode]) + '</button>' : '';
  showDialog(title, art.sets[worldId].name+' · '+launch.names[game], resume + (saved?.won ? '' :
    '<h3 class="setupheading">' + (game === 'memory' ? 'Choose your mode' : 'Choose your difficulty') +
    '</h3><div class="setupoptions">' + Object.entries(modeOptions[game]).map(([mode, detail]) =>
    '<button type="button" data-map-option="' + mode + '"' +
    (timedUnavailable && mode === 'timed' ? ' disabled' : '') + '><strong>' + launch.games[game][mode] +
    '</strong><small>' + (timedUnavailable && mode === 'timed' ? 'Timed rewards are unavailable in staging.' : launch.cloud && mode === 'timed' ? 'Online play. Pause and Save & exit require confirmation.' : detail) + '</small></button>').join('') + '</div><p class="levelreward" id="levelreward"></p>' +
    '<button type="button" class="buybtn setupstart" id="play-level">' + (saved ? 'Start a new round' : 'Play') +
    '</button><button type="button" class="howto" id="level-help">How to play</button>'));
  panel.querySelector('#resume-level')?.addEventListener('click', () => location.assign(launch.roundUrl(game, level, saved.mode, 'resume')));
  if (saved?.won) return;
  const options = [...panel.querySelectorAll('[data-map-option]')];
  if (timedUnavailable && selectedMode === 'timed') selectedMode = 'classic';
  function updateOption(mode) {
    selectedMode = mode;
    for (const button of options) button.setAttribute('aria-pressed', button.dataset.mapOption === mode);
    const coins = game === 'memory' ? 1 : {easy:1, medium:2, hard:3}[mode];
    panel.querySelector('#levelreward').textContent = state.rewards.completed.includes(level)
      ? 'Replay · no additional completion coins'
      : '✦ Earn ' + coins + ' Mystic Coin' + (coins === 1 ? '' : 's') + ' on first completion';
  }
  for (const button of options) button.onclick = () => updateOption(button.dataset.mapOption);
  updateOption(selectedMode);
  panel.querySelector('#play-level').onclick = () => {
    if (saved && !confirm('Replace the saved round for this level?')) return;
    launch.remember(game, selectedMode);
    location.assign(launch.roundUrl(game, level, selectedMode, 'play'));
  };
  panel.querySelector('#level-help').onclick = () => {
    showDialog('How to play', game === 'memory'
      ? 'Turn over two tiles at a time to find matching pairs. Classic Pairs includes peeks. Memory Challenge starts with a memorisation period, and Against the Clock has a timer.'
      : 'Move treasures into empty spaces and match three identical treasures on a shelf before running out of moves. Easy, Medium, and Hard start with 0, 1, and 2 peeks.',
      '<button type="button" id="back-to-setup">Back to level setup</button>');
    panel.querySelector('#back-to-setup').onclick = () => setup(level, selectedMode);
  };
}
async function openSanctuaries() {
  selectScreen('garden');
  if (!state && !await loadGame(game)) return;
  const cost = state.limits.slice(1).some(Boolean) ? 10 : 0;
  screen.innerHTML = pageHeading('garden','Sanctuaries') + sanctuaries.map(([name,id],i)=>{
    const limit=state.limits[i];
    const label=limit?'Play':state.limits[0]===100?'Upgrade to unlock · £2.99':cost?'Unlock · £0.99 or 10 crystals':'Unlock for free';
    return '<div class="rowitem sanctuary-row"><div class="sanctuary-thumb'+(limit?'':' locked')+'">'+
      '<img loading="lazy" src="'+sanctuaryThumbnail(id, limit)+'" alt="">'+(limit?'':'<span class="sanctuary-lock">🔒</span>')+
      '</div><div class="sanctuary-details"><h2>'+name+'</h2>'+
      (limit?'<small>'+(limit===100?'Free · ':'')+limit+' levels</small>':'')+
      '<button data-world="'+i+'" class="'+(limit?'previewbtn':'sanctuary-upgrade')+'" '+
      ''+'>'+label+'</button></div></div>';
  }).join('');
  for (const row of screen.querySelectorAll('.sanctuary-row')) {
    const button = row.querySelector('[data-world]');
    const i = Number(button.dataset.world);
    if (!state.limits[i]) {
      row.style.cursor = 'pointer';
      row.addEventListener('click', event => { if (!event.target.closest('button')) button.click(); });
    }
  }
  for (const button of screen.querySelectorAll('[data-world]')) button.onclick=async()=>{
    const i=Number(button.dataset.world), id=launch.worlds[i];
    if (state.limits[i]) return goToWorld(id);
    if (state.limits[0]===100) return showUpgrade();
    if (cost) {
      showDialog('Unlock '+sanctuaries[i][0], 'Choose how to unlock all 500 levels. You have '+state.crystals+' rare crystals.', '<button type="button" class="buybtn" id="sanctuary-cash">Unlock · £0.99</button><button type="button" class="previewbtn" id="sanctuary-crystals" '+(state.crystals<10?'disabled':'')+'>Unlock · 10 crystals</button><p class="note">One-off payment · No ads · No subscription</p>');
      panel.querySelector('#sanctuary-cash').onclick = event => {
        if (launch.cloud) {
          event.currentTarget.disabled = true;
          void checkoutSelection({type:'sanctuaries', game, worlds:[id]});
        } else showDialog('Unlock '+sanctuaries[i][0]+' · £0.99','Permanent access to all 500 levels in this sanctuary.','<p class="note">Payments are not enabled in this preview.</p>');
      };
      panel.querySelector('#sanctuary-crystals').onclick = async () => {
        if (await MysticPurchase.confirmChoice(id,true,game)) {
          dialog.close();
          await spend();
        }
      };
      return;
    }
    if (!await MysticPurchase.confirmChoice(id,false,game)) return;
    await spend();
    async function spend() {
    button.disabled=true;
    try {
      if (launch.cloud) {
        await launch.cloud.checkpoint();
        if (cost && launch.cloud.syncPending) throw Error('Sync your saved progress before spending crystals.');
        await MysticInterface.commerce('/claim',{game, world:id, method:cost ? 'crystals' : 'complimentary'});
        goToWorld(id);
        return;
      }
      state=await launch.unlock(game,id,cost);

      renderWallet();
      await openSanctuaries();
      showDialog('Sanctuary unlocked',sanctuaries[i][0]+' is ready to play.');
    } catch(error) {button.disabled=false;showDialog('Unable to unlock',error.message);}
    }
  };
}
function pageHeading(action, label) {
  const icon = navbar.querySelector('[data-action="' + action + '"] svg');
  return '<h1 class="page-heading">' + (icon ? icon.outerHTML : '') + '<span>' + label + '</span></h1>';
}
function gallerySelector() {
  return '<label class="worldselect gallery-select"><span>Game</span><select id="gallery-game">' +
    Object.entries(launch.names).map(([id,name]) => '<option value="' + id + '"' + (id === game ? ' selected' : '') + '>' + name + '</option>').join('') + '</select></label>';
}
async function gallery(selected = game, sanctuary = null) {
  selectScreen('cards');
  if (!await loadGame(selected)) return;
  const earned = state.collections[sanctuary] || [];
  const header = pageHeading('cards','Mystic Gallery') + gallerySelector();
  if (sanctuary === null) {
    screen.innerHTML = header + '<div class="gallery-sanctuaries">' + sanctuaries.map(([name,id],i) =>
      '<button class="gallery-sanctuary" data-gallery-world="'+i+'"><div class="gallery-thumb'+(state.limits[i]?'':' locked')+
      '"><img loading="lazy" alt="" src="'+sanctuaryThumbnail(id, state.limits[i])+'">'+(state.limits[i]?'':'<span class="sanctuary-lock" aria-label="Locked">🔒</span>')+
      '</div><strong>'+name+'</strong><small>'+state.collections[i].length+' / 6 cards</small><span class="gallery-crystals"><img src="./assets/reward-crystals/'+launch.worlds[i]+'.png" alt="Rare crystal">'+state.crystalCollections[i]+' collected</span></button>').join('')+'</div>';
    for (const button of screen.querySelectorAll('[data-gallery-world]')) button.onclick = () => gallery(game, Number(button.dataset.galleryWorld));
  } else {
    const cards = launch.milestones.map(level => earned.includes(level) ?
      art.card(game,launch.worlds[sanctuary],level,state.collectionOrders[sanctuary]) : null);
    const thumbnail = (card,i) => card ? '<button class="gallery-reward" data-reward-index="'+i+'">'+
      '<img loading="lazy" src="'+card.src+'" alt="'+card.name+'"><span>'+card.name+'</span></button>' :
      '<div class="gallery-mystery" aria-label="Undiscovered card"><span aria-hidden="true">✧</span><small>Mystery card</small></div>';
    const tiles = cards.map(thumbnail);
    screen.innerHTML = header + '<button class="gallery-back" id="gallery-back">‹ All sanctuaries</button>'+
      '<h2 class="gallery-world-title">'+sanctuaries[sanctuary][0]+'</h2><p class="note gallery-count">'+
      earned.length+' / 6 cards collected</p><div class="gallery-card-grid">'+tiles.join('')+'</div>';
    screen.querySelector('#gallery-back').onclick = () => gallery(game);
    for (const button of screen.querySelectorAll('[data-reward-index]')) button.onclick = () => {
      const card = cards[Number(button.dataset.rewardIndex)];
      showDialog(card.name, '', '<div class="gallery-full-card"><img src="'+card.src+'" alt="'+card.name+'"></div>');
      dialog.classList.add('gallery-viewer');
      const art = panel.querySelector('.gallery-full-card');
      const image = art.querySelector('img');
      const mount = () => {
        if (!dialog.open || !art.isConnected || !image.naturalWidth) return;
        art.style.aspectRatio = image.naturalWidth + "/" + image.naturalHeight;
        if (card.effect >= 0) {
          const title = document.createElement('span');
          title.className = 'original-title';
          title.style.top = card.titleTop;
          title.textContent = card.name;
          art.append(title);
        }
        MysticRewardEffects.mount(art, card.effect);
        MysticWater.mountCard(art, card);
        art.classList.add('is-animated');
      };
      if (image.complete) mount();
      else image.addEventListener('load', mount, {once:true});
    };
  }
  screen.querySelector('#gallery-game').onchange = e => gallery(e.target.value);
}
dialog.addEventListener('close', () => {
  if (dialog.open || !dialog.classList.contains('gallery-viewer')) return;
  dialog.classList.remove('gallery-viewer');
  panel.replaceChildren();
});
async function addShopExchange() {
  const selected = game;
  const target = screen.querySelector('#shop-exchange-area');
  if (!target) return;
  let latest;
  try { latest = await launch.snapshot(selected); } catch { return; }
  if (!target.isConnected || selected !== game) return;
  state = latest;
  renderWallet();
  target.innerHTML = '<div class="exchange-head"><i class="gem" aria-hidden="true"></i><div><h2>Rare crystal exchange</h2><small>' + launch.names[selected] + ' · 200 coins per crystal</small></div></div><button class="exchange-action" id="exchange"' + (state.wallet.coins < 200 ? ' disabled' : '') + '>Exchange 200 coins</button><p class="note" role="status" id="exchange-status"></p>';
  target.querySelector('#exchange').onclick = async event => {
    const button = event.currentTarget;
    if (!confirm('Exchange 200 Mystic Coins for one rare crystal?')) return;
    button.disabled = true;
    try {
      await launch.buyCrystal(selected);

      if (!target.isConnected || selected !== game) return;
      await addShopExchange();
      const status = screen.querySelector('#exchange-status');
      if (status) status.textContent = 'Rare crystal added.';
    } catch (error) {
      if (!target.isConnected) return;
      target.querySelector('#exchange-status').textContent = error.message;
      button.disabled = false;
    }
  };
}
function shop() {
  selectScreen('shop');
  screen.innerHTML = pageHeading("shop","Mystic Shop") + "<p class=\"shopintro\">Discover your next little world of wonder.</p><article class=\"bundle\"><div class=\"bundlehead\"><span class=\"bundleicon\">\u2727</span><div><h2>Mystic Bundles</h2><small>Save when you buy multiple games.</small></div></div><button class=\"buybtn\" data-action=\"bundle-select\" disabled>Choose your games</button></article><div class=\"shoplist\"><article class=\"shopcard\"><img class=\"shopcover\" data-cover=\"memory\" src=\""+ covers.memory +"\" alt=\"Memory Gardens artwork\"><div class=\"shopdetails\"><h2>Memory Gardens</h2><p>Find matching pairs and bring your sanctuary to life.</p><small>First 100 levels free</small><div class=\"shopactions\"><button data-action=\"shoppreview-memory\" class=\"previewbtn\">Start Free Play</button><button data-action=\"shopbuy-memory\" class=\"buybtn\" disabled>Unlock \u00b7 \u00a32.99</button></div></div></article><article class=\"shopcard\"><img class=\"shopcover\" data-cover=\"treasures\" src=\""+ covers.treasures +"\" alt=\"Mystic Treasures artwork\"><div class=\"shopdetails\"><h2>Mystic Treasures</h2><p>Match magical treasures in threes and uncover hidden layers.</p><small>First 100 levels free</small><div class=\"shopactions\"><button data-action=\"shoppreview-treasures\" class=\"previewbtn\">Start Free Play</button><button data-action=\"shopbuy-treasures\" class=\"buybtn\" disabled>Unlock \u00b7 \u00a32.99</button></div></div></article></div><p class=\"shopfoot\">Purchases unavailable in this candidate \u00b7 One-off payment \u00b7 No subscription</p>";
  screen.insertAdjacentHTML('beforeend','<section class="bundle shop-exchange" id="shop-exchange-area"></section>');
  animateTreasureCover(screen.querySelector('.shopcard:has([data-action="shoppreview-treasures"]) img'));
  if (launch.cloud) {
    const button = screen.querySelector('[data-action="bundle-select"]');
    button.disabled = false;
    button.textContent = 'View test checkout and ownership';
    button.onclick = showUpgrade;
    for (const id of Object.keys(launch.names)) {
      const upgrade = screen.querySelector('[data-action="shopbuy-' + id + '"]');
      upgrade.disabled = false;
      upgrade.textContent = document.body.dataset.releaseMode === 'production' ? 'View upgrade' : 'View test upgrade';
      upgrade.onclick = () => showCommerce(id);
    }
    screen.querySelector('.shopfoot').textContent = 'Sandbox checkout · One-off payment · No subscription';
  }
  if (launch.guest) {
    for (const id of Object.keys(launch.names)) {
      const upgrade = screen.querySelector('[data-action="shopbuy-' + id + '"]');
      upgrade.disabled = false;
      upgrade.onclick = () => showUpgrade(id);
    }
    screen.querySelector('.shopfoot').textContent = 'Upgrades require a confirmed account · One-off payment · No ads · No subscription';
  }
  MysticPurchase.upgradeMessage(screen.querySelector('.shopfoot'));
  addShopExchange();
  for (const id of Object.keys(launch.names)) {
    screen.querySelector('[data-action="shoppreview-' + id + '"]').onclick = () => openGame(id);
  }
}
async function exploreGames(current) {
  selectScreen('shop');
  const ticket = request;
  screen.innerHTML = pageHeading('shop','Explore our games') + '<p class="shopintro">Discover your next adventure.</p>';
  const ids = Object.keys(launch.names).filter(id => id !== current);
  try {
    const snapshots = launch.cloud ? [] : await Promise.all(ids.map(id => launch.snapshot(id,'life')));
    const available = launch.cloud
      ? MysticInterface.unownedGames(ids, (await MysticInterface.commerce()).ownership)
      : ids.filter((_,i) => snapshots[i].limits[0] === 100);
    if (ticket !== request) return;
    const list = document.createElement('div');
    list.className = 'shoplist';
    for (const id of available) {
      const card = document.createElement('article');
      card.className = 'shopcard';
      card.innerHTML = '<img class="shopcover" data-cover="'+id+'" src="'+covers[id]+'" alt=""><div class="shopdetails"><h2>'+launch.names[id]+'</h2><p>'+(id==='memory'?'Find matching pairs and bring your sanctuary to life.':'Match magical treasures in threes and uncover hidden layers.')+'</p><small>First 100 levels free</small><div class="shopactions"><button type="button" class="previewbtn">Start Free Play</button><button type="button" class="buybtn">Upgrade · £2.99</button></div></div>';
      MysticPurchase.upgradeMessage(card.querySelector('.shopdetails'));
      const buttons = card.querySelectorAll('button');
      buttons[0].onclick = () => {
        if (launch.cloud) location.assign('../platform-preview/account.html?game=' + id + '#register');
        else openGame(id);
      };
      buttons[1].onclick = () => launch.cloud ? buyGame(id) : showUpgrade(id);
      list.append(card);
    }
    screen.append(list);
    if (!available.length) screen.insertAdjacentHTML('beforeend','<p class="note">You already own all our other available games.</p>');
    else screen.insertAdjacentHTML('beforeend','<p class="shopfoot">One-off payment · No ads · No subscription</p>');
    animateTreasureCover(list.querySelector('[data-cover="treasures"]'));
  } catch (error) {
    if (ticket === request) screen.insertAdjacentHTML('beforeend','<p class="note">Games could not be loaded. Please try again.</p>');
  }
  if (ticket !== request) return;
  const back = document.createElement('button');
  back.type = 'button'; back.className = 'previewbtn'; back.textContent = 'Back to game';
  back.onclick = () => openGame(current);
  screen.append(back);
}
navbar.querySelector('[data-action=home]').onclick = home;
navbar.querySelector('[data-action=garden]').onclick = openSanctuaries;
navbar.querySelector('[data-action=cards]').onclick = () => gallery();
navbar.querySelector('[data-action=shop]').onclick = shop;
const playerButton = document.querySelector('#menuheader [data-action=profile]');
if (launch.cloud) bindPlayerAvatar(playerButton);
else playerButton.onclick = () => {
  if (launch.guest) {
    showDialog('Guest session', '', '<div data-guest-profile></div>');
    MysticGuestPolicy.profile(panel.querySelector('[data-guest-profile]'), game);
    return;
  }
  showDialog('Profile', 'Progress and balances are saved on this browser. Profiles and account sync are unavailable in this candidate.');
};
document.querySelector('[data-action=settings]').onclick = () => {
  showDialog('Settings');
  MysticInterface.bindSettings(panel, Object.keys(launch.names));
};
const query = new URLSearchParams(location.search);
const selected = query.get('game');
if (Object.hasOwn(launch.games, selected)) {
  const view = query.get('view');
  if (['home','garden','cards','shop','explore'].includes(view)) {
    loadGame(selected).then(ok => { if (!ok) return; if (view === 'home') home(); else if (view === 'garden') openSanctuaries(); else if (view === 'cards') gallery(selected); else if (view === 'explore') exploreGames(selected); else shop(); });
  } else openGame(selected, Number(query.get('from')));
}
else {
  home();
  renderWallet();
  loadGame(game);
}
