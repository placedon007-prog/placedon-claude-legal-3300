const estimate = document.querySelector('#estimate');
const total = estimate.querySelector('output');
function calculate() {
  const fields = [...estimate.querySelectorAll('input')];
  if (fields.some(field => !field.validity.valid)) {
    total.textContent = 'Check the figures';
    return;
  }
  const [files, before, after] = fields.map(field => field.valueAsNumber);
  const minutes = files * (before - after);
  const time = Math.abs(minutes);
  const units = [Math.floor(time / 60) && Math.floor(time / 60) + ' h', time % 60 && time % 60 + ' min'].filter(Boolean).join(' ');
  total.textContent = minutes === 0 ? 'No change' : units + (minutes > 0 ? ' saved' : ' extra');
}
estimate.addEventListener('input', calculate);
estimate.querySelector('button').onclick = () => {
  for (const input of estimate.querySelectorAll('input')) input.value = input.defaultValue;
  calculate();
};
calculate();
