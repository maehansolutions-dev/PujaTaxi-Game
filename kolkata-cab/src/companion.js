import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

const PARTNER_FBX_URL = './models/woman_in_shorts.fbx';

const JOKES = [
  {
    you: 'Why did the Kolkata taxi refuse to retire?',
    her: 'Haha! Let me guess — it still had too much "fare" left in it! 😂',
  },
  {
    you: 'Even Howrah Bridge has fewer twists than your excuses for extra phuchka!',
    her: 'Hey! Phuchka is a basic human right, not an excuse! 😆💛',
  },
  {
    you: 'Do you know why Google Maps gets confused in North Kolkata?',
    her: 'Haha, because every gali has a tea stall and three shortcuts! 😂',
  },
  {
    you: 'I told the traffic signal to turn green for you...',
    her: 'Aww, smooth! Still didn’t work, did it, Mr. Hero? 😘😂',
  },
  {
    you: 'What’s faster than a yellow Ambassador in the rain?',
    her: 'Me running to grab the window seat before you! 😄❤️',
  },
  {
    you: 'If love is blind, why do I keep staring at you in the rear-view mirror?',
    her: 'Haha! Keep your eyes on the road, Romeo, or we’re hugging a lamppost! 😂💕',
  },
];

const SWEET_LINES = [
  {
    you: 'You look stunning in that salwar kameez tonight.',
    her: 'Stoppp, you’re making me blush right here on the street! 🥰✨',
  },
  {
    you: 'Long drive, good music, and you — best night ever.',
    her: 'Anywhere in Kolkata feels like magic when I’m with you ❤️',
  },
  {
    you: 'Shall we stop for hot cha and mishti doi after this?',
    her: 'Always yes! Two cups of bhar-er cha, extra elaichi! ☕💛',
  },
  {
    you: 'You’re my favourite partner for life.',
    her: 'And you’re stuck with me forever, babe! 😘',
  },
];

const HIGH_FIVE_LINES = [
  'Up high! 🙌 Best team in Kolkata!',
  'High five! ✨ Nobody’s catching us tonight!',
  'Boom! 🙌 That’s my favourite driver right there!',
  'Slap it! 😄🙌 Ready for the next adventure!',
];

function normalizeAngle(a) {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

function makeKurtiTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  // Dusty rose / blush pink kurti fabric
  ctx.fillStyle = '#cf837e';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle woven linen grain
  ctx.fillStyle = 'rgba(255, 240, 238, 0.08)';
  for (let y = 0; y < 256; y += 6) ctx.fillRect(0, y, 256, 1);
  // Gold coin/scallop border along bottom hem & side edges (matching reference image)
  ctx.fillStyle = '#9c4e48';
  ctx.fillRect(0, 236, 256, 20);
  ctx.fillStyle = '#e7c55c';
  for (let x = 8; x < 256; x += 14) {
    ctx.beginPath();
    ctx.arc(x, 246, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePolkaSalwarTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  // Cream / off-white Patiala salwar base
  ctx.fillStyle = '#ede6dc';
  ctx.fillRect(0, 0, 256, 256);
  // Soft dusty-taupe polka dots matching reference
  ctx.fillStyle = '#a4877d';
  const step = 28;
  for (let row = 0; row < 10; row++) {
    const offsetX = (row % 2) * (step / 2);
    for (let col = -1; col < 10; col++) {
      ctx.beginPath();
      ctx.arc(col * step + offsetX, row * step + 10, 6.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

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

function speakPunkGirlVoice(text) {
  try {
    if (!('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    const voices = synth.getVoices();
    const femaleVoice =
      voices.find((v) => /zira|hazel|susan|samantha|victoria|karen|heera|neerja|female|aria|jenny/i.test(v.name)) ||
      voices.find((v) => v.lang && v.lang.startsWith('en'));
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    if (femaleVoice) utter.voice = femaleVoice;
    utter.lang = femaleVoice?.lang || 'en-US';
    // Upbeat, edgy punk-girl cadence
    utter.pitch = 1.28;
    utter.rate = 1.14;
    synth.speak(utter);
  } catch {
    // Ignore speech synthesis errors
  }
}

function playWarmChime(type = 'laugh') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!playWarmChime.ctx) playWarmChime.ctx = new AudioCtx();
    const ctx = playWarmChime.ctx;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (type === 'highfive') {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(700, now);
      osc.frequency.exponentialRampToValueAtTime(1240, now + 0.08);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
      return;
    }
    const notes = type === 'laugh' ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
    const now = ctx.currentTime;
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.0001, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.05, now + i * 0.07 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.26);
    });
  } catch {
    // Ignore audio errors
  }
}

export function createCompanionSystem(scene, { onSpeak } = {}) {
  const root = new THREE.Group();
  const companionLight = new THREE.PointLight(0xffdfb8, 1.8, 6.0, 1.5);
  companionLight.position.set(0, 1.75, 0.75);
  root.add(companionLight);

  // Rolling suitcase held by partner while waiting at College Street (Presidency)
  const suitcase = new THREE.Group();
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35, metalness: 0.25 });
  const trimBagMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.7 });
  const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 0.36), bagMat);
  bagBody.position.y = 0.32;
  const handleBarL = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 6), trimBagMat);
  handleBarL.position.set(0, 0.74, -0.07);
  const handleBarR = handleBarL.clone();
  handleBarR.position.z = 0.07;
  const handleGrip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.16), trimBagMat);
  handleGrip.position.set(0, 0.92, 0);
  suitcase.add(bagBody, handleBarL, handleBarR, handleGrip);
  for (const wx of [-0.08, 0.08]) {
    for (const wz of [-0.13, 0.13]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.025, 8), trimBagMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.032, wz);
      suitcase.add(wheel);
    }
  }
  suitcase.position.set(0.34, 0, 0.06);
  suitcase.visible = false;
  root.add(suitcase);

  scene.add(root);

  let model = null;
  const bones = {};
  const restQuat = {};
  const downQuat = {};
  const _swingQuat = new THREE.Quaternion();
  const _tiltQuat = new THREE.Quaternion();
  const _xAxis = new THREE.Vector3(1, 0, 0);
  const _zAxis = new THREE.Vector3(0, 0, 1);

  const state = {
    x: -9.8,
    y: 0,
    z: -1.8,
    yaw: 0.4,
    goalX: -9.8,
    goalZ: -1.8,
    behavior: 'explore', // 'explore' | 'pause' | 'withYou'
    behaviorTimer: 2.5,
    walkPhase: 0,
    laughTimer: 0,
    highFiveTimer: 0,
    waveTimer: 0,
    reactTimer: 0,
    greetedOnStart: false,
    jokeIndex: 0,
    sweetIndex: 0,
    highFiveIndex: 0,
    seated: false,
    visitedLandmarks: new Set(),
  };

  function avoidTaxiFootprint(px, pz, taxiPos, taxiHeading) {
    const tdx = px - taxiPos.x;
    const tdz = pz - taxiPos.z;
    const tSin = Math.sin(taxiHeading);
    const tCos = Math.cos(taxiHeading);
    const tlx = tdx * tCos - tdz * tSin;
    const tlz = tdx * tSin + tdz * tCos;
    if (Math.abs(tlx) < 1.25 && Math.abs(tlz) < 2.55) {
      const clx = (tlx >= 0 ? 1 : -1) * 1.4;
      return {
        x: taxiPos.x + clx * tCos + tlz * tSin,
        z: taxiPos.z - clx * tSin + tlz * tCos,
      };
    }
    return { x: px, z: pz };
  }

  function attachSalwarKameez(fbx) {
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xe6c35a,
      roughness: 0.38,
      metalness: 0.55,
    });
    const banglePurpleMat = new THREE.MeshStandardMaterial({
      color: 0x7b1fa2,
      roughness: 0.3,
      metalness: 0.5,
    });

    // Apply fitted Salwar Kameez directly onto her Ch02_body mesh via rest-pose shader mapping
    // (zero bulky cylinder tubes — moves seamlessly with every bend of her body!)
    fbx.traverse((obj) => {
      if (!obj.isMesh) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const isBody = (obj.name || '').toLowerCase().includes('body') ||
        mats.some((m) => (m?.name || '').toLowerCase().includes('body'));
      if (!isBody) return;

      obj.geometry.computeBoundingBox();
      const bb = obj.geometry.computeBoundingBox ? obj.geometry.boundingBox : null;
      const dx = bb ? bb.max.x - bb.min.x : 1;
      const dy = bb ? bb.max.y - bb.min.y : 164;
      const dz = bb ? bb.max.z - bb.min.z : 1;
      // Detect whether raw FBX geometry is Y-up or Z-up by choosing the tallest bounding-box axis
      const useZUp = dz > dy && dz > dx;
      const minH = bb ? (useZUp ? bb.min.z : bb.min.y) : 0;
      const height = Math.max(1, useZUp ? dz : dy);
      const centerX = bb ? (bb.min.x + bb.max.x) * 0.5 : 0;

      for (const mat of mats) {
        if (!mat || mat.userData.salwarPatched) continue;
        mat.userData.salwarPatched = true;
        mat.onBeforeCompile = (shader) => {
          shader.uniforms.uMinH = { value: minH };
          shader.uniforms.uHeight = { value: height };
          shader.uniforms.uCenterX = { value: centerX };
          shader.uniforms.uUseZUp = { value: useZUp ? 1.0 : 0.0 };

          shader.vertexShader = shader.vertexShader
            .replace(
              '#include <common>',
              '#include <common>\nvarying vec3 vRestPos;'
            )
            .replace(
              '#include <begin_vertex>',
              '#include <begin_vertex>\nvRestPos = position;'
            );

          shader.fragmentShader = shader.fragmentShader
            .replace(
              '#include <common>',
              `#include <common>
              varying vec3 vRestPos;
              uniform float uMinH;
              uniform float uHeight;
              uniform float uCenterX;
              uniform float uUseZUp;`
            )
            .replace(
              '#include <map_fragment>',
              `#include <map_fragment>
              float vertCoord = mix(vRestPos.y, vRestPos.z, uUseZUp);
              float depthCoord = mix(vRestPos.z, vRestPos.y, uUseZUp);
              float h = clamp((vertCoord - uMinH) / uHeight, 0.0, 1.0);
              float xNorm = abs(vRestPos.x - uCenterX) / uHeight;

              // Gold juttis at feet + payal anklet ring
              if (h < 0.065) {
                diffuseColor.rgb = vec3(0.85, 0.70, 0.34);
              } else if (h < 0.078) {
                diffuseColor.rgb = vec3(0.92, 0.78, 0.36);
              } else if (h < 0.46) {
                // Cream Patiala salwar with dusty-rose polka dots
                vec2 dotCell = fract(vec2(vRestPos.x + depthCoord * 0.85, vertCoord) / (uHeight * 0.045)) - 0.5;
                float isDot = 1.0 - smoothstep(0.18, 0.24, length(dotCell));
                vec3 cream = vec3(0.92, 0.89, 0.85);
                vec3 dotCol = vec3(0.64, 0.51, 0.48);
                diffuseColor.rgb = mix(cream, dotCol, isDot);
              } else if (h >= 0.46 && h < 0.835 && xNorm < 0.155) {
                // Dusty-rose sleeveless kurti with gold coin border at hem & neckline
                vec3 rose = vec3(0.81, 0.51, 0.49);
                vec3 gold = vec3(0.91, 0.77, 0.36);
                float hemBand = step(h, 0.49);
                float neckBand = step(0.775, h) * step(xNorm, 0.08);
                float coinPat = step(0.38, sin((vRestPos.x + depthCoord) / (uHeight * 0.012)));
                float isGold = clamp((hemBand + neckBand) * coinPat, 0.0, 1.0);
                diffuseColor.rgb = mix(rose, gold, isGold);
              } else if (h >= 0.56 && h < 0.835 && xNorm >= 0.155) {
                // Keep upper sleeves dusty-rose too so no orange hoodie shows
                diffuseColor.rgb = vec3(0.81, 0.51, 0.49);
              }`
            );
        };
        mat.needsUpdate = true;
      }
    });

    // Keep only the fitted purple & gold bangles (churi) on both wrists
    for (const armName of ['LeftForeArm', 'RightForeArm']) {
      if (bones[armName]) {
        for (let i = 0; i < 3; i++) {
          const bangle = new THREE.Mesh(
            new THREE.TorusGeometry(4.4, 0.55, 5, 12),
            i === 1 ? goldTrimMat : banglePurpleMat
          );
          bangle.position.set(0, 21 + i * 1.4, 0);
          bangle.rotation.x = Math.PI / 2;
          bones[armName].add(bangle);
        }
      }
    }
  }

  const loader = new FBXLoader();
  loader.load(
    PARTNER_FBX_URL,
    (fbx) => {
      fbx.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(fbx);
      const size = new THREE.Vector3();
      box.getSize(size);
      const scale = 1.64 / (size.y > 0.01 ? size.y : 164);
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
        obj.receiveShadow = true;
        obj.frustumCulled = false;
      });

      const boneNames = [
        'Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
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
        downQuat.LeftArm = computeAimedLocalQuat(bones.LeftArm, bones.LeftForeArm, new THREE.Vector3(0.18, -1, 0.05));
        bones.LeftArm.quaternion.copy(downQuat.LeftArm);
      }
      if (bones.RightArm && bones.RightForeArm) {
        downQuat.RightArm = computeAimedLocalQuat(bones.RightArm, bones.RightForeArm, new THREE.Vector3(-0.18, -1, 0.05));
        bones.RightArm.quaternion.copy(downQuat.RightArm);
      }
      fbx.updateMatrixWorld(true);
      if (bones.LeftForeArm && bones.LeftHand) {
        downQuat.LeftForeArm = computeAimedLocalQuat(bones.LeftForeArm, bones.LeftHand, new THREE.Vector3(0.08, -1, 0.16));
        bones.LeftForeArm.quaternion.copy(downQuat.LeftForeArm);
      }
      if (bones.RightForeArm && bones.RightHand) {
        downQuat.RightForeArm = computeAimedLocalQuat(bones.RightForeArm, bones.RightHand, new THREE.Vector3(-0.08, -1, 0.16));
        bones.RightForeArm.quaternion.copy(downQuat.RightForeArm);
      }

      // Compute exact seated thigh-forward & calf-down quaternions in model space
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

      attachSalwarKameez(fbx);
      root.add(fbx);
      model = fbx;
    },
    undefined,
    () => {}
  );

  function speak(speaker, text, mood = 'warm') {
    onSpeak?.({ speaker, text, mood });
  }

  function greetPlayer() {
    if (state.greetedOnStart) return;
    state.greetedOnStart = true;
    state.waveTimer = 2.4;
    state.reactTimer = 2.4;
    const line = "Heyyy handsome! Ready to take Kolkata together?";
    speak('Partner 💕', line, 'sweet');
    speakPunkGirlVoice(line);
  }

  function tellJoke() {
    const item = JOKES[state.jokeIndex % JOKES.length];
    state.jokeIndex++;
    state.laughTimer = 2.6;
    state.reactTimer = 2.6;
    playWarmChime('laugh');
    speak('You → Partner', `"${item.you}"`, 'joke');
    clearTimeout(tellJoke.replyTimer);
    tellJoke.replyTimer = setTimeout(() => {
      speak('Partner 😂', item.her, 'laugh');
    }, 1350);
  }

  function sweetTalk() {
    const item = SWEET_LINES[state.sweetIndex % SWEET_LINES.length];
    state.sweetIndex++;
    state.reactTimer = 2.2;
    playWarmChime('warm');
    speak('You → Partner', `"${item.you}"`, 'sweet');
    clearTimeout(sweetTalk.replyTimer);
    sweetTalk.replyTimer = setTimeout(() => {
      speak('Partner ❤️', item.her, 'sweet');
    }, 1250);
  }

  function highFive() {
    state.highFiveTimer = 1.6;
    state.reactTimer = 2.0;
    playWarmChime('highfive');
    const line = HIGH_FIVE_LINES[state.highFiveIndex % HIGH_FIVE_LINES.length];
    state.highFiveIndex++;
    speak('Partner 🙌', line, 'laugh');
  }

  function reactToEvent(kind, detail = '') {
    if (kind === 'board') {
      state.reactTimer = 1.8;
      speak('Partner ❤️', 'Shotgun! Keep me close on this drive, babe ✨', 'sweet');
    } else if (kind === 'exit') {
      state.reactTimer = 1.5;
      speak('Partner 💕', 'Come here, let’s walk together!', 'warm');
    } else if (kind === 'musicOn') {
      state.reactTimer = 2.0;
      speak('Partner 🎶', `Ooh, "${detail}"! Love this track, leave it on!`, 'music');
    } else if (kind === 'honk') {
      if (state.reactTimer > 0.2) return;
      state.laughTimer = 1.8;
      state.reactTimer = 2.0;
      speak('Partner 😄', 'Honking at Kolkata traffic? Good luck with that! 😂', 'laugh');
    } else if (kind === 'landmark' && !state.visitedLandmarks.has(detail)) {
      state.visitedLandmarks.add(detail);
      state.reactTimer = 2.4;
      const lines = {
        victoria: 'Look at Victoria Memorial glowing! Remember our evening walk here? ✨',
        college: 'College Street! Promise we’ll stop at Coffee House for cold coffee soon ☕',
        netaji: 'Netaji Statue on our right — feels so grand at night!',
        stpaul: 'St. Paul’s Cathedral looks so peaceful through the rain 💛',
        howrah: 'Crossing Howrah Bridge together — nothing beats this view! ❤️',
      };
      if (lines[detail]) speak('Partner ❤️', lines[detail], 'warm');
    }
  }

  function update({
    dt,
    time,
    mode,
    humanX,
    humanZ,
    humanYaw,
    getGroundY,
    taxiPos,
    taxiHeading,
    musicPlaying,
    isNight,
    waitingAtPresidency = false,
    boardingTaxi = false,
  }) {
    if (state.laughTimer > 0) state.laughTimer = Math.max(0, state.laughTimer - dt);
    if (state.highFiveTimer > 0) state.highFiveTimer = Math.max(0, state.highFiveTimer - dt);
    if (state.waveTimer > 0) state.waveTimer = Math.max(0, state.waveTimer - dt);
    if (state.reactTimer > 0) state.reactTimer = Math.max(0, state.reactTimer - dt);

    if (mode === 'taxi') {
      state.seated = true;
      root.visible = true;
      suitcase.visible = false;
      companionLight.intensity = isNight ? 1.2 : 0;
      const sinH = Math.sin(taxiHeading);
      const cosH = Math.cos(taxiHeading);
      const lx = -0.38;
      const lz = 0.56;
      root.position.set(
        taxiPos.x + lx * cosH + lz * sinH,
        taxiPos.y - 0.18,
        taxiPos.z - lx * sinH + lz * cosH
      );
      root.rotation.y = taxiHeading + Math.PI;

      // Seated pose: thighs forward on seat, calves down to floorboard, arms relaxed
      if (model) {
        if (bones.LeftUpLeg && downQuat.LeftThighSeat) {
          bones.LeftUpLeg.quaternion.copy(downQuat.LeftThighSeat);
        }
        if (bones.RightUpLeg && downQuat.RightThighSeat) {
          bones.RightUpLeg.quaternion.copy(downQuat.RightThighSeat);
        }
        if (bones.LeftLeg && downQuat.LeftCalfSeat) {
          bones.LeftLeg.quaternion.copy(downQuat.LeftCalfSeat);
        }
        if (bones.RightLeg && downQuat.RightCalfSeat) {
          bones.RightLeg.quaternion.copy(downQuat.RightCalfSeat);
        }
        if (bones.LeftArm && downQuat.LeftArm) {
          _swingQuat.setFromAxisAngle(_xAxis, -0.35);
          bones.LeftArm.quaternion.copy(downQuat.LeftArm).multiply(_swingQuat);
        }
        if (bones.RightArm && downQuat.RightArm) {
          const wavePitch = state.highFiveTimer > 0 ? -1.25 : -0.35;
          _swingQuat.setFromAxisAngle(_xAxis, wavePitch);
          bones.RightArm.quaternion.copy(downQuat.RightArm).multiply(_swingQuat);
        }
        if (bones.Spine && restQuat.Spine) {
          const sway = musicPlaying ? Math.sin(time * 4.0) * 0.045 : Math.sin(time * 1.5) * 0.012;
          _swingQuat.setFromAxisAngle(_zAxis, sway);
          bones.Spine.quaternion.copy(restQuat.Spine).multiply(_swingQuat);
        }
      }
      return;
    }

    // Independent partner behavior: she explores Kolkata on her own, browses the street,
    // and chooses when to come hang out with you (never glued behind you like a servant).
    if (state.seated) {
      state.seated = false;
      const exitSpot = avoidTaxiFootprint(
        humanX + Math.cos(humanYaw) * 1.8,
        humanZ - Math.sin(humanYaw) * 1.8,
        taxiPos,
        taxiHeading
      );
      state.x = exitSpot.x;
      state.z = exitSpot.z;
      state.goalX = exitSpot.x;
      state.goalZ = exitSpot.z;
      state.behavior = 'pause';
      state.behaviorTimer = 2.0;
    }

    root.visible = true;
    suitcase.visible = false;
    companionLight.intensity = isNight ? 1.8 : 0.25;

    if (waitingAtPresidency) {
      if (state.seated) state.seated = false;
      suitcase.visible = true;
      const waitX = -85.0;
      const waitZ = -282.0;
      if (boardingTaxi) {
        const sinH = Math.sin(taxiHeading);
        const cosH = Math.cos(taxiHeading);
        // Walk to the back-left door first, then step inward onto the back-left seat
        const doorX = taxiPos.x - 1.28 * cosH + 0.56 * sinH;
        const doorZ = taxiPos.z + 1.28 * sinH + 0.56 * cosH;
        const seatX = taxiPos.x - 0.38 * cosH + 0.56 * sinH;
        const seatZ = taxiPos.z + 0.38 * sinH + 0.56 * cosH;
        const distDoor = Math.hypot(doorX - state.x, doorZ - state.z);
        if (!state.reachedDoor && distDoor > 0.35) {
          state.goalX = doorX;
          state.goalZ = doorZ;
        } else {
          state.reachedDoor = true;
          state.goalX = seatX;
          state.goalZ = seatZ;
        }
        const dxB = state.goalX - state.x;
        const dzB = state.goalZ - state.z;
        const dB = Math.hypot(dxB, dzB);
        if (dB > 0.18) {
          const step = Math.min(dB, 2.5 * dt);
          state.x += (dxB / dB) * step;
          state.z += (dzB / dB) * step;
          state.walkPhase += dt * 6.5;
          state.yaw = Math.atan2(dxB, dzB);
        } else {
          state.yaw = taxiHeading + Math.PI;
        }
      } else {
        state.reachedDoor = false;
        state.x = waitX;
        state.z = waitZ;
        state.goalX = waitX;
        state.goalZ = waitZ;
        state.yaw = Math.PI / 2;
        if (Math.hypot(taxiPos.x - waitX, taxiPos.z - waitZ) < 35) {
          state.waveTimer = 0.5;
        }
      }
      const groundY = 0.14;
      const moving = boardingTaxi && Math.hypot(state.goalX - state.x, state.goalZ - state.z) > 0.35;
      const stride = moving ? Math.sin(state.walkPhase) : 0;
      root.position.set(state.x, groundY + (moving ? Math.abs(stride) * 0.025 : 0), state.z);
      root.rotation.y = state.yaw;
      if (model) {
        if (bones.RightArm && downQuat.RightArm) {
          const pitch = state.waveTimer > 0 && !moving ? -1.55 + Math.sin(time * 8.5) * 0.25 : stride * 0.3;
          _swingQuat.setFromAxisAngle(_xAxis, pitch);
          bones.RightArm.quaternion.copy(downQuat.RightArm).multiply(_swingQuat);
        }
        if (bones.LeftUpLeg && restQuat.LeftUpLeg) {
          _swingQuat.setFromAxisAngle(_xAxis, stride * 0.32);
          bones.LeftUpLeg.quaternion.copy(restQuat.LeftUpLeg).multiply(_swingQuat);
        }
        if (bones.RightUpLeg && restQuat.RightUpLeg) {
          _swingQuat.setFromAxisAngle(_xAxis, -stride * 0.32);
          bones.RightUpLeg.quaternion.copy(restQuat.RightUpLeg).multiply(_swingQuat);
        }
      }
      return;
    }

    const distToYou = Math.hypot(humanX - state.x, humanZ - state.z);
    state.behaviorTimer -= dt;

    if (state.reactTimer > 0 && distToYou > 2.4 && distToYou < 10) {
      // When chatting/joking/high-fiving, she walks over to share the moment with you
      const safe = avoidTaxiFootprint(
        humanX + Math.cos(humanYaw) * 1.4,
        humanZ - Math.sin(humanYaw) * 1.4,
        taxiPos,
        taxiHeading
      );
      state.goalX = safe.x;
      state.goalZ = safe.z;
      state.behavior = 'withYou';
    } else if (distToYou > 18) {
      // If you wandered blocks away, she casually strolls toward your neighborhood
      state.behavior = 'explore';
      const angle = Math.atan2(state.x - humanX, state.z - humanZ);
      const safe = avoidTaxiFootprint(
        humanX + Math.sin(angle) * 5.0,
        humanZ + Math.cos(angle) * 5.0,
        taxiPos,
        taxiHeading
      );
      state.goalX = safe.x;
      state.goalZ = safe.z;
      state.behaviorTimer = 4.0;
    } else if (state.behaviorTimer <= 0) {
      const pick = Math.abs(Math.sin(time * 2.7 + state.x * 0.5));
      if (pick < 0.55) {
        // Stroll independently along the footpath / street sights
        state.behavior = 'explore';
        const wanderZ = state.z + (Math.sin(time * 1.9) * 6.5);
        const wanderX = -10.5 + Math.sin(time * 3.1) * 1.4;
        const safe = avoidTaxiFootprint(wanderX, wanderZ, taxiPos, taxiHeading);
        state.goalX = safe.x;
        state.goalZ = safe.z;
        state.behaviorTimer = 4.5 + pick * 2.5;
      } else if (pick < 0.80) {
        // Pause to enjoy the Kolkata street, rain, or shops
        state.behavior = 'pause';
        state.goalX = state.x;
        state.goalZ = state.z;
        state.behaviorTimer = 3.2 + pick * 2.0;
      } else {
        // Occasionally come hang out near you on her own terms
        state.behavior = 'withYou';
        const safe = avoidTaxiFootprint(
          humanX + Math.cos(time) * 2.2,
          humanZ + Math.sin(time) * 2.2,
          taxiPos,
          taxiHeading
        );
        state.goalX = safe.x;
        state.goalZ = safe.z;
        state.behaviorTimer = 4.0;
      }
    }

    const dx = state.goalX - state.x;
    const dz = state.goalZ - state.z;
    const dist = Math.hypot(dx, dz);

    let moving = false;
    let moveSpeed = 0;
    if (dist > 0.35) {
      moving = true;
      moveSpeed = dist > 12 ? 4.8 : 1.75;
      const step = Math.min(dist, moveSpeed * dt);
      state.x += (dx / dist) * step;
      state.z += (dz / dist) * step;
      state.walkPhase += dt * (moveSpeed > 3 ? 8.0 : 5.4);
      const moveYaw = Math.atan2(dx, dz);
      state.yaw += normalizeAngle(moveYaw - state.yaw) * Math.min(1, dt * 6);
    } else if (distToYou < 4.5 || state.reactTimer > 0) {
      // Look warmly toward you when nearby or chatting
      const toYouYaw = Math.atan2(humanX - state.x, humanZ - state.z);
      state.yaw += normalizeAngle(toYouYaw - state.yaw) * Math.min(1, dt * 4.5);
    } else {
      // Look around naturally at the street
      state.yaw += Math.sin(time * 0.6) * 0.25 * dt;
    }

    const groundY = getGroundY ? getGroundY(state.x, state.z) : 0;
    const stride = moving ? Math.sin(state.walkPhase) : 0;
    const walkBob = moving ? Math.abs(Math.sin(state.walkPhase)) * (moveSpeed > 3 ? 0.036 : 0.02) : 0;
    const laughBob = state.laughTimer > 0 ? Math.abs(Math.sin(time * 14)) * 0.03 : 0;

    root.position.set(state.x, groundY + walkBob + laughBob, state.z);
    root.rotation.y = state.yaw;

    if (!model) return;

    // Natural human bone animation: arm swing, leg stride, affectionate head tilt, & raised 3D high-five!
    const highFiveActive = state.highFiveTimer > 0;
    const waveActive = state.waveTimer > 0;

    if (bones.LeftArm && downQuat.LeftArm) {
      _swingQuat.setFromAxisAngle(_xAxis, -stride * 0.30);
      bones.LeftArm.quaternion.copy(downQuat.LeftArm).multiply(_swingQuat);
    }
    if (bones.LeftForeArm && downQuat.LeftForeArm) {
      _swingQuat.setFromAxisAngle(_xAxis, moving ? -0.22 : -0.10);
      bones.LeftForeArm.quaternion.copy(downQuat.LeftForeArm).multiply(_swingQuat);
    }
    if (bones.RightArm && downQuat.RightArm) {
      let pitch = stride * 0.30;
      if (highFiveActive) pitch = -2.25; // Arm raised high for a real high-five!
      else if (waveActive) pitch = -1.55 + Math.sin(time * 8.5) * 0.25;
      _swingQuat.setFromAxisAngle(_xAxis, pitch);
      bones.RightArm.quaternion.copy(downQuat.RightArm).multiply(_swingQuat);
    }
    if (bones.RightForeArm && downQuat.RightForeArm) {
      let forePitch = moving ? -0.22 : -0.10;
      if (highFiveActive) forePitch = -0.25;
      else if (waveActive) forePitch = -0.45 + Math.sin(time * 9.5) * 0.35;
      _swingQuat.setFromAxisAngle(_xAxis, forePitch);
      bones.RightForeArm.quaternion.copy(downQuat.RightForeArm).multiply(_swingQuat);
    }

    if (bones.LeftUpLeg && restQuat.LeftUpLeg) {
      _swingQuat.setFromAxisAngle(_xAxis, stride * 0.32);
      bones.LeftUpLeg.quaternion.copy(restQuat.LeftUpLeg).multiply(_swingQuat);
    }
    if (bones.RightUpLeg && restQuat.RightUpLeg) {
      _swingQuat.setFromAxisAngle(_xAxis, -stride * 0.32);
      bones.RightUpLeg.quaternion.copy(restQuat.RightUpLeg).multiply(_swingQuat);
    }
    if (bones.LeftLeg && restQuat.LeftLeg) {
      _swingQuat.setFromAxisAngle(_xAxis, Math.max(0, -stride) * 0.34);
      bones.LeftLeg.quaternion.copy(restQuat.LeftLeg).multiply(_swingQuat);
    }
    if (bones.RightLeg && restQuat.RightLeg) {
      _swingQuat.setFromAxisAngle(_xAxis, Math.max(0, stride) * 0.34);
      bones.RightLeg.quaternion.copy(restQuat.RightLeg).multiply(_swingQuat);
    }
    if (bones.Spine && restQuat.Spine) {
      const laughBack = state.laughTimer > 0 ? -0.09 + Math.sin(time * 12) * 0.04 : 0;
      _swingQuat.setFromAxisAngle(_xAxis, Math.sin(time * 2.0) * 0.015 + laughBack);
      bones.Spine.quaternion.copy(restQuat.Spine).multiply(_swingQuat);
    }
    if (bones.Head && restQuat.Head) {
      // Affectionate slight head tilt toward you when standing close
      const tilt = !moving ? 0.09 : 0;
      _tiltQuat.setFromAxisAngle(_zAxis, tilt);
      bones.Head.quaternion.copy(restQuat.Head).multiply(_tiltQuat);
    }

    // Landmark reactions
    if (state.z < -120 && state.z > -170 && state.x > 55) reactToEvent('landmark', 'victoria');
    if (state.z < -260 && state.z > -360 && state.x < -50) reactToEvent('landmark', 'college');
    if (state.z < -225 && state.z > -255 && Math.abs(state.x) < 35) reactToEvent('landmark', 'netaji');
    if (state.z < -495 && state.z > -545 && Math.abs(state.x) < 40) reactToEvent('landmark', 'stpaul');
    if (state.z < -600 && state.z > -660 && Math.abs(state.x) < 25) reactToEvent('landmark', 'howrah');
  }

  return {
    root,
    greetPlayer,
    tellJoke,
    sweetTalk,
    highFive,
    reactToEvent,
    update,
  };
}
