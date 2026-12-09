const BYTES_PER_PIXEL = 4;
const PARALLEL_REQUESTS = 3;

export class FrameCache {
  #frames = new Map();
  #pending = new Map();
  #failures = new Set();
  #queue = [];
  #closed = false;
  #bytes = 0;
  #peak = 0;
  #aborts = 0;
  #loaded = 0;

  constructor({ directory, width, height, count, budget, openEnd, onFrame, onError }) {
    this.directory = directory;
    this.count = count;
    this.slots = Math.max(3, Math.min(16, Math.floor(budget / (width * height * BYTES_PER_PIXEL))));
    this.openEnd = openEnd;
    this.anchors = this.slots >= 9
      ? [0, .28, .56, .84].map(part => openEnd + Math.round((count - 1 - openEnd) * part))
      : [openEnd];
    this.onFrame = onFrame;
    this.onError = onError;
  }

  get(index) {
    return this.#frames.get(index);
  }

  between(displayed, desired) {
    const direction = Math.sign(desired - displayed);
    let best = displayed;
    for (const index of this.#frames.keys()) {
      if ((index - best) * direction > 0 && (desired - index) * direction >= 0) best = index;
    }
    return best === displayed ? undefined : best;
  }

  plan(index, direction, displayed) {
    if (this.#closed) return;
    const wanted = new Set([index]);
    // The canvas retains its pixels while new frames load. Keep the last source for resizes.
    if (displayed >= 0 && this.#frames.has(displayed)) wanted.add(displayed);
    const ahead = index + direction;
    if (ahead >= 0 && ahead < this.count) wanted.add(ahead);
    // Retain a few native-resolution waypoints so a fast jump can display an intermediate pose.
    if (index >= this.openEnd) for (const key of this.anchors) wanted.add(key);
    for (let offset = 1; wanted.size < this.slots && offset < this.count; offset++) {
      const next = index + offset * direction;
      const behind = index - offset * direction;
      if (next >= 0 && next < this.count) wanted.add(next);
      if (offset <= 2 || next < 0 || next >= this.count) {
        if (wanted.size < this.slots && behind >= 0 && behind < this.count) wanted.add(behind);
      }
    }
    this.#queue = [...wanted];
    for (const [key, request] of this.#pending) {
      if (!wanted.has(key) && !request.signal.aborted) {
        request.abort();
        this.#aborts++;
      }
    }
    for (const [key, image] of this.#frames) {
      if (!wanted.has(key)) {
        this.#bytes -= image.width * image.height * BYTES_PER_PIXEL;
        image.close();
        this.#frames.delete(key);
      }
    }
    this.#pump();
  }

  #pump() {
    while (!this.#closed && this.#pending.size < PARALLEL_REQUESTS && this.#pending.size + this.#frames.size < this.slots) {
      const next = this.#queue.find(index =>
        !this.#pending.has(index) && !this.#frames.has(index) && !this.#failures.has(index));
      if (next === undefined) return;
      const request = new AbortController();
      this.#pending.set(next, request);
      void this.#load(next, request);
    }
  }

  async #load(index, request) {
    try {
      const file = `${String(index).padStart(4, '0')}.webp`;
      const response = await fetch(`${this.directory}/${file}`, {
        signal: request.signal,
        priority: index === this.#queue[0] ? 'high' : 'auto',
      });
      if (!response.ok) throw new Error(`Frame ${index} returned HTTP ${response.status}`);
      const image = await createImageBitmap(await response.blob());
      if (this.#closed || request.signal.aborted || !this.#queue.includes(index)) {
        image.close();
      } else {
        this.#frames.set(index, image);
        this.#bytes += image.width * image.height * BYTES_PER_PIXEL;
        this.#peak = Math.max(this.#peak, this.#bytes);
        this.#loaded++;
        this.onFrame(index);
      }
    } catch {
      if (!request.signal.aborted && !this.#closed) {
        this.#failures.add(index);
        this.onError(index, this.#failures.size);
      }
    } finally {
      this.#pending.delete(index);
      this.#pump();
    }
  }

  snapshot() {
    return { retainedBytes: this.#bytes, peakRetainedBytes: this.#peak, retainedFrames: this.#frames.size,
      inflight: this.#pending.size, slots: this.slots, aborted: this.#aborts, decoded: this.#loaded,
      failed: this.#failures.size };
  }

  close() {
    this.#closed = true;
    for (const request of this.#pending.values()) request.abort();
    for (const image of this.#frames.values()) image.close();
    this.#frames.clear();
    this.#bytes = 0;
  }
}
