import { BufferGeometry, Float32BufferAttribute, Matrix4, Mesh, Vector3, type Bone, type Material, type Object3D, type SkinnedMesh } from 'three';

/// The opening's hand is the WebXR "generic hand" (MIT, see public/models/CREDITS.txt). Its 25 joints are siblings in the file, because WebXR reports
/// every joint in hand space, so they are joined to fingers first; then each can be bent about its own x axis, and the rest of the finger follows.
///
/// The skin is moved here and not on the graphics card. A skin that follows a skeleton there needs a shader program of its own, for which each new
/// visitor would wait half a second longer, while a few thousand corners are moved here in less than a millisecond.

const FINGERS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'] as const;
const PHALANGES = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'] as const;
const THUMB = ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'] as const;

// Two poses, between which the hand opens and closes. For each finger the spread about its first joint's local z axis, which fans it, and the bends of its
// three joints about their local x axis, which curl it (radians, from the palm outwards); for the thumb the turn of its first joint about z, y and x,
// and the bends of the other two. The angles of the grip were calculated: in them the pads of the thumb and of the first two fingers touch a ball of the
// radius GRASP about the point SEAT, from both sides. The other fingers, and the open hand, were found by eye.
type Pose = Record<(typeof FINGERS)[number] | 'thumb', readonly number[]>;
const GRIP: Pose = {
  'index-finger': [-0.01, -0.62, -0.65, -0.42],
  'middle-finger': [-0.09, -0.86, -0.76, -0.38],
  'ring-finger': [-0.12, -1.02, -0.92, -0.5],
  'pinky-finger': [-0.22, -1.0, -0.95, -0.55],
  thumb: [0.2, 0.24, -0.03, -0.12, -0.21],
};
const OPEN: Pose = {
  'index-finger': [0.1, -0.16, -0.3, -0.2],
  'middle-finger': [0, -0.22, -0.36, -0.22],
  'ring-finger': [-0.12, -0.32, -0.42, -0.26],
  'pinky-finger': [-0.3, -0.36, -0.44, -0.28],
  thumb: [0.62, -0.1, 0.2, 0.02, -0.06],
};
// From the wrist to the tip of the middle finger, in metres.
export const HAND_LENGTH = 0.165;
// The ball that the hand holds, in metres: its radius, and where its middle lies in the hand's own space.
export const GRASP = 0.0235;
const SEAT = [-0.0265, -0.0449, -0.0257] as const;

export interface Hand {
  // The skin, in the hand's own space: metres, with the wrist at the origin.
  skin: Mesh;
  // Where the wrist is and how it is turned: the forearm leads away from it along its own +z.
  wrist: Matrix4;
  // Where the middle of the ball is that it holds.
  seat: Vector3;
  // Opens the hand, from 0 (closed round the ball) to 1 (fingers spread).
  open(amount: number): void;
}

// Hangs joints on each other, so that bending one moves all that follow, and returns them.
function chain(bones: Map<string, Bone>, names: readonly string[], root: Object3D): Bone[] {
  let parent = root;
  return names.map((name) => {
    const bone = bones.get(name);
    if (!bone) throw new Error(`opening: hand joint ${name} missing`);
    parent.attach(bone);
    parent = bone;
    return bone;
  });
}

// Takes the loaded model apart and returns its hand closed round the ball.
export function poseHand(model: Object3D, material: Material): Hand {
  model.updateMatrixWorld(true);
  const bones = new Map<string, Bone>();
  let source: SkinnedMesh | undefined;
  model.traverse((part) => {
    if ((part as Bone).isBone) bones.set(part.name, part as Bone);
    if ((part as SkinnedMesh).isSkinnedMesh) source = part as SkinnedMesh;
  });
  const wrist = bones.get('wrist');
  if (!source || !wrist) throw new Error('opening: the hand has no wrist or no skin');
  const { skeleton, bindMatrix } = source;
  const fingers = FINGERS.map((name) => ({ name, joints: chain(bones, PHALANGES.map((part) => `${name}-${part}`), wrist) }));
  const thumb = chain(bones, THUMB, wrist);
  const rest = new Map(Array.from(bones.values(), (bone) => [bone, bone.rotation.clone()]));

  const { position, normal, skinIndex, skinWeight } = source.geometry.attributes;
  const count = position.count;
  const places = new Float32BufferAttribute(count * 3, 3);
  const normals = new Float32BufferAttribute(count * 3, 3);
  const geometry = new BufferGeometry();
  geometry.setIndex(source.geometry.index);
  geometry.setAttribute('position', places);
  geometry.setAttribute('normal', normals);
  // In the place of texture coordinates the model says how open to the light each corner is while the hand is closed (scripts/refine_hand.mjs).
  geometry.setAttribute('uv', source.geometry.attributes.uv);
  const skin = new Mesh(geometry, material);
  skin.frustumCulled = false;

  const pulls = skeleton.bones.map(() => new Matrix4());
  const place = new Vector3();
  const facing = new Vector3();

  // Moves every corner by the mixture of the joints that hold it.
  const drape = () => {
    model.updateMatrixWorld(true);
    skeleton.bones.forEach((bone, index) => pulls[index].multiplyMatrices(bone.matrixWorld, skeleton.boneInverses[index]).multiply(bindMatrix));
    for (let corner = 0; corner < count; corner += 1) {
      place.fromBufferAttribute(position, corner);
      facing.fromBufferAttribute(normal, corner);
      let [x, y, z, u, v, w] = [0, 0, 0, 0, 0, 0];
      for (let slot = 0; slot < 4; slot += 1) {
        const share = skinWeight.getComponent(corner, slot);
        if (!share) continue;
        const e = pulls[skinIndex.getComponent(corner, slot)].elements;
        x += share * (e[0] * place.x + e[4] * place.y + e[8] * place.z + e[12]);
        y += share * (e[1] * place.x + e[5] * place.y + e[9] * place.z + e[13]);
        z += share * (e[2] * place.x + e[6] * place.y + e[10] * place.z + e[14]);
        u += share * (e[0] * facing.x + e[4] * facing.y + e[8] * facing.z);
        v += share * (e[1] * facing.x + e[5] * facing.y + e[9] * facing.z);
        w += share * (e[2] * facing.x + e[6] * facing.y + e[10] * facing.z);
      }
      places.setXYZ(corner, x, y, z);
      normals.setXYZ(corner, u, v, w);
    }
    places.needsUpdate = true;
    normals.needsUpdate = true;
  };

  let opened = NaN;
  const open = (amount: number) => {
    if (amount === opened) return;
    opened = amount;
    rest.forEach((rotation, bone) => bone.rotation.copy(rotation));
    const between = (part: keyof Pose) => GRIP[part].map((angle, index) => angle + (OPEN[part][index] - angle) * amount);
    for (const { name, joints } of fingers) {
      const [spread, ...bends] = between(name);
      joints[1].rotateZ(spread);
      bends.forEach((bend, index) => joints[index + 1].rotateX(bend));
    }
    const [roll, swing, lift, ...bends] = between('thumb');
    thumb[0].rotateZ(roll).rotateY(swing).rotateX(lift);
    bends.forEach((bend, index) => thumb[index + 1].rotateX(bend));
    drape();
  };
  open(0);
  return { skin, wrist: wrist.matrixWorld.clone(), seat: new Vector3(...SEAT), open };
}
