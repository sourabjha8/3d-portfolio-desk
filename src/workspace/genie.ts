// Project horizontal bands of the window into adjoining trapezoids. The
// bottom edge reaches the dock first. Reversing scroll retraces the same curve.
const count = 20;
const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

function snapshot(node: Node): Node {
  if (node instanceof HTMLVideoElement) {
    const frame = document.createElement('img');
    frame.className = 'genie-frame';
    frame.alt = '';
    return frame;
  }
  const copy = node.cloneNode(false);
  if (copy instanceof HTMLElement) copy.removeAttribute('id');
  node.childNodes.forEach(child => copy.appendChild(snapshot(child)));
  return copy;
}

export function genie(element: HTMLElement, dockX: number) {
  let screen = element.parentElement!;
  const layer = document.createElement('div');
  layer.className = 'genie';
  layer.inert = true;
  layer.setAttribute('aria-hidden', 'true');
  const bands: HTMLDivElement[] = [];
  let width = 0, height = 0, x = 0, y = 0;
  let last = -1;

  function prepare() {
    width = element.offsetWidth;
    height = element.offsetHeight;
    x = screen.clientWidth * dockX - element.offsetLeft;
    y = screen.clientHeight * .9 - element.offsetTop;
    if (screen.classList.contains('phone-windows')) {
      const target = element.classList.contains('story-editor') ? 'about-me' : 'motion-studio';
      const dock = screen.parentElement?.querySelector('.mac-dock a[href="#' + target + '"]');
      const rect = dock?.getBoundingClientRect();
      if (rect?.width) {
        const bounds = screen.getBoundingClientRect();
        x = rect.left + rect.width / 2 - bounds.left - element.offsetLeft;
        y = rect.top + rect.height / 2 - bounds.top - element.offsetTop;
      }
    }
    const image = snapshot(element) as HTMLElement;
    Object.assign(image.style, {
      position: 'absolute', inset: 'auto', left: '0', width: '100%',
      height: count * 100 + '%', visibility: 'visible', opacity: '1', boxShadow: 'none',
    });
    Object.assign(layer.style, { left: element.offsetLeft + 'px', top: element.offsetTop + 'px',
      width: width + 'px', height: height + 'px' });
    for (let i = 0; i < count; i++) {
      const band = document.createElement('div');
      band.style.height = 100 / count + '%';
      image.style.top = -i * 100 + '%';
      band.append(image.cloneNode(true));
      layer.append(band);
      bands.push(band);
    }
    screen.append(layer);
    // Share one still across all bands, including on a cold first open.
    const video = element.querySelector('video');
    if (!video) return;
    const frames = layer.querySelectorAll<HTMLImageElement>('.genie-frame');
    function capture() {
      if (!video || !frames[0]?.isConnected) return;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext('2d')?.drawImage(video, 0, 0);
      const src = canvas.toDataURL('image/jpeg', .9);
      frames.forEach(frame => { frame.src = src; });
    }
    if (video.readyState >= 2) capture();
    else video.addEventListener('loadeddata', capture, { once: true });
  }

  return (open: number) => {
    if (screen !== element.parentElement || (bands.length && screen.classList.contains('phone-windows')
        && (width !== element.offsetWidth || height !== element.offsetHeight))) {
      layer.remove();
      layer.replaceChildren();
      bands.length = 0;
      screen = element.parentElement!;
      last = -1;
    }
    if (last === open && !bands.length) return;
    last = open;
    if (open <= 0 || open >= 1) {
      element.style.visibility = open ? '' : 'hidden';
      if (bands.length) {
        layer.remove();
        layer.replaceChildren();
        bands.length = 0;
      }
      return;
    }
    if (!bands.length) prepare();
    element.style.visibility = 'hidden';
    const collapse = 1 - open;
    const top = (y - height * .06) * smooth((collapse - .18) / .82);
    const bottom = height + (y - height) * smooth(collapse * 2);
    layer.style.opacity = String(smooth(open * 9));
    const edge = (t: number) => {
      const pinch = smooth((collapse * 1.6 + t * .95 - .95) / .65);
      return { left: (x - width * .025) * pinch, scale: 1 - .95 * pinch };
    };
    let a = edge(0);
    bands.forEach((band, i) => {
      const b = edge((i + 1) / count);
      const dy = height / count;
      const ratio = a.scale / b.scale;
      const start = top + (bottom - top) * i / count;
      const end = start + (bottom - top) / count + .75;
      const skew = (b.left * ratio - a.left) / dy;
      const stretch = (end * ratio - start) / dy;
      band.style.transform = `matrix3d(${a.scale},0,0,0,${skew},${stretch},0,${(ratio - 1) / dy},0,0,1,0,${a.left},${start},0,1)`;
      a = b;
    });
  };
}
