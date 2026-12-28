// Gym equipment drawn from the pieces a pose lists in `pose.gym` (centimetres). Every frame must list
// the same pieces in the same order; a piece may move and turn, and only a 'drawn' rod may change length.
import { BoxGeometry, CylinderGeometry, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import type { Scene } from 'three';
import type { GymPiece, Vec } from '../exercises/rig.ts';

const world = (point: Vec) => new Vector3(...point).multiplyScalar(.01);
const up = new Vector3(0, 1, 0);
const colours = { steel: 0x8a949a, iron: 0x2f3538, pad: 0x3f5f58, frame: 0x59666b, cable: 0x23282b } as const;

function geometry(piece: GymPiece) {
  if (piece.shape === 'box') return new BoxGeometry(piece.size[0] / 100, piece.size[1] / 100, piece.size[2] / 100);
  const length = piece.shape === 'rod' ? world(piece.from).distanceTo(world(piece.to)) : piece.thickness / 100;
  return new CylinderGeometry(piece.radius / 100, piece.radius / 100, length, piece.shape === 'rod' ? 14 : 40);
}

function place(mesh: Mesh, piece: GymPiece, length: number) {
  if (piece.shape === 'box') {
    mesh.position.copy(world(piece.center));
    mesh.rotation.set(piece.pitch ?? 0, 0, 0);
  } else if (piece.shape === 'disc') {
    mesh.position.copy(world(piece.center));
    mesh.quaternion.setFromUnitVectors(up, new Vector3(...piece.axis).normalize());
  } else {
    const [from, to] = [world(piece.from), world(piece.to)];
    const along = to.clone().sub(from);
    mesh.position.copy(from).add(to).multiplyScalar(.5);
    mesh.scale.y = length ? along.length() / length : 1;
    mesh.quaternion.setFromUnitVectors(up, along.normalize());
  }
}

/** Adds the pieces and returns the per-frame update. */
export function addGym(scene: Scene, pieces: readonly GymPiece[]) {
  const meshes = pieces.map((piece) => {
    const mesh = new Mesh(geometry(piece), new MeshStandardMaterial({ color: colours[piece.tone], roughness: .6, metalness: .2 }));
    mesh.name = piece.name;
    mesh.userData.gym = piece.role;
    mesh.castShadow = piece.tone !== 'cable';
    mesh.receiveShadow = true;
    scene.add(mesh);
    const length = piece.shape === 'rod' ? world(piece.from).distanceTo(world(piece.to)) : 0;
    place(mesh, piece, length);
    return { mesh, length };
  });
  return (next: readonly GymPiece[] = []) => {
    if (next.length !== meshes.length) throw new Error('a pose must list the same gym pieces in every frame');
    next.forEach((piece, i) => place(meshes[i].mesh, piece, meshes[i].length));
  };
}

/** The corners of the space the pieces take up, in centimetres. */
export function gymExtent(pieces: readonly GymPiece[]): Vec[] {
  return pieces.flatMap((piece): Vec[] => {
    if (piece.shape === 'rod') return [piece.from, piece.to];
    const [x, y, z] = piece.center;
    const [a, b, c] = piece.shape === 'box' ? piece.size.map((side) => side / 2)
      : piece.axis.map((part) => Math.abs(part) > .7 ? piece.thickness / 2 : piece.radius);
    return [[x - a, y - b, z - c], [x + a, y + b, z + c]];
  });
}

// ---- Common pieces ----

/**
 * An Olympic bar with one plate each side, centred on `center` and lying across the figure (along x
 * unless `axis` says otherwise): bar 220 cm long, 2.8 cm thick, plates of 45 cm (a loaded bar's centre
 * sits 22.5 cm above the floor). `role` is 'grip' for a bar that is held.
 */
export function barbell(center: Vec, { plate = 22.5, axis = [1, 0, 0] as Vec, role = 'grip' as GymPiece['role'] } = {}): GymPiece[] {
  const at = (d: number): Vec => [center[0] + axis[0] * d, center[1] + axis[1] * d, center[2] + axis[2] * d];
  return [
    { name: 'barbell', shape: 'rod', from: at(-110), to: at(110), radius: 1.4, tone: 'steel', role },
    { name: 'barbell plate', shape: 'disc', center: at(-72), axis, radius: plate, thickness: 6, tone: 'iron', role: 'solid' },
    { name: 'barbell plate', shape: 'disc', center: at(72), axis, radius: plate, thickness: 6, tone: 'iron', role: 'solid' },
  ];
}

/** A dumbbell: a 14 cm handle along `axis` with a 6 cm head at each end. */
export function dumbbell(center: Vec, axis: Vec, radius = 6): GymPiece[] {
  const length = Math.hypot(...axis) || 1;
  const at = (d: number): Vec => [center[0] + axis[0] / length * d, center[1] + axis[1] / length * d, center[2] + axis[2] / length * d];
  return [
    { name: 'dumbbell handle', shape: 'rod', from: at(-7), to: at(7), radius: 1.5, tone: 'steel', role: 'grip' },
    { name: 'dumbbell head', shape: 'disc', center: at(-9.5), axis, radius, thickness: 5, tone: 'iron', role: 'solid' },
    { name: 'dumbbell head', shape: 'disc', center: at(9.5), axis, radius, thickness: 5, tone: 'iron', role: 'solid' },
  ];
}
