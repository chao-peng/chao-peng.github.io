(() => {
  const card = document.getElementById('citation-popover');
  if (!card) return;
  let activeLink;

  function dismiss(restoreFocus = false) {
    if (!activeLink) return;
    const link = activeLink;
    activeLink = null;
    link.setAttribute('aria-expanded', 'false');
    card.hidden = true;
    card.replaceChildren();
    if (restoreFocus) link.focus({ preventScroll: true });
  }

  function positionCard(link) {
    const gap = 8;
    const margin = 12;
    const anchor = link.getBoundingClientRect();
    const box = card.getBoundingClientRect();
    const height = document.documentElement.clientHeight;
    const width = document.documentElement.clientWidth;
    const below = height - anchor.bottom - gap - margin;
    const above = anchor.top - gap - margin;
    const top =
      below >= box.height || below >= above
        ? anchor.bottom + gap
        : anchor.top - gap - box.height;
    card.style.top =
      Math.max(margin, Math.min(top, height - box.height - margin)) + 'px';
    card.style.left =
      Math.max(margin, Math.min(anchor.left, width - box.width - margin)) +
      'px';
  }

  document.addEventListener('click', (event) => {
    const link = event.target.closest('[data-citation]');
    if (link) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      const template = document.getElementById(
        'citation-' + link.dataset.citation,
      );
      if (!template) return;
      event.preventDefault();
      const sameLink = activeLink === link;
      dismiss();
      if (sameLink) return;
      activeLink = link;
      card.replaceChildren(template.content.cloneNode(true));
      card.hidden = false;
      positionCard(link);
      link.setAttribute('aria-expanded', 'true');
      card.querySelector('.citation-close').focus({ preventScroll: true });
      return;
    }
    if (event.target.closest('.citation-close')) dismiss(true);
    else if (!card.contains(event.target)) dismiss();
  });

  document.addEventListener('keydown', (event) => {
    if (!activeLink) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      dismiss(true);
    }
    // Resume tabbing from the paper link that opened the card.
    if (event.key === 'Tab' && card.contains(event.target)) {
      const controls = card.querySelectorAll('button:not([disabled]), a[href]');
      if (event.shiftKey && event.target === controls[0]) {
        event.preventDefault();
        dismiss(true);
      } else if (
        !event.shiftKey &&
        event.target === controls[controls.length - 1]
      ) {
        dismiss(true);
      }
    }
  });
  document.addEventListener('focusin', (event) => {
    if (event.target !== activeLink && !card.contains(event.target)) dismiss();
  });
  window.addEventListener(
    'scroll',
    (event) => {
      if (!(event.target instanceof Node) || !card.contains(event.target))
        dismiss(card.contains(document.activeElement));
    },
    true,
  );
  window.addEventListener('resize', () =>
    dismiss(card.contains(document.activeElement)),
  );
})();
