// Only the two prepared records below participate in this demonstration.
(() => {
  const records = [
    {
      key: 'minutes', title: 'Board minutes', id: 'RL-M01', paragraph: 3,
      date: '12 June 2025', before: 'before',
      text: ['Riverstone Looms Private Limited (RL-01)', 'Board meeting held on 12 June 2025.',
        'Mira Sen (MS-02) is appointed as a director with effect from 12 June 2025.',
        'The secretary will update the register.']
    },
    {
      key: 'register', title: 'Director register', id: 'RL-R01', paragraph: 3,
      date: '19 June 2025', before: 'after',
      text: ['Riverstone Looms Private Limited (RL-01)', 'Register extract prepared on 24 June 2025.',
        'Mira Sen (MS-02) — Director. Effective date of appointment: 19 June 2025.',
        'No earlier appointment is listed in this extract.']
    }
  ];
  const get = selector => document.querySelector(selector);
  const boxes = [...document.querySelectorAll('#records input')];
  const report = get('#report');
  const cite = record => record.id + ' · Page 1 · Paragraph ' + record.paragraph;
  const passage = record => record.text[record.paragraph - 1];
  let note = '';

  function display(record) {
    for (const button of get('#dates').children) {
      button.setAttribute('aria-pressed', String(button.value === record?.key));
    }
    get('#ref').textContent = record ? cite(record) : '';
    get('#doc-name').textContent = record?.title || 'Choose a record to begin';
    get('#paper').replaceChildren();
    get('.original details').hidden = !record;
    if (!record) return;
    for (const [index,line] of record.text.entries()) {
      const p = document.createElement('p');
      if (index + 1 === record.paragraph) {
        const mark = document.createElement('mark');
        mark.textContent = line;
        p.append(mark);
      } else p.textContent = line;
      get('#paper').append(p);
    }
    get('#origin').textContent = cite(record) + '. This passage was selected by hand for the example. The shaded sentence is the source of the date shown.';
  }

  function review() {
    const included = records.filter(record => boxes.some(box => box.checked && box.value === record.key));
    const current = get('#dates [aria-pressed=true]')?.value;
    get('#dates').replaceChildren();
    for (const record of included) {
      const button = document.createElement('button');
      button.type = 'button';
      button.value = record.key;
      button.setAttribute('aria-controls','paper');
      const date = document.createElement('strong');
      date.textContent = record.date;
      button.append(record.title, date);
      button.addEventListener('click', () => display(record));
      get('#dates').append(button);
    }
    display(included.find(r => r.key === current) || included[0]);
    const status = ['No records selected','One record selected · Unconfirmed','Two records disagree'][included.length];
    get('.case-status').textContent = status;
    report.disabled = !included.length;
    const findings = get('#findings');
    findings.replaceChildren();
    if (!included.length) {
      findings.textContent = 'Select at least one record to prepare a report.';
      note = '';
      return;
    }
    const first = included[0];
    const rows = [
      ['Company and person', 'The selected ' + (included.length === 2 ? 'records name' : 'record names') + ' Mira Sen as a director of Riverstone Looms Private Limited.'],
      ['Position on 15 June 2025', included.length === 2
        ? 'Unresolved. The minutes place the appointment three days before 15 June. The register puts it four days after. We cannot confirm that Mira was on the board that day.'
        : 'The ' + first.title.toLowerCase() + ' lists ' + first.date + ', ' + first.before + ' 15 June. The other record is excluded from this review. This date is unverified.'],
      ['What to request', 'Ask the company secretary for the signed appointment resolution and any corrections to the register. Check the effective date before reporting it to the buyer.']
    ];
    for (const [heading,body] of rows) {
      const title = document.createElement('h3');
      title.textContent = heading;
      const p = document.createElement('p');
      p.textContent = body;
      findings.append(title,p);
    }
    note = ['Placedon | Fictional corporate investigation | Draft for review',status,
      ...rows.map(([heading,body]) => heading + '\n' + body),
      ...included.map(r => r.title + ' · ' + cite(r) + '\n' + passage(r)),
      'Excluded records: ' + (records.filter(r => !included.includes(r)).map(r => r.title).join(', ') || 'None'),
      'Prepared demonstration passages. No live register or independent verification.'].join('\n\n');
  }
  boxes.forEach(box => box.addEventListener('change',review));
  report.addEventListener('click', () => {
    if (!note) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([note],{type:'text/plain;charset=utf-8'}));
    a.download = 'Riverstone-review.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href),10000);
  });
  review();
})();
