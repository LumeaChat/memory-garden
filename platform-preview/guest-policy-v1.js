/* Approved guest disclosures and account transition. */
window.MysticGuestPolicy = (() => {
  const guestNotice = 'No account needed. Your progress and rewards are lost when you leave your guest session or create an account later. You’ll have to start afresh at level 1 each time you return to play as a guest.';
  const accountNotice = 'Save your progress, coins, crystals and collectibles. Continue on another device and keep your rewards if you upgrade.';
  const transitionNotice = 'Guest progress and rewards cannot be transferred to an account. A new account starts at level 1. If you already have an account, your saved account progress will be restored.';
  const endNotice = 'Ending this guest session clears its progress and rewards.';

  function confirmLeave(message, leave) {
    const dialog = document.createElement('dialog');
    dialog.className = 'guest-transition';
    dialog.setAttribute('aria-labelledby', 'guest-transition-title');
    dialog.innerHTML = '<form method="dialog"><h2 id="guest-transition-title">Leave guest play?</h2><p></p><button value="back" autofocus>Go back</button> <button value="continue">Continue</button></form>';
    dialog.querySelector('p').textContent = message;
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (dialog.returnValue === 'continue') leave();
    }, {once:true});
    document.body.append(dialog);
    dialog.showModal();
  }

  const guestPrefix = 'mystic-preview-500:guest:';
  function clearGuestSession() {
    for (let i=sessionStorage.length-1;i>=0;i--) {
      const key = sessionStorage.key(i);
      if (key?.startsWith(guestPrefix)) sessionStorage.removeItem(key);
    }
  }

  function account(game, action) {
    const params = new URLSearchParams({game});
    if (action === 'upgrade') params.set('intent', 'upgrade');
    const target = '/platform-preview/account.html?' + params + (action === 'signin' ? '#signin' : '#register');
    confirmLeave(transitionNotice, () => {
      MysticLaunch.endGuest();
      location.assign(target);
    });
  }

  function profile(panel, game) {
    panel.innerHTML = '<p>Guest progress and rewards last for this guest session.</p><div class="guest-profile-actions"><button type="button" data-guest-action="register">Create a free account</button><button type="button" data-guest-action="signin">Sign in</button><button type="button" data-guest-action="end">End guest session</button></div>';
    for (const button of panel.querySelectorAll('[data-guest-action]')) {
      const action = button.dataset.guestAction;
      button.onclick = () => {
        if (action !== 'end') return account(game, action);
        confirmLeave(endNotice, () => {
          MysticLaunch.endGuest();
          location.assign('/platform-preview/' + game + '.html');
        });
      };
    }
  }

  const choice = document.getElementById('free-play-choice');
  if (choice) {
    const game = choice.dataset.game;
    document.getElementById('free-play').onclick = () => choice.showModal();
    choice.querySelector('[data-guest-notice]').textContent = guestNotice;
    choice.querySelector('[data-account-notice]').textContent = accountNotice;
    choice.querySelector('[data-guest-entry]').href = '../preview-500/launch-candidate/index.html?guest=1&game=' + game;
  }

  // Browser Back can return a guest to the gateway with their game session intact.
  if (!location.pathname.includes('/launch-candidate/')) document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (!link || link.origin !== location.origin ||
        !/^\/platform-preview\/(account|my-games)\.html$/.test(link.pathname) ||
        !sessionStorage.getItem(guestPrefix + 'generation')) return;
    event.preventDefault();
    confirmLeave(transitionNotice, () => {
      clearGuestSession();
      location.assign(link.href);
    });
  });
  return {account, profile, clearGuestSession};
})();
