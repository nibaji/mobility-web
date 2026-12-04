import { useLayoutEffect, useRef } from 'react';
import type { RenderInstruction } from '../instruction/definition';
import type { Variant } from './movement';
import { openBridgeScene } from './three-scene';
import type { BridgeView, CameraAdjustment } from './three-view';
import styles from './experiment.module.css';

export interface ThreeStageProps extends RenderInstruction<BridgeView, Variant> {
  adjustment: CameraAdjustment;
  onFailure: () => void;
}

export function ThreeStage({ progress, angle, variant, overlay, adjustment, onFailure }: ThreeStageProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof openBridgeScene>>();
  useLayoutEffect(() => {
    if (!canvas.current) return;
    try {
      const stage = openBridgeScene(canvas.current, onFailure);
      scene.current = stage;
      return () => {
        scene.current = undefined;
        stage.dispose();
      };
    } catch {
      onFailure();
    }
  }, [onFailure]);

  useLayoutEffect(() => {
    scene.current?.render({ progress, angle, variant, overlay }, adjustment);
  }, [progress, angle, variant, overlay, adjustment]);

  return <canvas ref={canvas} className={styles.canvas} role="img"
    aria-label={`3D glute bridge, ${angle === 'feet' ? 'foot-end' : angle === 'side' ? 'side' : 'oblique'} view`} />;
}
