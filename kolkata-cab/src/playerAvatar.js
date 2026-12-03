import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

const SUIT_FBX_URL = './models/main_in_suit.fbx';

function findBoneBySuffix(root, shortName) {
  let found = null;
  root.traverse((obj) => {
    if (found) return;
    if (obj.isBone && (obj.name.endsWith(shortName) || obj.name.endsWith(`:${shortName}`))) {
      found = obj;
    }
  });
  return found;
}

function computeAimedLocalQuat(bone, childBone, desiredWorldDir) {
  if (!bone || !childBone || !bone.parent) return bone?.quaternion.clone() ?? new THREE.Quaternion();
  bone.updateMatrixWorld(true);
  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  bone.getWorldPosition(p0);
  childBone.getWorldPosition(p1);
  const currentDir = p1.sub(p0).normalize();
  const targetDir = desiredWorldDir.clone().normalize();
  const deltaWorld = new THREE.Quaternion().setFromUnitVectors(currentDir, targetDir);

  const worldQ = new THREE.Quaternion();
  bone.getWorldQuaternion(worldQ);
  const newWorldQ = deltaWorld.multiply(worldQ);

  const parentWorldQ = new THREE.Quaternion();
  bone.parent.getWorldQuaternion(parentWorldQ);
  return parentWorldQ.invert().multiply(newWorldQ);
}

const _pShoulder = new THREE.Vector3();
const _pElbow = new THREE.Vector3();
const _pHand = new THREE.Vector3();
const _toTarget = new THREE.Vector3();
const _sideVec = new THREE.Vector3();
const _bendDir = new THREE.Vector3();
const _elbowTarget = new THREE.Vector3();

function solveTwoBoneArm(upperBone, foreBone, handBone, targetWorldPos, sideSign, heading = 0) {
  if (!upperBone || !foreBone || !handBone) return;
  upperBone.updateMatrixWorld(true);
  upperBone.getWorldPosition(_pShoulder);
  foreBone.getWorldPosition(_pElbow);
  handBone.getWorldPosition(_pHand);

  const l1 = _pShoulder.distanceTo(_pElbow);
  const l2 = _pElbow.distanceTo(_pHand);
  if (l1 < 0.01 || l2 < 0.01) return;

  _toTarget.subVectors(targetWorldPos, _pShoulder);
  const maxReach = (l1 + l2) * 0.995;
  const minReach = Math.abs(l1 - l2) + 0.02;
  const d = THREE.MathUtils.clamp(_toTarget.length(), minReach, maxReach);
  const dir = _toTarget.normalize();

  // Law of cosines for shoulder angle
  const cosA = THREE.MathUtils.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

  // Pole direction: elbows drop down & slightly outward in taxi's local space
  const cosH = Math.cos(heading);
  const sinH = Math.sin(heading);
  const lat = sideSign * 0.45;
  _sideVec.set(lat * cosH, -1.0, -lat * sinH).normalize();
  _bendDir.copy(_sideVec).addScaledVector(dir, -_sideVec.dot(dir)).normalize();

  _elbowTarget
    .copy(_pShoulder)
    .addScaledVector(dir, l1 * cosA)
    .addScaledVector(_bendDir, l1 * sinA);

  upperBone.quaternion.copy(
    computeAimedLocalQuat(upperBone, foreBone, _sideVec.subVectors(_elbowTarget, _pShoulder))
  );
  upperBone.updateMatrixWorld(true);
  foreBone.quaternion.copy(
    computeAimedLocalQuat(foreBone, handBone, _sideVec.subVectors(targetWorldPos, _elbowTarget))
  );
}

export function createPlayerAvatar(scene, { deferMs = 1800 } = {}) {
  const root = new THREE.Group();
  scene.add(root);

  let model = null;
  let loadStarted = false;
  const bones = {};
  const restQuat = {};
  const downQuat = {};
  const _swingQuat = new THREE.Quaternion();
  const _xAxis = new THREE.Vector3(1, 0, 0);
  const _gripL = new THREE.Vector3();
  const _gripR = new THREE.Vector3();

  const state = {
    walkPhase: 0,
    waveTimer: 0,
  };

  function startLoad() {
    if (loadStarted) return;
    loadStarted = true;
    const loader = new FBXLoader();
    loader.load(
      SUIT_FBX_URL,
      (fbx) => {
        fbx.animations = [];
        fbx.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(fbx);
      const size = new THREE.Vector3();
      box.getSize(size);
      const scale = 1.76 / (size.y > 0.01 ? size.y : 176);
      fbx.scale.setScalar(scale);

      fbx.updateMatrixWorld(true);
      const scaledBox = new THREE.Box3().setFromObject(fbx);
      const ctr = new THREE.Vector3();
      scaledBox.getCenter(ctr);
      fbx.position.x -= ctr.x;
      fbx.position.z -= ctr.z;
      fbx.position.y -= scaledBox.min.y;

      fbx.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.castShadow = false;
        obj.receiveShadow = false;
        obj.frustumCulled = false;
      });

      const boneNames = [
        'Hips', 'Spine', 'Spine2', 'Neck', 'Head',
        'LeftArm', 'LeftForeArm', 'LeftHand',
        'RightArm', 'RightForeArm', 'RightHand',
        'LeftUpLeg', 'LeftLeg', 'LeftFoot',
        'RightUpLeg', 'RightLeg', 'RightFoot',
      ];
      for (const bName of boneNames) {
        const b = findBoneBySuffix(fbx, bName);
        if (b) {
          bones[bName] = b;
          restQuat[bName] = b.quaternion.clone();
        }
      }

      fbx.updateMatrixWorld(true);
      if (bones.LeftArm && bones.LeftForeArm) {
        downQuat.LeftArm = computeAimedLocalQuat(bones.LeftArm, bones.LeftForeArm, new THREE.Vector3(0.20, -1, 0.05));
        bones.LeftArm.quaternion.copy(downQuat.LeftArm);
      }
      if (bones.RightArm && bones.RightForeArm) {
        downQuat.RightArm = computeAimedLocalQuat(bones.RightArm, bones.RightForeArm, new THREE.Vector3(-0.20, -1, 0.05));
        bones.RightArm.quaternion.copy(downQuat.RightArm);
      }
      fbx.updateMatrixWorld(true);
      if (bones.LeftForeArm && bones.LeftHand) {
        downQuat.LeftForeArm = computeAimedLocalQuat(bones.LeftForeArm, bones.LeftHand, new THREE.Vector3(0.10, -1, 0.16));
        bones.LeftForeArm.quaternion.copy(downQuat.LeftForeArm);
      }
      if (bones.RightForeArm && bones.RightHand) {
        downQuat.RightForeArm = computeAimedLocalQuat(bones.RightForeArm, bones.RightHand, new THREE.Vector3(-0.10, -1, 0.16));
        bones.RightForeArm.quaternion.copy(downQuat.RightForeArm);
      }

      if (bones.LeftUpLeg && bones.LeftLeg) {
        downQuat.LeftThighSeat = computeAimedLocalQuat(bones.LeftUpLeg, bones.LeftLeg, new THREE.Vector3(0.05, -0.15, 1));
      }
      if (bones.RightUpLeg && bones.RightLeg) {
        downQuat.RightThighSeat = computeAimedLocalQuat(bones.RightUpLeg, bones.RightLeg, new THREE.Vector3(-0.05, -0.15, 1));
      }
      if (bones.LeftLeg && bones.LeftFoot) {
        if (downQuat.LeftThighSeat) bones.LeftUpLeg.quaternion.copy(downQuat.LeftThighSeat);
        fbx.updateMatrixWorld(true);
        downQuat.LeftCalfSeat = computeAimedLocalQuat(bones.LeftLeg, bones.LeftFoot, new THREE.Vector3(0, -1, 0.12));
        bones.LeftUpLeg.quaternion.copy(restQuat.LeftUpLeg);
      }
      if (bones.RightLeg && bones.RightFoot) {
        if (downQuat.RightThighSeat) bones.RightUpLeg.quaternion.copy(downQuat.RightThighSeat);
        fbx.updateMatrixWorld(true);
        downQuat.RightCalfSeat = computeAimedLocalQuat(bones.RightLeg, bones.RightFoot, new THREE.Vector3(0, -1, 0.12));
        bones.RightUpLeg.quaternion.copy(restQuat.RightUpLeg);
      }

      // Seated steering-wheel arm aim (forward toward wheel, never spread wide)
      if (bones.LeftArm && bones.LeftForeArm) {
        downQuat.LeftArmSeat = computeAimedLocalQuat(bones.LeftArm, bones.LeftForeArm, new THREE.Vector3(-0.08, -0.45, 1));
      }
      if (bones.RightArm && bones.RightForeArm) {
        downQuat.RightArmSeat = computeAimedLocalQuat(bones.RightArm, bones.RightForeArm, new THREE.Vector3(0.08, -0.45, 1));
      }
      if (bones.LeftForeArm && bones.LeftHand) {
        if (downQuat.LeftArmSeat) bones.LeftArm.quaternion.copy(downQuat.LeftArmSeat);
        fbx.updateMatrixWorld(true);
        downQuat.LeftForeArmSeat = computeAimedLocalQuat(bones.LeftForeArm, bones.LeftHand, new THREE.Vector3(-0.12, 0.25, 1));
        if (downQuat.LeftArm) bones.LeftArm.quaternion.copy(downQuat.LeftArm);
      }
      if (bones.RightForeArm && bones.RightHand) {
        if (downQuat.RightArmSeat) bones.RightArm.quaternion.copy(downQuat.RightArmSeat);
        fbx.updateMatrixWorld(true);
        downQuat.RightForeArmSeat = computeAimedLocalQuat(bones.RightForeArm, bones.RightHand, new THREE.Vector3(0.12, 0.25, 1));
        if (downQuat.RightArm) bones.RightArm.quaternion.copy(downQuat.RightArm);
      }

      root.add(fbx);
      model = fbx;
    },
    undefined,
    () => {}
  );
  }

  if (deferMs > 0) setTimeout(startLoad, deferMs);
  else startLoad();

  function waveBack() {
    state.waveTimer = 2.4;
  }

  function update({ dt, time, visible, seated, x, y, z, yaw, moving, running, firstPerson, steer = 0, taxiPos = null, taxiHeading = 0 }) {
    if (!loadStarted && (seated || !firstPerson)) startLoad();
    root.visible = Boolean(visible);
    if (!root.visible || !model) return;

    if (state.waveTimer > 0) state.waveTimer = Math.max(0, state.waveTimer - dt);

    // Hide head bone in first-person eye/driver view so the camera never clips inside the skull
    if (bones.Head) {
      bones.Head.scale.setScalar(firstPerson ? 0.001 : 1);
    }

    if (seated) {
      root.position.set(x, y, z);
      root.rotation.y = yaw;
      if (bones.LeftUpLeg && downQuat.LeftThighSeat) bones.LeftUpLeg.quaternion.copy(downQuat.LeftThighSeat);
      if (bones.RightUpLeg && downQuat.RightThighSeat) bones.RightUpLeg.quaternion.copy(downQuat.RightThighSeat);
      if (bones.LeftLeg && downQuat.LeftCalfSeat) bones.LeftLeg.quaternion.copy(downQuat.LeftCalfSeat);
      if (bones.RightLeg && downQuat.RightCalfSeat) bones.RightLeg.quaternion.copy(downQuat.RightCalfSeat);
      root.updateMatrixWorld(true);

      if (taxiPos) {
        // Compute exact 3D steering wheel rim positions (10 & 2 grip) rotating with the wheel!
        const wheelSpin = -steer * 0.95;
        const wheelTilt = -0.38;
        const cosT = Math.cos(wheelTilt);
        const sinT = Math.sin(wheelTilt);
        const sinH = Math.sin(taxiHeading);
        const cosH = Math.cos(taxiHeading);
        const radius = 0.21;

        const computeGripWorld = (angle, out) => {
          const gx = Math.cos(angle) * radius;
          const gy = Math.sin(angle) * radius;
          const lx = 0.44 + gx;
          const ly = 1.01 + gy * cosT;
          const lz = -0.76 + gy * sinT;
          return out.set(
            taxiPos.x + lx * cosH + lz * sinH,
            taxiPos.y + ly,
            taxiPos.z - lx * sinH + lz * cosH
          );
        };

        computeGripWorld(Math.PI - 0.35 + wheelSpin, _gripL);
        computeGripWorld(0.35 + wheelSpin, _gripR);
        solveTwoBoneArm(bones.LeftArm, bones.LeftForeArm, bones.LeftHand, _gripL, -1, taxiHeading);
        solveTwoBoneArm(bones.RightArm, bones.RightForeArm, bones.RightHand, _gripR, 1, taxiHeading);
      } else {
        if (bones.LeftArm && downQuat.LeftArmSeat) bones.LeftArm.quaternion.copy(downQuat.LeftArmSeat);
        if (bones.RightArm && downQuat.RightArmSeat) bones.RightArm.quaternion.copy(downQuat.RightArmSeat);
        if (bones.LeftForeArm && downQuat.LeftForeArmSeat) bones.LeftForeArm.quaternion.copy(downQuat.LeftForeArmSeat);
        if (bones.RightForeArm && downQuat.RightForeArmSeat) bones.RightForeArm.quaternion.copy(downQuat.RightForeArmSeat);
      }
      return;
    }

    if (moving) {
      state.walkPhase += dt * (running ? 11.5 : 7.2);
    }
    const stride = moving ? Math.sin(state.walkPhase) : 0;
    const bob = moving ? Math.abs(Math.sin(state.walkPhase)) * (running ? 0.038 : 0.022) : 0;

    root.position.set(x, y + bob, z);
    root.rotation.y = yaw + Math.PI;

    // Natural arm swing while walking/running, and wave back when someone says hi
    if (bones.LeftArm && downQuat.LeftArm) {
      _swingQuat.setFromAxisAngle(_xAxis, -stride * (running ? 0.45 : 0.28));
      bones.LeftArm.quaternion.copy(downQuat.LeftArm).multiply(_swingQuat);
    }
    if (bones.LeftForeArm && downQuat.LeftForeArm) {
      _swingQuat.setFromAxisAngle(_xAxis, moving ? -0.22 : -0.08);
      bones.LeftForeArm.quaternion.copy(downQuat.LeftForeArm).multiply(_swingQuat);
    }
    if (bones.RightArm && downQuat.RightArm) {
      const wavePitch = state.waveTimer > 0
        ? -1.45 + Math.sin(time * 8.5) * 0.24
        : stride * (running ? 0.45 : 0.28);
      _swingQuat.setFromAxisAngle(_xAxis, wavePitch);
      bones.RightArm.quaternion.copy(downQuat.RightArm).multiply(_swingQuat);
    }
    if (bones.RightForeArm && downQuat.RightForeArm) {
      const forePitch = state.waveTimer > 0
        ? -0.45 + Math.sin(time * 9.5) * 0.34
        : (moving ? -0.22 : -0.08);
      _swingQuat.setFromAxisAngle(_xAxis, forePitch);
      bones.RightForeArm.quaternion.copy(downQuat.RightForeArm).multiply(_swingQuat);
    }

    // Natural leg stride
    if (bones.LeftUpLeg && restQuat.LeftUpLeg) {
      _swingQuat.setFromAxisAngle(_xAxis, stride * (running ? 0.52 : 0.32));
      bones.LeftUpLeg.quaternion.copy(restQuat.LeftUpLeg).multiply(_swingQuat);
    }
    if (bones.RightUpLeg && restQuat.RightUpLeg) {
      _swingQuat.setFromAxisAngle(_xAxis, -stride * (running ? 0.52 : 0.32));
      bones.RightUpLeg.quaternion.copy(restQuat.RightUpLeg).multiply(_swingQuat);
    }
    if (bones.LeftLeg && restQuat.LeftLeg) {
      _swingQuat.setFromAxisAngle(_xAxis, Math.max(0, -stride) * (running ? 0.55 : 0.32));
      bones.LeftLeg.quaternion.copy(restQuat.LeftLeg).multiply(_swingQuat);
    }
    if (bones.RightLeg && restQuat.RightLeg) {
      _swingQuat.setFromAxisAngle(_xAxis, Math.max(0, stride) * (running ? 0.55 : 0.32));
      bones.RightLeg.quaternion.copy(restQuat.RightLeg).multiply(_swingQuat);
    }
    if (bones.Spine && restQuat.Spine) {
      _swingQuat.setFromAxisAngle(_xAxis, Math.sin(time * 1.8) * 0.014 + (running ? 0.08 : 0));
      bones.Spine.quaternion.copy(restQuat.Spine).multiply(_swingQuat);
    }
  }

  return {
    root,
    waveBack,
    update,
  };
}
