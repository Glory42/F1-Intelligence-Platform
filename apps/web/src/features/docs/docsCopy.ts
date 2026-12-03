const BUTTON_LABEL = 'Copy';

function flash(button: HTMLButtonElement, text: string): void {
  button.textContent = text;
  button.dataset.state = text === 'Copied' ? 'copied' : 'failed';
  const status = document.querySelector<HTMLElement>('[data-docs-copy-status]');
  if (status) status.textContent = text === 'Copied' ? 'Code copied' : 'Copy failed';
  window.setTimeout(() => {
    button.textContent = BUTTON_LABEL;
    delete button.dataset.state;
    if (status) status.textContent = '';
  }, 1500);
}

function decorate(article: Element): void {
  article.querySelectorAll('pre').forEach((pre) => {
    if (pre.closest('.docs-pre-wrapper')) return;
    const wrapper = document.createElement('div');
    wrapper.className = 'docs-pre-wrapper';
    pre.parentNode?.insertBefore(wrapper, pre);
    wrapper.appendChild(pre);

    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.docsCopy = '';
    button.className = 'docs-copy-button';
    button.textContent = BUTTON_LABEL;
    button.setAttribute('aria-label', 'Copy code');
    wrapper.appendChild(button);
  });
}

export function initDocsCopy(): void {
  document.querySelectorAll('.doc-prose').forEach(decorate);
}

document.addEventListener('astro:page-load', initDocsCopy);

document.addEventListener('click', (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const button = target.closest<HTMLButtonElement>('[data-docs-copy]');
  if (!button) return;
  const code = button.closest('.docs-pre-wrapper')?.querySelector('pre code')?.textContent
    ?? button.closest('.docs-pre-wrapper')?.querySelector('pre')?.textContent
    ?? '';
  void navigator.clipboard.writeText(code).then(() => flash(button, 'Copied')).catch(() => flash(button, 'Copy failed'));
});
