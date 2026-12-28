const nav = document.querySelector('nav');
const toggle = nav.querySelector('.toggle');
const compact = matchMedia('(max-width: 750px)');
const activeMenu = () => nav.querySelector('.brief[open]');

function closeNavigation() {
  const menu = activeMenu();
  if (menu) menu.open = false;
  toggle.setAttribute('aria-expanded', 'false');
}

function syncLayout() {
  closeNavigation();
  toggle.hidden = !compact.matches;
}

function openDestination() {
  const item = document.getElementById(location.hash.slice(1));
  if (!item?.matches('main details')) return;
  item.open = true;
  item.querySelector('summary').focus({preventScroll:true});
  item.scrollIntoView();
}

toggle.addEventListener('click', () => {
  if (toggle.getAttribute('aria-expanded') === 'true') closeNavigation();
  else toggle.setAttribute('aria-expanded', 'true');
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const menu = activeMenu();
  if (menu) {
    menu.open = false;
    menu.querySelector('summary').focus();
  } else if (toggle.getAttribute('aria-expanded') === 'true') {
    closeNavigation();
    toggle.focus();
  }
});
document.addEventListener('focusin', event => {
  const menu = activeMenu();
  if (!nav.contains(event.target)) closeNavigation();
  else if (menu && !menu.contains(event.target)) menu.open = false;
});
document.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!nav.contains(event.target) || link) closeNavigation();
  if (link?.hash && link.hash === location.hash) openDestination();
});
compact.addEventListener('change', syncLayout);
window.addEventListener('hashchange', openDestination);
syncLayout();
openDestination();

const library = document.querySelector('.filters');
if (library) {
  const entries = document.querySelectorAll('#publications > a, #publications > details');
  function filterReading(category) {
    for (const button of library.children) {
      button.setAttribute('aria-pressed', String(button.textContent === category));
    }
    for (const entry of entries) {
      const kind = entry.id ? entry.id : 'research';
      entry.hidden = category !== 'All' && category.toLowerCase() !== kind;
    }
  }
  library.addEventListener('click', event => {
    if (event.target.matches('button')) filterReading(event.target.textContent);
  });
  function revealReading() {
    if (['#blog','#guide','#publications'].includes(location.hash)) {
      filterReading('All');
      openDestination();
    }
  }
  window.addEventListener('hashchange', revealReading);
  document.addEventListener('click', event => {
    if (event.target.closest('a')?.hash === location.hash) revealReading();
  });
}

const steps = document.querySelector('.steps');
if (steps) {
  const panels = document.querySelectorAll('.folio article');
  function showStep() {
    const selected = Array.from(steps.querySelectorAll(":scope > a")).find(a => a.hash === location.hash) || steps.firstElementChild;
    for (const link of steps.querySelectorAll(":scope > a")) {
      if (link === selected) link.setAttribute('aria-current','step');
      else link.removeAttribute('aria-current');
    }
    for (const panel of panels) panel.hidden = '#' + panel.id !== selected.hash;
    document.querySelector('#tour-progress').textContent =
      'Step ' + (Array.from(panels).findIndex(panel => !panel.hidden) + 1) + ' of ' + panels.length;
    if (selected.hash === location.hash) {
      const destination = matchMedia('(max-width:850px)').matches ? document.querySelector('.folio') : steps.closest('section');
      destination.scrollIntoView({block:'nearest',behavior:'instant'});
      const heading = document.querySelector('.folio article:not([hidden]) h2');
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
    }
  }
  window.addEventListener('hashchange', showStep);
  showStep();

  const term = document.querySelector('#term');
  const exceptions = document.querySelector('#exceptions');
  const clauses = [
    'Meridian · Clause 9 — “Either party may terminate this Agreement by giving the other party thirty days’ written notice.”',
    'Akash · Clause 7 — “Either party must give sixty days’ written notice of termination.”',
    'Veda · Clause 4 — “Either party may end this agreement on thirty days’ notice in writing.”'
  ];
  const supplier = document.querySelector('#supplier');
  const rows = [...document.querySelectorAll('#comparison tbody tr')];
  const letter = document.querySelector('#letter');
  const save = document.querySelector('#save');
  const drafts = new Map();
  document.querySelector('#supplier-choice').hidden = false;
  function updateLetter() {
    const name = supplier.value;
    const index = supplier.selectedIndex;
    const period = rows[index].cells[1].textContent;
    const delta = parseInt(period, 10) - Number(term.value);
    document.querySelector('#difference').textContent = name + ' requires ' + period + ' in writing. ' +
      (delta ? 'That’s ' + Math.abs(delta) + ' days ' + (delta > 0 ? 'longer' : 'shorter') + ' than your ' + term.value + '-day comparison period.' : 'This matches your comparison period.');
    document.querySelector('#drafting blockquote').textContent = clauses[index];
    letter.value = drafts.get(name) ?? `Dear Kavya,

The sample clause requires us to give ${name} ${period}’ written notice. Could you send us the signed agreement and any later amendments?

We’ll check who must receive the notice, how to deliver it and whether the ${period} start on dispatch or receipt. Then we can confirm the earliest end date.`;
    save.disabled = !letter.value.trim();
  }
  supplier.addEventListener('change', updateLetter);
  function compare() {
    exceptions.replaceChildren();
    rows.forEach((row,index) => {
      const matches = row.cells[1].textContent === term.value + ' days';
      row.cells[2].textContent = matches ? 'Match' : parseInt(row.cells[1].textContent, 10) > Number(term.value) ? 'Longer' : 'Shorter';
      row.classList.toggle('flag', !matches);
      if (!matches) {
        const quote = document.createElement('blockquote');
        quote.textContent = clauses[index];
        exceptions.append(quote);
      }
    });
    const count = exceptions.childElementCount;
    exceptions.previousElementSibling.textContent = count === 1 ? '1 exception' : count + ' exceptions';
  }
  term.addEventListener('change',compare);
  compare();
  updateLetter();
  term.addEventListener('change', updateLetter);
  letter.addEventListener('input', () => {
    drafts.set(supplier.value, letter.value);
    save.disabled = !letter.value.trim();
  });
  save.addEventListener('click', () => {
    const download = document.createElement('a');
    download.href = URL.createObjectURL(new Blob([letter.value],{type:'text/plain;charset=utf-8'}));
    download.download = supplier.value + '-sample-email.txt';
    download.click();
    setTimeout(() => URL.revokeObjectURL(download.href), 10000);
  });
}
const checklist = document.querySelector('fieldset#pilot-check');
if (checklist) {
  function updateChecklist() {
    const meter = checklist.querySelector('progress');
    meter.value = checklist.querySelectorAll(':checked').length;
    checklist.querySelector('output').textContent = meter.value + ' of ' + meter.max + ' checks complete';
  }
  checklist.addEventListener('change',updateChecklist);
  updateChecklist();
  document.querySelector('#print').addEventListener('click', () => window.print());
}
const workflow = document.querySelector('#workflow');
if (workflow) {
  const plan = document.querySelector('#plan');
  const tasks = [
    plan.textContent,
    'Bring a fictional notice, delivery receipt and pleading. Ask counsel to trace each disputed date to the record and list any missing evidence.',
    'Bring a sample agreement and an amendment. Draft a short email, then ask a colleague to check the dates and identify unsupported assumptions.'
  ];
  workflow.addEventListener('change', () => { plan.textContent = tasks[workflow.selectedIndex]; });
}

// Play once on entry, then let readers replay a single example.
const caseCards = document.querySelectorAll('#work .matters a');
if (caseCards.length && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio < 0.35) continue;
      entry.target.classList.replace('case-waiting', 'case-playing');
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.35 });

  for (const card of caseCards) {
    const graphic = card.querySelector('.case-graphic');
    if (!graphic) continue;
    const photo = graphic.parentElement;
    photo.classList.add('case-waiting');
    observer.observe(photo);
    const replay = () => {
      if (!photo.classList.contains('case-playing')) return;
      if (graphic.getAnimations({ subtree: true }).some(a => a.playState === 'running')) return;
      photo.classList.remove('case-playing');
      // Flush the removed animation styles before starting the sequence again.
      graphic.getAnimations({ subtree: true });
      photo.classList.add('case-playing');
    };
    card.addEventListener('pointerenter', replay);
    card.addEventListener('focus', replay);
  }
}
