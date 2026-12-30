(() => {
  if (typeof customElements === 'undefined' || customElements.get('noonday-gif')) return;

  const media = /^\/api\/media\/([a-f0-9]{64})(?:-p)?\.gif$/;
  const valid = src => media.test(src);
  const localPath = src => src?.startsWith(location.origin + '/') ? src.slice(location.origin.length) : src;
  const coverId = src => media.exec(src)?.[1].slice(0, 16);
  const saving = () => navigator.connection?.saveData ||
    ['slow-2g', '2g', '3g'].includes(navigator.connection?.effectiveType);
  const limited = () => navigator.connection?.downlink > 0 && navigator.connection.downlink <= 1;
  const bodyTime = entry => Math.max(0.2, entry.responseEnd - entry.responseStart);
  const speed = entry => entry.encodedBodySize * 0.008 / bodyTime(entry);
  const lifetime = 120000;

  function recent(src) {
    try {
      const [at, slow, cover] = JSON.parse(localStorage.getItem('media-rate') || '[]');
      if (src && cover !== coverId(src)) return;
      const age = Date.now() - at;
      if (age >= 0 && age < lifetime && typeof slow === 'boolean') return slow;
    } catch {}
  }

  function signals(src) {
    const cutoff = (performance.now?.() ?? 0) - lifetime;
    const resources = (performance.getEntriesByType?.('resource') ?? []).filter(entry =>
      entry.name.startsWith(location.origin + '/') && entry.responseEnd > cutoff);
    const styles = resources.filter(entry => entry.name.startsWith(location.origin + '/_next/static/') && entry.name.endsWith('.css'));
    // 캐시와 304는 실제로 받은 본문이 없어서 현재 회선을 판단할 수 없다.
    const fresh = entry => entry?.transferSize > 300 && entry.responseStart > 0;
    const base = styles.find(entry => entry.encodedBodySize >= 14000);
    const previews = resources.filter(entry => entry.name.endsWith('.gif.preview.webp'));
    const preview = src ? previews.findLast(entry => entry.name === location.origin + src + '.preview.webp')
      : previews.at(-1);
    // 목록의 미리보기만 받은 경우에는 상세 애니메이션을 열어 본 적이 없다.
    const cover = src && preview ? coverId(src) : undefined;
    const poster = fresh(preview) && preview.encodedBodySize >= 4096 ? preview : undefined;
    const samples = resources.filter(entry => fresh(entry) &&
      (styles.includes(entry) || entry.name.startsWith(location.origin + '/gif-player.js'))
      && entry.encodedBodySize >= 500 && entry.encodedBodySize < 8192);
    const cached = base && !fresh(base);
    const nav = cached && performance.getEntriesByType('navigation')[0];
    const page = fresh(nav) && nav.name === location.href.split('#')[0] && nav.encodedBodySize >= 8192 &&
      nav.responseEnd > nav.responseStart && nav.responseEnd > cutoff ? nav : undefined;
    const style = page && samples.find(entry => styles.includes(entry) && entry.startTime < page.responseEnd + 100);
    const fastChunk = page && style && !poster && resources.some(entry =>
      entry.startTime >= page.responseStart && fresh(entry) && entry.encodedBodySize >= 8192 &&
      entry.name.startsWith(location.origin + '/_next/static/chunks/') && entry.name.endsWith('.js') &&
      entry.responseEnd > entry.responseStart && speed(entry) > 8);
    return { sheet: fresh(base) ? base : undefined, cached, poster, preview, samples, cover, style, page, fastChunk };
  }

  function measure({ sheet, cached, poster, samples, page, style, fastChunk }) {
    // 첫 응답과 상세 CSS에 공통 지연이 있으면 CSS 발견 이후의 수신 구간을 비교한다.
    if (page && !limited()) {
      if (speed(page) > 8) return false;
      if (style && bodyTime(style) >= 4) {
        if (style.startTime >= page.responseStart && style.startTime < page.responseEnd) {
          return page.encodedBodySize * 0.008 / (page.responseEnd - style.startTime) < 8;
        }
        // 문서를 다 받고 CSS를 요청했다면 나중에 도착한 미리보기의 공통 지연도 제외한다.
        if (bodyTime(style) >= 24 && page.requestStart > 0) {
          const gap = Math.max(1, page.responseEnd - page.requestStart - style.duration);
          return (page.encodedBodySize - style.encodedBodySize) * 0.008 / gap < 7.5;
        }
        if (!poster && speed(page) < 5.5) return true;
      }
      if (fastChunk) return false;
    }
    if (cached && poster && speed(poster) < 5.3 && bodyTime(poster) >= 7.5) return true;
    if (!limited()) {
      if (poster && speed(poster) > 6) return false;
      if (samples.length >= 2) {
        // 같은 시점에 요청한 작은 파일들의 공통 대기 시간은 전송 속도에서 뺀다.
        const batch = sheet && samples.filter(entry => Math.abs(entry.startTime - sheet.startTime) < 55);
        if (batch?.length >= 2) {
          const first = batch.reduce((a, b) => a.duration < b.duration ? a : b);
          const gap = Math.max(1, sheet.duration - first.duration);
          const ends = batch.map(entry => entry.responseEnd);
          const shared = batch.every(entry => bodyTime(entry) >= 24)
            || (gap <= 24 && first.duration >= 90 && Math.max(...ends) - Math.min(...ends) <= 25);
          // 다른 파일도 함께 받으므로 큰 CSS 한 개로 계산한 값은 회선 속도의 하한이다.
          if (shared && poster && Math.abs(poster.startTime - sheet.startTime) < 20 && bodyTime(poster) >= 24) {
            const last = Math.max(sheet.duration, poster.duration);
            const parallel = batch.filter(entry =>
              Math.abs(entry.startTime - sheet.startTime) < 20 && entry.duration <= last);
            const total = [sheet, poster, ...parallel].reduce((sum, entry) =>
              sum + Math.max(0, entry.encodedBodySize - first.encodedBodySize), 0);
            if (total * 0.008 / Math.max(1, last - first.duration) > 6) return false;
          }
          if (shared && (sheet.encodedBodySize - first.encodedBodySize) * 0.008 / gap > 4) return false;
        }
        if (!sheet && !cached) {
          if (samples.every(entry => bodyTime(entry) >= 24)) return;
          // 작은 CSS 둘과 함께 요청한 재생기의 추가 전송까지 느리면 큰 CSS를 기다릴 필요가 없다.
          const script = samples.find(entry => entry.encodedBodySize >= 3500 && entry.name.startsWith(location.origin + '/gif-player.js'));
          const tiny = script && samples.filter(entry => entry.encodedBodySize < 1024 &&
            Math.abs(entry.startTime - script.startTime) < 20);
          if (tiny?.length >= 2 && tiny.every(entry => bodyTime(entry) >= 4) && speed(script) < 2) {
            const first = tiny.reduce((a, b) => a.duration < b.duration ? a : b);
            const gap = Math.max(1, script.duration - first.duration);
            const additional = (script.encodedBodySize - first.encodedBodySize) * 0.008 / gap;
            if (additional < (speed(script) < 1.7 ? 1.8 : 1.35)) return true;
          }
        }
        const [a, b] = samples.sort((a, b) => speed(b) - speed(a));
        const size = a.encodedBodySize + b.encodedBodySize;
        if (size >= 1100 && (speed(b) > 6.5 ||
          (speed(a) > 10 && speed(b) > 3 && size * 0.008 / (bodyTime(a) + bodyTime(b)) > 6))) return false;
      }
    }
    if (sheet) {
      const mbps = speed(sheet);
      return (sheet.duration > 95 && mbps < 3.7) ||
        (sheet.duration > 105 && mbps < 5.5 && (sheet.encodedBodySize < 26000 || bodyTime(sheet) >= 46));
    }
    if (poster && speed(poster) < 3 && poster.duration >= 95 && bodyTime(poster) > 15) return true;
  }

  // 목록에서 잰 값도 공유하되 새 탭에서 실제 전송을 관측하면 즉시 대체한다.
  let saved;
  function measureAndStore(src) {
    const state = signals(src);
    const slow = measure(state);
    if (slow !== undefined) {
      const key = [slow, state.cover].join();
      if (key === saved) return slow;
      saved = key;
      try { localStorage.setItem('media-rate', JSON.stringify([Date.now(), slow, state.cover])); } catch {}
    }
    return slow;
  }

  function preferVideo(src) {
    return saving() || (measureAndStore(src) ?? recent() ?? limited());
  }

  const codec = code => 'video/mp4; codecs="avc1.' + code + '"';
  const playable = video => video.canPlayType(codec('42E01E'));
  const supportsStream = () => window.MediaSource?.isTypeSupported?.(codec('640016')) &&
    window.ReadableStream && window.URL.createObjectURL && window.fetch && window.AbortController;

  function requestStream(src) {
    const controller = new window.AbortController();
    const response = window.fetch(src + '.stream.mp4', {
      signal: controller.signal, priority: 'high', credentials: 'same-origin', redirect: 'error',
    }).catch(() => null);
    return { src, controller, response };
  }

  let prepared, consumed = false;
  function prepareCover() {
    const hint = document.querySelector('meta[name="noonday-cover"]');
    const slow = measureAndStore(hint?.content);
    if (prepared || consumed) return;
    if (!hint || !valid(hint.content)) return;
    const src = hint.content;
    if (document.querySelector('link[data-cover][rel="preload"]')?.getAttribute('href') === src) {
      prepared = { src };
      return;
    }
    if (slow || saving()) {
      if (supportsStream() && playable(document.createElement('video'))) prepared = requestStream(src);
      return;
    }
    const bytes = Number(hint.dataset.bytes);
    if (limited() || slow !== false || !(bytes > 0 && bytes <= 2 * 1024 * 1024)) return;
    prepared = { src };
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.href = src;
    link.fetchPriority = 'high';
    document.head.appendChild(link);
  }

  prepareCover();
  if (window.PerformanceObserver && document.readyState !== 'complete') {
    const observer = new window.PerformanceObserver(prepareCover);
    observer.observe({ entryTypes: ['resource'] });
    window.addEventListener('load', () => {
      observer.disconnect();
      measureAndStore(document.querySelector('meta[name="noonday-cover"]')?.content);
    }, { once: true });
  }
  window.addEventListener('pagehide', () => {
    prepared?.controller?.abort();
    prepared = undefined;
  });

  function once(target, type, signal) {
    return new Promise((resolve, reject) => {
      function finish(event) {
        target.removeEventListener(type, finish);
        target.removeEventListener('error', finish);
        signal.removeEventListener('abort', finish);
        if (event.type === type) resolve();
        else reject(new Error(type));
      }
      target.addEventListener(type, finish);
      target.addEventListener('error', finish);
      signal.addEventListener('abort', finish);
    });
  }

  async function feed(video, request, progress) {
    const { signal } = request.controller;
    const source = new window.MediaSource();
    const url = window.URL.createObjectURL(source);
    try {
      const open = once(source, 'sourceopen', signal);
      video.src = url;
      await open;
    } finally {
      window.URL.revokeObjectURL(url);
    }
    const response = await request.response;
    if (!response?.ok || !response.body) throw Error();
    const reader = response.body.getReader();
    let buffer, chunks = [], size = 0;
    // 앞부분은 도착 즉시 재생하고 여유가 생긴 뒤에만 모아서 넣는다.
    for (;;) {
      const { done, value } = await reader.read();
      if (signal.aborted) return;
      if (value) {
        progress();
        chunks.push(value);
        size += value.length;
      }
      const ahead = buffer?.buffered.length && buffer.buffered.end(0) >= 0.3;
      if (size && (done || size >= (ahead ? 32768 : 1024))) {
        const bytes = new Uint8Array(size);
        let at = 0;
        for (const chunk of chunks) {
          bytes.set(chunk, at);
          at += chunk.length;
        }
        chunks = [];
        size = 0;
        if (!buffer) {
          const pos = String.fromCharCode(...bytes.subarray(0, 1024)).indexOf('avcC');
          if (pos < 0 || pos + 8 > bytes.length) throw Error();
          const type = codec(Array.from(bytes.subarray(pos + 5, pos + 8),
            b => b.toString(16).padStart(2, '0')).join('').toUpperCase());
          if (!window.MediaSource.isTypeSupported(type)) throw Error();
          buffer = source.addSourceBuffer(type);
        }
        buffer.appendBuffer(bytes);
        await once(buffer, 'updateend', signal);
      }
      if (done) break;
    }
    if (!buffer) throw Error();
    source.endOfStream();
  }

  class Animation extends HTMLElement {
    static observedAttributes = ['data-src'];

    attributeChangedCallback(_, before, after) {
      if (!before || before === after) return;
      this.disconnectedCallback();
      const src = localPath(after);
      const image = this.querySelector('img');
      if (image && valid(src)) {
        image.src = src + '.preview.webp';
        if (image.style.backgroundImage) image.style.backgroundImage = 'url("' + image.src + '")';
      }
      this.connectedCallback();
    }

    connectedCallback() {
      if (this.started || !this.isConnected || this.observer) return;
      const image = this.querySelector('img');
      const video = this.querySelector('video');
      const src = localPath(this.dataset.src);
      if (!valid(src)) return;
      if (!image || !video) {
        if (document.readyState === 'loading' && !this.childrenObserver) {
          this.childrenObserver = new window.MutationObserver(() => this.connectedCallback());
          this.childrenObserver.observe(this, { childList: true });
        }
        return;
      }
      this.childrenObserver?.disconnect();
      if (image.loading === 'lazy' && window.IntersectionObserver) {
        this.observer = new window.IntersectionObserver(entries => {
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
      this.observer = null;
      this.stop?.();
      this.started = false;
    }

    play(image, video, src, waited = false) {
      if (!this.isConnected || this.started) return;
      let first;
      if (image.loading !== 'lazy' && document.querySelector('meta[name="noonday-cover"]')?.content === src) {
        // 직전에 받은 같은 표지는 304를 기다리지 않는다. 처음 여는 표지로는 새 회선을 확인한다.
        if (!waited && !prepared && !saving() && recent(src) === undefined) {
          const state = signals(src);
          // 304 표지와 작은 CSS만으로 불분명하면 이전 목록의 느린 기록을 쓰기 전에 새 전송을 확인한다.
          const checkPage = state.style && !limited() && recent() === true && document.readyState !== 'complete';
          if (state.cached && (checkPage || (!state.preview && !image.complete)) && measure(state) === undefined) {
            const target = checkPage ? window : image;
            const resume = () => {
              this.stop?.();
              this.started = false;
              this.play(image, video, src, true);
            };
            const timer = window.setTimeout(resume, 200);
            this.started = true;
            this.stop = () => {
              this.stop = null;
              window.clearTimeout(timer);
              target.removeEventListener('load', resume);
              image.removeEventListener('error', resume);
            };
            target.addEventListener('load', resume);
            image.addEventListener('error', resume);
            return;
          }
        }
        consumed = true;
        if (prepared?.src === src) {
          first = prepared;
          prepared = undefined;
        }
      }
      this.started = true;
      const original = () => {
        this.stop?.();
        video.hidden = true;
        if (image.getAttribute('src') === src) return;
        // 이미 로드된 미리보기를 바로 교체하면 브라우저가 GIF 수신이 끝날 때까지 첫 프레임을 숨길 수 있다.
        if (image.complete && image.naturalWidth && image.style.backgroundImage) image.removeAttribute('src');
        image.src = src;
      };
      if (first ? !first.response : !preferVideo(src)) return original();
      if (!playable(video)) {
        first?.controller?.abort();
        return original();
      }
      video.preload = 'auto';
      video.poster = image.src;
      video.hidden = false;
      video.muted = video.defaultMuted = video.playsInline = video.loop = true;
      const start = request => {
        let timer;
        const stop = () => {
          this.stop = null;
          window.clearTimeout(timer);
          video.removeEventListener('error', fallback);
          request?.controller.abort();
          video.removeAttribute('src');
          video.load();
        };
        const fallback = () => {
          if (this.stop !== stop) return;
          stop();
          if (request) start();
          else original();
        };
        this.stop = stop;
        video.addEventListener('error', fallback, { once: true });
        if (request) {
          const progress = () => {
            window.clearTimeout(timer);
            timer = window.setTimeout(fallback, 12000);
          };
          progress();
          feed(video, request, progress).then(() => window.clearTimeout(timer), fallback);
        } else {
          video.src = src + '.motion.mp4';
        }
        video.play().catch(error => {
          if (this.stop !== stop) return;
          if (error.name === 'NotAllowedError') video.controls = true;
          else fallback();
        });
      };
      start(first ?? (supportsStream() ? requestStream(src) : undefined));
    }
  }
  customElements.define('noonday-gif', Animation);
})();
