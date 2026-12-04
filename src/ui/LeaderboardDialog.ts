import { LeaderboardStore, MAX_NAME_LENGTH } from '../storage/LeaderboardStore';
import type { DifficultyName } from '../types/gameTypes';

const store = new LeaderboardStore();

export function showLeaderboard(difficulty: DifficultyName, score?: number): () => void {
  const dialog = document.createElement('dialog');
  dialog.className = 'leaderboard';
  dialog.setAttribute('aria-labelledby', 'leaderboard-title');
  dialog.innerHTML = `
    <h2 id="leaderboard-title">Top 10 scores</h2>
    <p class="leaderboard-mode"></p>
    <form hidden>
      <label for="leaderboard-name">Player name</label>
      <div class="leaderboard-entry">
        <input id="leaderboard-name" name="player" required autocomplete="off">
        <button type="submit">Save score</button>
      </div>
      <p role="status"></p>
    </form>
    <p class="leaderboard-empty" hidden>No scores yet.</p>
    <table hidden>
      <thead><tr><th scope="col">Rank</th><th scope="col">Player</th><th scope="col">Score</th></tr></thead>
      <tbody></tbody>
    </table>
    <button type="button" class="leaderboard-close">Close</button>`;

  const form = dialog.querySelector('form')!;
  const input = dialog.querySelector('input')!;
  const closeButton = dialog.querySelector<HTMLButtonElement>('.leaderboard-close')!;
  const table = dialog.querySelector('table')!;
  const empty = dialog.querySelector<HTMLParagraphElement>('.leaderboard-empty')!;
  const status = form.querySelector('[role="status"]')!;
  dialog.querySelector('.leaderboard-mode')!.textContent =
    difficulty[0].toUpperCase() + difficulty.slice(1) + ' · This browser';
  input.maxLength = MAX_NAME_LENGTH;

  function render(): void {
    const entries = store.list(difficulty);
    const body = table.tBodies[0];
    body.replaceChildren();
    entries.forEach(({ name, score: points }, index) => {
      const row = body.insertRow();
      row.insertCell().textContent = String(index + 1);
      row.insertCell().textContent = name;
      row.insertCell().textContent = points.toLocaleString();
    });
    table.hidden = entries.length === 0;
    empty.hidden = entries.length !== 0;
  }

  if (score !== undefined && store.qualifies(difficulty, score)) {
    form.hidden = false;
    status.textContent = `Your score: ${score.toLocaleString()}`;
    input.addEventListener('input', () => input.setCustomValidity(''));
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (input.disabled) return;
      if (!input.value.trim()) {
        input.setCustomValidity('Enter a player name.');
        input.reportValidity();
        return;
      }
      const saved = store.submit(difficulty, input.value, score);
      input.disabled = true;
      form.querySelector('button')!.disabled = true;
      status.textContent = saved ? 'Score added to the table.' : 'This score no longer ranks in the top 10.';
      render();
      closeButton.focus();
    });
  }

  render();
  // Name entry owns keyboard events while the game is behind the modal.
  dialog.addEventListener('keydown', (event) => event.stopPropagation());
  dialog.addEventListener('keyup', (event) => event.stopPropagation());
  closeButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
  // Keep the touch keyboard closed until the player taps the name field.
  closeButton.focus();
  return () => {
    dialog.close();
    dialog.remove();
  };
}
