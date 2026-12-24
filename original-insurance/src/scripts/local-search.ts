interface SearchControls {
  input: HTMLInputElement;
  clear: HTMLButtonElement;
  resultRegion: HTMLElement;
  results: () => HTMLElement[];
  update: () => void;
}

// Keep native search fields, links and disclosures. Arrow keys are shortcuts to visible results.
export function bindLocalSearch({ input, clear, resultRegion, results, update }: SearchControls) {
  function refresh() {
    clear.disabled = !input.value;
    update();
  }
  function reset() {
    input.value = '';
    input.focus();
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function clearOnEscape(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !input.value || event.isComposing) return;
    event.preventDefault();
    reset();
  }
  input.addEventListener('input', refresh);
  clear.addEventListener('click', reset);
  clear.addEventListener('keydown', clearOnEscape);
  input.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    clearOnEscape(event);
    if (!input.value.trim() || !['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key)) return;
    const items = results();
    const destination = event.key === 'ArrowUp' ? items.at(-1) : items[0];
    if (destination) {
      event.preventDefault();
      destination.focus();
    }
  });
  resultRegion.addEventListener('keydown', (event) => {
    if (event.isComposing || !input.value.trim()) return;
    clearOnEscape(event);
    if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    const items = results();
    const index = items.indexOf(event.target as HTMLElement);
    if (index < 0) return;
    event.preventDefault();
    const next = index + (event.key === 'ArrowUp' ? -1 : 1);
    if (next < 0) input.focus();
    else items[next]?.focus();
  });
  input.disabled = false;
  refresh();
}
