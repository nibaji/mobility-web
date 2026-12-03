export interface FrameClock {
  now(): number;
  request(callback: () => void): number;
  cancel(id: number): void;
}

export interface PlaybackSnapshot {
  status: 'idle' | 'playing' | 'paused' | 'complete';
  progress: number;
  speed: number;
}

interface PlaybackRange {
  from?: number;
  to?: number;
  loop?: boolean;
}

export const interruptionThresholdMs = 500;

const browserClock: FrameClock = {
  now: () => performance.now(),
  request: (callback) => requestAnimationFrame(callback),
  cancel: (id) => cancelAnimationFrame(id),
};

export function seekProgress(value: number) {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

export class PlaybackEngine {
  private snapshot: PlaybackSnapshot = { status: 'idle', progress: 0, speed: 1 };
  private frame: number | undefined;
  private generation = 0;
  private previousTime = 0;
  private disposed = false;
  private range = { from: 0, to: 1, loop: false };
  private readonly listeners = new Set<(snapshot: PlaybackSnapshot) => void>();
  private readonly duration: number;
  private readonly clock: FrameClock;

  constructor(duration: number, clock: FrameClock = browserClock) {
    if (!Number.isFinite(duration) || duration <= 0) throw new RangeError('Invalid duration');
    this.duration = duration;
    this.clock = clock;
  }

  read = () => this.snapshot;

  subscribe = (listener: (snapshot: PlaybackSnapshot) => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  private publish(next: Partial<PlaybackSnapshot>) {
    this.snapshot = { ...this.snapshot, ...next };
    for (const listener of this.listeners) listener(this.snapshot);
  }

  private stopFrame() {
    this.generation++;
    if (this.frame === undefined) return;
    this.clock.cancel(this.frame);
    this.frame = undefined;
  }

  private advance() {
    const now = this.clock.now();
    const gap = Math.max(0, now - this.previousTime);
    if (gap > interruptionThresholdMs) {
      this.pause();
      return;
    }
    this.previousTime = now;
    const { progress, speed } = this.snapshot;
    const { from, to, loop } = this.range;
    const next = progress + gap * speed / this.duration;
    if (next < to - Number.EPSILON * 8) {
      this.publish({ progress: next });
    } else if (loop) {
      this.publish({ progress: from + Math.max(0, next - to) % (to - from) });
    } else {
      this.stopFrame();
      this.publish({ status: 'complete', progress: to });
    }
  }

  private schedule() {
    if (this.frame !== undefined || this.snapshot.status !== 'playing' || this.disposed) return;
    const generation = this.generation;
    this.frame = this.clock.request(() => {
      if (generation !== this.generation) return;
      this.frame = undefined;
      this.advance();
      this.schedule();
    });
  }

  start = (options?: PlaybackRange) => {
    if (this.disposed || this.snapshot.status === 'playing') return;
    if (options) {
      const from = seekProgress(options.from ?? 0);
      const to = seekProgress(options.to ?? 1);
      if (to <= from) return;
      this.range = { from, to, loop: options.loop ?? false };
    }
    const { from, to } = this.range;
    const position = this.snapshot.progress;
    const progress = options || position < from || position >= to ? from : position;
    this.previousTime = this.clock.now();
    this.publish({ status: 'playing', progress });
    this.schedule();
  };

  pause = () => {
    if (this.snapshot.status !== 'playing') return;
    this.stopFrame();
    this.publish({ status: 'paused' });
  };

  seek = (progress: number) => {
    if (this.disposed) return;
    this.stopFrame();
    this.range = { from: 0, to: 1, loop: false };
    this.publish({ status: 'idle', progress: seekProgress(progress) });
  };

  setSpeed = (speed: number) => {
    if (!Number.isFinite(speed) || speed <= 0 || this.disposed || speed === this.snapshot.speed) return;
    if (this.snapshot.status === 'playing') this.advance();
    this.publish({ speed });
  };

  setLoop = (loop: boolean) => {
    this.range.loop = loop;
  };

  restart = () => {
    const { from, to, loop } = this.range;
    this.pause();
    this.start({ from, to, loop });
  };

  dispose = () => {
    this.disposed = true;
    this.stopFrame();
    this.listeners.clear();
  };
}
