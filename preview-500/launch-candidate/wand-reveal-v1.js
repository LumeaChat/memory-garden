/* Approved Memory reward sequence, used after a committed win in either game. */
window.MysticWandReveal = {
  create({game, isJourneyComplete = () => false, onUpgrade, onReplay}) {
    const get = id => document.getElementById(id);
    const dialog = get('magic-reward');
    const prize = get('magic-prize');
    const sparks = get('magic-sparks');
    const next = get('magic-next');
    const gallery = get('magic-collection');
    const freeComplete = get('magic-free-complete');
    let queue = [], cardOrder, audible;

    function showPrize(item) {
      prize.replaceChildren();
      const level = Number(item.replace('card-',''));
      const card = MysticLaunch.milestones.includes(level) && MysticArt.card(game,MysticLaunch.world,level,cardOrder);
      if (card) {
        const {effect:index,name,src} = card;
        const art = document.createElement('div');
        art.className = 'reward-art';
        const img = document.createElement('img');
        img.onload = () => {
          if (!art.isConnected) return;
          art.style.aspectRatio = img.naturalWidth+'/'+img.naturalHeight;
          MysticWater.mountCard(art, card);
        };
        img.src = src;
        img.alt = name;
        const title = document.createElement('div');
        title.className = 'reward-name';
        title.textContent = name;
        title.style.top = card.titleTop;
        art.append(img);
        if (index >= 0) art.append(title);
        MysticRewardEffects.mount(art, index);
        prize.append(art);
        get('magic-title').textContent = 'New collectible!';
        get('magic-description').textContent = name + ' is yours.';
      } else {
        const gem = document.createElement('img');
        gem.className = 'sanctuary-crystal';
        gem.src = './assets/reward-crystals/' + MysticLaunch.world + '.png';
        gem.alt = MysticArt.sets[MysticLaunch.world].name + ' rare crystal';
        prize.append(gem);
        get('magic-title').textContent = 'A rare crystal!';
        get('magic-description').textContent = item === 'record-crystal' ? 'A new personal record!'
          : item === 'sanctuary-crystal' ? 'A bonus for completing your sanctuary.'
          : item === 'completion-crystal' ? 'A bonus for completing 100 levels.' : 'A reward for your progress.';
      }
    }

    function showSparks() {
      const particles = document.createDocumentFragment();
      for (let n = 0; n < 64; n++) {
        const spark = document.createElement('i');
        spark.textContent = ['✦', '✧', '·', '✴'][n % 4];
        const angle = n * 2.399963;
        const radius = 30 + (n % 8) * 13;
        spark.style.setProperty('--x', Math.round(Math.cos(angle) * radius) + 'px');
        spark.style.setProperty('--y', Math.round(Math.sin(angle) * radius) + 'px');
        spark.style.setProperty('--delay', (.96 + (n % 11) * .095) + 's');
        spark.style.setProperty('--life', (1.25 + (n % 6) * .18) + 's');
        spark.style.setProperty('--spark', ['#fffce7', '#ffd474', '#ffffff', '#e6ffd5'][n % 4]);
        spark.style.fontSize = (n % 3 === 0 ? 18 : 5 + n % 7 * 2) + 'px';
        particles.append(spark);
      }
      sparks.replaceChildren(particles);
    }

    function advance() {
      dialog.classList.remove('magic-playing');
      const item = queue.shift();
      if (!item) {
        dialog.close();
        return;
      }
      showPrize(item);
      if (audible) MysticAudio.effect(item.startsWith('card-') ? 'reward' : 'crystal');
      if (MysticInterface.motion()) showSparks();
      else sparks.replaceChildren();
      next.textContent = queue.length ? 'Reveal next reward' : 'Continue';
      gallery.hidden = queue.length > 0;
      if (freeComplete) freeComplete.hidden = queue.length > 0 || !isJourneyComplete();
      if (!dialog.open) dialog.showModal();
      dialog.scrollTop = 0;
      void dialog.offsetWidth; // Restart the concealed-to-revealed timeline for each item.
      dialog.classList.add('magic-playing');
    }

    next.onclick = advance;
    gallery.onclick = () => {
      dialog.close();
      location.assign(MysticLaunch.candidateUrl('index', {game, view: 'cards'}));
    };
    get('magic-upgrade')?.addEventListener('click', onUpgrade);
    get('magic-replay')?.addEventListener('click', () => {
      dialog.close();
      onReplay();
    });
    dialog.addEventListener('close', () => {
      if (dialog.open) return;
      queue = [];
      dialog.classList.remove('magic-playing');
      prize.replaceChildren();
      sparks.replaceChildren();
    });
    return (earned, order, playSound = true) => {
      audible = playSound;
      cardOrder = order;
      queue = earned.slice();
      if (queue.length) advance();
    };
  }
};
