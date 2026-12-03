declare global {
  interface Window {
    siteDialogsBound?: boolean;
  }
}

export function openDialog(id: string): HTMLDialogElement | null {
  const dialog = document.getElementById(id);
  if (!(dialog instanceof HTMLDialogElement)) return null;
  if (!dialog.open) dialog.showModal();
  return dialog;
}

export function initDialogs(): void {
  if (window.siteDialogsBound) return;
  window.siteDialogsBound = true;

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const opener = target.closest<HTMLElement>('[data-dialog-open]');
    if (opener?.dataset.dialogOpen) {
      event.preventDefault();
      openDialog(opener.dataset.dialogOpen);
      return;
    }

    const closer = target.closest<HTMLElement>('[data-dialog-close]');
    if (closer) {
      closer.closest('dialog')?.close();
      return;
    }

    // A click on the dialog itself is a click on the backdrop (the panel stops it).
    if (target instanceof HTMLDialogElement) target.close();
  });
}
