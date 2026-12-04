function renderPoll(panel, state) {
  panel.hidden = state === null;
  if (state === null) {
    return;
  }

  const { poll, results } = state;
  panel.querySelector(".poll-question").textContent = poll.question;
  panel.querySelector(".poll-status").textContent = poll.open ? "Sondage ouvert" : "Résultats finaux";

  const items = poll.choices.map((choice, index) => {
    const item = document.createElement("li");
    const count = results[index];
    item.textContent = `${choice} : ${count} ${count > 1 ? "votes" : "vote"}`;
    return item;
  });

  panel.querySelector(".poll-results").replaceChildren(...items);
}
