export function watchArticleOverflow(content: HTMLElement) {
  const view = content.ownerDocument.defaultView;
  if (!view) return () => {};
  const blocks = Array.from(content.querySelectorAll<HTMLElement>('table, pre'));
  if (!blocks.length) return () => {};

  const active = new Map<HTMLElement, { updateHint: () => void; remove: () => void }>();
  function enable(block: HTMLElement) {
    const hint = content.ownerDocument.createElement('span');
    hint.className = 'article-scroll-hint';
    hint.setAttribute('aria-hidden', 'true');
    hint.textContent = '옆으로 밀어 더 보기 →';
    block.before(hint);

    const tabIndex = block.getAttribute('tabindex');
    const needsLabel = !block.hasAttribute('aria-label') && !block.hasAttribute('aria-labelledby');
    block.tabIndex = 0;
    if (needsLabel) {
      const name = block.tagName === 'TABLE' ? block.querySelector('caption')?.textContent || '표' : '코드';
      block.setAttribute('aria-label', name + ', 좌우 방향키로 스크롤할 수 있습니다.');
    }
    const updateHint = () => {
      hint.style.visibility = block.scrollLeft + block.clientWidth >= block.scrollWidth - 1 ? 'hidden' : 'visible';
    };
    const move = (event: KeyboardEvent) => {
      if (event.target !== block || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      block.scrollLeft += event.key === 'ArrowRight' ? 40 : -40;
    };
    updateHint();
    block.addEventListener('keydown', move);
    block.addEventListener('scroll', updateHint, { passive: true });
    const remove = () => {
      block.removeEventListener('keydown', move);
      block.removeEventListener('scroll', updateHint);
      hint.remove();
      if (tabIndex === null) block.removeAttribute('tabindex');
      else block.setAttribute('tabindex', tabIndex);
      if (needsLabel) block.removeAttribute('aria-label');
      active.delete(block);
    };
    active.set(block, { updateHint, remove });
  }

  const update = () => {
    for (const block of blocks) {
      const current = active.get(block);
      if (block.scrollWidth <= block.clientWidth + 1) current?.remove();
      else if (current) current.updateHint();
      else enable(block);
    }
  };
  update();
  const observer = new view.ResizeObserver(update);
  blocks.forEach(block => observer.observe(block));
  return () => {
    observer.disconnect();
    active.forEach(({ remove }) => remove());
  };
}
