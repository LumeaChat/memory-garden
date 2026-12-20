/* Only an explicitly mounted same-origin staging API enables account forms. */
window.MysticAccountReady = (async () => {
  const account = document.querySelector('.account-wrap');
  const library = document.querySelector('.library-grid');
  if ((!account && !library) || location.hostname === 'github.io' ||
      location.hostname.endsWith('.github.io')) return;

  const changedSignIn = () => {
    try { localStorage.setItem('mystic-staging-sign-in-change', crypto.randomUUID()); } catch {}
  };
  const known = ['memory', 'treasures'];
  const query = new URLSearchParams(location.search);
  const game = known.includes(query.get('game')) ? query.get('game') : '';
  const readLink = () => location.hash.match(/^#(verify|reset)=([A-Za-z0-9_-]{32,128})$/);
  let tokenMatch = readLink();
  if (tokenMatch) history.replaceState(null, '', location.pathname + location.search);
  const $ = id => document.getElementById(id);
  const api = async (path, data) => {
    const response = await fetch('/games-api/' + path, {
      credentials: 'same-origin', cache: 'no-store', redirect: 'error',
      ...(data === undefined ? {} : {
        method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data)
      })
    });
    const result = await response.json();
    if (!response.ok) {
      const error = new Error(typeof result.detail === 'string' ? result.detail : 'Accounts are temporarily unavailable.');
      error.status = response.status;
      throw error;
    }
    return result;
  };
  if (library) library.hidden = true;
  let legal;
  try {
    legal = await api('health');
    if (!['staging', 'production'].includes(legal.accounts)) throw Error();
  } catch {
    if (document.body.dataset.releaseMode === 'production') {
      document.querySelector('.demo').textContent = 'Accounts are temporarily unavailable.';
    } else if (library) library.hidden = false;
    return;
  }

  document.querySelector('header small').textContent = legal.accounts === 'production' ? '' : 'Staging';
  const notice = document.querySelector('.demo');
  notice.setAttribute('role', 'status');
  // A Shop selection is a return destination only. It never adds games to the library.
  const purchase = query.getAll('intent').length === 1 && !query.has('game') &&
    ['buy-memory','buy-treasures','buy-both'].includes(query.get('intent')) ? query.get('intent') : '';
  const intent = purchase || (game && query.get('intent') === 'upgrade' ? 'upgrade' : '');
  const offer = purchase && {
    games: purchase === 'buy-both' ? known : [purchase.slice(4)],
    label: ({'buy-memory':'Memory Gardens', 'buy-treasures':'Mystic Treasures',
      'buy-both':'Memory Gardens and Mystic Treasures'})[purchase] + ' · £' +
      ((purchase === 'buy-both' ? legal.shopPrices.both : legal.shopPrices.single) / 100).toFixed(2)
  };
  const queryString = purchase ? '?view=shop&intent=' + purchase : game ? '?game=' + game + (intent ? '&intent=upgrade' : '') : '';
  const destination = intent ? 'my-games.html' + queryString :
    game ? '../preview-500/launch-candidate/index.html?account=1&game=' + game : './#games';
  const selectGame = () => game ? api('library', {game}) : Promise.resolve();

  if (account) {
    // Replace the design-only link with a submit control after connectivity is proven.
    const action = document.createElement('button');
    action.className = 'button';
    action.type = 'submit';
    const form = document.createElement('form');
    const email = $('email'), password = $('password');
    const original = $('action');
    original.before(form);
    const emailLabel = document.querySelector('label[for=email]');
    const passLabel = document.querySelector('label[for=password]');
    const displayNameLabel = document.createElement('label');
    displayNameLabel.htmlFor = 'registration-display-name';
    displayNameLabel.textContent = 'Display name (optional)';
    const displayName = document.createElement('input');
    displayName.id = displayNameLabel.htmlFor;
    displayName.className = email.className;
    displayName.type = 'text';
    displayName.maxLength = 40;
    displayName.autocomplete = 'nickname';
    const avatars = document.createElement('details');
    avatars.className = 'registration-avatars';
    const avatarSummary = document.createElement('summary');
    avatarSummary.textContent = 'Choose an avatar (optional)';
    const avatarFields = document.createElement('fieldset');
    const avatarLegend = document.createElement('legend');
    avatarLegend.textContent = 'Avatar';
    const avatarGrid = document.createElement('div');
    MysticAvatars.picker(legal.avatarIds, null, avatarGrid, 'Skip for now');
    avatarFields.append(avatarLegend, avatarGrid);
    avatars.append(avatarSummary, avatarFields);
    form.append(emailLabel, email, passLabel, password, displayNameLabel, displayName, avatars, $('terms-copy'), action);
    original.remove();
    const termsCopy = $('terms-copy');
    const termsInput = document.createElement('input');
    termsInput.type = 'checkbox';
    termsInput.setAttribute('aria-label', 'I accept the Terms & Conditions');
    const termsLabel = document.createElement('label');
    termsLabel.append(termsInput, ' I accept the ');
    const termsLink = document.createElement('a');
    termsLink.href = 'terms.html';
    termsLink.textContent = 'Terms & Conditions';
    termsLink.target = '_blank';
    termsLink.rel = 'noopener';
    const privacy = document.createElement('a');
    privacy.href = 'privacy.html';
    privacy.textContent = 'Privacy Notice';
    privacy.target = '_blank';
    privacy.rel = 'noopener';
    termsCopy.replaceChildren(termsLabel, termsLink, '. Read the ', privacy, '.');

    email.type = 'email';
    email.autocomplete = 'email';
    email.maxLength = 254;
    password.maxLength = 128;
    const links = document.createElement('p');
    links.className = 'account-links';
    links.innerHTML = '<a href="#recover">Forgot password?</a> · <a href="#resend">Resend verification</a>';
    form.after(links);
    document.querySelector('.notice').textContent = legal.accounts === 'production'
      ? 'Verify your email to save your progress across devices.'
      : 'Use a disposable test account. Verified game progress syncs to your account.';
    const toggle = $('toggle');
    const names = {
      register: ['Create your account', 'Create account'],
      signin: ['Welcome back', 'Sign in'],
      recover: ['Recover your account', 'Send reset link'],
      resend: ['Verify your email', 'Resend verification'],
      reset: ['Choose a new password', 'Change password']
    };
    let mode;
    let busy = false;
    const status = text => { notice.textContent = text; };
    const display = next => {
      mode = next;
      const noPassword = mode === 'recover' || mode === 'resend';
      email.hidden = emailLabel.hidden = mode === 'reset';
      password.hidden = passLabel.hidden = noPassword;
      email.required = !email.hidden;
      password.required = !password.hidden;
      password.minLength = mode === 'signin' ? 1 : 12;
      password.autocomplete = mode === 'signin' ? 'current-password' : 'new-password';
      $('heading').textContent = names[mode][0];
      action.textContent = names[mode][1];
      $('intro').textContent = offer ? offer.label + '. Review your selection after sign-in.' : game ? 'Continue with ' + (game === 'memory' ? 'Memory Gardens.' : 'Mystic Treasures.') : 'Access your Mystic Games library.';
      const registering = mode === 'register';
      termsCopy.hidden = !registering;
      avatars.hidden = displayName.hidden = displayNameLabel.hidden = !registering;
      displayName.disabled = !registering;
      avatarFields.disabled = !registering;
      termsInput.required = registering;
      termsInput.checked = false;
      action.disabled = registering && !legal.registration;
      if (action.disabled) status('Registration is unavailable while legal information is incomplete.');
      else if (notice.textContent.startsWith('Registration is unavailable')) status('');

      toggle.href = mode === 'signin' ? '#register' : '#signin';
      toggle.textContent = mode === 'signin' ? 'Create an account' : 'Sign in';
      password.value = '';
    };
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (busy || action.disabled) return;
      busy = action.disabled = true;
      status('Working…');
      const fields = {email: email.value, ...(game ? {game} : {}), ...(intent ? {intent} : {})};
      try {
        if (mode === 'signin') {
          await api('login', {email: email.value, password: password.value});
          changedSignIn();
          await selectGame();
          location.replace(destination);
          return;
        }
        const result = mode === 'register' ? await api('register', {...fields, password: password.value,
              terms_accepted: termsInput.checked, terms_version: legal.termsVersion,
              display_name: displayName.value, avatar_id: new FormData(form).get('avatar') || null})
          : mode === 'resend' ? await api('resend-verification', fields)
          : mode === 'recover' ? await api('request-reset', fields)
          : await api('reset', {token: tokenMatch[2], password: password.value});
        if (mode === 'reset') { changedSignIn(); display('signin'); }
        status(result.message);
        if (mode === 'register') notice.scrollIntoView({block:'nearest'});
      } catch (error) {
        status(error.message);
      } finally {
        password.value = '';
        busy = action.disabled = false;
      }
    });
    email.disabled = password.disabled = false;
    const openMode = async () => {
      const next = location.hash.slice(1);
      display(tokenMatch?.[1] === 'reset' ? 'reset' :
        tokenMatch?.[1] === 'verify' ? 'signin' :
        ['signin', 'recover', 'resend'].includes(next) ? next : 'register');
      status(legal.accounts === 'production' ? 'Mystic Games accounts' : 'Staging accounts');
      if (tokenMatch?.[1] !== 'verify') return;
      status('Verifying your email…');
      busy = action.disabled = true;
      try {
        status((await api('verify', {token: tokenMatch[2]})).message);
      } catch (error) {
        status(error.message);
      } finally {
        busy = action.disabled = false;
      }
    };
    addEventListener('hashchange', () => {
      tokenMatch = readLink();
      if (tokenMatch) history.replaceState(null, '', location.pathname + location.search);
      void openMode();
    });
    await openMode();
    if (!tokenMatch && ['signin','register'].includes(mode)) {
      try {
        MysticNav.identity(await api('profile'));
        await selectGame();
        location.replace(destination);
      } catch (error) {
        if (error.status !== 401) status(error.message);
      }
    }
    return;
  }

  library.hidden = true;
  const accountLinks = document.querySelector('.account-links');
  accountLinks.hidden = true;
  if (MysticNav.shop) {
    document.title = 'Shop · Mystic Games';
    document.querySelector('h1').textContent = 'Shop';
    document.querySelector('.welcome p').hidden = true;
  }
  notice.textContent = MysticNav.shop ? 'Loading the shop…' : 'Loading your games…';
  try {
    const [player, {games}] = await Promise.all([
      api('profile'), MysticNav.shop ? {games:[]} : api('library')
    ]);
    MysticNav.identity(player);
    const owned = new Set(games.map(item => item.game));
    for (const card of library.querySelectorAll('.library-card')) {
      const id = card.dataset.game;
      card.hidden = !owned.has(id);
      card.querySelector('.status').textContent = 'Free edition';
      card.querySelector('.button').href = '../preview-500/launch-candidate/index.html?account=1&game=' + id;
    }
    document.querySelector('#library-empty').hidden = owned.size > 0 || MysticNav.shop || query.has('checkout');
    const signOut = document.createElement('button');
    signOut.type = 'button';
    signOut.textContent = 'Sign out';
    accountLinks.replaceChildren(signOut);
    signOut.addEventListener('click', async () => {
      signOut.disabled = true;
      try {
        await api('logout', {});
        changedSignIn();
        location.assign('account.html#signin');
      } catch (error) {
        notice.textContent = error.message;
        signOut.disabled = false;
      }
    });
    notice.textContent = 'Signed in as ' + player.email;
    library.hidden = MysticNav.shop || !owned.size;
    accountLinks.hidden = false;
    dispatchEvent(new Event('staging-library-ready'));
    return {guest:false, offer};
  } catch (error) {
    if (MysticNav.shop && error.status === 401) {
      MysticNav.identity(null);
      notice.hidden = true;
      return {guest:true, prices:legal.shopPrices};
    }
    if (error.status === 401) location.replace('account.html' + queryString + '#signin');
    else notice.textContent = error.message;
  }
})();
