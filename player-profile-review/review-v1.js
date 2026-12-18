(() => {
  const $ = id => document.getElementById(id);
  const avatarIds = Array.from({length:12}, (_, index) => 'avatar-' + String(index + 1).padStart(2, '0'));
  MysticProfile.picker(avatarIds, 'avatar-03', $('avatar-grid'));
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
