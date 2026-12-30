// Keep local file previews functional without fetching another HTML page.
const sourceDialog = document.getElementById('originDetail');
if (sourceDialog?.showModal) {
  const body = sourceDialog.querySelector('div');
  sourceDialog.querySelector('button').onclick = () => sourceDialog.close();
  for (const link of document.querySelectorAll('[data-source]')) {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const detail = document.getElementById('note-' + link.dataset.source);
      if (!detail) return;
      event.preventDefault();
      body.replaceChildren(detail.content.cloneNode(true));
      body.querySelector('h3').id = 'originTitle';
      sourceDialog.showModal();
      sourceDialog.scrollTop = 0;
    });
  }
}
