(() => {
 const game = new URLSearchParams(location.search).get('from');
 const valid = ['memory','treasures'].includes(game);
 for(const link of document.querySelectorAll('.game-bottom-nav a')){
   if(!valid) continue;
   link.href='../preview-500/launch-candidate/index.html?account=1&game='+game+'&view='+link.dataset.gameView;
 }
})();