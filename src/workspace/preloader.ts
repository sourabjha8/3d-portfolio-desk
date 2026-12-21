import '../styles/preloader.css';

// Five columns by seven rows. Each lit cell is a circular dot.
const glyphs: Record<string, readonly string[]> = {
  '0': ['01110','10001','10001','10001','10001','10001','01110'],
  '1': ['00100','01100','00100','00100','00100','00100','01110'],
  '2': ['01110','10001','00001','00010','00100','01000','11111'],
  '3': ['11110','00001','00001','01110','00001','00001','11110'],
  '4': ['00010','00110','01010','10010','11111','00010','00010'],
  '5': ['11111','10000','10000','11110','00001','00001','11110'],
  '6': ['01110','10000','10000','11110','10001','10001','01110'],
  '7': ['11111','00001','00010','00100','01000','01000','01000'],
  '8': ['01110','10001','10001','01110','10001','10001','01110'],
  '9': ['01110','10001','10001','01111','00001','00001','01110'],
  '%': ['11001','11001','00010','00100','01000','10011','10011'],
  '-': ['00000','00000','00000','01110','00000','00000','00000'],
};

function renderPercentage(element: HTMLElement, label: string) {
  if (element.dataset.value === label) return;
  element.dataset.value = label;
  const digits = [...label].map(character => {
    const digit = document.createElement('span');
    digit.className = 'preloader-glyph';
    for (const row of glyphs[character]) {
      for (const cell of row) {
        const dot = document.createElement('i');
        if (cell === '1') dot.className = 'is-lit';
        digit.append(dot);
      }
    }
    return digit;
  });
  element.replaceChildren(...digits);
}

export interface WorkspacePreloader {
  movie: Promise<Blob | undefined>;
  released: Promise<void>;
  finish(): void;
}

export function startWorkspacePreloader(url: string): WorkspacePreloader {
  const controller = new AbortController();
  const dialog = document.createElement('dialog');
  dialog.className = 'workspace-preloader';
  dialog.setAttribute('aria-labelledby', 'preloader-title');
  dialog.innerHTML = `
    <div class="preloader-content">
      <h1 id="preloader-title" class="preloader-title" tabindex="-1" autofocus>Preparing your experience</h1>
      <div class="preloader-meter" role="progressbar"
        aria-label="Downloading workspace animation" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
        <span class="preloader-percentage" aria-hidden="true"></span>
      </div>
      <p class="preloader-status" role="status">Loading the workspace…</p>
      <button type="button" class="preloader-skip">Continue while loading</button>
    </div>`;
  const meter = dialog.querySelector<HTMLElement>('.preloader-meter')!;
  const percentage = dialog.querySelector<HTMLElement>('.preloader-percentage')!;
  renderPercentage(percentage, '000%');
  const status = dialog.querySelector<HTMLElement>('.preloader-status')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let finished = false;
  let timer = 0;
  let release!: () => void;
  const released = new Promise<void>(resolve => { release = resolve; });
  document.body.append(dialog);
  document.documentElement.classList.add('workspace-loading');
  dialog.showModal();

  function finish() {
    if (finished) return;
    finished = true;
    controller.abort();
    clearTimeout(timer);
    reduced.removeEventListener('change', onMotionChange);
    document.documentElement.classList.remove('workspace-loading');
    dialog.close();
    dialog.remove();
    release();
  }

  function skip() {
    finish();
  }

  function onMotionChange() {
    if (reduced.matches) skip();
  }

  dialog.querySelector('button')!.addEventListener('click', skip);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    skip();
  });
  reduced.addEventListener('change', onMotionChange);
  timer = window.setTimeout(skip, 45000);

  function report(value?: number) {
    if (value === undefined) {
      meter.removeAttribute('aria-valuenow');
      renderPercentage(percentage, '---%');
      return;
    }
    const percent = Math.min(100, Math.floor(value));
    meter.setAttribute('aria-valuenow', String(percent));
    renderPercentage(percentage, String(percent).padStart(3, '0') + '%');
  }

  // Keep the entire compressed film in a local Blob so scroll seeking no
  // longer depends on network range requests once the experience opens.
  async function download() {
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error('Animation download failed');
      const total = Number(response.headers.get('content-length'));
      if (!response.body) {
        report(undefined);
        return await response.blob();
      }
      const reader = response.body.getReader();
      const chunks: BlobPart[] = [];
      let received = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value.slice().buffer);
        received += value.byteLength;
        report(total > 0 ? received / total * 100 : undefined);
      }
      report(100);
      status.textContent = 'Almost ready…';
      return new Blob(chunks, { type: 'video/mp4' });
    } catch {
      finish();
      return undefined;
    }
  }

  return { movie: download(), released, finish };
}
