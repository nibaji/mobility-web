import { MeshStandardMaterial } from 'three';
import { palette } from './proportions.ts';

export function instructorMaterials() {
  return {
    skin: new MeshStandardMaterial({ color: palette.skin, roughness: .73 }),
    skinShade: new MeshStandardMaterial({ color: palette.skinShade }),
    hair: new MeshStandardMaterial({ color: palette.hair, roughness: .88 }),
    shirt: new MeshStandardMaterial({ color: palette.shirt, roughness: .9 }),
    leggings: new MeshStandardMaterial({ color: palette.leggings, roughness: .88 }),
    shoes: new MeshStandardMaterial({ color: palette.shoes, roughness: .68 }),
    soles: new MeshStandardMaterial({ color: palette.soles, roughness: .83 }),
    laces: new MeshStandardMaterial({ color: palette.laces, roughness: .86 }),
  };
}
