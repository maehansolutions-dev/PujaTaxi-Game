import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createPedestrianSystem } from './src/pedestrians.js';
import { createCabinInterior } from './src/interior.js';
import { CONFIG, HORIZON_COLOUR, createWorld } from './src/world.js';
import {
  createTaxi,
  setTaxiBraking,
  setTaxiDoors,
  setTaxiHeadlights,
  setTaxiIndicators,
  updateTaxiDoors,
  updateTaxiIndicators,
  updateTaxiWheels,
} from './src/vehicles.js';
import { createAutoTraffic } from './src/autorickshaw.js';
import { createJettaTraffic } from './src/jetta.js';
import { createBusTraffic } from './src/bus.js';
import { createOpenWorldNetwork } from './src/openworld.js';
import { createVictoriaMemorialLandmark } from './src/victoriaMemorial.js';
import { createCollegeStreetCorridor } from './src/collegeStreet.js';
import { createNetajiMonument } from './src/netajiMonument.js';
import { createEdenGardensLandmark } from './src/edenGardens.js';
import { createStPaulsCathedralLandmark } from './src/stPaulsCathedral.js';
import { createHowrahBridgeLandmark } from './src/howrahBridge.js';
import {
  COLLEGE_CURVE_START_Z,
  COLLEGE_MERGE_Z,
  COLLEGE_STREET_X,
  HOWRAH_BRIDGE_END_Z,
  HOWRAH_BRIDGE_START_Z,
  NETAJI_CROSSING_Z,
  VICTORIA_PLAZA_Z,
  VICTORIA_ROAD_X,
  VICTORIA_TURN_Z,
  collegeStreetCenterX,
  getBridgeElevationY,
  roadCenterX,
} from './src/roadLayout.js';
import { createPassengerSystem } from './src/passengers.js';
import { createHud } from './src/ui.js';
import { createTrafficSystem } from './src/traffic.js';

const canvas = document.querySelector('#game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(innerWidth, innerHeight, false);
renderer.setClearColor(HORIZON_COLOUR, 1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = CONFIG.exposure;

const scene = new THREE.Scene();
const road = createWorld(scene, renderer);
const openWorld = createOpenWorldNetwork(scene, CONFIG);
openWorld.setNightMode(road.getTimeOfDay() === 'night');
const victoriaMemorial = createVictoriaMemorialLandmark(scene);
victoriaMemorial.setNightMode(road.getTimeOfDay() === 'night');
const collegeStreet = createCollegeStreetCorridor(scene);
collegeStreet.setNightMode(road.getTimeOfDay() === 'night');
const netajiMonument = createNetajiMonument(scene);
netajiMonument.setNightMode(road.getTimeOfDay() === 'night');
const edenGardens = createEdenGardensLandmark(scene);
edenGardens.setNightMode(road.getTimeOfDay() === 'night');
const stPaulsCathedral = createStPaulsCathedralLandmark(scene);
stPaulsCathedral.setNightMode(road.getTimeOfDay() === 'night');
const howrahBridge = createHowrahBridgeLandmark(scene);
howrahBridge.setNightMode(road.getTimeOfDay() === 'night');
const taxi = createTaxi();
scene.add(taxi);

const cabinInterior = createCabinInterior();
taxi.add(cabinInterior.group);

const autoTraffic = createAutoTraffic(scene, {
  glbUrl: './models/autorickshaw.glb',
  companionLaneX: -3.4,
  oncomingCount: 3,
});

const jettaTraffic = createJettaTraffic(scene, {
  glbUrl: './models/volk_jetta.glb',
  sameLaneCount: 2,
  oncomingCount: 3,
});

const taxiTraffic = createJettaTraffic(scene, {
  glbUrl: './models/taxi_new.glb',
  sameLaneCount: 2,
  oncomingCount: 3,
  tints: [null],
  forwardIsNegZ: true,
  sameLanes: [-5.2, -1.9],
  sameOffsets: [-22, -52],
  oncomingLanes: [2.0, 5.1, 3.5],
  oncomingOffsets: [-18, -44, -74],
});

const busTraffic = createBusTraffic(scene, {
  modelUrls: ['./models/bus1.glb', './models/bus2.glb'],
  sameLaneCount: 2,
  oncomingCount: 2,
});

const pedestrians = createPedestrianSystem(scene, {
  modelUrls: ['./models/samp_person1.glb', './models/samp_person2.glb', './models/businessman.glb'],
  count: 10,
  footpathY: 0.14,
});

const headLight = new THREE.SpotLight(0xffe4b0, 22, 50, Math.PI / 4.5, 0.65, 1.5);
headLight.position.set(0, 1.05, -2.0);
headLight.target.position.set(0, 0.05, -20);
taxi.add(headLight, headLight.target);

const headLightPool = new THREE.PointLight(0xffd480, 6.5, 18, 1.8);
headLightPool.position.set(0, 0.5, -6.5);
taxi.add(headLightPool);

const tailLightPool = new THREE.PointLight(0xff2a1e, 1.35, 7, 2.0);
tailLightPool.position.set(0, 0.45, 2.85);
taxi.add(tailLightPool);

const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 560);
scene.add(camera);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(innerWidth, innerHeight),
  CONFIG.bloomStrength,
  CONFIG.bloomRadius,
  CONFIG.bloomThreshold
);
composer.addPass(bloomPass);
const vignettePass = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, strength: { value: 0.12 }, scale: { value: 0.58 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader:
    'uniform sampler2D tDiffuse; uniform float strength; uniform float scale; varying vec2 vUv; void main(){ vec4 color=texture2D(tDiffuse,vUv); vec2 p=(vUv-0.5)*2.0; float vignette=1.0-smoothstep(0.2,1.4,dot(p,p)*scale); color.rgb*=mix(1.0, vignette, strength); gl_FragColor=color; }',
});
composer.addPass(vignettePass);
composer.addPass(new OutputPass());

const qualityLevels = ['low', 'medium', 'high'];
let qualityIndex = Math.max(0, qualityLevels.indexOf(CONFIG.quality));
let slowFrameSeconds = 0;
function applyQuality() {
  const quality = qualityLevels[qualityIndex];
  // Bloom is the second most expensive full-screen pass on the medium preset.
  bloomPass.enabled = quality === 'high';
  bloomPass.strength = CONFIG.bloomStrength;
  bloomPass.radius = CONFIG.bloomRadius;
  bloomPass.threshold = CONFIG.bloomThreshold;
  const pixelRatio =
    quality === 'low'
      ? Math.min(window.devicePixelRatio || 1, 1.1)
      : quality === 'medium'
      ? Math.min(window.devicePixelRatio || 1, 1.25)
      : Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(pixelRatio);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(innerWidth, innerHeight);
  road.setQuality(quality);
  CONFIG.quality = quality;
}
applyQuality();

const CAMERA_MODES = [
  { id: 'chase', label: 'CHASE CAM', desc: 'Third-person chase camera' },
  { id: 'orbit', label: '360° ORBIT', desc: 'Drag anywhere to view 360° around taxi · Scroll to zoom' },
  { id: 'driver', label: 'DRIVER CAM', desc: 'Driver seat · Drag 360° around cabin & back seats' },
  { id: 'passengerFront', label: 'BACK SEAT 360°', desc: 'Back seat · Drag 360° around the entire cabin & windows' },
  { id: 'passengerWindow', label: 'PASSENGER · WINDOW', desc: 'Back right window view · Drag 360°' },
];

const chaseTarget = new THREE.Vector3();
const localWorldPoint = new THREE.Vector3();
const localDirection = new THREE.Vector3();
const worldDirection = new THREE.Vector3();
const clock = new THREE.Clock();
const state = {
  speed: 0,
  distance: 0,
  steer: 0,
  heading: 0,
  lookYaw: 0,
  lookPitch: 0,
  orbitYaw: Math.PI * 0.78,
  orbitPitch: 0.26,
  orbitDistance: 6.0,
  lookPointer: null,
  lookLastX: 0,
  lookLastY: 0,
  wheelInput: 0,
  wheelPointer: null,
  wheelAngleOrigin: 0,
  wheelValueOrigin: 0,
  lateral: -3.2,
  z: 0,
  camera: 'chase',
  paused: false,
  brakeHeld: false,
  brakeTime: 0,
  headlightsOn: true,
  indicator: null,
  backLeftDoorOpen: false,
  frontLeftDoorOpen: false,
  autoDrive: false,
  autoWaypointIndex: 0,
  autoPhase: 'route',
  autoTimer: 0,
};
const keys = new Set();
const $ = (id) => document.getElementById(id);
const controls = {
  speed: $('speedValue'),
  gear: $('gearValue'),
  rpm: $('rpmValue'),
  speedBar: $('speedBar'),
  rpmBar: $('rpmBar'),
  odo: $('distanceValue'),
  camera: $('cameraButton'),
  dayNight: $('dayNightButton'),
  music: $('musicButton'),
  viewLabel: $('viewLabel'),
  pause: $('pauseButton'),
  autoDrive: $('autoDriveButton'),
  toast: $('toast'),
  wheel: $('steeringWheel'),
  helpToggle: $('keyboardHelpToggle'),
  helpPanel: $('keyboardHelp'),
  indicatorLeft: $('indicatorLeft'),
  indicatorRight: $('indicatorRight'),
  minimapCard: $('minimapCard'),
  bigMapModal: $('bigMapModal'),
  closeBigMap: $('closeBigMap'),
  brake: document.querySelector('.brake'),
  accelerator: document.querySelector('.accelerator'),
};

function showToast(title, message) {
  if (!controls.toast) return;
  controls.toast.innerHTML = `${title}<span>${message}</span>`;
  controls.toast.classList.add('visible');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => controls.toast.classList.remove('visible'), 2300);
}

const COIN_BADGE = '<svg class="coin-icon coin-icon-sm" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="#eab01e" stroke="#7a4d02" stroke-width="2"/><polygon points="32,10 37.5,16 32,22 26.5,16" fill="#fff2aa" stroke="#7a4d02" stroke-width="1.4"/><path d="M16 46V21L32 36L48 21V46" fill="none" stroke="#6e4402" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 46V21L32 36L48 21V46" fill="none" stroke="#ffe47a" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const passengers = createPassengerSystem(scene, CONFIG, (event, data) => {
  if (event === 'pickup') showToast('PASSENGER ON BOARD', `Destination: ${data.destination}`);
  if (event === 'dropoff') showToast('FARE COMPLETED', `${COIN_BADGE}${data.fare.toFixed(2)} added to driver cash`);
});
const hud = createHud(CONFIG);
const traffic = createTrafficSystem(scene, CONFIG, (event, data) => {
  if (event === 'wanted' || event === 'wantedReset') {
    const stars = $('wantedStars');
    const status = $('wantedStatus');
    if (stars) {
      [...stars.querySelectorAll('.star')].forEach((star, index) => {
        star.textContent = index < data.level ? '★' : '☆';
      });
      stars.setAttribute('aria-label', `${data.level} of 3 wanted stars`);
    }
    if (status) {
      status.textContent = data.level
        ? `WANTED LEVEL: ${data.level}/3 · ${data.reason.toUpperCase()}`
        : 'WANTED LEVEL: 0/3 · CLEAN RECORD';
    }
    if (event === 'wanted') showToast('WANTED LEVEL RAISED', data.reason);
    else showToast('WANTED LEVEL CLEARED', 'The streets have calmed down');
  }
});

function has(...names) {
  return names.some((name) => keys.has(name));
}
function inputSteer() {
  const keyboard = (has('ArrowLeft', 'a', 'A') ? -1 : 0) + (has('ArrowRight', 'd', 'D') ? 1 : 0);
  return Math.abs(keyboard) > 0 ? keyboard : state.wheelInput;
}

function buildTourRoute() {
  const route = [
    // Leg 1: Starting point -> Victoria Memorial
    { x: -3.2, z: -56, maxSpeed: 86, indicator: null },
    { x: -3.2, z: VICTORIA_TURN_Z + 8.5, maxSpeed: 48, indicator: 'right' },
    { x: -1.0, z: VICTORIA_TURN_Z + 1.8, maxSpeed: 38, indicator: 'right' },
    { x: 4.5, z: VICTORIA_TURN_Z, maxSpeed: 54, indicator: null },
    { x: VICTORIA_ROAD_X - 12, z: VICTORIA_TURN_Z, maxSpeed: 86, indicator: null },
    { x: VICTORIA_ROAD_X - 3, z: VICTORIA_TURN_Z - 1.8, maxSpeed: 38, indicator: 'left' },
    { x: VICTORIA_ROAD_X, z: VICTORIA_TURN_Z - 8.5, maxSpeed: 48, indicator: 'left' },
    { x: VICTORIA_ROAD_X, z: VICTORIA_PLAZA_Z + 18, maxSpeed: 82, indicator: null },
    { x: VICTORIA_ROAD_X, z: VICTORIA_PLAZA_Z + 1.5, maxSpeed: 0, indicator: null, action: 'victoriaReverse' },

    // Leg 2: Return South down Victoria Road -> Cross Street West -> College Street
    { x: VICTORIA_ROAD_X, z: VICTORIA_PLAZA_Z + 22, maxSpeed: 68, indicator: null },
    { x: VICTORIA_ROAD_X, z: VICTORIA_TURN_Z - 9, maxSpeed: 48, indicator: 'right' },
    { x: VICTORIA_ROAD_X - 2, z: VICTORIA_TURN_Z - 1.8, maxSpeed: 38, indicator: 'right' },
    { x: VICTORIA_ROAD_X - 10, z: VICTORIA_TURN_Z, maxSpeed: 64, indicator: null },
    { x: 10, z: VICTORIA_TURN_Z, maxSpeed: 86, indicator: null },
    { x: -10, z: VICTORIA_TURN_Z, maxSpeed: 86, indicator: null },
    { x: COLLEGE_STREET_X + 12, z: VICTORIA_TURN_Z, maxSpeed: 64, indicator: 'right' },
    { x: COLLEGE_STREET_X + 2.5, z: VICTORIA_TURN_Z - 1.8, maxSpeed: 38, indicator: 'right' },
    { x: COLLEGE_STREET_X, z: VICTORIA_TURN_Z - 9, maxSpeed: 54, indicator: null },
  ];

  // Leg 3: Explore all of College Street straight section (-100 to -310)
  for (let z = -110; z >= COLLEGE_CURVE_START_Z; z -= 25) {
    route.push({ x: COLLEGE_STREET_X, z, maxSpeed: 84, indicator: null });
  }

  // Leg 4: Follow College Street curve smoothly into the main road's left lane beside the sidewalk (-328 to -420)
  for (let z = COLLEGE_CURVE_START_Z - 18; z >= COLLEGE_MERGE_Z; z -= 18) {
    route.push({ x: collegeStreetCenterX(z), z, maxSpeed: 74, indicator: null });
  }

  // Leg 5: Cross at z = -400 intersection (median gap) onto +Z left lane and drive to Netaji Statue (z = -240)
  route.push({ x: roadCenterX(-404) - 4.0, z: -404, maxSpeed: 46, indicator: 'right' });
  route.push({ x: roadCenterX(-400) + 4.0, z: -400, maxSpeed: 42, indicator: 'right' });
  for (let z = -380; z <= -260; z += 24) {
    route.push({ x: roadCenterX(z) + 3.8, z, maxSpeed: 84, indicator: null });
  }
  // Smooth loop around Netaji Statue at z = -240 so statue sits on the right as we head north
  const nx = roadCenterX(NETAJI_CROSSING_Z);
  route.push({ x: nx + 4.8, z: NETAJI_CROSSING_Z - 6, maxSpeed: 48, indicator: 'left' });
  route.push({ x: nx + 4.8, z: NETAJI_CROSSING_Z + 4.5, maxSpeed: 40, indicator: 'left' });
  route.push({ x: nx - 4.2, z: NETAJI_CROSSING_Z + 4.5, maxSpeed: 40, indicator: 'left' });
  route.push({ x: nx - 4.2, z: NETAJI_CROSSING_Z - 12, maxSpeed: 54, indicator: null });

  // Leg 6: Main road northbound past St. Paul's Cathedral (left) and across Howrah Bridge (-595 to -905)
  for (let z = -270; z >= HOWRAH_BRIDGE_END_Z - 20; z -= 26) {
    route.push({ x: roadCenterX(z) - 3.6, z, maxSpeed: 86, indicator: null });
  }

  // Leg 7: U-turn at cross street just past Howrah Bridge (z = -960) and pull over before bridge starts
  const ux = roadCenterX(-960);
  route.push({ x: ux - 3.8, z: -954, maxSpeed: 48, indicator: 'right' });
  route.push({ x: ux + 4.8, z: -960, maxSpeed: 40, indicator: 'right' });
  route.push({ x: ux + 5.8, z: -948, maxSpeed: 48, indicator: null });
  route.push({ x: roadCenterX(-928) + 6.2, z: -928, maxSpeed: 64, indicator: null });
  route.push({ x: roadCenterX(-914) + 6.6, z: -914, maxSpeed: 0, indicator: null });
  return route;
}

const TOUR_ROUTE = buildTourRoute();

function normalizeAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function setAutoDrive(enabled) {
  state.autoDrive = Boolean(enabled);
  if (state.autoDrive) {
    state.paused = false;
    state.autoPhase = 'route';
    state.autoTimer = 0;
    if (controls.pause) controls.pause.querySelector('span').textContent = 'PAUSE';
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < TOUR_ROUTE.length; i++) {
      const wp = TOUR_ROUTE[i];
      const d = Math.hypot(wp.x - state.lateral, wp.z - state.z);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    if (bestIdx < TOUR_ROUTE.length - 1 && bestDist < 5) bestIdx++;
    state.autoWaypointIndex = bestIdx;
    state.indicator = TOUR_ROUTE[bestIdx]?.indicator ?? null;
    setTaxiIndicators(taxi, state.indicator);
    showToast('AUTO-TOUR ENGAGED', 'Victoria → College St → Netaji → St. Paul\'s → Howrah Bridge');
  } else {
    state.autoPhase = 'route';
    state.autoTimer = 0;
    state.indicator = null;
    setTaxiIndicators(taxi, null);
    controls.accelerator?.classList.remove('active');
    controls.brake?.classList.remove('active');
  }
  controls.autoDrive?.classList.toggle('is-active', state.autoDrive);
  const label = controls.autoDrive?.querySelector('span');
  if (label) label.textContent = state.autoDrive ? 'AUTO: ON' : 'AUTO: TOUR';
}

function computeAutoDriveControl(dt) {
  if (state.autoPhase === 'victoriaPause') {
    state.autoTimer += dt;
    if (state.autoTimer >= 0.9) {
      state.autoPhase = 'victoriaReverse';
      state.autoTimer = 0;
      showToast('VICTORIA MEMORIAL', 'Reversing & turning back toward College Street');
    }
    return { accelerating: false, braking: true, reverse: false, steerInput: 0 };
  }

  if (state.autoPhase === 'victoriaReverse') {
    state.autoTimer += dt;
    if (state.z >= VICTORIA_PLAZA_Z + 8.5 || state.autoTimer >= 2.2) {
      state.autoPhase = 'route';
      state.autoTimer = 0;
      state.autoWaypointIndex++;
      return { accelerating: false, braking: true, reverse: false, steerInput: 0 };
    }
    return { accelerating: false, braking: false, reverse: true, steerInput: 0.9 };
  }

  const finalWp = TOUR_ROUTE[TOUR_ROUTE.length - 1];
  const distToFinal = Math.hypot(finalWp.x - state.lateral, finalWp.z - state.z);
  if (state.autoWaypointIndex >= TOUR_ROUTE.length - 1 && distToFinal <= 2.6) {
    state.speed = 0;
    setAutoDrive(false);
    showToast('TOUR COMPLETE', 'Crossed Howrah Bridge & parked by the roadside');
    return { accelerating: false, braking: true, reverse: false, steerInput: 0 };
  }

  while (state.autoWaypointIndex < TOUR_ROUTE.length - 1) {
    const wp = TOUR_ROUTE[state.autoWaypointIndex];
    const d = Math.hypot(wp.x - state.lateral, wp.z - state.z);
    if (wp.action === 'victoriaReverse') {
      if (d < 3.2) {
        state.speed = 0;
        state.autoPhase = 'victoriaPause';
        state.autoTimer = 0;
        return { accelerating: false, braking: true, reverse: false, steerInput: 0 };
      }
      break;
    }
    if (d < 4.5) {
      state.autoWaypointIndex++;
    } else {
      break;
    }
  }

  const targetWp = TOUR_ROUTE[state.autoWaypointIndex];
  const nextIndicator = targetWp.indicator ?? null;
  if (state.indicator !== nextIndicator) {
    state.indicator = nextIndicator;
    setTaxiIndicators(taxi, nextIndicator);
  }

  const targetHeading = Math.atan2(-(targetWp.x - state.lateral), -(targetWp.z - state.z));
  const headingError = normalizeAngle(targetHeading - state.heading);
  const steerInput = THREE.MathUtils.clamp(-headingError * 1.55, -1, 1);

  let desiredSpeed = targetWp.maxSpeed;
  if (targetWp.action === 'victoriaReverse') {
    const dAction = Math.hypot(targetWp.x - state.lateral, targetWp.z - state.z);
    if (dAction < 22) desiredSpeed = Math.min(desiredSpeed || 82, Math.max(0, (dAction - 1.2) * 3.5));
  } else if (state.autoWaypointIndex >= TOUR_ROUTE.length - 1 || distToFinal < 24) {
    desiredSpeed = Math.min(desiredSpeed || 82, Math.max(0, (distToFinal - 1.5) * 3.4));
  } else if (Math.abs(headingError) > 0.35) {
    desiredSpeed = Math.min(desiredSpeed, 36);
  }

  // Obey traffic signals ahead when on the main avenue
  if (Math.abs(state.lateral) < 12) {
    const sig = traffic.getUpcomingSignal(state.z);
    if (sig && sig.dist < 26 && (sig.state === 'red' || sig.state === 'yellow')) {
      desiredSpeed = sig.dist < 6 ? 0 : Math.min(desiredSpeed, (sig.dist - 5) * 1.4);
    }
  }

  // Yield / brake for any traffic vehicle in our forward path (including when crossing oncoming lanes)
  const fwdX = -Math.sin(state.heading);
  const fwdZ = -Math.cos(state.heading);
  const trafficLists = [
    autoTraffic?.getPositions?.() || [],
    jettaTraffic?.getPositions?.() || [],
    taxiTraffic?.getPositions?.() || [],
    busTraffic?.getPositions?.() || [],
  ];
  for (const list of trafficLists) {
    for (const v of list) {
      const dx = v.x - state.lateral;
      const dz = v.z - state.z;
      const forward = dx * fwdX + dz * fwdZ;
      const side = Math.abs(dx * -fwdZ + dz * fwdX);
      if (forward > 0 && forward < 15 && side < 3.1) {
        desiredSpeed = forward < 7.5 ? 0 : Math.min(desiredSpeed, (forward - 7) * 2.6);
      }
    }
  }

  const speedDiff = desiredSpeed - state.speed;
  const accelerating = speedDiff > 1.2 && desiredSpeed > 0.5;
  const braking = speedDiff < -2.2 || (desiredSpeed <= 0.5 && state.speed > 0.4);
  return { accelerating, braking, reverse: false, steerInput };
}

function update(dt) {
  let accelerating;
  let braking;
  let reverse;
  let steerInput;
  if (state.autoDrive) {
    const auto = computeAutoDriveControl(dt);
    accelerating = auto.accelerating;
    braking = auto.braking;
    reverse = auto.reverse;
    steerInput = auto.steerInput;
    controls.accelerator?.classList.toggle('active', accelerating);
    controls.brake?.classList.toggle('active', braking || reverse);
  } else {
    accelerating = has('ArrowUp', 'w', 'W') || controls.accelerator?.classList.contains('active');
    braking = has('ArrowDown', 's', 'S') || state.brakeHeld || controls.brake?.classList.contains('active');
    steerInput = inputSteer();
    if (braking) state.brakeTime += dt;
    else state.brakeTime = 0;
    reverse = braking && state.brakeTime > 0.4 && Math.abs(state.speed) < 14;
  }
  setTaxiBraking(taxi, Boolean(braking || reverse));
  if (accelerating) state.speed += CONFIG.acceleration * dt;
  else if (reverse) state.speed -= CONFIG.acceleration * 0.58 * dt;
  else if (braking) state.speed = Math.abs(state.speed) < 2 ? 0 : state.speed - Math.sign(state.speed) * CONFIG.braking * dt;
  else if (Math.abs(state.speed) > 0) state.speed -= Math.sign(state.speed) * Math.min(Math.abs(state.speed), CONFIG.drag * dt);
  state.speed = THREE.MathUtils.clamp(state.speed, -CONFIG.reverseMaxKmh, CONFIG.speedMaxKmh);

  state.steer += (steerInput - state.steer) * Math.min(1, dt * 11);

  const moveStep = state.speed * (0.38 / 3.6) * dt;
  const speedFactor = THREE.MathUtils.clamp(Math.abs(state.speed) / 14, 0.2, 1);
  const reverseSign = state.speed < 0 ? -1 : 1;

  if (Math.abs(state.speed) > 0.4) {
    state.heading += -state.steer * 1.65 * speedFactor * dt * reverseSign;
  }

  if (Math.abs(steerInput) < 0.05 && Math.abs(state.speed) > 2) {
    const quarterTurn = Math.PI / 2;
    const nearestCardinal = Math.round(state.heading / quarterTurn) * quarterTurn;
    if (Math.abs(state.heading - nearestCardinal) < 0.16) {
      state.heading = THREE.MathUtils.lerp(state.heading, nearestCardinal, 1 - Math.exp(-3.5 * dt));
    }
  }

  const nextLateral = state.lateral - Math.sin(state.heading) * moveStep;
  const nextZ = state.z - Math.cos(state.heading) * moveStep;

  const resolved = openWorld
    ? openWorld.resolveMovement(
        state.lateral,
        state.z,
        nextLateral,
        nextZ,
        state.heading,
        state.speed,
        dt
      )
    : { x: nextLateral, z: nextZ, heading: state.heading, speed: state.speed };

  state.lateral = resolved.x;
  state.z = resolved.z;
  state.heading = resolved.heading;
  state.speed = resolved.speed;
  state.distance += Math.abs(moveStep);

  const motionScale = Math.min(1, Math.abs(state.speed) / 25);
  const bridgeY = getBridgeElevationY(state.z);
  const bridgePitch = Math.atan((getBridgeElevationY(state.z - 1) - getBridgeElevationY(state.z + 1)) * 0.5);
  taxi.position.set(
    state.lateral,
    bridgeY + Math.sin(performance.now() * 0.006) * Math.min(0.015, Math.abs(state.speed) * 0.00012),
    state.z
  );
  taxi.rotation.y = state.heading;
  taxi.rotation.z = 0;

  taxi.userData.body.rotation.z = -state.steer * 0.012 * motionScale;
  taxi.userData.body.rotation.x = bridgePitch * Math.cos(state.heading) + (braking && state.speed > 1 ? -0.022 : accelerating ? 0.007 : 0);

  const isNight = road.getTimeOfDay() === 'night';
  headLight.intensity = state.headlightsOn && isNight ? 22 : state.headlightsOn ? 6 : 0;
  headLightPool.intensity = state.headlightsOn && isNight ? 6.5 : 0;
  setTaxiHeadlights(taxi, state.headlightsOn);
  cabinInterior.setHeadlights(state.headlightsOn);

  updateTaxiDoors(taxi, dt);
  const indicatorBlinkOn = updateTaxiIndicators(taxi, performance.now() * 0.001);
  controls.indicatorLeft?.classList.toggle('active', state.indicator === 'left' && indicatorBlinkOn);
  controls.indicatorRight?.classList.toggle('active', state.indicator === 'right' && indicatorBlinkOn);
  updateTaxiWheels(taxi, dt, moveStep / Math.max(dt, 0.0001), -state.steer * 0.32);
  cabinInterior.update(state.steer, performance.now());
  openWorld?.update(state.lateral, state.z, dt);
  const trafficHorn = () => traffic.honk();
  autoTraffic?.update(state.lateral, state.z, state.speed, dt, trafficHorn);
  jettaTraffic?.update(state.lateral, state.z, state.speed, dt, isNight, trafficHorn);
  taxiTraffic?.update(state.lateral, state.z, state.speed, dt, isNight, trafficHorn);
  busTraffic?.update(state.lateral, state.z, state.speed, dt, isNight, trafficHorn);
  pedestrians?.update(state.z, dt);
  collegeStreet?.update?.(dt, performance.now() * 0.001);
  howrahBridge?.update?.(dt, performance.now() * 0.001);
  passengers.update(state.lateral, state.z, state.speed, dt);
  hud.update(passengers.getSnapshot(state.lateral, state.z), state.lateral, state.z, state.heading);
  traffic.update(state.lateral, state.z, state.speed, dt, camera.position);

  const displaySpeedKmh = Math.abs(state.speed) * (60 / 96);
  if (controls.speed) controls.speed.textContent = String(Math.round(displaySpeedKmh)).padStart(2, '0');
  if (controls.gear) controls.gear.textContent = reverse ? 'R' : Math.abs(state.speed) < 1 ? 'N' : 'D';
  const rpm = Math.round(800 + Math.abs(state.speed) * 34 + (accelerating ? 900 : 0));
  if (controls.rpm) controls.rpm.textContent = String(rpm);
  if (controls.speedBar) controls.speedBar.style.width = `${Math.min(100, (Math.abs(state.speed) / CONFIG.speedMaxKmh) * 100)}%`;
  if (controls.rpmBar) controls.rpmBar.style.width = `${Math.min(100, (rpm / 6000) * 100)}%`;
  if (controls.odo) controls.odo.textContent = `${(state.distance / 1000).toFixed(2)} km`;
  controls.wheel?.style.setProperty('--wheel-turn', `${state.steer * 100}deg`);
  controls.brake?.style.setProperty('--hold-progress', `${Math.min(1, state.brakeTime / 0.4) * 360}deg`);
  const brakeLabel = controls.brake?.querySelector('.pedal-label');
  if (brakeLabel) brakeLabel.textContent = braking && state.brakeTime > 0.4 ? 'R' : 'BRAKE';
}

function localToWorld(lx, ly, lz) {
  const sinH = Math.sin(state.heading);
  const cosH = Math.cos(state.heading);
  return localWorldPoint.set(
    state.lateral + lx * cosH + lz * sinH,
    taxi.position.y + ly,
    state.z - lx * sinH + lz * cosH
  );
}

function setLookTargetFromAngles(originWorld, yaw, pitch, dist = 16) {
  const cosP = Math.cos(pitch);
  localDirection.set(Math.sin(yaw) * cosP, Math.sin(pitch), -Math.cos(yaw) * cosP);
  const sinH = Math.sin(state.heading);
  const cosH = Math.cos(state.heading);
  worldDirection.set(
    localDirection.x * cosH + localDirection.z * sinH,
    localDirection.y,
    -localDirection.x * sinH + localDirection.z * cosH
  );
  chaseTarget.copy(originWorld).addScaledVector(worldDirection, dist);
  camera.lookAt(chaseTarget);
}

function setCamera(dt) {
  const alpha = 1 - Math.exp(-CONFIG.cameraSmooth * dt);
  const isExterior = state.camera === 'chase' || state.camera === 'orbit';
  taxi.userData.body.visible = isExterior;
  cabinInterior.group.visible = !isExterior;
  cabinInterior.setDriverVisible(state.camera !== 'driver');

  if (state.camera === 'chase') {
    const nextFov = 68 + Math.min(10, Math.abs(state.speed) * 0.065);
    if (camera.fov !== nextFov) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
    const desired = localToWorld(0, CONFIG.cameraHeight, CONFIG.cameraDistance);
    camera.position.lerp(desired, alpha);
    chaseTarget.copy(localToWorld(0, 1.35, -14));
    camera.lookAt(chaseTarget);
    const shake = Math.min(1, Math.abs(state.speed) / CONFIG.speedMaxKmh);
    camera.position.y += Math.sin(performance.now() * 0.019) * shake * 0.01;
    camera.position.x += Math.sin(performance.now() * 0.013) * shake * 0.007;
  } else if (state.camera === 'orbit') {
    if (camera.fov !== 56) {
      camera.fov = 56;
      camera.updateProjectionMatrix();
    }
    const horiz = Math.cos(state.orbitPitch) * state.orbitDistance;
    const lx = Math.sin(state.orbitYaw) * horiz;
    const ly = 0.9 + Math.sin(state.orbitPitch) * state.orbitDistance;
    const lz = Math.cos(state.orbitYaw) * horiz;
    const desired = localToWorld(lx, ly, lz);
    camera.position.lerp(desired, 1 - Math.exp(-16 * dt));
    chaseTarget.copy(localToWorld(0, 0.85, 0));
    camera.lookAt(chaseTarget);
  } else if (state.camera === 'driver') {
    if (camera.fov !== 76) { camera.fov = 76; camera.updateProjectionMatrix(); }
    const camPos = localToWorld(0.40, 1.35, -0.20);
    camera.position.copy(camPos);
    setLookTargetFromAngles(camPos, state.lookYaw, state.lookPitch, 22);
  } else if (state.camera === 'passengerFront') {
    if (camera.fov !== 78) { camera.fov = 78; camera.updateProjectionMatrix(); }
    const camPos = localToWorld(-0.34, 1.30, 0.58);
    camera.position.copy(camPos);
    setLookTargetFromAngles(camPos, state.lookYaw, state.lookPitch, 18);
  } else if (state.camera === 'passengerWindow') {
    if (camera.fov !== 72) { camera.fov = 72; camera.updateProjectionMatrix(); }
    const camPos = localToWorld(0.42, 1.26, 0.62);
    camera.position.copy(camPos);
    setLookTargetFromAngles(camPos, state.lookYaw, state.lookPitch, 14);
  }

  road.update(taxi.position, camera.position);
}

function frame() {
  const rawDt = clock.getDelta();
  if (rawDt > 1 / 40) slowFrameSeconds += Math.min(rawDt, 0.1);
  else slowFrameSeconds = 0;
  if (slowFrameSeconds >= 3 && qualityIndex > 0) {
    qualityIndex--;
    applyQuality();
    slowFrameSeconds = 0;
    showToast('RENDER QUALITY REDUCED', `Performance preset: ${qualityLevels[qualityIndex]}`);
  }
  const dt = Math.min(rawDt, 0.04);
  if (!state.paused) update(dt);
  setCamera(dt);
  composer.render();
  requestAnimationFrame(frame);
}

function resetLookForMode(modeId) {
  state.lookPitch = 0;
  if (modeId === 'orbit') {
    state.orbitYaw = Math.PI * 0.78;
    state.orbitPitch = 0.26;
    state.orbitDistance = 6.0;
  } else if (modeId === 'passengerWindow') {
    state.lookYaw = Math.PI * 0.42;
  } else {
    state.lookYaw = 0;
  }
}

function toggleCamera() {
  const idx = CAMERA_MODES.findIndex((m) => m.id === state.camera);
  const next = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
  state.camera = next.id;
  resetLookForMode(next.id);
  if (controls.viewLabel) controls.viewLabel.textContent = next.label;
  showToast('CAMERA VIEW', next.desc);
}

canvas?.addEventListener('pointerdown', (event) => {
  if (state.camera === 'chase') return;
  if (event.target.closest('.touch-controls, button')) return;
  state.lookPointer = event.pointerId;
  state.lookLastX = event.clientX;
  state.lookLastY = event.clientY;
  canvas.setPointerCapture?.(event.pointerId);
});

canvas?.addEventListener('pointermove', (event) => {
  if (state.lookPointer !== event.pointerId) return;
  const dx = event.clientX - state.lookLastX;
  const dy = event.clientY - state.lookLastY;
  state.lookLastX = event.clientX;
  state.lookLastY = event.clientY;

  if (state.camera === 'orbit') {
    state.orbitYaw -= dx * 0.0075;
    state.orbitPitch = THREE.MathUtils.clamp(state.orbitPitch + dy * 0.006, 0.04, 1.25);
    return;
  }

  const sensitivity = 0.0045;
  state.lookYaw -= dx * sensitivity;
  state.lookPitch = THREE.MathUtils.clamp(state.lookPitch - dy * sensitivity, -0.85, 0.95);
});

canvas?.addEventListener('wheel', (event) => {
  if (state.camera !== 'orbit') return;
  event.preventDefault();
  state.orbitDistance = THREE.MathUtils.clamp(state.orbitDistance + event.deltaY * 0.004, 3.2, 12.0);
}, { passive: false });

function releaseLookPointer(event) {
  if (state.lookPointer === event.pointerId) {
    state.lookPointer = null;
  }
}
canvas?.addEventListener('pointerup', releaseLookPointer);
canvas?.addEventListener('pointercancel', releaseLookPointer);
canvas?.addEventListener('lostpointercapture', releaseLookPointer);

function toggleBigMap(forceOpen = null) {
  if (!controls.bigMapModal) return;
  const shouldOpen = forceOpen === null ? controls.bigMapModal.hidden : Boolean(forceOpen);
  controls.bigMapModal.hidden = !shouldOpen;
}
controls.minimapCard?.addEventListener('click', () => toggleBigMap(true));
controls.closeBigMap?.addEventListener('click', () => toggleBigMap(false));
controls.bigMapModal?.addEventListener('click', (event) => {
  if (event.target === controls.bigMapModal) toggleBigMap(false);
});
function syncDayNightButton(mode = road.getTimeOfDay()) {
  if (!controls.dayNight) return;
  const isDay = mode === 'day';
  controls.dayNight.dataset.mode = isDay ? 'day' : 'night';
  controls.dayNight.title = isDay ? 'Switch to night & rain (N)' : 'Switch to day (N)';
  controls.dayNight.setAttribute('aria-label', isDay ? 'Switch to night and rain' : 'Switch to day');
}
function toggleTimeOfDay() {
  const nextMode = road.getTimeOfDay() === 'night' ? 'day' : 'night';
  road.setTimeOfDay(nextMode);
  openWorld?.setNightMode(nextMode === 'night');
  victoriaMemorial?.setNightMode(nextMode === 'night');
  collegeStreet?.setNightMode(nextMode === 'night');
  netajiMonument?.setNightMode(nextMode === 'night');
  edenGardens?.setNightMode(nextMode === 'night');
  stPaulsCathedral?.setNightMode(nextMode === 'night');
  howrahBridge?.setNightMode(nextMode === 'night');
  traffic.setRainEnabled(nextMode !== 'day');
  renderer.toneMappingExposure = CONFIG.exposure;
  bloomPass.strength = CONFIG.bloomStrength;
  bloomPass.threshold = CONFIG.bloomThreshold;
  if (nextMode === 'night') {
    state.headlightsOn = true;
  }
  syncDayNightButton(nextMode);
  showToast(
    nextMode === 'day' ? 'PLEASANT DAYTIME' : 'KOLKATA NIGHTTIME',
    nextMode === 'day' ? 'Clear sky & clouds · Press N for night' : 'Rain & streetlamps · Press N for day'
  );
}
syncDayNightButton();
controls.dayNight?.addEventListener('click', toggleTimeOfDay);

const MUSIC_TRACKS = [
  { title: 'Echoes of Solitude', src: './music/Echoes%20of%20Solitude%20.wav' },
  { title: 'Maa Elen Ghore', src: './music/Maa%20Elen%20Ghore%20.wav' },
];
const taxiRadio = new Audio(MUSIC_TRACKS[0].src);
taxiRadio.preload = 'auto';
taxiRadio.volume = 0.55;
state.musicEnabled = true;
state.musicTrackIndex = 0;

function syncMusicButton() {
  if (!controls.music) return;
  controls.music.dataset.playing = state.musicEnabled ? 'true' : 'false';
  const track = MUSIC_TRACKS[state.musicTrackIndex];
  controls.music.title = state.musicEnabled
    ? `Stop taxi music: ${track.title} (Ctrl+I)`
    : 'Start taxi music (Ctrl+I)';
  controls.music.setAttribute('aria-label', state.musicEnabled ? 'Stop taxi music' : 'Start taxi music');
}

function playCurrentTrack() {
  if (!state.musicEnabled) return;
  const targetSrc = MUSIC_TRACKS[state.musicTrackIndex].src;
  if (!taxiRadio.src || !taxiRadio.src.endsWith(targetSrc.replace('./', ''))) {
    taxiRadio.src = targetSrc;
  }
  taxiRadio.play().catch(() => {
    // Browser autoplay policy may defer audio until first user interaction; unlocked below.
  });
}

function ensureMusicPlaying() {
  if (state.musicEnabled && taxiRadio.paused) playCurrentTrack();
}

function toggleMusic() {
  state.musicEnabled = !state.musicEnabled;
  if (state.musicEnabled) {
    playCurrentTrack();
    showToast('TAXI MUSIC ON', `${MUSIC_TRACKS[state.musicTrackIndex].title} · Ctrl+I to stop`);
  } else {
    taxiRadio.pause();
    showToast('TAXI MUSIC OFF', 'Press Ctrl+I or click ♪ to play');
  }
  syncMusicButton();
}

taxiRadio.addEventListener('ended', () => {
  state.musicTrackIndex = (state.musicTrackIndex + 1) % MUSIC_TRACKS.length;
  taxiRadio.src = MUSIC_TRACKS[state.musicTrackIndex].src;
  syncMusicButton();
  if (state.musicEnabled) playCurrentTrack();
});

syncMusicButton();
playCurrentTrack();
window.addEventListener('pointerdown', ensureMusicPlaying, { passive: true });
controls.music?.addEventListener('click', toggleMusic);

controls.camera?.addEventListener('click', toggleCamera);
controls.autoDrive?.addEventListener('click', () => {
  const next = !state.autoDrive;
  if (next) ensureMusicPlaying();
  setAutoDrive(next);
});
controls.pause?.addEventListener('click', () => {
  state.paused = !state.paused;
  controls.pause.querySelector('span').textContent = state.paused ? 'RESUME' : 'PAUSE';
  showToast(state.paused ? 'DRIVE PAUSED' : 'SHIFT RESUMED', state.paused ? 'Press the button again to continue' : 'Use WASD or the pedals');
});
controls.helpToggle?.addEventListener('click', () => {
  const open = controls.helpPanel?.hidden ?? true;
  if (controls.helpPanel) controls.helpPanel.hidden = !open;
  controls.helpToggle.setAttribute('aria-expanded', String(open));
});
window.addEventListener('keydown', (event) => {
  if (event.ctrlKey && event.key.toLowerCase() === 'i' && !event.repeat) {
    event.preventDefault();
    toggleMusic();
    return;
  }
  ensureMusicPlaying();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
  if (event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
    if (!event.repeat) {
      const side = event.key === 'ArrowLeft' ? 'left' : 'right';
      state.indicator = state.indicator === side ? null : side;
      setTaxiIndicators(taxi, state.indicator);
      showToast(
        state.indicator ? `${side.toUpperCase()} INDICATOR ON` : `${side.toUpperCase()} INDICATOR OFF`,
        'Shift + ← / → to toggle turn indicators'
      );
    }
    return;
  }
  keys.add(event.key);
  if (event.key.toLowerCase() === 'b' && !event.repeat) {
    if (event.shiftKey) {
      state.frontLeftDoorOpen = !state.frontLeftDoorOpen;
      setTaxiDoors(taxi, { frontLeftOpen: state.frontLeftDoorOpen });
      showToast(
        state.frontLeftDoorOpen ? 'FRONT LEFT DOOR OPEN' : 'FRONT LEFT DOOR CLOSED',
        'Shift + B to toggle front left door'
      );
    } else {
      state.backLeftDoorOpen = !state.backLeftDoorOpen;
      setTaxiDoors(taxi, { backLeftOpen: state.backLeftDoorOpen });
      showToast(
        state.backLeftDoorOpen ? 'BACK LEFT DOOR OPEN' : 'BACK LEFT DOOR CLOSED',
        'B to toggle back left door'
      );
    }
  }
  if (event.key.toLowerCase() === 'v' && !event.repeat) toggleCamera();
  if (event.key.toLowerCase() === 'm' && !event.repeat) toggleBigMap();
  if (event.key === 'Escape' && controls.bigMapModal && !controls.bigMapModal.hidden) toggleBigMap(false);
  if (event.key.toLowerCase() === 'p' && !event.repeat) controls.pause?.click();
  if (event.key.toLowerCase() === 'g' && !event.repeat) setAutoDrive(!state.autoDrive);
  if (event.key.toLowerCase() === 'h' && !event.repeat) traffic.honk();
  if (event.key.toLowerCase() === 't' && !event.repeat) {
    state.headlightsOn = !state.headlightsOn;
    showToast(
      state.headlightsOn ? 'HEADLIGHTS & DASH ON' : 'HEADLIGHTS OFF',
      state.headlightsOn ? 'Press T to turn lights off' : 'Press T to turn lights on'
    );
  }
  if (event.key.toLowerCase() === 'n' && !event.repeat) toggleTimeOfDay();
});
window.addEventListener('keyup', (event) => keys.delete(event.key));
window.addEventListener('blur', () => {
  keys.clear();
  state.brakeHeld = false;
  state.wheelPointer = null;
  state.wheelInput = 0;
  state.lookPointer = null;
  document.querySelectorAll('.pedal.active').forEach((pedal) => pedal.classList.remove('active'));
});
document.querySelectorAll('.pedal').forEach((pedal) => {
  const down = (event) => {
    event.preventDefault();
    pedal.classList.add('active');
    pedal.setPointerCapture?.(event.pointerId);
    if (event.pointerType === 'touch') navigator.vibrate?.(12);
  };
  const up = () => pedal.classList.remove('active');
  pedal.addEventListener('pointerdown', down);
  pedal.addEventListener('pointerup', up);
  pedal.addEventListener('pointercancel', up);
  pedal.addEventListener('lostpointercapture', up);
});
controls.wheel?.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  state.wheelPointer = event.pointerId;
  controls.wheel.setPointerCapture(event.pointerId);
  const bounds = controls.wheel.getBoundingClientRect();
  state.wheelAngleOrigin = Math.atan2(
    event.clientY - (bounds.top + bounds.height / 2),
    event.clientX - (bounds.left + bounds.width / 2)
  );
  state.wheelValueOrigin = state.wheelInput;
});
controls.wheel?.addEventListener('pointermove', (event) => {
  if (state.wheelPointer !== event.pointerId) return;
  const bounds = controls.wheel.getBoundingClientRect();
  const angle = Math.atan2(
    event.clientY - (bounds.top + bounds.height / 2),
    event.clientX - (bounds.left + bounds.width / 2)
  );
  let delta = angle - state.wheelAngleOrigin;
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  state.wheelInput = THREE.MathUtils.clamp(state.wheelValueOrigin + delta / (Math.PI * 0.58), -1, 1);
});
function releaseWheel(event) {
  if (state.wheelPointer === event.pointerId) {
    state.wheelPointer = null;
    state.wheelInput = 0;
  }
}
controls.wheel?.addEventListener('pointerup', releaseWheel);
controls.wheel?.addEventListener('pointercancel', releaseWheel);
controls.wheel?.addEventListener('lostpointercapture', releaseWheel);
document.addEventListener('contextmenu', (event) => {
  if (event.target.closest('.touch-controls')) event.preventDefault();
});
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  applyQuality();
  renderer.setSize(innerWidth, innerHeight, false);
  composer.setSize(innerWidth, innerHeight);
});
showToast('SHIFT READY', '2nd right → 1st left: Victoria Memorial · 2nd left → 1st right: College Street');
requestAnimationFrame(frame);
