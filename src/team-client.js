// Let each card span its own height so the next one fits in the shortest column.
if ('ResizeObserver' in window) {
  for (const grid of document.querySelectorAll('.team-grid')) {
    const observer = new ResizeObserver((entries) => {
      const gap = parseFloat(getComputedStyle(entries[0].target).marginBlockEnd);
      for (const entry of entries) {
        const height = entry.borderBoxSize?.[0]?.blockSize ?? entry.target.getBoundingClientRect().height;
        entry.target.style.gridRowEnd = `span ${Math.max(1, Math.ceil(height + gap))}`;
      }
      grid.classList.add('masonry');
    });
    for (const card of grid.children) observer.observe(card, { box: 'border-box' });
  }
}
