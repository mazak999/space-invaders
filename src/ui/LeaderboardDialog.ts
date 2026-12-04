import { LEADERBOARD_SIZE, LeaderboardStore, MAX_NAME_LENGTH, type LeaderboardEntry } from '../storage/LeaderboardStore';
import { SharedLeaderboard } from '../storage/SharedLeaderboard';
import type { DifficultyName } from '../types/gameTypes';

const store = new LeaderboardStore();
const endpoint = import.meta.env.VITE_LEADERBOARD_URL?.trim();
const shared = endpoint ? new SharedLeaderboard(endpoint) : undefined;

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
    <p class="leaderboard-loading" role="status" hidden></p>
    <button type="button" class="leaderboard-retry" hidden>Retry</button>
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
  const loading = dialog.querySelector<HTMLParagraphElement>('.leaderboard-loading')!;
  const retry = dialog.querySelector<HTMLButtonElement>('.leaderboard-retry')!;
  const submit = form.querySelector('button')!;
  const controller = new AbortController();
  let pending: { id: string; name: string; score: number } | undefined;
  let submissionFinished = false;
  dialog.querySelector('.leaderboard-mode')!.textContent =
    difficulty[0].toUpperCase() + difficulty.slice(1) + (shared ? ' · Shared leaderboard' : ' · This browser');
  input.maxLength = MAX_NAME_LENGTH;

  function render(entries: LeaderboardEntry[]): void {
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

  function showForm(qualifies: boolean): void {
    if (score === undefined || submissionFinished) return;
    form.hidden = !qualifies;
    status.textContent = shared
      ? `Your score: ${score.toLocaleString()}. Your display name will be public.`
      : `Your score: ${score.toLocaleString()}`;
  }

  async function loadShared(): Promise<void> {
    if (!shared) return;
    retry.hidden = true;
    loading.hidden = false;
    loading.textContent = 'Loading shared scores…';
    try {
      const entries = await shared.list(difficulty, controller.signal);
      if (controller.signal.aborted) return;
      render(entries);
      loading.hidden = true;
      showForm(score !== undefined && score > 0 &&
        (entries.length < LEADERBOARD_SIZE || score > entries[LEADERBOARD_SIZE - 1].score));
    } catch {
      if (controller.signal.aborted) return;
      loading.textContent = 'Shared scores are unavailable.';
      retry.hidden = false;
    }
  }

  retry.addEventListener('click', () => void loadShared());
  input.addEventListener('input', () => input.setCustomValidity(''));
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (score === undefined || submit.disabled) return;
    if (!input.value.trim()) {
      input.setCustomValidity('Enter a player name.');
      input.reportValidity();
      return;
    }

    input.readOnly = true;
    submit.disabled = true;
    let saved: boolean;
    try {
      if (shared) {
        pending ??= { id: crypto.randomUUID(), name: input.value.trim(), score };
        status.textContent = 'Saving score…';
        saved = await shared.submit(difficulty, pending, controller.signal);
      } else {
        saved = store.submit(difficulty, input.value, score);
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      status.textContent = error instanceof Error ? error.message : 'Could not save your score.';
      submit.disabled = false;
      return;
    }
    if (controller.signal.aborted) return;
    submissionFinished = true;
    input.disabled = true;
    status.textContent = saved ? 'Score added to the table.' : 'This score no longer ranks in the top 10.';
    if (shared) void loadShared();
    else render(store.list(difficulty));
    closeButton.focus();
  });

  if (shared) void loadShared();
  else {
    render(store.list(difficulty));
    showForm(score !== undefined && store.qualifies(difficulty, score));
  }
  // Name entry owns keyboard events while the game is behind the modal.
  dialog.addEventListener('keydown', (event) => event.stopPropagation());
  dialog.addEventListener('keyup', (event) => event.stopPropagation());
  closeButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    controller.abort();
    dialog.remove();
  }, { once: true });
  document.body.append(dialog);
  dialog.showModal();
  // Keep the touch keyboard closed until the player taps the name field.
  closeButton.focus();
  return () => {
    controller.abort();
    dialog.close();
    dialog.remove();
  };
}
