/* Backdrops use the approved in-round paintings, including the widescreen Tree
   of Life version. Illustrated panels below use their own artwork coordinates. */
window.MysticRoundWater = (() => {
  const backdrops = {
    life: [
      ['fall','54,33 59,34 62,34 63,36 62,38 59,39 54,38'],
      ['fall','60,39 65,39 67,39 65,41 60,41 58,40'],
      ['fall','53,42 58,42 64,41 64,42 61,44 60,45 54,45 52,44'],
      ['pool','54,45 62,44 67,45 66,47 61,48 57,48 54,47'],
      ['fall','94,45 98,44 100,44 100,46 98,47 93,47'],
      ['fall','88,48 93,48 97,47 98,49 94,50 88,50'],
      ['pool','85,51 87,50 94,50 99,50 100,52 96,53 91,53 85,53'],
      ['pool','60,60 66,61 75,61 79,60 83,61 87,60 88,61 87,63 83,64 73,63 67,63 62,62'],
      ['pool','66,33 72,34 77,33 84,32 92,33 98,33 96,34 92,35 82,35 76,36 69,35']
    ],
    'life-wide': [
      ['fall','28,39 32,40 33,45 32,49 29,49'],
      ['fall','25,53 31,53 34,55 32,58 27,57'],
      ['fall','60,49 63,49 65,52 62,54 59,53'],
      ['fall','59,55 65,54 66,57 63,61 60,60'],
      ['pool','35,60 44,60 52,61 57,60 62,62 60,65 53,66 47,68 41,67 37,64'],
      ['fall','47,70 60,70 59,76 58,88 61,95 53,96 46,94 48,89 47,79'],
      ['fall','70,74 74,73 73,79 71,88 69,88'],
      ['pool','1,37 12,36 26,35 26,38 19,41 17,47 11,49 7,56 1,59'],
      ['pool','1,63 11,67 15,71 16,77 25,81 25,84 18,87 27,88 31,85 40,90 45,97 2,98'],
      ['pool','65,96 80,92 85,91 88,87 83,83 86,80 90,77 87,73 91,71 95,73 98,69 99,98'],
      ['pool','82,37 91,36 99,37 99,65 93,62 89,60 90,55 86,54 87,49 83,46']
    ],
    moon: [
      ['fall','67,28 85,27 84,33 80,38 79,41 71,43 62,41 65,37'],
      ['fall','49,40 53,41 54,43 50,43 48,42'],
      ['pool','48,43 60,43 70,42 78,43 83,44 80,46 75,47 63,46 54,46']
    ],
    tropical: [
      ['fall','48,23 62,22 73,22 72,27 70,33 69,39 65,41 50,42 44,41 46,36 47,30'],
      ['fall','5,29 10,30 13,33 16,38 17,41 11,42 9,38 8,35'],
      ['fall','20,23 25,25 28,25 30,30 32,34 27,34 25,31 23,29'],
      ['pool','11,42 22,42 27,43 40,42 44,41 50,42 65,42 72,41 71,43 65,45 65,47 70,49 66,50 64,51 70,52 78,51 80,52 80,54 73,55 57,56 44,56 28,56 23,54 21,51 27,51 30,49 26,48 23,49 19,49 17,50 13,49']
    ],
    forest: [
      ['fall','35,24 44,23 45,25 44,27 41,29 34,29 34,27'],
      ['pool','32,30 41,29 46,30 46,31 44,32 39,32 34,32'],
      ['pool','36,33 43,33 46,32 49,33 54,33 56,34 56,36 52,37 45,36 39,36 39,35'],
      ['fall','49,38 56,37 57,39 55,40 49,40 47,39'],
      ['pool','29,41 34,40 40,41 45,41 49,40 54,40 59,40 60,42 57,43 51,43 45,43 41,44 35,44 31,43']
    ],
    'treasures-moon': [
      ['fall','78,12.5 81,13 81,18 78,19 77,17'],
      ['fall','54,27.5 60,27 60,28.5 54,29'],
      ['fall','52,30 60,29.5 58,34 56,38 54,40 52,41 48,40 45,39 49,35'],
      ['pool','38,41 48,41 52,41 57,42 58,43.5 53,44.5 42,44 39,43'],
      ['fall','48,44 57,44 56,47 53,48 47,47'],
      ['pool','42,48 56,48 61,47 60,50 58,52 55,56 50,56 48,54 45,51'],
      ['fall','49,56.9 56,56.6 55,63 55,66 56,71 57,73 50,74 46,71 48,67'],
      ['pool','41,74 48,73 56,74 61,75 69,75 73,77 81,79 92,79 96,82 96,87 90,88 79,90 72,94 67,97 45,98 32,95 27,93 20,90 17,87 16,84 21,81 29,81 33,78']
    ],
    'treasures-forest': [
      ['fall','87,14 93,13 96,14 95,16 91,17 89,17'],
      ['fall','81,15 86,16 91,17 93,18 93,23 92,24 86,24 87,21 84,19'],
      ['pool','84,24 91,24 95,24 97,25 96,26 92,26 88,26'],
      ['fall','94,27 99,27 99,32 97,33 96,31'],
      ['pool','16,85 27,84 33,82 44,83 50,82 55,83 65,83 72,84 85,84 92,82 94,84 94,88 87,91 79,93 72,96 62,98 34,98 26,95 20,92 13,91 9,88']
    ]
  };
  const reveals = {
    life: [
      {step:0, depth:1, matte:'life-base', regions:[
        ['pool','1,40 10,34 20,36 24,36 21,39 17,41 17,44 13,48 9,54 14,60 11,64 12,67 9,69 12,72 8,76 3,74 1,78'],
        ['pool','1,81 9,79 17,76 20,80 24,82 22,85 22,87 32,88 36,87 41,91 46,97 1,99'],
        ['pool','53,97 57,93 65,94 71,96 77,92 82,89 76,87 76,84 82,81 86,82 88,85 93,85 96,83 99,84 99,99'],
        ['pool','61,37 74,34 81,35 90,33 99,35 99,83 94,82 87,77 84,75 85,73 90,74 93,71 88,69 88,64 88,59 85,52 86,48 81,44 75,42 69,43 64,40'],
        ['pool','40,67 47,65 51,64 56,62 64,62 66,64 62,66 58,67 56,69 48,70 45,70'],
        ['pool','26,58 29,55 32,55 32,58 31,60 27,60'],
        ['pool','27,46 31,45 35,46 32,48 28,48'],
        ['pool','59,56 62,54 67,54 66,56 63,58']
      ]},
      {step:2, depth:11, alpha:'.layer-water', regions:[
        ['fall','28,37 32,38 34,43 34,48 30,49 29,43'],
        ['fall','29,50 34,49 34,52 32,55 27,55'],
        ['fall','31,55 35,55 35,61 32,61'],
        ['fall','35,60 39,60 40,65 36,64'],
        ['pool','37,66 45,65 53,63 60,63 68,60 71,61 73,64 66,67 63,69 53,70 44,70'],
        ['fall','61,70 64,70 64,78 65,89 66,94 60,95 58,88 57,76'],
        ['fall','45,70 50,70 55,70 57,75 57,86 56,95 49,96 41,95 48,90 48,80'],
        ['fall','62,47 65,47 66,52 66,56 63,56'],
        ['fall','62,55 65,55 65,60 61,62 60,60']
      ]}
    ],
    moon: [
      {step:1, depth:4, regions:[
        ['fall','46,40 52,40 54,41 53,43 47,44 44,43'],
        ['pool','42,44 48,43 54,43 58,44 57,46 52,47 44,47 40,46'],
        ['fall','44,48 58,48 57,51 54,54 45,54 43,52'],
        ['pool','38,55 44,53 57,53 63,54 66,56 64,59 61,61 48,62 37,59 37,57']
      ]},
      {step:2, depth:4, alpha:'.moon-falls', regions:[
        ['pool','43,40 49,39 52,40 52,43 57,44 59,45 53,47 44,46'],
        ['fall','44,45 51,46 58,45 59,57 58,68 60,84 62,92 44,93 42,90 44,80 44,68 43,54'],
        ['pool','40,91 45,89 55,91 60,89 64,91 67,94 60,96 46,96 39,95']
      ]}
    ],
    tropical: [
      {step:0, depth:2, matte:'tropical-base', regions:[
        ['pool','1,64 8,58 10,56 12,57 10,62 6,69 11,74 15,72 19,68 24,67 29,63 30,68 25,72 22,76 24,81 27,85 35,87 44,91 54,94 53,99 1,99 1,94 6,94 15,95 18,93 15,89 12,87 8,82 5,82 1,83'],
        ['pool','57,95 63,90 66,85 73,81 75,77 76,73 75,71 70,70 67,70 68,65 68,58 68,52 67,46 69,45 69,61 72,65 74,69 80,73 84,77 90,78 94,77 99,75 99,85 95,86 91,86 88,90 87,94 97,94 99,93 99,99 55,99'],
        ['pool','91,57 98,56 99,58 99,73 95,74 92,72 92,68']
      ]},
      {step:2, depth:4, alpha:'.tropical-pools', regions:[
        ['pool','35,12 44,10 48,7 55,9 57,14 63,15 59,19 61,22 54,24 49,21 43,21 36,23 34,18'],
        ['pool','36,41 39,38 47,36 50,32 50,29 56,27 64,29 62,35 57,37 58,42 55,45 47,46 42,43'],
        ['pool','18,73 25,71 27,64 37,67 45,68 56,68 65,66 70,70 80,72 82,75 75,78 73,82 67,87 56,92 46,94 34,91 27,87 22,81 18,77']
      ]},
      {step:3, depth:6, alpha:'.tropical-upper', regions:[
        ['fall','45,24 52,24 54,27 52,31 50,39 53,46 47,49 42,47 42,42 44,35']
      ]},
      {step:4, depth:6, alpha:'.tropical-lower', regions:[
        ['fall','12,38 16,40 19,47 20,58 24,76 21,79 16,78 14,68 14,57',-16],
        ['fall','33,39 37,38 35,46 34,59 34,69 38,73 32,76 28,74 31,67 31,52',8],
        ['fall','42,45 48,45 46,59 45,69 48,78 44,82 37,81 37,77 40,70 40,59',6],
        ['fall','35,83 39,83 37,88 38,93 31,95 30,92 33,88'],
        ['fall','84,51 89,48 86,54 83,62 83,70 86,80 81,84 76,83 75,80 78,73 79,64',12]
      ]}
    ],
    forest: [
      {step:2, depth:4, regions:[
        ['fall','39,30 44,29 46,30 45,33 44,39 40,40 40,35'],
        ['pool','35,41 40,39 44,40 47,42 46,45 41,46 38,48 36,46'],
        ['pool','40,58 42,56 47,56 47,58 44,60 40,59'],
        ['fall','49,55 52,55 54,56 53,60 52,61 48,60'],
        ['pool','49,61 54,61 57,62 56,64 61,64 60,66 56,67 55,69 50,70 44,67 45,65 48,64']
      ]}
    ]
  };

  function waitForPainting(surface, image) {
    surface.setAttribute('hidden', '');
    image?.decode().then(() => surface.removeAttribute('hidden'), () => {});
  }

  function loadBackdrop(surface, property) {
    surface.setAttribute('hidden', '');
    const cssImage = getComputedStyle(document.body).getPropertyValue(property);
    const url = cssImage.match(/url\(["']?([^"')]+)["']?\)/)?.[1];
    if (!url) return;
    const image = new Image();
    image.src = url;
    waitForPainting(surface, image);
  }

  function mountMemory(world, ambient, picture) {
    const frame = ambient.querySelector('.garden-ambient-frame');
    const portrait = MysticWater.mount(frame, backdrops[world], {trackVisibility:true});
    portrait.classList.add('round-water-portrait');
    if (world === 'life') {
      const wide = MysticWater.mount(frame, backdrops['life-wide'], {
        trackVisibility:true, matte:'./assets/water-masks/life-wide.png'
      });
      wide.classList.add('round-water-wide');
      portrait.setAttribute('hidden', '');
      wide.setAttribute('hidden', '');
      const orientation = matchMedia('(orientation: landscape)');
      const loadVisible = () => orientation.matches
        ? loadBackdrop(wide, '--life-wide') : loadBackdrop(portrait, '--life-portrait');
      orientation.addEventListener('change', loadVisible);
      loadVisible();
    } else loadBackdrop(portrait, '--sanctuary-background');
    const panels = reveals[world].map(({step, depth, alpha, matte, regions}) => {
      const mask = alpha ? picture.querySelector(alpha).src : matte && './assets/water-masks/' + matte + '.png';
      const surface = MysticWater.mount(picture, regions, {
        stage:step, trackVisibility:true, aspect:1824/1024, matte:mask
      });
      surface.style.zIndex = depth;
      return {step, surface};
    });
    return progress => {
      const visibleStep = Math.floor(progress * 10 + 1e-8);
      for (const {step, surface} of panels) surface.toggleAttribute('hidden', step > visibleStep);
    };
  }

  function mountTreasures(world, cavern, image, shelfFree = false) {
    const regions = (!shelfFree && backdrops['treasures-' + world]) || backdrops[world];
    const surface = MysticWater.mount(cavern, regions, {trackVisibility:true});
    if (!surface) return () => {};
    waitForPainting(surface, image);
    return MysticWater.excludeControls(surface, cavern, '.shelf, .cave-header .theme, .cave-footer .stats span, .cave-footer button');
  }
  return {mountMemory, mountTreasures};
})();
