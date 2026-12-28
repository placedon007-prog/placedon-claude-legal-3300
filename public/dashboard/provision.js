const csrDemo = document.querySelector('#product.answerShow');
for (const button of csrDemo.querySelectorAll('[data-step]')) {
  const choice = document.getElementById(button.dataset.step);
  button.hidden = false;
  button.addEventListener('click', () => {
    choice.click();
    choice.focus({ preventScroll: true });
    csrDemo.querySelector('fieldset').scrollIntoView({ block: 'start' });
  });
}

// A link from the Knowledge directory may point to a currently hidden step.
function openSourceExample() {
  const id = location.hash.slice(1);
  const choice = Array.from(csrDemo.querySelectorAll('input[aria-controls]'))
    .find(input => input.getAttribute('aria-controls') === id);
  if (!choice) return;
  choice.checked = true;
  csrDemo.querySelector('fieldset').scrollIntoView({ block: 'start' });
}
window.addEventListener('hashchange', openSourceExample);
window.addEventListener('pageshow', openSourceExample);
