(() => {
  for (const link of document.querySelectorAll('[data-email]')) {
    const bytes = Uint8Array.from(atob(link.dataset.email), (char) => char.charCodeAt(0));
    const parts = new TextDecoder().decode(bytes)
      .split(',')
      .map((part) => part.trim())
      .reverse();
    if (parts.length < 2) continue;
    const address = parts.shift() + '@' + parts.join('.');
    link.href = 'mailto:' + address;
    link.title = address;
  }
  const menuButton = document.querySelector('.menu-toggle');
  const nav = document.getElementById('main-nav');
  function setMenu(open) {
    menuButton.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
  }
  menuButton.addEventListener('click', () =>
    setMenu(menuButton.getAttribute('aria-expanded') === 'false'),
  );
  document.addEventListener('click', (event) => {
    if (!event.target.closest('.site-header')) setMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (
      event.key === 'Escape' &&
      menuButton.getAttribute('aria-expanded') === 'true'
    ) {
      setMenu(false);
      menuButton.focus();
    }
  });
  matchMedia('(min-width: 761px)').addEventListener('change', (event) => {
    if (event.matches) setMenu(false);
  });
  const language = document.querySelector('.lang-switch');
  function syncLanguageLink() {
    const other = new URL(language.href, location.href);
    other.hash = location.hash;
    language.href = other.href;
  }
  if (language && !language.hasAttribute('data-skip-hash')) {
    syncLanguageLink();
    window.addEventListener('hashchange', syncLanguageLink);
  }
  const sections = [...document.querySelectorAll('.section-nav a')].map(
    (link) => [link, document.getElementById(link.hash.slice(1))],
  );
  let pending = false;
  function updateSections() {
    pending = false;
    const visible = sections.filter(
      ([, section]) => section && !section.hidden,
    );
    document.querySelector('.section-nav').hidden = visible.length === 0;
    let current = visible[0];
    for (const entry of visible) {
      if (
        entry[1].getBoundingClientRect().top <= Math.min(200, innerHeight / 3)
      )
        current = entry;
    }
    if (
      Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight
    )
      current = visible.at(-1);
    for (const entry of sections) {
      if (entry === current) entry[0].setAttribute('aria-current', 'location');
      else entry[0].removeAttribute('aria-current');
      entry[0].hidden = !entry[1] || entry[1].hidden;
    }
  }
  function scheduleUpdate() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(updateSections);
    }
  }
  if (sections.length) {
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);
    document.addEventListener('publicationfilterchange', scheduleUpdate);
    updateSections();
  }
})();
