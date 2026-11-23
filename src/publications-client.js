(() => {
  document.getElementById('publication-results')?.addEventListener('click', (event) => {
    // Native controls handle their own clicks. Allow readers to select and copy text.
    if (event.target.closest('a, button, summary, .bib-source') || window.getSelection()?.toString()) return;
    const brief = event.target.closest('.publication-card')?.querySelector('.paper-brief');
    if (brief) brief.open = !brief.open;
  });

  const search = document.getElementById('publication-search');
  if (search) {
    const buttons = document.querySelectorAll('[data-topic]');
    const groups = document.querySelectorAll('.publication-year');
    const status = document.querySelector('.result-count');
    let selectedTopic = '';
    function updateResults() {
      const terms = search.value
        .normalize('NFKC')
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean);
      let total = 0;
      for (const group of groups) {
        let matches = 0;
        for (const card of group.querySelectorAll('.publication-card')) {
          const matchesTopic =
            !selectedTopic ||
            card.dataset.topics.split(' ').includes(selectedTopic);
          const text = card.dataset.search.normalize('NFKC').toLowerCase();
          card.hidden =
            !matchesTopic || !terms.every((term) => text.includes(term));
          if (!card.hidden) matches++;
        }
        group.hidden = matches === 0;
        total += matches;
      }
      status.dataset.empty = String(total === 0);
      status.textContent =
        status.dataset.locale === 'zh'
          ? `${total} 篇论文`
          : `${total} publication${total === 1 ? '' : 's'}`;
      document.dispatchEvent(new Event('publicationfilterchange'));
    }
    for (const button of buttons) {
      button.addEventListener('click', () => {
        selectedTopic = button.dataset.topic;
        for (const pill of buttons) {
          pill.setAttribute('aria-pressed', String(pill === button));
        }
        updateResults();
      });
    }
    search.addEventListener('input', updateResults);
    window.addEventListener('pageshow', updateResults);
    updateResults();
  }

  async function copyCitation(text, button) {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // A browser or embedding page can block the asynchronous clipboard API.
      }
    }
    const field = document.createElement('textarea');
    field.value = text;
    field.readOnly = true;
    field.style.cssText =
      'position:fixed;left:0;top:0;opacity:0;pointer-events:none';
    button.parentElement.append(field);
    try {
      field.focus({ preventScroll: true });
      field.select();
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      field.remove();
      button.focus({ preventScroll: true });
    }
  }

  const resets = new WeakMap();
  document.addEventListener('click', async (event) => {
    const button = event.target.closest('.bib-copy');
    if (!button) return;
    const source = button.nextElementSibling;
    const label = button.querySelector('span');
    const copied = await copyCitation(source.textContent, button);
    label.textContent = copied
      ? button.dataset.copyLabel
      : button.dataset.failedLabel;
    button.classList.toggle('copied', copied);
    source.hidden = copied;
    if (!copied) {
      const range = document.createRange();
      range.selectNodeContents(source);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }
    clearTimeout(resets.get(button));
    resets.set(
      button,
      setTimeout(() => {
        label.textContent = 'BibTeX';
        button.classList.remove('copied');
      }, 2200),
    );
  });
})();
