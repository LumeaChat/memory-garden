/* Shared staging consent dialog for the library and in-game purchases. */
window.MysticCheckoutConsent = (() => {
  function element(tag, label, parent) {
    const node = document.createElement(tag);
    node.textContent = label;
    parent.append(node);
    return node;
  }
  function confirmSupply(terms, termsUrl) {
    return new Promise(resolve => {
      const dialog = element('dialog', '', document.body);
      dialog.className = 'digital-supply-consent';
      const heading = element('h2','Confirm immediate digital supply',dialog);
      heading.id = 'digital-supply-title';
      dialog.setAttribute('aria-labelledby', heading.id);
      const form = element('form','',dialog);
      form.method = 'dialog';
      const choices = [terms.supplyText, terms.acknowledgementText].map(text => {
        const label = element('label','',element('p','',form));
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.required = true;
        label.append(checkbox, ' ' + text);
        return checkbox;
      });
      const termsLink = element('a','Read the Terms & Conditions',element('p','',form));
      termsLink.href = termsUrl;
      termsLink.target = '_blank';
      termsLink.rel = 'noopener';
      const cancel = element('button','Back',form);
      cancel.type = 'button';
      cancel.autofocus = true;
      cancel.onclick = () => dialog.close();
      const proceed = element('button','Continue to test checkout',form);
      proceed.type = 'submit';
      proceed.value = 'continue';
      dialog.addEventListener('close', () => {
        const accepted = dialog.returnValue === 'continue' && choices.every(choice => choice.checked);
        dialog.remove();
        resolve(accepted ? {version:terms.version, terms_version:terms.termsVersion,
          immediate_supply:true, acknowledge_loss:true} : null);
      }, {once:true});
      dialog.showModal();
    });
  }
  return confirmSupply;
})();
