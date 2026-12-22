const get = id => document.getElementById(id);
const request = get('request');
const task = get('task');
const brief = get('brief');
const review = get('review');
const message = get('message');
const idea = get('idea');
const examples = [
  'We spend an hour checking notice periods. We need a table that shows the deadline and the clause behind it for each supplier.',
  'Which financial year matters for a corporate social responsibility review? Show us the provision and the figures we need to ask for.',
  'Compare sample board minutes with a filing. Show any differences in appointment dates and link each date to its source.',
  'Compare two supplier agreements. List the notice period, how to send notice and the clause that supports each finding.',
  'Build a timeline from three sample orders. Show the page for each date and list the points the parties disagree on.',
  'Turn a sample order into a short email explaining what changed, the next deadline and what we need from the client.',
  'Our team hands matters over between offices. We want a list of open questions, who owns each one and the document to check.'
];

function refresh() {
  idea.textContent = examples[task.selectedIndex] || examples[0];
  get('count').textContent = brief.value.length + ' / 1,200';
  brief.setCustomValidity(brief.value && !brief.value.trim() ? 'Describe the result you need.' : '');
}
request.addEventListener('input', refresh);
window.addEventListener('pageshow', refresh);
get('example').onclick = () => {
  idea.hidden = !idea.hidden;
  get('example').setAttribute('aria-expanded', String(!idea.hidden));
  get('example').textContent = idea.hidden ? 'Show an example' : 'Hide example';
};
function showReview(active) {
  review.hidden = !active;
  request.hidden = active;
  (active ? review : request).querySelector('h1').focus();
}
request.onsubmit = event => {
  event.preventDefault();
  refresh();
  if (!request.reportValidity()) return;
  message.textContent = [
    'Hello Placedon,',
    'I’d like to discuss a pilot for this task — ' + task.value + '.',
    brief.value.trim(),
    [get('person').value.trim(), get('firm').value.trim(), 'Reply to ' + get('email').value].filter(Boolean).join('\n'),
    'I agree that Placedon may use these details to assess and respond to my enquiry.'
  ].join('\n\n');
  review.querySelector('[role=status]').textContent = '';
  showReview(true);
};
get('edit').onclick = () => showReview(false);
get('compose').onclick = () => {
  location.href = 'mailto:contact@placedon.com?subject=Placedon%20pilot%20request&body=' +
    encodeURIComponent(message.textContent.replaceAll('\n', '\r\n'));
};
get('copy').onclick = async () => {
  const status = review.querySelector('[role=status]');
  try {
    await navigator.clipboard.writeText(message.textContent);
    status.textContent = 'Request copied.';
  } catch {
    window.getSelection().selectAllChildren(message);
    status.textContent = 'Use Copy on the selected text.';
  }
};
refresh();
request.hidden = false;
