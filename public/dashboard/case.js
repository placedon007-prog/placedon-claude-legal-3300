(() => {
  const get = id => document.getElementById(id);
  const acceptance = get("accepted");
  get("timing").hidden = false;
  function compare() {
    const day = Number(acceptance.value);
    get("new-date").textContent = day ? day + " July" : "Unknown";
    get("finding").textContent = !day
      ? "The revised clause alone gives no due date. Ask for evidence of acceptance."
      : day === 1
        ? "Both drafts give the same date because the buyer accepted on the invoice date."
        : "With acceptance on " + day + " June, the supplier waits " + (day - 1) + " extra days for ₹10 lakh.";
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
  window.addEventListener("pageshow", () => { compare(); filter(); });
})();
