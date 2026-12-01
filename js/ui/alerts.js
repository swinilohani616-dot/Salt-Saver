/**
 * Toasts, the storage banner and the confirm dialog (Bootstrap 5 components).
 * Bootstrap's JS bundle is loaded as a global before the app modules.
 */
import { el, icon, $ } from './dom.js';

const { Toast, Modal } = window.bootstrap;

/**
 * @param {string} message
 * @param {{variant?:'success'|'danger'|'info', action?:{label:string, onClick:() => void}, delay?:number, group?:string}} [options]
 *        group: a newer message replaces the one before it, instead of piling up over the page
 */
export function toast(message, { variant = 'success', action, delay = 5000, group } = {}) {
  if (!$('#toast-stack')) return; // a page without notifications (home.html)
  if (group) document.querySelectorAll(`#toast-stack [data-group="${group}"]`).forEach((old) => old.remove());
  const icons = { success: 'check-circle-fill', danger: 'exclamation-triangle-fill', info: 'info-circle-fill' };
  const body = el(
    'div',
    { class: 'd-flex align-items-center gap-2 toast-body' },
    icon(icons[variant] || icons.info, `text-${variant}`),
    el('span', { class: 'flex-grow-1' }, message),
    action &&
      el(
        'button',
        {
          type: 'button',
          class: 'btn btn-sm btn-outline-primary',
          onClick: () => {
            action.onClick();
            Toast.getInstance(node)?.hide();
          },
        },
        action.label,
      ),
    el('button', { type: 'button', class: 'btn-close', 'data-bs-dismiss': 'toast', aria: { label: 'Close' } }),
  );
  const node = el(
    'div',
    { class: 'toast', dataset: group ? { group } : {}, role: variant === 'danger' ? 'alert' : 'status', aria: { live: variant === 'danger' ? 'assertive' : 'polite', atomic: 'true' } },
    body,
  );
  $('#toast-stack').append(node);
  node.addEventListener('hidden.bs.toast', () => node.remove());
  Toast.getOrCreateInstance(node, { delay: action ? Math.max(delay, 6000) : delay }).show();
}

/** Closes every notification at once (Reset demo: an "Undo" from before the reset must not stay on screen). */
export function clearToasts() {
  document.querySelectorAll('#toast-stack .toast').forEach((node) => {
    Toast.getInstance(node)?.dispose();
    node.remove();
  });
}

export function showStorageBanner() {
  $('#storage-banner').hidden = false;
}

/**
 * In-page confirmation dialog.
 * @returns {Promise<boolean>}
 */
export function confirmDialog({ title, body, confirmLabel = 'Confirm', danger = false }) {
  const modalEl = $('#confirm-modal');
  $('#confirm-title', modalEl).textContent = title;
  $('#confirm-body', modalEl).textContent = body;
  const okBtn = $('#confirm-ok', modalEl);
  okBtn.textContent = confirmLabel;
  okBtn.className = `btn btn-lg ${danger ? 'btn-danger' : 'btn-primary'}`;

  const modal = Modal.getOrCreateInstance(modalEl);
  return new Promise((resolve) => {
    let confirmed = false;
    let opened = false; // Bootstrap ignores hide() while the dialog is still opening
    const onOk = () => {
      confirmed = true;
      if (opened) modal.hide();
    };
    const onShown = () => {
      opened = true;
      if (confirmed) modal.hide(); // confirmed during the opening animation: close now that it can
    };
    okBtn.addEventListener('click', onOk, { once: true });
    modalEl.addEventListener('shown.bs.modal', onShown, { once: true });
    modalEl.addEventListener(
      'hidden.bs.modal',
      () => {
        okBtn.removeEventListener('click', onOk);
        modalEl.removeEventListener('shown.bs.modal', onShown);
        resolve(confirmed);
      },
      { once: true },
    );
    modal.show();
  });
}
