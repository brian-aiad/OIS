export function bindCopy(
  button: HTMLButtonElement,
  status: HTMLElement,
  value: string,
  success: string,
  onSuccess?: () => void,
) {
  const es = document.documentElement.lang === 'es';
  button.addEventListener('click', async () => {
    if (button.getAttribute('aria-busy') === 'true') return;
    button.setAttribute('aria-busy', 'true');
    button.setAttribute('aria-disabled', 'true');
    status.dataset.copyState = 'pending';
    status.textContent = es ? 'Copiando…' : 'Copying…';
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      status.dataset.copyState = 'manual';
      status.textContent = es
        ? 'Seleccione y copie el texto manualmente. '
        : 'Select and copy the text manually. ';
      const text = document.createElement('span');
      text.textContent = value;
      status.append(text);
      return;
    } finally {
      button.removeAttribute('aria-busy');
      button.removeAttribute('aria-disabled');
    }
    status.dataset.copyState = 'success';
    status.textContent = success;
    onSuccess?.();
  });
}
