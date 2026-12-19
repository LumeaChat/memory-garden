(() => {
  const $ = id => document.getElementById(id);
  MysticAvatars.picker(MysticAvatars.ids, 'avatar-03', $('avatar-grid'));
  MysticAvatars.picker(MysticAvatars.ids, null, $('registration-avatar-grid'), 'Skip for now');
  MysticProfile.showIdentity('Willow', 'avatar-03');
  $('registration-demo').addEventListener('submit', event => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const avatar = fields.get('avatar') || null;
    const name = fields.get('display-name').trim();
    MysticAvatars.picker(MysticAvatars.ids, avatar, $('avatar-grid'));
    $('identity').elements['display-name'].value = name;
    MysticProfile.showIdentity(name, avatar);
    $('registration-status').textContent = avatar
      ? 'Sample registration complete. Your choice is shown in the sample profile above.'
      : 'Sample registration complete with the neutral avatar. You can choose an avatar later.';
  });
  $('identity').addEventListener('submit', event => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    MysticProfile.showIdentity(fields.get('display-name').trim(), fields.get('avatar') || null);
    $('profile-status').textContent = 'Sample profile saved for this visit.';
  });
  document.querySelectorAll('[data-sample]').forEach(button => {
    button.addEventListener('click', () => { $('settings-status').textContent = button.dataset.sample; });
  });
  function exit(message) {
    $('review-panels').hidden = true;
    $('edit-identity').hidden = true;
    $('sample-sign-out').hidden = true;
    $('signed-out').firstChild.textContent = message + ' ';
    $('signed-out').hidden = false;
    MysticProfile.showIdentity('', null);
    $('restart').focus();
  }
  $('sample-sign-out').addEventListener('click', () => exit('The fictional account is signed out.'));
  $('confirm-delete').addEventListener('change', event => {
    $('sample-delete').disabled = !event.currentTarget.checked;
  });
  $('sample-delete').addEventListener('click', () => exit('The fictional account was deleted.'));
  $('restart').addEventListener('click', () => location.reload());
})();
