import { GuidedStudio } from '../instruction/GuidedStudio';
import type { Overlay } from '../instruction/definition';
import { bridgeDefinition } from './definition';
import { cameraPresets } from './three-view';

const guides = ['contacts', 'alignment', 'effort'] as const satisfies readonly Overlay[];

async function loadBridge() {
  return (await import('./three-scene')).openBridgeScene;
}

export function BridgeStudio() {
  return <GuidedStudio instruction={bridgeDefinition} presets={cameraPresets} guides={guides} load={loadBridge} />;
}
