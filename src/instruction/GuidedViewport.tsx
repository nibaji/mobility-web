import { useEffect, useLayoutEffect, useRef } from 'react';
import type { PlaybackEngine } from '../playback/engine';
import { attachCameraGestures } from '../three/camera-gestures';
import type { CameraView } from '../three/view';
import type { SceneFrame, openViewport } from '../three/viewport';
import type { Overlay } from './definition';
import styles from './guided.module.css';

export type ViewportLoader = () => Promise<(canvas: HTMLCanvasElement, fail: () => void) => ReturnType<typeof openViewport>>;

export function GuidedViewport({ engine, title, view, guide, load, adjust, reset, onReady, onFailure }: {
  engine: PlaybackEngine;
  title: string;
  view: CameraView;
  guide?: Overlay;
  load: ViewportLoader;
  adjust: (yaw: number, pitch: number, scale: number) => void;
  reset: () => void;
  onReady: () => void;
  onFailure: (loadFailed: boolean) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const viewport = useRef<ReturnType<typeof openViewport>>();
  const current = useRef<Pick<SceneFrame, 'view' | 'guide'>>({ view, guide });

  useLayoutEffect(() => {
    current.current = { view, guide };
    viewport.current?.render({ progress: engine.read().progress, ...current.current });
  }, [engine, view, guide]);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;

    let alive = true;
    let failed = false;
    function fail() {
      if (!alive || failed) return;
      failed = true;
      onFailure(false);
    }
    const unsubscribe = engine.subscribe(({ progress }) => viewport.current?.render({ progress, ...current.current }));
    const detachGestures = attachCameraGestures(element, adjust, reset, () => current.current.view.zoom);
    load().then((open) => {
      if (!alive) return;
      try {
        viewport.current = open(element, fail);
        viewport.current.render({ progress: engine.read().progress, ...current.current });
        if (!failed) onReady();
      } catch {
        fail();
      }
    }, () => {
      if (alive) onFailure(true);
    });

    return () => {
      alive = false;
      unsubscribe();
      detachGestures();
      viewport.current?.dispose();
      viewport.current = undefined;
    };
  }, [adjust, engine, load, onFailure, onReady, reset]);

  return <canvas ref={canvas} className={styles.canvas} role="application" tabIndex={0}
    aria-label={`Interactive 3D demonstration of ${title}`} aria-describedby="camera-help" />;
}
