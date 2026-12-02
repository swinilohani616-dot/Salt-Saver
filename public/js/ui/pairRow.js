/**
 * One row of search results (core/pairs.js decides the rows): the branded medicine on the left, the
 * Jan Aushadhi generic it was matched with on the right, side by side, and ONE Add to Basket button
 * under both. The cards themselves are the usual medicine cards (ui/medicineCard.js), drawn without
 * their own button.
 *
 * The visitor picks the medicine to add, with the choices above the button or by clicking a card; the
 * picked card is outlined in its own colour. Only that medicine goes into the basket: the generic,
 * compared with the brand beside it, or the brand itself at its MRP. While one medicine of the pair is
 * in the basket the pair says so and offers Remove instead, so nothing is added twice. A medicine
 * whose price the server could not fetch cannot be picked. The basket is the only record of what is
 * added: the row works it out again from the basket every time the basket changes (slot.refresh).
 */
import { el, icon, renderInto } from './dom.js';
import { brandLine, hasFetchedPrice } from '../core/comparison.js';
import { formatINR } from '../core/sanitize.js';
import { toPaise } from '../../shared/core/savings.js';

/** Clicks on these inside a card do their own job and do not pick the card. */
const OWN_CLICK = 'a, button, input, select, textarea, label, summary, form';

const canPick = (p) => (p.isJanAushadhi ? hasFetchedPrice(p) && p.price.amount > 0 : !!brandLine(p));
const priceText = (p) => (!hasFetchedPrice(p) ? 'Price Unavailable' : p.price.amount === 0 ? 'Free' : formatINR(toPaise(p.price.amount)));
const kindText = (p) => (p.isJanAushadhi ? 'Generic' : 'Branded');

/**
 * @param {{key:string}} row
 * @param {{brand:{product:object, node:HTMLElement}|null, generics:Array<{product:object, node:HTMLElement}>}} cards
 * @param {{basket:object[], canAdd:boolean, onAdd:(p:object) => void, onRemove:(p:object) => void, onPrint:() => void}} ctx
 */
export function pairRow(row, cards, ctx) {
  const id = `pair-${row.key.replace(/[^a-z0-9]+/gi, '-')}`;
  const options = [cards.brand, ...cards.generics].filter(Boolean);
  const products = options.map((o) => o.product);
  const holders = new Map();
  let picked = products.find((p) => p.isJanAushadhi && canPick(p)) ?? products.find(canPick) ?? null;
  let inBasket = null;
  let drawn;

  const holder = ({ product, node }) => {
    const h = el('div', {
      class: `pair-card ${product.isJanAushadhi ? 'is-generic' : 'is-brand'}`,
      onClick: (event) => {
        if (!event.target.closest(OWN_CLICK)) choose(product);
      },
    }, node);
    holders.set(product.id, h);
    return h;
  };
  const empty = (text) => el('p', { class: 'pair-empty' }, icon('info-circle', 'me-2'), text);

  const radios = new Map();
  const choice = el('fieldset', { class: 'pair-pick' },
    el('legend', { class: 'pair-pick-label' }, 'Choose one to add'),
    el('div', { class: 'pair-options' }, products.map((p) => {
      const input = el('input', { type: 'radio', class: 'pair-radio', name: id, value: p.id, onChange: () => choose(p) });
      radios.set(p.id, input);
      return el('label', { class: `pair-option ${p.isJanAushadhi ? 'is-generic' : 'is-brand'}` },
        input,
        el('span', { class: 'pair-option-kind' }, kindText(p)),
        el('span', { class: 'pair-option-name' }, p.name),
        el('span', { class: `pair-option-price${hasFetchedPrice(p) ? '' : ' is-missing'}` }, priceText(p)));
    })));
  const button = el('div', { class: 'pair-button action-slot' });
  const slot = el('div', { class: 'pair-action basket-slot' }, ctx.canAdd ? choice : null, button);

  function choose(p) {
    if (!ctx.canAdd || inBasket || !canPick(p)) return;
    picked = p;
    show();
  }

  /** Radios, outlines and the button, from what is picked and what is in the basket. */
  function show(animate = false) {
    const current = inBasket ?? picked;
    for (const p of products) {
      const r = radios.get(p.id);
      r.checked = p === current;
      r.disabled = !!inBasket || !canPick(p);
      holders.get(p.id)?.classList.toggle('is-selected', ctx.canAdd && p === current);
      holders.get(p.id)?.classList.toggle('is-pickable', ctx.canAdd && !inBasket && canPick(p));
    }
    const focusKey = `${id}-button`;
    if (!ctx.canAdd) {
      renderInto(button, el('button', { type: 'button', class: 'btn btn-compare', dataset: { focusKey }, onClick: ctx.onPrint }, icon('printer', 'me-2'), 'Print Comparison'));
    } else if (inBasket) {
      renderInto(button,
        el('button', { type: 'button', class: `btn btn-compare is-added${animate ? ' is-just-added' : ''}`, dataset: { focusKey }, aria: { disabled: 'true', label: `${inBasket.name} is in your basket` } }, icon('check2', 'me-2'), 'Added to Basket'),
        el('div', { class: 'card-links' },
          el('span', { class: 'pair-in-basket' }, `${kindText(inBasket)}: ${inBasket.name}`),
          el('a', { href: 'cart.html' }, 'View basket'),
          el('button', { type: 'button', class: 'btn btn-link', aria: { label: `Remove ${inBasket.name} from your basket` }, onClick: () => ctx.onRemove(inBasket) }, 'Remove')));
    } else {
      renderInto(button,
        el('button', { type: 'button', class: 'btn btn-compare', disabled: !picked, dataset: { focusKey }, aria: { label: picked ? `Add ${picked.name} to your basket` : 'Add to Basket: no medicine with a listed price' }, onClick: () => picked && ctx.onAdd(picked) },
          icon('plus-circle', 'me-2'), 'Add to Basket'),
        !picked && el('div', { class: 'card-links' }, el('span', { class: 'action-hint' }, 'No listed price to add')));
    }
  }

  slot.refresh = (items) => {
    inBasket = products.find((p) => items.some((i) => i.alternativeId === p.id)) ?? null;
    const key = inBasket?.id ?? '';
    if (key === drawn) return;
    const animate = drawn !== undefined && !!inBasket;
    drawn = key;
    show(animate);
  };

  const node = el('div', { class: 'pair-row', role: 'group', aria: { label: cards.brand ? `${cards.brand.product.name} and its generic` : `${products[0].name}` } },
    el('div', { class: 'pair-cards' },
      el('div', { class: 'pair-side is-brand-side' }, cards.brand ? holder(cards.brand) : empty('No branded medicine of this formulation is listed.')),
      el('div', { class: 'pair-side is-generic-side' }, cards.generics.length ? cards.generics.map(holder) : empty('No Jan Aushadhi generic with the same salt, strength, form and release type is listed.'))),
    slot);
  slot.refresh(ctx.basket); // after the cards are in place, so the picked one is outlined from the start
  return node;
}
