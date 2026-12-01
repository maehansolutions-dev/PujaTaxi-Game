import * as THREE from 'three';
import { loadGLTF } from './gltfCache.js';

const SAREE_MODEL_URL = './models/traditional_indian_saree_model.glb';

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
    you: 'You look stunning in that saree tonight.',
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
    you: 'You’re my favourite co-passenger for life.',
    her: 'And you’re stuck with me in the passenger seat forever! 😘',
  },
];

function normalizeAngle(a) {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

const HIGH_FIVE_LINES = [
  'Up high! 🙌 Best team in Kolkata!',
  'High five! ✨ Nobody’s catching us tonight!',
  'Boom! 🙌 That’s my favourite driver right there!',
  'Slap it! 😄🙌 Ready for the next adventure!',
];

function playWarmChime(type = 'laugh') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!playWarmChime.ctx) playWarmChime.ctx = new AudioCtx();
    const ctx = playWarmChime.ctx;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (type === 'highfive') {
      // Crisp clap + bright chime
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(680, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.08);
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
    // Ignore audio errors if blocked
  }
}

export function createCompanionSystem(scene, { onSpeak } = {}) {
  const root = new THREE.Group();
  const pivot = new THREE.Group();
  root.add(pivot);
  const companionLight = new THREE.PointLight(0xffdfb8, 1.8, 5.5, 1.6);
  companionLight.position.set(0, 1.65, 0.65);
  root.add(companionLight);
  scene.add(root);

  // Subtle warm fallback while GLB streams in
  const fallbackGroup = new THREE.Group();
  const sareeMat = new THREE.MeshStandardMaterial({ color: 0xb82842, roughness: 0.72 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb57c58, roughness: 0.65 });
  const bodyMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.24, 12), sareeMat);
  bodyMesh.position.y = 0.68;
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), skinMat);
  headMesh.position.y = 1.46;
  fallbackGroup.add(bodyMesh, headMesh);
  pivot.add(fallbackGroup);

  let mixer = null;
  let modelRoot = null;
  let standingHeight = 1.64;

  loadGLTF(SAREE_MODEL_URL)
    .then((gltf) => {
      const model = gltf.scene.clone(true);
      const wrap = new THREE.Group();
      wrap.add(model);
      wrap.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(wrap);
      const size = new THREE.Vector3();
      box.getSize(size);
      const scale = standingHeight / (size.y > 0.1 ? size.y : 1.64);
      model.scale.multiplyScalar(scale);
      wrap.updateMatrixWorld(true);
      const sBox = new THREE.Box3().setFromObject(wrap);
      const ctr = new THREE.Vector3();
      sBox.getCenter(ctr);
      model.position.x -= ctr.x;
      model.position.z -= ctr.z;
      model.position.y -= sBox.min.y;
      model.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = false;
          obj.receiveShadow = true;
          obj.frustumCulled = false;
        }
      });
      pivot.clear();
      pivot.add(wrap);
      modelRoot = wrap;

      if (gltf.animations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(model);
        const action = mixer.clipAction(gltf.animations[0]);
        action.play();
      }
    })
    .catch(() => {
      // Keep fallback figure if model fails to load
    });

  const state = {
    x: -4.2,
    y: 0,
    z: -1.4,
    yaw: -0.35,
    goalX: -4.2,
    goalZ: -1.4,
    behavior: 'idle', // 'idle' | 'stroll' | 'follow' | 'admireTaxi'
    behaviorTimer: 2.5,
    glanceYaw: 0,
    walkPhase: 0,
    laughTimer: 0,
    highFiveTimer: 0,
    playTimer: 0,
    reactTimer: 0,
    jokeIndex: 0,
    sweetIndex: 0,
    highFiveIndex: 0,
    seated: false,
    lastMusicPlaying: false,
    visitedLandmarks: new Set(),
  };

  function avoidTaxiFootprint(px, pz, taxiPos, taxiHeading) {
    const tdx = px - taxiPos.x;
    const tdz = pz - taxiPos.z;
    const tSin = Math.sin(taxiHeading);
    const tCos = Math.cos(taxiHeading);
    const tlx = tdx * tCos - tdz * tSin;
    const tlz = tdx * tSin + tdz * tCos;
    if (Math.abs(tlx) < 1.3 && Math.abs(tlz) < 2.6) {
      const clx = (tlx >= 0 ? 1 : -1) * 1.45;
      return {
        x: taxiPos.x + clx * tCos + tlz * tSin,
        z: taxiPos.z - clx * tSin + tlz * tCos,
      };
    }
    return { x: px, z: pz };
  }

  function speak(speaker, text, mood = 'warm') {
    onSpeak?.({ speaker, text, mood });
  }

  function triggerLaugh() {
    state.laughTimer = 2.6;
    state.reactTimer = 2.6;
    playWarmChime('laugh');
  }

  function tellJoke() {
    const item = JOKES[state.jokeIndex % JOKES.length];
    state.jokeIndex++;
    triggerLaugh();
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
    state.highFiveTimer = 1.25;
    state.reactTimer = 2.0;
    playWarmChime('highfive');
    const line = HIGH_FIVE_LINES[state.highFiveIndex % HIGH_FIVE_LINES.length];
    state.highFiveIndex++;
    speak('Partner 🙌', line, 'laugh');
  }

  function reactToEvent(kind, detail = '') {
    if (kind === 'board') {
      state.reactTimer = 1.8;
      speak('Partner ❤️', 'Shotgun! Ready for a Kolkata drive together! ✨', 'sweet');
    } else if (kind === 'exit') {
      state.reactTimer = 1.5;
      speak('Partner', 'Let’s stroll around! Hold my hand if it gets crowded 😊', 'warm');
    } else if (kind === 'musicOn') {
      state.reactTimer = 2.0;
      speak('Partner 🎶', `Ooh, "${detail}"! Love this track, leave it on!`, 'music');
    } else if (kind === 'honk') {
      if (state.reactTimer > 0.2) return;
      state.reactTimer = 2.0;
      speak('Partner 😄', 'Honking at Kolkata traffic? Good luck with that! 😂', 'laugh');
      triggerLaugh();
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
    taxiVisible,
    musicPlaying,
    isNight,
  }) {
    if (mixer) mixer.update(dt);
    if (state.laughTimer > 0) state.laughTimer = Math.max(0, state.laughTimer - dt);
    if (state.highFiveTimer > 0) state.highFiveTimer = Math.max(0, state.highFiveTimer - dt);
    if (state.playTimer > 0) state.playTimer = Math.max(0, state.playTimer - dt);
    if (state.reactTimer > 0) state.reactTimer = Math.max(0, state.reactTimer - dt);

    if (mode === 'taxi') {
      // Seated in the front-left passenger seat inside the Ambassador taxi
      state.seated = true;
      root.visible = true;
      const sinH = Math.sin(taxiHeading);
      const cosH = Math.cos(taxiHeading);
      // Passenger seat local coords: (-0.38, 0.24, -0.22) so upper body & saree sit cleanly on seat
      const lx = -0.38;
      const lz = -0.22;
      root.position.set(
        taxiPos.x + lx * cosH + lz * sinH,
        taxiPos.y + 0.16,
        taxiPos.z - lx * sinH + lz * cosH
      );
      root.rotation.y = taxiHeading + Math.PI;

      // Slight seated scale & gentle music sway / laugh bounce
      const laughBounce = state.laughTimer > 0 ? Math.abs(Math.sin(time * 15)) * 0.035 : 0;
      const musicSway = musicPlaying ? Math.sin(time * 4.2) * 0.045 : Math.sin(time * 1.6) * 0.015;
      pivot.scale.set(0.86, 0.72, 0.86);
      pivot.position.y = laughBounce;
      pivot.rotation.z = musicSway + (state.laughTimer > 0 ? Math.sin(time * 12) * 0.06 : 0);
      pivot.rotation.x = state.laughTimer > 0 ? -0.07 : 0;
      pivot.rotation.y = state.reactTimer > 0 ? -0.35 : 0; // Turn slightly toward driver when chatting!
      if (!taxiVisible) {
        // Inside cabin: make sure she's visible next to the driver!
        root.visible = true;
      }
      return;
    }

    // Walking / standing independently in world space (never glued to camera look)
    if (state.seated) {
      state.seated = false;
      const exitSpot = avoidTaxiFootprint(
        humanX + Math.cos(humanYaw) * 1.4,
        humanZ - Math.sin(humanYaw) * 1.4,
        taxiPos,
        taxiHeading
      );
      state.x = exitSpot.x;
      state.z = exitSpot.z;
      state.goalX = exitSpot.x;
      state.goalZ = exitSpot.z;
      state.behavior = 'idle';
      state.behaviorTimer = 2.0;
    }

    root.visible = true;
    companionLight.intensity = isNight ? 1.8 : 0.25;
    pivot.scale.set(1, 1, 1);

    const distToPlayer = Math.hypot(humanX - state.x, humanZ - state.z);
    state.behaviorTimer -= dt;

    if (distToPlayer > 2.3) {
      // Follow behind the player (slightly offset so she's visible when you glance back)
      state.behavior = 'follow';
      const behindX = humanX + Math.sin(humanYaw) * 1.85 + Math.cos(humanYaw) * 0.55;
      const behindZ = humanZ + Math.cos(humanYaw) * 1.85 - Math.sin(humanYaw) * 0.55;
      const safe = avoidTaxiFootprint(behindX, behindZ, taxiPos, taxiHeading);
      state.goalX = safe.x;
      state.goalZ = safe.z;
    } else if (state.behavior === 'follow' && Math.hypot(state.goalX - state.x, state.goalZ - state.z) < 0.45) {
      state.behavior = 'idle';
      state.behaviorTimer = 2.4 + (Math.sin(time * 1.7) + 1) * 1.2;
    } else if (state.behaviorTimer <= 0 && state.reactTimer <= 0) {
      // Cycle naturally between playful circling, strolling nearby, admiring the taxi, or relaxed idle
      const pick = Math.abs(Math.sin(time * 3.1 + state.x));
      if (pick < 0.35) {
        state.behavior = 'play';
        state.playTimer = 2.6;
        const playAngle = time * 2.4;
        const rawX = humanX + Math.cos(playAngle) * 1.65;
        const rawZ = humanZ + Math.sin(playAngle) * 1.65;
        const safe = avoidTaxiFootprint(rawX, rawZ, taxiPos, taxiHeading);
        state.goalX = safe.x;
        state.goalZ = safe.z;
        state.behaviorTimer = 2.6;
      } else if (pick < 0.62) {
        state.behavior = 'stroll';
        const wanderAngle = time * 1.9;
        const rawX = humanX + Math.cos(wanderAngle) * (1.8 + pick * 1.4);
        const rawZ = humanZ + Math.sin(wanderAngle) * (1.8 + pick * 1.4);
        const safe = avoidTaxiFootprint(rawX, rawZ, taxiPos, taxiHeading);
        state.goalX = safe.x;
        state.goalZ = safe.z;
        state.behaviorTimer = 3.0;
      } else if (pick < 0.80 && Math.hypot(taxiPos.x - humanX, taxiPos.z - humanZ) < 10) {
        state.behavior = 'admireTaxi';
        const safe = avoidTaxiFootprint(taxiPos.x - 1.9, taxiPos.z - 0.6, taxiPos, taxiHeading);
        state.goalX = safe.x;
        state.goalZ = safe.z;
        state.behaviorTimer = 3.5;
      } else {
        state.behavior = 'idle';
        state.glanceYaw = Math.sin(time * 2.3) * 0.65;
        state.behaviorTimer = 2.2 + pick * 1.8;
      }
    }

    const dx = state.goalX - state.x;
    const dz = state.goalZ - state.z;
    const goalDist = Math.hypot(dx, dz);

    let moving = false;
    let moveSpeed = 0;
    if (goalDist > 0.25 && (state.behavior === 'follow' || state.behavior === 'stroll' || state.behavior === 'admireTaxi' || state.behavior === 'play')) {
      moving = true;
      moveSpeed = distToPlayer > 5.0 ? 9.4 : state.behavior === 'follow' ? 4.8 : state.behavior === 'play' ? 3.2 : 1.85;
      const step = Math.min(goalDist, moveSpeed * dt);
      state.x += (dx / goalDist) * step;
      state.z += (dz / goalDist) * step;
      state.walkPhase += dt * (moveSpeed > 6 ? 13 : moveSpeed > 3 ? 8.5 : 5.6);
      const moveYaw = Math.atan2(dx, dz);
      state.yaw += normalizeAngle(moveYaw - state.yaw) * Math.min(1, dt * 7);
    } else {
      // When stopped: look at you if chatting/laughing, admire taxi, or glance naturally around the street
      let desiredYaw = Math.atan2(humanX - state.x, humanZ - state.z);
      if (state.reactTimer <= 0 && state.behavior === 'admireTaxi') {
        desiredYaw = Math.atan2(taxiPos.x - state.x, taxiPos.z - state.z);
      } else if (state.reactTimer <= 0 && state.behavior === 'idle') {
        desiredYaw += state.glanceYaw;
      }
      state.yaw += normalizeAngle(desiredYaw - state.yaw) * Math.min(1, dt * 4);
    }

    const groundY = getGroundY ? getGroundY(state.x, state.z) : 0;
    const walkBob = moving ? Math.abs(Math.sin(state.walkPhase)) * (moveSpeed > 3 ? 0.048 : 0.028) : 0;
    const laughBob = state.laughTimer > 0 ? Math.abs(Math.sin(time * 15)) * 0.052 : 0;
    const highFiveHop = state.highFiveTimer > 0 ? Math.sin((1 - state.highFiveTimer / 1.25) * Math.PI) * 0.22 : 0;
    const idleBreath = !moving ? Math.sin(time * 2.2) * 0.014 : 0;

    root.position.set(state.x, groundY + walkBob + laughBob + highFiveHop + idleBreath, state.z);
    root.rotation.y = state.yaw;

    // Expressive human body language: walking sway, weight shift when idle, laugh tilt, high-five lean, chat lean-in
    const walkSway = moving ? Math.sin(state.walkPhase) * (moveSpeed > 3 ? 0.055 : 0.032) : Math.sin(time * 1.1) * 0.018;
    const walkTwist = moving ? Math.sin(state.walkPhase) * 0.06 : Math.sin(time * 0.7) * 0.03;
    const laughTilt = state.laughTimer > 0 ? -0.09 + Math.sin(time * 13) * 0.045 : 0;
    const highFiveLean = state.highFiveTimer > 0 ? Math.sin((1 - state.highFiveTimer / 1.25) * Math.PI) * 0.18 : 0;
    const chatLean = state.reactTimer > 0 && state.laughTimer <= 0 ? 0.05 : 0;
    const forwardLean = moving ? (moveSpeed > 6 ? 0.11 : 0.05) : 0;
    pivot.rotation.set(
      moving ? forwardLean : laughTilt + highFiveLean + chatLean,
      state.laughTimer > 0 ? Math.sin(time * 11) * 0.08 : walkTwist,
      walkSway
    );
    pivot.position.y = 0;

    // Check landmark proximity for organic partner commentary
    if (state.z < -120 && state.z > -170 && state.x > 55) reactToEvent('landmark', 'victoria');
    if (state.z < -260 && state.z > -360 && state.x < -50) reactToEvent('landmark', 'college');
    if (state.z < -225 && state.z > -255 && Math.abs(state.x) < 35) reactToEvent('landmark', 'netaji');
    if (state.z < -495 && state.z > -545 && Math.abs(state.x) < 40) reactToEvent('landmark', 'stpaul');
    if (state.z < -600 && state.z > -660 && Math.abs(state.x) < 25) reactToEvent('landmark', 'howrah');
    void isNight;
    void modelRoot;
  }

  return {
    root,
    tellJoke,
    sweetTalk,
    highFive,
    reactToEvent,
    update,
  };
}
