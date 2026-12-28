(() => {
  const get = id => document.getElementById(id);
  const acceptance = get("accepted");
  get("timing").hidden = false;
  const note = get("client-note");
  const status = get("note-status");
  const language = get("language");
  get("language-choice").hidden = false;
  language.addEventListener("change", compare);
  const drafts = new Map();
  let selected;
  let sample;
  get("note-actions").hidden = false;
  note.addEventListener("input", () => {
    drafts.set(selected, note.value);
    status.textContent = "";
  });
  get("reset-note").addEventListener("click", () => {
    if (drafts.has(selected) && !window.confirm("Replace your edits for this date with the sample note?")) return;
    drafts.delete(selected);
    note.value = sample;
    status.textContent = "Sample restored.";
  });
  get("copy-note").addEventListener("click", async () => {
    const value = note.value;
    if (!value.trim()) {
      status.textContent = "Write a note or restore the sample first.";
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      if (note.value === value) status.textContent = "Note copied.";
    } catch {
      note.focus();
      note.select();
      status.textContent = "Use your device’s Copy command to copy the selected note.";
    }
  });
  function compare() {
    const day = Number(acceptance.value);
    get("new-date").textContent = day ? day + " July" : "Unknown";
    get("finding").textContent = !day
      ? "The revised clause alone gives no due date. Ask for evidence of acceptance."
      : day === 1
        ? "Both drafts give the same date because the buyer accepted on the invoice date."
        : "With acceptance on " + day + " June, the supplier waits " + (day - 1) + " extra days for ₹10 lakh.";
    selected = language.value + ":" + acceptance.value;
    const days = day - 1;
    get("impact").textContent = !day ? "Due date unresolved" : days ? days + " extra days" : "No delay";
    const scale = document.querySelector(".delay-scale");
    scale.hidden = !day;
    scale.style.setProperty("--portion", String(Math.max(days, 0) / 29));
    sample = (!day
      ? "The original ₹10 lakh invoice falls due on 1 July. We need the acceptance record to calculate the revised date. Please ask the buyer to confirm when they accepted it."
      : "The original ₹10 lakh invoice falls due on 1 July. With acceptance on " + day + " June, the revised draft makes payment due on " + day + " July. " +
        (days ? "That gives the buyer " + days + " more days to pay." : "There is no change on this invoice.")) +
      " For future invoices, can we agree a deadline for the buyer to accept or raise a dispute?";
    note.lang = language.value;
    if (language.value === "hi") {
      sample = "पहले मसौदे के अनुसार ₹10 लाख का भुगतान 1 जुलाई को होना है। " +
        (!day ? "नए मसौदे के अनुसार तारीख तय करने के लिए खरीदार से पूछें कि उसने बिल कब स्वीकार किया।"
          : "खरीदार ने बिल " + day + " जून को स्वीकार किया। नए मसौदे के अनुसार भुगतान " + day + " जुलाई को होना है। " +
            (days ? "इससे खरीदार को भुगतान के लिए " + days + " दिन और मिलते हैं।" : "इस बिल की भुगतान तारीख वही रहेगी।")) +
        " क्या हम आगे के लिए बिल स्वीकार करने या आपत्ति उठाने की समय सीमा तय कर सकते हैं?";
    }
    note.value = drafts.get(selected) ?? sample;
    status.textContent = drafts.has(selected) ? "Your edits for this scenario are restored." : "";
    get("basis").textContent = day
      ? "Count the day after " + day + " June as day one. Day 30 falls on " + day + " July."
      : "The first draft starts from 1 June. For the second, the starting date is missing.";
  }
  acceptance.addEventListener("change", compare);
  const practice = get("practice");
  const cards = [...document.querySelectorAll("#work .matters > a")];
  practice.parentElement.hidden = false;
  function filter() {
    const choices = practice.value.split(",");
    cards.forEach((card, i) => {
      card.hidden = practice.value !== "all" && !choices.includes(String(i));
    });
    practice.nextElementSibling.textContent = cards.filter(card => !card.hidden).length + " examples";
  }
  practice.addEventListener("change", filter);
  const links = [...document.querySelectorAll(".case-index a[href^='#']")];
  const sections = links.map(link => get(link.hash.slice(1)));
  let active;
  function indicateSection() {
    const index = sections.findLastIndex(section =>
      section.getBoundingClientRect().top <= 100);
    const current = links[index]?.offsetWidth ? links[index] : undefined;
    if (active === current) return;
    active?.removeAttribute("aria-current");
    active = current;
    active?.setAttribute("aria-current", "location");
  }
  window.addEventListener("scroll", indicateSection, { passive: true });
  window.addEventListener("resize", indicateSection);
  window.addEventListener("pageshow", () => { compare(); filter(); indicateSection(); });
  compare();
  filter();
})();
