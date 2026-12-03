(() => {
  'use strict';

  if (!window.HTMLDialogElement || typeof HTMLDialogElement.prototype.showModal !== 'function') return;

  const create = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const digits = value => String(value).replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632)
    .replace(/[۰-۹]/g, c => c.charCodeAt(0) - 1776);
  const normalize = value => digits(value).normalize('NFKD').toLowerCase()
    .replace(/[\p{M}ـ]/gu, '').replace(/[ٱ]/g, 'ا').replace(/[ىئ]/g, 'ي')
    .replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/\s+/g, ' ').trim();
  const hintFor = control => {
    const referenced = (control.getAttribute('aria-labelledby') || '').split(/\s+/)
      .map(id => document.getElementById(id)?.textContent.trim()).filter(Boolean).join(' ');
    if (referenced || control.ariaLabel) return referenced || control.ariaLabel;
    const labels = [...control.labels].map(label => {
      const clone = label.cloneNode(true);
      clone.querySelectorAll('select, input, textarea, button').forEach(node => node.remove());
      return clone.textContent.trim();
    }).filter(Boolean);
    return labels.join(' ') || control.title || 'اختيار من القائمة';
  };
  const eligible = select => select instanceof HTMLSelectElement && !select.multiple && select.size <= 1;
  const choiceEnabled = option => Boolean(option) && !option.disabled && !option.hidden &&
    !option.closest('optgroup[disabled],optgroup[hidden]');

  const popup = create('dialog', 'pk-picker');
  popup.id = 'pk-select-picker';
  popup.setAttribute('aria-labelledby', 'pk-select-heading');
  popup.dir = 'rtl';
  const header = create('header', 'pk-pick-header');
  const heading = create('h2');
  heading.id = 'pk-select-heading';
  const dismiss = create('button', 'pk-pick-dismiss', 'إغلاق');
  dismiss.type = 'button';
  const field = create('label', 'pk-pick-field');
  const glass = create('span', 'pk-pick-glass');
  glass.setAttribute('aria-hidden', 'true');
  const query = create('input', 'pk-pick-query');
  Object.assign(query, {type:'text', autocomplete:'off', spellcheck:false, placeholder:'ابحث بالاسم أو الكود'});
  query.setAttribute('role', 'combobox');
  query.setAttribute('aria-autocomplete', 'list');
  query.setAttribute('aria-controls', 'pk-select-results');
  query.setAttribute('enterkeyhint', 'done');
  const options = create('div', 'pk-pick-options');
  options.id = 'pk-select-results';
  options.setAttribute('role', 'listbox');
  options.setAttribute('aria-labelledby', heading.id);
  const feedback = create('p', 'pk-pick-feedback');
  feedback.setAttribute('role', 'status');
  feedback.setAttribute('aria-atomic', 'true');
  header.append(heading, dismiss);
  field.append(glass, query);
  popup.append(header, field, options, feedback);

  let select = null, available = [], matches = [], active = -1;
  const current = () => select?.isConnected && !select.matches(':disabled') &&
    !select.closest('[hidden], dialog:not([open]), details:not([open])') && eligible(select);

  function syncActive(scroll) {
    const old = options.querySelector('[data-active]');
    if (old) old.removeAttribute('data-active');
    const row = options.children[active];
    if (!row) { query.removeAttribute('aria-activedescendant'); return; }
    row.setAttribute('data-active', '');
    query.setAttribute('aria-activedescendant', row.id);
    if (scroll) row.scrollIntoView?.({block:'nearest'});
  }

  function filter() {
    const words = normalize(query.value).split(' ').filter(Boolean);
    matches = available.filter(item => words.every(word => item.search.includes(word)));
    const fragment = document.createDocumentFragment();
    for (const [index, item] of matches.entries()) {
      const row = create('div', 'pk-pick-option');
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', String(item.option.selected));
      row.id = 'pk-choice-' + index;
      row.dataset.index = index;
      const copy = create('span', 'pk-pick-copy');
      copy.append(create('span', '', item.label));
      if (item.group || item.showCode) {
        const detail = create('small');
        if (item.group) detail.append(item.group);
        if (item.group && item.showCode) detail.append(' · ');
        if (item.showCode) detail.append(create('bdi', '', digits(item.option.value)));
        copy.append(detail);
      }
      row.append(copy);
      if (item.option.selected) {
        const tick = create('span', 'pk-pick-tick');
        tick.setAttribute('aria-hidden', 'true'); row.append(tick);
      }
      fragment.append(row);
    }
    options.replaceChildren(fragment);
    active = words.length ? 0 : matches.findIndex(item => item.option.selected);
    if (active < 0 && matches.length) active = 0;
    if (!matches.length) active = -1;
    syncActive(!words.length);
    feedback.textContent = matches.length ? 'النتائج ' + matches.length : 'لا توجد نتائج';
    feedback.classList.toggle('pk-pick-empty', !matches.length);
  }

  function loadOptions() {
    if (!current()) { close(); return; }
    const labels = new Set(), duplicate = new Set();
    available = [...select.options].filter(choiceEnabled).map(option => {
      const label = digits(option.label.trim()) || 'بدون تحديد';
      const group = digits(option.closest('optgroup')?.label || '');
      const key = normalize(label);
      if (labels.has(key)) duplicate.add(key);
      labels.add(key);
      return {option, label, group, key, search:normalize([label, option.value, group].join(' '))};
    });
    for (const item of available) {
      item.showCode = Boolean(item.option.value) && item.label !== item.option.value &&
        (duplicate.has(item.key) || /^[a-z]{1,8}[-_]?\d+$/i.test(item.option.value));
    }
    filter();
  }

  function viewport() {
    if (!popup.open || !window.visualViewport) return;
    const v = window.visualViewport;
    popup.style.setProperty('--pk-available-height', v.height + 'px');
    popup.style.setProperty('--pk-bottom-inset', Math.max(0, innerHeight - v.offsetTop - v.height) + 'px');
  }

  function clear() {
    if (select) select.setAttribute('aria-expanded', 'false');
    select = null; available = []; matches = []; active = -1;
    query.value = '';
    query.setAttribute('aria-expanded', 'false');
    query.removeAttribute('aria-activedescendant');
    options.replaceChildren();
    feedback.textContent = '';
  }

  function close() {
    if (popup.open) popup.close();
    clear();
  }

  function open(control, text = '') {
    if (!eligible(control) || control.matches(':disabled')) return;
    select = control;
    if (!current()) { clear(); return; }
    heading.textContent = hintFor(control);
    query.setAttribute('aria-label', 'بحث في ' + heading.textContent);
    query.value = text;
    query.setAttribute('aria-expanded', 'true');
    control.setAttribute('aria-expanded', 'true');
    if (!popup.open) popup.showModal();
    viewport();
    query.focus({preventScroll:true});
    loadOptions();
  }

  function choose(index) {
    const control = select, option = matches[index]?.option;
    if (!current()) { close(); return; }
    if (!choiceEnabled(option) || option.closest('select') !== control) return;
    const changed = control.selectedIndex !== option.index;
    control.selectedIndex = option.index;
    close();
    if (changed) {
      control.dispatchEvent(new Event('input', {bubbles:true}));
      control.dispatchEvent(new Event('change', {bubbles:true}));
    }
  }

  query.addEventListener('input', filter);
  query.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      if (active >= 0) choose(active);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (matches.length) {
        active = (active + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length;
        syncActive(true);
      }
    }
  });
  dismiss.addEventListener('click', close);
  popup.addEventListener('cancel', event => { event.preventDefault(); close(); });
  popup.addEventListener('close', () => { if (!popup.open) clear(); });
  popup.addEventListener('click', event => {
    if (event.target === popup) {
      const box = popup.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) close();
    }
  });
  options.addEventListener('click', event => {
    const row = event.target.closest('[role="option"]');
    if (row) choose(Number(row.dataset.index));
  });
  window.visualViewport?.addEventListener('resize', viewport);
  window.visualViewport?.addEventListener('scroll', viewport);

  function mark(control) {
    if (eligible(control)) {
      control.setAttribute('aria-haspopup', 'dialog');
      control.setAttribute('aria-controls', popup.id);
      control.setAttribute('aria-expanded', select === control ? 'true' : 'false');
    }
  }
  function scan(root) {
    if (root instanceof HTMLSelectElement) mark(root);
    else root.querySelectorAll?.('select').forEach(mark);
  }
  function start() {
    document.body.append(popup); scan(document);
    new MutationObserver(records => {
      let changed = false;
      for (const item of records) {
        if (popup.contains(item.target)) continue;
        if (item.type === 'childList') item.addedNodes.forEach(scan);
        if (item.type === 'attributes' && (item.attributeName === 'size' || item.attributeName === 'multiple')) mark(item.target);
        if (select && (select === item.target || select.contains(item.target))) changed = true;
      }
      if (select && !current()) close();
      else if (select && changed) loadOptions();
    }).observe(document.body, {subtree:true, childList:true, characterData:true, attributes:true,
      attributeFilter:['disabled','hidden','open','label','selected','value','multiple','size']});
  }
  document.addEventListener('pointerdown', event => {
    if (!eligible(event.target) || event.target.matches(':disabled') || event.button !== 0) return;
    event.preventDefault();
    event.target.focus({preventScroll:true});
  }, true);
  document.addEventListener('mousedown', event => {
    if (event.button === 0 && eligible(event.target) && !event.target.matches(':disabled')) event.preventDefault();
  }, true);
  document.addEventListener('click', event => {
    if (!eligible(event.target) || event.button !== 0 || event.target.matches(':disabled')) return;
    event.preventDefault();
    open(event.target);
  }, true);
  document.addEventListener('keydown', event => {
    if (!eligible(event.target) || event.target.matches(':disabled') || event.isComposing || event.ctrlKey || event.metaKey) return;
    const trigger = ['Enter',' ','ArrowDown','ArrowUp','F4'].includes(event.key);
    const typing = !event.altKey && event.key.length === 1;
    if (trigger || typing) {
      event.preventDefault(); open(event.target, trigger ? '' : event.key);
    }
  }, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true});
  else start();
})();
