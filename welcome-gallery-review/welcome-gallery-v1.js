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
