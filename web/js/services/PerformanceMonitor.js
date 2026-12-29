/**
 * PerformanceMonitor (SRP)
 * Provides rAF frame coalescing so rapid state changes never trigger redundant
 * DOM paints, plus lightweight sub-millisecond telemetry for the EE/CS status bar.
 */

export class PerformanceMonitor {
  constructor() {
    this._rafHandles = new Map();
    this.metrics = {
      lastQueryMs: 0,
      lastRenderMs: 0,
      renderCount: 0,
      skippedSections: 0
    };
  }

  now() {
    return typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now();
  }

  measureQuery(fn) {
    const start = this.now();
    const result = fn();
    this.metrics.lastQueryMs = Number((this.now() - start).toFixed(2));
    return result;
  }

  measureRender(fn) {
    const start = this.now();
    const result = fn();
    this.metrics.lastRenderMs = Number((this.now() - start).toFixed(2));
    this.metrics.renderCount += 1;
    return result;
  }

  recordSkip() {
    this.metrics.skippedSections += 1;
  }

  scheduleFrame(key, callback) {
    if (this._rafHandles.has(key)) {
      return;
    }
    const raf =
      typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function'
        ? window.requestAnimationFrame.bind(window)
        : cb => setTimeout(cb, 0);

    const handle = raf(() => {
      this._rafHandles.delete(key);
      callback();
    });
    this._rafHandles.set(key, handle);
  }

  getTelemetry() {
    return { ...this.metrics };
  }
}
