/* Developer controls are mounted only for the isolated candidate session. */
(() => {
  const launch = MysticLaunch;
  if (!launch.dev) return;
  document.body.classList.add('developer-test');
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = 'launch-candidate/developer-v1.css?v=1';
  document.head.append(css);

  const bar = document.createElement('aside');
  bar.id = 'developer-bar';
  bar.setAttribute('aria-label', 'Developer test mode');
  bar.innerHTML = '<strong>Developer test</strong><a>Test controls</a>';
  bar.querySelector('a').href = launch.candidateUrl('developer');
  document.body.prepend(bar);

  function addFinish(finish) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Finish test round';
    button.id = 'developer-finish';
    const status = document.createElement('span');
    status.setAttribute('role','status');
    bar.append(button, status);
    button.onclick = async () => {
      button.disabled = true;
      status.textContent = '';
      try {
        await finish();
      } catch (error) {
        status.textContent = error.message;
        button.disabled = false;
      }
    };
  }
  window.MysticDeveloper = {addFinish};

  // Replace only the hidden legacy/error destinations in developer mode.
  for (const link of document.querySelectorAll('a[href="./home.html"], #candidate-entry a')) {
    link.href = launch.candidateUrl('index', {game: location.pathname.endsWith('/treasures.html') ? 'treasures' : 'memory'});
  }
})();
