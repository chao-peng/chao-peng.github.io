(() => {
  const feed = document.querySelector('[data-news-feed]');
  if (!feed) return;

  const en = feed.dataset.lang === 'en';
  const list = feed.querySelector('.news-list');
  const items = Array.from(list.children);
  const pageSize = Number(feed.dataset.pageSize);
  const pageCount = Math.ceil(items.length / pageSize);
  const pager = feed.querySelector('.news-pagination');
  let currentPage = 0;

  function setExpanded(button, expanded) {
    const body = document.getElementById(button.getAttribute('aria-controls'));
    const label = expanded
      ? en
        ? 'Hide details'
        : '收起详情'
      : en
        ? 'Show details'
        : '展开详情';
    body.hidden = !expanded;
    button.setAttribute('aria-expanded', String(expanded));
    button.setAttribute('aria-label', label);
    button.title = label;
  }

  list.querySelectorAll('[data-news-expand]').forEach((button) => {
    setExpanded(button, false);
    button.hidden = false;
  });
  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-news-expand]');
    if (button)
      setExpanded(button, button.getAttribute('aria-expanded') !== 'true');
  });

  if (!pager) return;
  const prev = pager.querySelector('[data-news-prev]');
  const next = pager.querySelector('[data-news-next]');
  const status = pager.querySelector('.news-page-status');
  function showPage(index) {
    const focused = document.activeElement;
    currentPage = index;
    const first = index * pageSize;
    items.forEach((item, position) => {
      item.hidden = position < first || position >= first + pageSize;
    });
    prev.disabled = index === 0;
    next.disabled = index === pageCount - 1;
    // Reserve the largest page number's width so the toolbar never wraps mid-sequence.
    const pageNumber = String(index + 1).padStart(String(pageCount).length, '\u2007');
    status.textContent = en
      ? `Page ${pageNumber} of ${pageCount}`
      : `第 ${pageNumber} 页，共 ${pageCount} 页`;
    if (focused === next && next.disabled) prev.focus({ preventScroll: true });
    if (focused === prev && prev.disabled) next.focus({ preventScroll: true });
  }
  prev.addEventListener('click', () => showPage(currentPage - 1));
  next.addEventListener('click', () => showPage(currentPage + 1));
  showPage(0);
  pager.hidden = false;
})();
