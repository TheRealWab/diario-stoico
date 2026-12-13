// Finestre di dialogo e avvisi.

import { h } from './dom.js';

let dialogCounter = 0;

/**
 * Mostra una finestra modale. `actions`: [{ label, value, kind: 'primary' | 'danger' | 'ghost', autofocus }].
 * Si risolve con il `value` del pulsante premuto, oppure null se si chiude (Esc, indietro, tocco fuori).
 * Queste finestre non contengono campi da compilare: toccando fuori si chiudono senza perdere nulla.
 */
export function showDialog({ title, body = [], actions }) {
  return new Promise((resolve) => {
    const titleId = `dialog-title-${++dialogCounter}`;
    const dlg = h(
      'dialog',
      { class: 'dialog', 'aria-labelledby': titleId, closedby: 'any' },
      h('h1', { class: 'dialog-title', id: titleId }, title),
      h('div', { class: 'dialog-body' }, body),
      h(
        'div',
        { class: 'dialog-actions' },
        actions.map((a) =>
          h('button', { type: 'button', class: `btn btn-${a.kind ?? 'ghost'}`, autofocus: !!a.autofocus, onclick: () => dlg.close(a.value) }, a.label),
        ),
      ),
    );
    dlg.addEventListener('close', () => {
      resolve(dlg.returnValue || null);
      dlg.remove();
    });
    document.body.append(dlg);
    dlg.showModal();
  });
}

/** Chiede conferma. Si risolve con true/false. */
export async function confirmDialog({ title, text, confirmLabel, danger = false, cancelLabel = 'Annulla' }) {
  const answer = await showDialog({
    title,
    body: [h('p', {}, text)],
    actions: [
      { label: confirmLabel, value: 'yes', kind: danger ? 'danger' : 'primary' },
      // se la conferma cancella qualcosa, il pulsante già selezionato è quello che non fa danni
      { label: cancelLabel, value: 'no', kind: 'ghost', autofocus: danger },
    ],
  });
  return answer === 'yes';
}

export function messageDialog({ title, text, items = [] }) {
  return showDialog({
    title,
    body: [h('p', {}, text), items.length ? h('ul', { class: 'dialog-list' }, items.map((i) => h('li', {}, i))) : null],
    actions: [{ label: 'Ok', value: 'ok', kind: 'primary' }],
  });
}

let toastEl = null;
let toastTimer = null;
let toastEndsAt = 0; // quando sparirà l'avviso da solo (0: resta finché non lo si usa)
let toastPaused = false;
let toastLeft = 0; // quanto mancava quando si è messo in pausa

/** Quanto resta un avviso senza pulsante: almeno 4 secondi, di più se il testo è lungo (il tempo di leggerlo). */
export const toastTime = (message) => Math.max(4000, Math.min(9000, String(message).length * 60));

/**
 * Avviso discreto in basso. Se ha una durata, il conto si ferma mentre ci si appoggia il dito o il cursore,
 * o mentre il pulsante ha il fuoco: nessuno deve vedersi sparire «Annulla» proprio mentre lo sta per toccare.
 *
 * Con `actionLabel` resta finché non lo si usa o lo si chiude, a meno di dare una durata
 * (`duration`, in millisecondi): è il caso di «Annulla», che ha senso solo per qualche secondo.
 */
export function toast(message, { actionLabel, onAction, sticky = false, duration = null } = {}) {
  if (!toastEl) {
    toastEl = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite' });
    for (const type of ['pointerenter', 'focusin']) toastEl.addEventListener(type, pauseToast);
    for (const type of ['pointerleave', 'focusout']) toastEl.addEventListener(type, resumeToast);
    document.body.append(toastEl);
  }
  clearTimeout(toastTimer);
  toastEndsAt = 0;
  toastPaused = false;
  // (replaceChildren scriverebbe «null» come testo: i nodi vuoti si tolgono prima)
  toastEl.replaceChildren(
    ...[
      h('span', { class: 'toast-text' }, message),
      actionLabel
        ? h('button', { type: 'button', class: 'toast-action', onclick: () => { hide(); onAction?.(); } }, actionLabel)
        : null,
    ].filter(Boolean),
  );
  toastEl.classList.add('is-visible');
  const time = duration || (!sticky && !actionLabel ? toastTime(message) : 0);
  if (time) startToastTimer(time);

  function hide() {
    hideToast();
  }
}

function startToastTimer(ms) {
  clearTimeout(toastTimer);
  toastEndsAt = Date.now() + ms;
  toastTimer = setTimeout(hideToast, ms);
}

function pauseToast() {
  if (!toastEndsAt || toastPaused) return;
  toastPaused = true;
  toastLeft = Math.max(0, toastEndsAt - Date.now());
  clearTimeout(toastTimer);
}

function resumeToast(event) {
  if (!toastPaused) return;
  // il fuoco passa da un elemento all'altro dentro l'avviso, o il dito si stacca mentre il pulsante ha il fuoco: resta in pausa
  if (event.type === 'focusout' && toastEl.contains(event.relatedTarget)) return;
  if (event.type === 'pointerleave' && toastEl.contains(document.activeElement)) return;
  toastPaused = false;
  startToastTimer(Math.max(toastLeft, 3000)); // dopo la pausa almeno 3 secondi per decidere
}

export function hideToast() {
  clearTimeout(toastTimer);
  toastEndsAt = 0;
  toastPaused = false;
  toastEl?.classList.remove('is-visible');
}
