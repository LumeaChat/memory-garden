/* Private profile. The GitHub Pages design review never loads this script. */
(async () => {
  if (location.hostname === 'github.io' || location.hostname.endsWith('.github.io')) return;
  const $ = id => document.getElementById(id);
  const pageStatus = $('page-status');
  const signIn = () => {
    if (window.MysticNav) return MysticNav.identity(null);
    const link = document.createElement('a');
    link.href = 'account.html#signin';
    link.textContent = 'Sign in';
    pageStatus.append(' ', link);
  };
  const names = {memory:'Memory Gardens', treasures:'Mystic Treasures'};
  const worlds = {moon:'Moonlight', tropical:'Tropical Paradise', forest:'Enchanted Forest'};
  const game = new URLSearchParams(location.search).get('from');
  if (Object.hasOwn(names, game)) {
    const link = $('return-game');
    const world = new URLSearchParams(location.search).get('world');
    link.href = '../preview-500/launch-candidate/index.html?account=1&game=' + game +
      (Object.hasOwn(worlds,world) ? '&world=' + world : '');
    const label = 'Return to ' + names[game];
    link.setAttribute('aria-label', label);
    link.title = label;
    link.querySelector('span').textContent = label;
    link.hidden = false;
  }

  async function api(path, body) {
    const response = await fetch('/games-api/' + path, {cache:'no-store', credentials:'same-origin', redirect:'error',
      ...(body === undefined ? {} : {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)})});
    const result = await response.json();
    if (!response.ok) {
      const error = Error(result.detail || 'Account settings are temporarily unavailable.');
      error.status = response.status;
      throw error;
    }
    return result;
  }

  function signInChanged() {
    try { localStorage.setItem('mystic-staging-sign-in-change', crypto.randomUUID()); } catch {}
  }

  function clearDeletedPlayer(id) {
    try {
      const prefixes = ['mystic-verified-save:' + id + ':', 'mystic-staging-pref:' + id + ':'];
      for (let index = localStorage.length - 1; index >= 0; index--) {
        const key = localStorage.key(index);
        if (prefixes.some(prefix => key?.startsWith(prefix))) localStorage.removeItem(key);
      }
    } catch {}
  }

  function signedOut(message) {
    if ($('account-panels')) $('account-panels').hidden = true;
    $('edit-identity').hidden = true;
    $('sign-out').hidden = true;
    $('return-game').hidden = true;
    MysticProfile.showIdentity('', null);
    pageStatus.textContent = message;
    signIn();
  }

  const token = location.hash.match(/^#email-change=([A-Za-z0-9_-]{32,128})$/);
  if (token) {
    history.replaceState(null, '', location.pathname + location.search);
    try {
      const result = await api('profile/email/verify', {token:token[1]});
      signInChanged();
      signedOut(result.message);
    } catch (error) {
      pageStatus.textContent = error.message;
    }
    return;
  }

  addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
  addEventListener('storage', event => {
    if (event.key === 'mystic-staging-sign-in-change') signedOut('Your sign-in changed.');
  });

  let profile;
  try {
    profile = await api('profile');
  } catch (error) {
    pageStatus.textContent = error.status === 401 ? 'Sign in to manage your profile.' : error.message;
    signIn();
    return;
  }

  function render(identity) {
    window.MysticNav?.identity(identity);
    $('identity').elements['display-name'].value = identity.displayName;
    MysticAvatars.picker(identity.avatarIds, identity.avatarId, $('avatar-grid'));
    MysticProfile.showIdentity(identity.displayName, identity.avatarId);
    $('current-email').textContent = 'Signed in as ' + identity.email;
  }
  render(profile);
  pageStatus.textContent = '';
  $('account-panels').hidden = false;
  $('edit-identity').hidden = false;
  $('sign-out').hidden = false;

  async function loadPurchases() {
    const list = $('purchase-history');
    const add = text => {
      const item = document.createElement('li');
      item.textContent = text;
      list.append(item);
      return item;
    };
    try {
      const {orders} = await api('commerce?purchases_only=true');
      if (!orders.length) add('No purchases yet.');
      for (const order of orders) {
        const items = order.items.map(([game, world]) => names[game] + (world === 'life' ? ' upgrade' : ' · ' + worlds[world]));
        const amount = new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(order.amount / 100);
        const item = add(items.join(', ') + ' · ' + amount + ' · ' + order.status);
        if (order.confirmation) {
          const receipt = document.createElement('a');
          receipt.href = '/games-api/commerce/confirmation/' + encodeURIComponent(order.id);
          receipt.textContent = 'Download purchase confirmation';
          item.append(' · ', receipt);
        }
      }
    } catch {
      add('Purchase history is temporarily unavailable.');
    }
  }
  void loadPurchases();

  function submit(id, encode, action) {
    const form = $(id);
    const button = form.querySelector('button');
    const status = form.querySelector('[role=status]');
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (button.disabled) return;
      button.disabled = true;
      status.textContent = 'Saving…';
      try {
        status.textContent = await action(encode(new FormData(form)));
      } catch (error) {
        status.textContent = error.message;
      } finally {
        for (const field of form.querySelectorAll('input[type=password]')) field.value = '';
        button.disabled = false;
      }
    });
  }

  submit('identity', fields => ({display_name:fields.get('display-name'), avatar_id:fields.get('avatar') || null}), async data => {
    render(await api('profile', data));
    return 'Profile saved.';
  });
  submit('email-form', fields => Object.fromEntries(fields), async data => (await api('profile/email', data)).message);
  submit('password-form', fields => Object.fromEntries(fields), async data => {
    const result = await api('profile/password', data);
    signInChanged();
    signedOut(result.message);
    return result.message;
  });
  submit('delete-form', fields => ({current_password:fields.get('current_password'), confirm:fields.has('confirm')}), async data => {
    const result = await api('profile/delete', data);
    signInChanged();
    clearDeletedPlayer(result.playerId);
    $('account-panels').remove();
    signedOut(result.message);
    return result.message;
  });
  $('sign-out').addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await api('logout', {});
      signInChanged();
      location.assign('account.html#signin');
    } catch (error) {
      $('sign-out-status').textContent = error.message;
      $('sign-out-status').scrollIntoView({block:'nearest'});
      button.disabled = false;
    }
  });
})();
