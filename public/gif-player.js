(() => {
  if (typeof customElements === 'undefined' || customElements.get('noonday-gif')) return;

  // 회선 추정치가 첫 방문에 고정될 수 있어 이미 받은 스타일시트의 전송 시간을 우선한다.
  function preferVideo() {
    const connection = navigator.connection;
    if (connection?.saveData || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType)) return true;
    const sheet = performance.getEntriesByType?.('resource').find(entry =>
      entry.name.startsWith(location.origin + '/_next/static/') && entry.name.endsWith('.css') &&
      entry.transferSize && entry.encodedBodySize >= 20000 && entry.responseStart > 0);
    if (sheet) {
      const ms = sheet.responseEnd - sheet.responseStart;
      // 동시에 내려받은 스크립트가 있어도 일반 회선을 저속으로 오인하지 않도록 여유를 둔다.
      const slow = ms > 0 && sheet.encodedBodySize * 8 / ms < 4200 && sheet.duration > 95;
      try { localStorage.setItem('media-rate', JSON.stringify([Date.now(), slow])); } catch {}
      return slow;
    }
    try {
      const [at, slow] = JSON.parse(localStorage.getItem('media-rate') || '[]');
      if (Date.now() - at < 120000) return slow;
    } catch {}
    return connection?.downlink > 0 && connection.downlink <= 1;
  }

  class Animation extends HTMLElement {
    connectedCallback() {
      if (this.started || !this.isConnected) return;
      const image = this.querySelector('img');
      const video = this.querySelector('video');
      const src = this.dataset.src?.replace(/^https:\/\/noonday\.io\//, '/');
      if (!/^(?:https:\/\/noonday\.io)?\/api\/media\/[a-f0-9]{64}(?:-p)?\.gif$/.test(src)) return;
      if (!image || !video) {
        if (document.readyState === 'loading' && !this.childrenObserver) {
          this.childrenObserver = new MutationObserver(() => this.connectedCallback());
          this.childrenObserver.observe(this, { childList: true });
        }
        return;
      }
      this.childrenObserver?.disconnect();
      if (image.loading === 'lazy' && window.IntersectionObserver) {
        this.observer = new IntersectionObserver(entries => {
          if (entries.some(entry => entry.isIntersecting)) {
            this.observer.disconnect();
            this.play(image, video, src);
          }
        }, { rootMargin: '160px' });
        this.observer.observe(image);
      } else {
        this.play(image, video, src);
      }
    }

    disconnectedCallback() {
      this.childrenObserver?.disconnect();
      this.childrenObserver = null;
      this.observer?.disconnect();
    }

    play(image, video, src) {
      if (!this.isConnected || this.started) return;
      this.started = true;
      const original = () => {
        video.hidden = true;
        if (video.hasAttribute('src')) {
          video.removeAttribute('src');
          video.load();
        }
        if (image.getAttribute('src') === src) return;
        // 이미 로드된 미리보기를 바로 교체하면 브라우저가 GIF 수신이 끝날 때까지 첫 프레임을 숨길 수 있다.
        if (image.complete && image.naturalWidth && image.style.backgroundImage) image.removeAttribute('src');
        image.src = src;
      };
      if (!preferVideo() || !video.canPlayType('video/mp4; codecs="avc1.42E01E"')) return original();
      video.preload = 'auto';
      video.poster = image.src;
      video.hidden = false;
      video.muted = video.defaultMuted = video.playsInline = video.loop = true;
      video.addEventListener('error', original, { once: true });
      video.src = src + '.motion.mp4';
      video.play().catch(error => {
        if (!video.hasAttribute('src') || !this.isConnected) return;
        if (error.name === 'NotAllowedError') {
          video.hidden = false;
          video.controls = true;
        } else original();
      });
    }
  }
  customElements.define('noonday-gif', Animation);
})();
