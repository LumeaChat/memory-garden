/* Reuse the map paintings' traced water and the game's visibility-aware renderer. */
for (const scene of document.querySelectorAll('[data-gallery-water]')) {
  const regions = MysticMapWater[scene.dataset.galleryWater]?.[Number(scene.dataset.scene)];
  const image = scene.querySelector('img');
  const mount = () => {
    if (image.naturalWidth) MysticWater.mount(scene, regions?.map(([kind, outline]) => [kind, outline]), {trackVisibility:true});
  };
  if (image.complete) mount();
  else image.addEventListener('load', mount, {once:true});
}

for (const track of document.querySelectorAll('.gallery-track')) {
  track.addEventListener('keydown', event => {
    if (event.target !== track || track.scrollWidth <= track.clientWidth) return;
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
    const offsets = Array.from(track.children, panel => panel.offsetLeft);
    const current = offsets.findIndex((left, i) => i === offsets.length-1 ||
      track.scrollLeft < (left + offsets[i+1])/2);
    const target = event.key === 'Home' ? 0 : event.key === 'End' ? offsets.length-1 :
      Math.max(0,Math.min(offsets.length-1,current + (event.key === 'ArrowRight' ? 1 : -1)));
    event.preventDefault();
    track.scrollLeft = offsets[target];
  });
}
