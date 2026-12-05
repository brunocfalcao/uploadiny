export function isConfirmOpen(root = document) {
    return Boolean(root?.getElementById?.('confirm-dialog')?.open);
}

export function confirmAction(options, root = document) {
    const config = typeof options === 'string' ? { message: options } : (options ?? {});
    const dialog = root?.getElementById?.('confirm-dialog');
    if (!dialog || dialog.open) return Promise.resolve(false);

    const title = root.getElementById('confirm-dialog-title');
    const message = root.getElementById('confirm-dialog-message');
    const accept = root.getElementById('confirm-dialog-accept');
    const cancel = root.getElementById('confirm-dialog-cancel');

    if (title) title.textContent = config.title ?? 'Confirm action';
    if (message) message.textContent = config.message ?? '';
    if (cancel) cancel.textContent = config.cancelLabel ?? 'Cancel';
    if (accept) {
        accept.textContent = config.confirmLabel ?? 'Confirm';
        accept.classList.toggle('button-danger', config.danger !== false);
        accept.classList.toggle('button-primary', config.danger === false);
    }

    return new Promise(resolve => {
        let settled = false;
        const finish = result => {
            if (settled) return;
            settled = true;
            accept?.removeEventListener('click', onAccept);
            cancel?.removeEventListener('click', onCancel);
            dialog.removeEventListener('cancel', onDialogCancel);
            dialog.removeEventListener('click', onBackdropClick);
            if (dialog.open) dialog.close();
            resolve(result);
        };
        const onAccept = () => finish(true);
        const onCancel = () => finish(false);
        const onDialogCancel = event => {
            event.preventDefault();
            finish(false);
        };
        const onBackdropClick = event => {
            if (event.target === dialog) finish(false);
        };

        accept?.addEventListener('click', onAccept);
        cancel?.addEventListener('click', onCancel);
        dialog.addEventListener('cancel', onDialogCancel);
        dialog.addEventListener('click', onBackdropClick);

        dialog.showModal();
        (config.danger === false ? accept : cancel)?.focus?.();
    });
}
