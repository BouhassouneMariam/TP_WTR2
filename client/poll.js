let countdownTimer;

function withPollDeadline(state) {
  if (state === null) {
    return null;
  }

  const { remainingMs, ...pollState } = state;
  return { ...pollState, deadline: remainingMs === null ? null : performance.now() + remainingMs };
}

function renderPoll(panel, state) {
  clearInterval(countdownTimer);
  panel.hidden = state === null;
  if (state === null) {
    return;
  }

  const { poll, results, deadline } = state;
  panel.querySelector(".poll-question").textContent = poll.question;
  panel.querySelector(".poll-status").textContent = poll.open ? "Sondage ouvert" : "Résultats finaux";

  const countdown = panel.querySelector(".poll-countdown");
  countdown.hidden = !poll.open || deadline === null;
  if (!countdown.hidden) {
    const updateCountdown = () => {
      const seconds = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
      countdown.textContent = `${seconds} s avant la clôture`;
      if (seconds === 0) {
        clearInterval(countdownTimer);
      }
    };

    countdownTimer = setInterval(updateCountdown, 250);
    updateCountdown();
  }

  const items = poll.choices.map((choice, index) => {
    const item = document.createElement("li");
    const count = results[index];
    item.textContent = `${choice} : ${count} ${count > 1 ? "votes" : "vote"}`;
    return item;
  });

  panel.querySelector(".poll-results").replaceChildren(...items);
}
