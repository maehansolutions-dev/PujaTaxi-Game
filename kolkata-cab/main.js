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
import { createHotelLandmark } from './src/hotel.js';
import { createMallLandmark } from './src/mall.js';
import { createPujoMelaLandmark } from './src/pujoMela.js';
import { createEdenGardensLandmark } from './src/edenGardens.js';
import { createStPaulsCathedralLandmark } from './src/stPaulsCathedral.js';
import { createHowrahBridgeLandmark } from './src/howrahBridge.js';
import { createKolkataAirport, getAirportPedestrianY } from './src/airport.js';
import {
  AIRPORT_ENTRANCE_X,
  AIRPORT_ENTRANCE_Z,
  COLLEGE_CURVE_START_Z,
  COLLEGE_MERGE_Z,
  COLLEGE_STREET_X,
  COLLEGE_TURN_Z,
  HOTEL_X,
  HOTEL_Z,
  HOWRAH_BRIDGE_END_Z,
  HOWRAH_BRIDGE_START_Z,
  NETAJI_CROSSING_Z,
  VICTORIA_PLAZA_Z,
  VICTORIA_ROAD_X,
  VICTORIA_TURN_Z,
  collegeStreetCenterX,
  getBridgeElevationY,
  getFlyoverCenterX,
  getFlyoverElevationY,
  roadCenterX,
} from './src/roadLayout.js';
import { createPassengerSystem } from './src/passengers.js';
import { createCompanionSystem } from './src/companion.js';
import { createDancingDadu } from './src/dadu.js';
import { createPlayerAvatar } from './src/playerAvatar.js';
import { createHud } from './src/ui.js';
import { createTrafficSystem } from './src/traffic.js';

const canvas = document.querySelector('#game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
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
const hotelLandmark = createHotelLandmark(scene);
hotelLandmark.setNightMode(road.getTimeOfDay() === 'night');
const mallLandmark = createMallLandmark(scene);
mallLandmark.setNightMode(road.getTimeOfDay() === 'night');
const pujoMelaLandmark = createPujoMelaLandmark(scene);
pujoMelaLandmark.setNightMode(road.getTimeOfDay() === 'night');
const edenGardens = createEdenGardensLandmark(scene);
edenGardens.setNightMode(road.getTimeOfDay() === 'night');
const stPaulsCathedral = createStPaulsCathedralLandmark(scene);
stPaulsCathedral.setNightMode(road.getTimeOfDay() === 'night');
const howrahBridge = createHowrahBridgeLandmark(scene);
howrahBridge.setNightMode(road.getTimeOfDay() === 'night');

const AIRPORT_TAXI_BAYS = [
  { x: -26.5, z: 50.0, heading: -Math.PI / 2, label: 'Taxi #1 (Bay 1)' },
  { x: -26.5, z: 55.5, heading: -Math.PI / 2, label: 'Taxi #2 (Bay 2)' },
  { x: -26.5, z: 61.0, heading: -Math.PI / 2, label: 'Taxi #3 (Bay 3)' },
  { x: -26.5, z: 66.0, heading: -Math.PI / 2, label: 'Taxi #4 (Bay 4)' },
  { x: -19.5, z: 51.5, heading: -Math.PI / 2, label: 'Taxi #5 (Bay 5)' },
  { x: -19.5, z: 57.5, heading: -Math.PI / 2, label: 'Taxi #6 (Bay 6)' },
  { x: -19.5, z: 63.5, heading: -Math.PI / 2, label: 'Taxi #7 (Bay 7)' },
];

const airport = createKolkataAirport(scene, { taxiBays: AIRPORT_TAXI_BAYS });
airport.setNightMode(road.getTimeOfDay() === 'night');

const taxi = createTaxi();
taxi.position.set(AIRPORT_TAXI_BAYS[0].x, 0, AIRPORT_TAXI_BAYS[0].z);
taxi.rotation.y = AIRPORT_TAXI_BAYS[0].heading;
scene.add(taxi);

const extraAirportTaxis = AIRPORT_TAXI_BAYS.slice(1).map((bay) => {
  const extra = createTaxi();
  extra.position.set(bay.x, 0, bay.z);
  extra.rotation.y = bay.heading;
  setTaxiHeadlights(extra, true);
  scene.add(extra);
  return extra;
});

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

const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 430);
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
  heading: AIRPORT_TAXI_BAYS[0].heading,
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
  lateral: AIRPORT_TAXI_BAYS[0].x,
  z: AIRPORT_TAXI_BAYS[0].z,
  mode: 'human', // 'human' | 'boarding' | 'exiting' | 'taxi'
  hasBoardedAirportTaxi: false,
  partnerBoarded: false,
  arrivedAtHotel: false,
  sunriseTimer: 0,
  sunriseDayApplied: false,
  sunriseDone: false,
  dayCount: 0,
  chosenTaxiLabel: AIRPORT_TAXI_BAYS[0].label,
  humanX: AIRPORT_ENTRANCE_X,
  humanY: 4.2,
  humanZ: AIRPORT_ENTRANCE_Z,
  humanYaw: -Math.PI / 2,
  humanPitch: 0,
  humanMoving: false,
  humanRunning: false,
  humanThirdPerson: false,
  walkBobPhase: 0,
  joyPointer: null,
  joyX: 0,
  joyY: 0,
  boardTimer: 0,
  boardStartPos: new THREE.Vector3(),
  boardStartYaw: 0,
  boardStartPitch: 0,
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
  passiveCoinTimer: 0,
  taxiMeterTimer: 0,
  vendorCooldown: 0,
  introActive: false,
  introElapsed: 0,
  introCompiled: false,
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
  boardPrompt: $('boardPrompt'),
  doorActionBtn: $('doorActionButton'),
  doorActionLabel: $('doorActionLabel'),
  companionBubble: $('companionBubble'),
  companionSpeaker: $('companionSpeaker'),
  companionText: $('companionText'),
  jokeButton: $('jokeButton'),
  sweetButton: $('sweetButton'),
  highFiveButton: $('highFiveButton'),
  vendorButton: $('vendorButton'),
  vendorModal: $('vendorModal'),
  closeVendorModal: $('closeVendorModal'),
  vendorBalance: $('vendorBalance'),
  vendorInteractBtn: $('vendorInteractBtn'),
  vendorMenuGrid: $('vendorMenuGrid'),
  joystick: $('touchJoystick'),
  joystickKnob: $('joystickKnob'),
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
  introOverlay: $('introOverlay'),
  introVideo: $('introVideo'),
  introStatusText: $('introStatusText'),
  skipIntroBtn: $('skipIntroBtn'),
};

state.introActive = Boolean(controls.introOverlay && controls.introVideo);

function finishIntro() {
  if (!state.introActive) return;
  state.introActive = false;
  try { controls.introVideo?.pause(); } catch {}
  if (controls.introOverlay) {
    controls.introOverlay.classList.add('is-fading');
    setTimeout(() => {
      if (controls.introOverlay) controls.introOverlay.hidden = true;
    }, 560);
  }
  showToast('NIGHT 0 · KOLKATA AIRPORT (CCU)', 'Head right down the ramp to Taxi Parking & board any of the 7 taxis (Ctrl+B)');
}

controls.introVideo?.addEventListener('ended', finishIntro);
controls.introVideo?.addEventListener('error', finishIntro);
controls.skipIntroBtn?.addEventListener('click', finishIntro);

function showToast(title, message) {
  if (!controls.toast) return;
  controls.toast.innerHTML = `${title}<span>${message}</span>`;
  controls.toast.classList.add('visible');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => controls.toast.classList.remove('visible'), 2300);
}

const COIN_BADGE = '<svg class="coin-icon coin-icon-sm" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="#eab01e" stroke="#7a4d02" stroke-width="2"/><polygon points="32,10 37.5,16 32,22 26.5,16" fill="#fff2aa" stroke="#7a4d02" stroke-width="1.4"/><path d="M16 46V21L32 36L48 21V46" fill="none" stroke="#6e4402" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 46V21L32 36L48 21V46" fill="none" stroke="#ffe47a" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const passengers = createPassengerSystem(scene, CONFIG, (event, data) => {
  if (event === 'pickup') showToast('PASSENGER ON BOARD', `Destination: ${data.destination} · ${data.fare} Mahen Coins`);
  if (event === 'dropoff') showToast('FARE COMPLETED', `${COIN_BADGE}${data.fare} Mahen Coins added to wallet`);
});

function showCompanionBubble({ speaker, text }) {
  if (!controls.companionBubble || !controls.companionSpeaker || !controls.companionText) return;
  controls.companionSpeaker.textContent = speaker;
  controls.companionText.textContent = text;
  controls.companionBubble.hidden = false;
  clearTimeout(showCompanionBubble.timer);
  showCompanionBubble.timer = setTimeout(() => {
    if (controls.companionBubble) controls.companionBubble.hidden = true;
  }, 4200);
}

const companion = createCompanionSystem(scene, { onSpeak: showCompanionBubble });
const dancingDadu = createDancingDadu(scene, { x: -10.3, z: -6.0, y: 0.14 });
const playerAvatar = createPlayerAvatar(scene, { deferMs: 0 });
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

function getVehicleElevationY(x, z) {
  if (z >= -48 && z <= 66 && Math.abs(x - getFlyoverCenterX(z)) <= 5.5) {
    return getFlyoverElevationY(z);
  }
  return getBridgeElevationY(z);
}

function buildTourRoute() {
  const route = [
    // Leg 1: Exit Airport Taxi Parking -> Climb South Ramp onto Bridge -> Curve Right -> Join Main Road
    { x: -16.5, z: 65.5, maxSpeed: 26, indicator: null },
    { x: getFlyoverCenterX(64) - 2.6, z: 64.5, maxSpeed: 30, indicator: 'left' },
    { x: getFlyoverCenterX(54) - 2.6, z: 54, maxSpeed: 38, indicator: null },
    { x: getFlyoverCenterX(40) - 2.6, z: 40, maxSpeed: 44, indicator: null },
    { x: getFlyoverCenterX(21) - 2.6, z: 21, maxSpeed: 48, indicator: null },
    { x: getFlyoverCenterX(2) - 2.6, z: 2, maxSpeed: 44, indicator: null },
    { x: getFlyoverCenterX(-10) - 2.6, z: -10, maxSpeed: 40, indicator: 'right' },
    { x: getFlyoverCenterX(-20) - 2.6, z: -20, maxSpeed: 42, indicator: null },
    { x: getFlyoverCenterX(-34) - 2.6, z: -34, maxSpeed: 48, indicator: 'right' },
    { x: getFlyoverCenterX(-48), z: -48, maxSpeed: 64, indicator: null },
    { x: -3.2, z: -56, maxSpeed: 76, indicator: null },

    // Leg 2: Skip Victoria Road -> Turn Left at z = -80 directly onto College Street
    { x: -3.2, z: COLLEGE_TURN_Z + 8.5, maxSpeed: 46, indicator: 'left' },
    { x: -10.0, z: COLLEGE_TURN_Z, maxSpeed: 40, indicator: null },
    { x: COLLEGE_STREET_X + 12, z: COLLEGE_TURN_Z, maxSpeed: 64, indicator: 'right' },
    { x: COLLEGE_STREET_X + 2.5, z: COLLEGE_TURN_Z - 1.8, maxSpeed: 38, indicator: 'right' },
    { x: COLLEGE_STREET_X, z: COLLEGE_TURN_Z - 9, maxSpeed: 54, indicator: null },
  ];

  // Leg 3: College Street northbound -> Stop in front of Presidency University (-282) where partner waits with suitcase
  for (let z = -110; z >= -260; z -= 25) {
    route.push({ x: COLLEGE_STREET_X, z, maxSpeed: 84, indicator: null });
  }
  route.push({ x: COLLEGE_STREET_X - 2.6, z: -282, maxSpeed: 0, indicator: 'left', action: 'presidencyPickup' });
  route.push({ x: COLLEGE_STREET_X, z: -310, maxSpeed: 76, indicator: null });

  // Leg 4: College Street curve onto the main road (-328 to -420)
  for (let z = COLLEGE_CURVE_START_Z - 18; z >= COLLEGE_MERGE_Z; z -= 18) {
    route.push({ x: collegeStreetCenterX(z), z, maxSpeed: 74, indicator: null });
  }

  // Leg 5: U-turn where the divider ends at z = -400 onto southbound east lane -> Hotel Maehan side road (z = -240)
  route.push({ x: roadCenterX(-404) - 4.0, z: -404, maxSpeed: 42, indicator: 'right' });
  route.push({ x: roadCenterX(-400) + 4.2, z: -400, maxSpeed: 38, indicator: 'right' });
  for (let z = -380; z <= -260; z += 24) {
    route.push({ x: roadCenterX(z) + 4.0, z, maxSpeed: 82, indicator: null });
  }

  // Leg 6: Turn left at z = -240 onto Hotel Maehan side road -> Curved driveway -> Entrance Gate -> Parking Bay 4
  route.push({ x: roadCenterX(-242) + 6.5, z: -242, maxSpeed: 34, indicator: 'left' });
  route.push({ x: HOTEL_X + 4, z: HOTEL_Z + 19.2, maxSpeed: 32, indicator: null });
  route.push({ x: HOTEL_X + 16, z: HOTEL_Z + 15.5, maxSpeed: 28, indicator: null });
  route.push({ x: HOTEL_X + 23, z: HOTEL_Z + 7.5, maxSpeed: 24, indicator: null });
  route.push({ x: HOTEL_X + 25.5, z: HOTEL_Z - 1.75, maxSpeed: 18, indicator: 'right' });
  route.push({ x: HOTEL_X + 33.4, z: HOTEL_Z - 1.75, maxSpeed: 0, indicator: null });

  return route;
}

const TOUR_ROUTE = buildTourRoute();

function normalizeAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function setAutoDrive(enabled, { fromStart = false } = {}) {
  state.autoDrive = Boolean(enabled);
  if (state.autoDrive) {
    state.paused = false;
    state.autoPhase = 'route';
    state.autoTimer = 0;
    if (controls.pause) controls.pause.querySelector('span').textContent = 'PAUSE';
    let bestIdx = 0;
    if (!fromStart) {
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
    }
    state.autoWaypointIndex = bestIdx;
    state.indicator = TOUR_ROUTE[bestIdx]?.indicator ?? null;
    setTaxiIndicators(taxi, state.indicator);
    showToast('AUTO-TOUR ENGAGED', 'Airport → College St (Presidency) → U-Turn → Hotel Maehan (Bay 4)');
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
  if (state.autoPhase === 'presidencyPickup') {
    state.autoTimer += dt;
    if (state.autoTimer >= 3.2) {
      state.partnerBoarded = true;
      state.backLeftDoorOpen = false;
      setTaxiDoors(taxi, { backLeftOpen: false });
      state.autoPhase = 'route';
      state.autoTimer = 0;
      state.autoWaypointIndex++;
      if (state.partnerBoarded) companion.reactToEvent('board');
      showToast('PARTNER BOARDED AT PRESIDENCY', 'Heading to Hotel Maehan via Main Road U-turn');
    }
    return { accelerating: false, braking: true, reverse: false, steerInput: 0 };
  }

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
  if (state.autoWaypointIndex >= TOUR_ROUTE.length - 1 && distToFinal <= 2.4) {
    state.speed = 0;
    setAutoDrive(false);
    state.arrivedAtHotel = true;
    hotelLandmark?.setCheckInVisible(true);
    state.frontLeftDoorOpen = true;
    setTaxiDoors(taxi, { frontLeftOpen: true });
    showToast('ARRIVED AT HOTEL MAEHAN (BAY 4)', 'Exit taxi (Ctrl+B) & walk to the Hotel Maehan front door');
    showCompanionBubble({
      speaker: 'Driver 🚕',
      text: 'We have arrived at Hotel Maehan, Bay 4! Please step out and head to the front door.',
    });
    return { accelerating: false, braking: true, reverse: false, steerInput: 0 };
  }

  while (state.autoWaypointIndex < TOUR_ROUTE.length - 1) {
    const wp = TOUR_ROUTE[state.autoWaypointIndex];
    const d = Math.hypot(wp.x - state.lateral, wp.z - state.z);
    if (wp.action === 'presidencyPickup') {
      if (d < 3.5) {
        state.speed = 0;
        state.autoPhase = 'presidencyPickup';
        state.autoTimer = 0;
        state.backLeftDoorOpen = true;
        setTaxiDoors(taxi, { backLeftOpen: true });
        showToast('PRESIDENCY UNIVERSITY', 'Opening back-left door — partner is boarding!');
        return { accelerating: false, braking: true, reverse: false, steerInput: 0 };
      }
      break;
    }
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
  if (targetWp.action === 'victoriaReverse' || targetWp.action === 'presidencyPickup') {
    const dAction = Math.hypot(targetWp.x - state.lateral, targetWp.z - state.z);
    if (dAction < 24) desiredSpeed = Math.min(desiredSpeed || 82, Math.max(0, (dAction - 1.2) * 3.4));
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

const _humanTmp = new THREE.Vector3();
const _boardDoorPos = new THREE.Vector3();
const _boardSeatPos = new THREE.Vector3();

function getTaxiDoorWorldPosFor(x, z, heading, out = _boardDoorPos) {
  const sinH = Math.sin(heading);
  const cosH = Math.cos(heading);
  const lx = -1.25;
  const lz = -0.45;
  return out.set(
    x + lx * cosH + lz * sinH,
    getBridgeElevationY(z),
    z - lx * sinH + lz * cosH
  );
}

function getNearestBoardableTaxi() {
  if (!state.hasBoardedAirportTaxi) {
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < AIRPORT_TAXI_BAYS.length; i++) {
      const bay = AIRPORT_TAXI_BAYS[i];
      const door = getTaxiDoorWorldPosFor(bay.x, bay.z, bay.heading, _humanTmp);
      const dist = Math.hypot(state.humanX - door.x, state.humanZ - door.z);
      if (dist < bestDist) {
        bestDist = dist;
        best = { index: i, x: bay.x, z: bay.z, heading: bay.heading, label: bay.label, dist };
      }
    }
    return best;
  }
  const door = getTaxiDoorWorldPos(_boardDoorPos);
  const dist = Math.hypot(state.humanX - door.x, state.humanZ - door.z);
  return { index: -1, x: state.lateral, z: state.z, heading: state.heading, label: state.chosenTaxiLabel, dist };
}

function syncPlayerModeUI() {
  const isHumanLike = state.mode !== 'taxi';
  document.body.classList.toggle('mode-human', isHumanLike);
  if (controls.boardPrompt) {
    if (state.mode === 'human') {
      if (state.arrivedAtHotel && !state.sunriseDone) {
        const insideLobby = state.humanX <= HOTEL_X + 17.8;
        controls.boardPrompt.innerHTML = insideLobby
          ? 'Walk to the <b>Reception</b> inside the lobby to check in'
          : 'Walk through the glass gate of <b>Hotel Maehan</b> into the lobby';
        controls.boardPrompt.hidden = false;
        document.querySelector('.companion-actions')?.classList.add('shifted');
      } else {
        const nearest = getNearestBoardableTaxi();
        const showPrompt = Boolean(nearest && nearest.dist <= 4.8);
        if (showPrompt) {
          controls.boardPrompt.innerHTML = `Press <kbd>Ctrl</kbd>+<kbd>B</kbd> to board <b>${nearest.label}</b>`;
        }
        controls.boardPrompt.hidden = !showPrompt;
        document.querySelector('.companion-actions')?.classList.toggle('shifted', showPrompt);
      }
    } else {
      controls.boardPrompt.hidden = true;
      document.querySelector('.companion-actions')?.classList.remove('shifted');
    }
  }
  if (controls.viewLabel && state.mode === 'human') {
    controls.viewLabel.textContent = state.humanThirdPerson ? '3RD PERSON' : 'EYE VIEW';
  }
  if (controls.doorActionLabel) {
    controls.doorActionLabel.textContent = state.mode === 'taxi' ? 'EXIT TAXI' : 'ENTER TAXI';
  }
}

function getTaxiDoorWorldPos(out = _boardDoorPos) {
  return getTaxiDoorWorldPosFor(state.lateral, state.z, state.heading, out);
}

function getHumanGroundY(x, z) {
  const airportY = getAirportPedestrianY(x, z, state.humanY ?? 0);
  if (airportY > 0) {
    state.humanY = airportY;
    return airportY;
  }
  state.humanY = 0;
  const bridgeY = getBridgeElevationY(z);
  const distFromCenter = Math.abs(x - roadCenterX(z));
  const onMainFootpath = bridgeY < 0.05 && distFromCenter >= 9.0 && distFromCenter <= 12.6;
  return bridgeY + (onMainFootpath ? 0.14 : 0);
}

function handleBoardOrExit() {
  if (state.mode === 'boarding' || state.mode === 'exiting') return;
  if (state.mode === 'human') {
    const nearest = getNearestBoardableTaxi();
    if (!nearest || nearest.dist > 4.8) {
      showToast('WALK TO TAXI PARKING', 'Follow the ramp on the right of the terminal & press Ctrl+B near any taxi');
      return;
    }
    if (!state.hasBoardedAirportTaxi) {
      if (nearest.index > 0) {
        const extra = extraAirportTaxis[nearest.index - 1];
        const bay0 = AIRPORT_TAXI_BAYS[0];
        extra.position.set(bay0.x, 0, bay0.z);
        extra.rotation.y = bay0.heading;
      }
      state.lateral = nearest.x;
      state.z = nearest.z;
      state.heading = nearest.heading;
      taxi.position.set(state.lateral, 0, state.z);
      taxi.rotation.y = state.heading;
      state.chosenTaxiLabel = nearest.label;
      state.hasBoardedAirportTaxi = true;
      state.pendingAirportAutoTour = true;
    }
    state.mode = 'boarding';
    state.boardTimer = 0;
    state.boardStartPos.copy(camera.position);
    state.boardStartYaw = state.humanYaw;
    state.boardStartPitch = state.humanPitch;
    state.frontLeftDoorOpen = true;
    setTaxiDoors(taxi, { frontLeftOpen: true });
    syncPlayerModeUI();
    showToast(`BOARDING ${state.chosenTaxiLabel.toUpperCase()}`, 'Opening door...');
  } else if (state.mode === 'taxi') {
    if (state.autoDrive) setAutoDrive(false);
    if (Math.abs(state.speed) > 6) {
      showToast('STOP TAXI FIRST', 'Brake to a stop before pressing Ctrl+B to exit');
      return;
    }
    state.speed = 0;
    state.mode = 'exiting';
    state.boardTimer = 0;
    state.boardStartPos.copy(localToWorld(0.40, 1.35, -0.20));
    state.boardStartYaw = state.heading;
    state.boardStartPitch = 0;
    state.frontLeftDoorOpen = true;
    setTaxiDoors(taxi, { frontLeftOpen: true });
    syncPlayerModeUI();
    showToast('EXITING TAXI', 'Stepping out onto the street...');
  }
}

function updateHuman(dt) {
  const keyFwd = (has('ArrowUp', 'w', 'W') ? 1 : 0) - (has('ArrowDown', 's', 'S') ? 1 : 0);
  const keyStrafe = (has('d', 'D') ? 1 : 0) - (has('a', 'A') ? 1 : 0);
  const fwdInput = THREE.MathUtils.clamp(keyFwd + state.joyY, -1, 1);
  const strafeInput = THREE.MathUtils.clamp(keyStrafe + state.joyX, -1, 1);
  const turnInput = (has('ArrowLeft') ? 1 : 0) - (has('ArrowRight') ? 1 : 0);
  if (turnInput !== 0) state.humanYaw += turnInput * 1.9 * dt;

  const joyMag = Math.hypot(state.joyX, state.joyY);
  const isRunning = (keys.has('Shift') && (keyFwd !== 0 || keyStrafe !== 0)) || joyMag > 0.78;
  const moveMag = Math.min(1, Math.hypot(fwdInput, strafeInput));
  const moveSpeed = isRunning ? 9.6 : 4.8 * Math.max(0.35, moveMag);

  state.humanMoving = moveMag > 0.08;
  state.humanRunning = state.humanMoving && isRunning;

  if (state.humanMoving) {
    const sinY = Math.sin(state.humanYaw);
    const cosY = Math.cos(state.humanYaw);
    let vx = -sinY * fwdInput + cosY * strafeInput;
    let vz = -cosY * fwdInput - sinY * strafeInput;
    const len = Math.hypot(vx, vz) || 1;
    vx /= len;
    vz /= len;
    state.humanX += vx * moveSpeed * dt;
    state.humanZ += vz * moveSpeed * dt;
    state.walkBobPhase += dt * (isRunning ? 14 : 9);
  } else {
    state.walkBobPhase = 0;
  }

  // Keep player outside parked taxi footprints
  const parkedBodies = state.hasBoardedAirportTaxi
    ? [{ x: state.lateral, z: state.z, heading: state.heading }]
    : AIRPORT_TAXI_BAYS;
  for (const car of parkedBodies) {
    const dx = state.humanX - car.x;
    const dz = state.humanZ - car.z;
    const sinH = Math.sin(car.heading);
    const cosH = Math.cos(car.heading);
    const lx = dx * cosH - dz * sinH;
    const lz = dx * sinH + dz * cosH;
    const halfCarW = 1.18;
    const halfCarL = 2.45;
    if (Math.abs(lx) < halfCarW && Math.abs(lz) < halfCarL) {
      const pushX = halfCarW - Math.abs(lx);
      const pushZ = halfCarL - Math.abs(lz);
      let clx = lx;
      let clz = lz;
      if (pushX < pushZ) clx = (lx >= 0 ? 1 : -1) * halfCarW;
      else clz = (lz >= 0 ? 1 : -1) * halfCarL;
      state.humanX = car.x + clx * cosH + clz * sinH;
      state.humanZ = car.z - clx * sinH + clz * cosH;
    }
  }

  // Keep within reasonable street corridor bounds if not on side roads
  syncPlayerModeUI();
}

function update(dt) {
  // Passive Income: +1 Mahen Coin every 40 seconds
  if (!state.introActive) {
    state.passiveCoinTimer += dt;
    if (state.passiveCoinTimer >= 40) {
      state.passiveCoinTimer -= 40;
      passengers.addCoins(1);
      showToast('+1 MAHEN COIN', `${COIN_BADGE}1 Mahen Coin passive income (every 40s)`);
    }
    // Taxi Meter: -1 Mahen Coin per minute while in taxi and speedometer > 0 km/h (forward or reverse)
    const meterSpeedKmh = Math.round(Math.abs(state.speed) * (60 / 96));
    if (state.mode === 'taxi' && meterSpeedKmh > 0) {
      state.taxiMeterTimer += dt;
      if (state.taxiMeterTimer >= 60) {
        state.taxiMeterTimer -= 60;
        if (passengers.spendCoins(1)) {
          syncVendorBalance();
          showToast('-1 MAHEN COIN', `${COIN_BADGE}1 Mahen Coin taxi fare (1 MC / min while moving)`);
        }
      }
    }
  }
  if (state.vendorCooldown > 0) {
    state.vendorCooldown = Math.max(0, state.vendorCooldown - dt);
    if (controls.vendorInteractBtn) {
      controls.vendorInteractBtn.disabled = state.vendorCooldown > 0;
      controls.vendorInteractBtn.textContent = state.vendorCooldown > 0
        ? `⏳ NEXT INTERACTION (${Math.ceil(state.vendorCooldown)}s)`
        : '🤝 HELP VENDOR (+30–50 MC)';
    }
  }

  const trafficHorn = () => traffic.honk();
  airport.update(dt, {
    playerX: state.humanX,
    playerY: state.humanY ?? 0,
    playerZ: state.humanZ,
    taxiX: state.lateral,
    taxiY: getVehicleElevationY(state.lateral, state.z),
    taxiZ: state.z,
    mode: state.mode,
    onHonk: trafficHorn,
  });

  if (state.mode === 'sunrise') {
    const SUNRISE_DURATION = 5.5;
    state.sunriseTimer += dt;
    const p = Math.min(1, state.sunriseTimer / SUNRISE_DURATION);
    road.setSunriseProgress(p, HOTEL_X + 22, HOTEL_Z - 6);
    if (p >= 0.58 && !state.sunriseDayApplied) {
      state.sunriseDayApplied = true;
      openWorld?.setNightMode(false);
      victoriaMemorial?.setNightMode(false);
      collegeStreet?.setNightMode(false);
      netajiMonument?.setNightMode(false);
      hotelLandmark?.setNightMode(false);
      mallLandmark?.setNightMode(false);
      pujoMelaLandmark?.setNightMode(false);
      edenGardens?.setNightMode(false);
      stPaulsCathedral?.setNightMode(false);
      howrahBridge?.setNightMode(false);
      airport?.setNightMode(false);
      traffic.setRainEnabled(false);
      syncDayNightButton('day');
    }
    if (p >= 1) {
      state.sunriseDone = true;
      state.dayCount = 1;
      state.mode = 'human';
      syncPlayerModeUI();
      showToast('DAY 1 · GOOD MORNING KOLKATA', 'Morning has arrived — Day 1 begins!');
    }
  } else if (state.mode === 'human' && !state.introActive) {
    updateHuman(dt);
    if (state.arrivedAtHotel && !state.sunriseDone) {
      const receptionDist = Math.hypot(state.humanX - (HOTEL_X + 7.5), state.humanZ - (HOTEL_Z - 2.5));
      if (receptionDist <= 3.6) {
        state.mode = 'sunrise';
        state.sunriseTimer = 0;
        state.sunriseDayApplied = false;
        hotelLandmark?.setCheckInVisible(false);
        syncPlayerModeUI();
        showToast('CHECKED IN AT RECEPTION · SUNRISE', 'Night 0 complete — watching the sun rise among the trees...');
      }
    }
  } else if (state.mode === 'boarding') {
    state.boardTimer += dt;
    if (state.boardTimer >= 0.85) {
      state.mode = 'taxi';
      state.frontLeftDoorOpen = false;
      setTaxiDoors(taxi, { frontLeftOpen: false });
      state.camera = 'passengerWindow';
      resetLookForMode('passengerWindow');
      if (controls.viewLabel) controls.viewLabel.textContent = 'PASSENGER · WINDOW';
      syncPlayerModeUI();
      ensureMusicPlaying();
      syncMusicButton();
      if (state.partnerBoarded) companion.reactToEvent('board');
      if (state.pendingAirportAutoTour) {
        state.pendingAirportAutoTour = false;
        state.musicTrackIndex = 0;
        taxiRadio.pause();
        ensureMusicPlaying();
        syncMusicButton();
        setAutoDrive(true, { fromStart: true });
        showToast(`${state.chosenTaxiLabel.toUpperCase()} · AUTO-TOUR ON`, 'Departing Airport → Victoria → College St → Howrah');
      } else {
        showToast('TAXI CONTROLS ACTIVE', 'Drive with WASD / Pedals · V Camera · G Auto Tour · Ctrl+B Exit');
      }
    }
  } else if (state.mode === 'exiting') {
    state.boardTimer += dt;
    if (state.boardTimer >= 0.75) {
      const outPos = getTaxiDoorWorldPos(_boardDoorPos);
      state.humanX = outPos.x - Math.cos(state.heading) * 0.7;
      state.humanZ = outPos.z + Math.sin(state.heading) * 0.7;
      state.humanYaw = state.heading;
      state.humanPitch = 0;
      state.mode = 'human';
      state.frontLeftDoorOpen = false;
      setTaxiDoors(taxi, { frontLeftOpen: false });
      taxiRadio.pause();
      syncMusicButton();
      syncPlayerModeUI();
      companion.reactToEvent('exit');
      showToast('ON FOOT', 'W/↑ Walk · Shift+W/↑ Run · Drag to look · Ctrl+B to board');
    }
  }

  let accelerating = false;
  let braking = false;
  let reverse = false;
  let steerInput = 0;
  if (state.mode === 'taxi') {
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
  } else {
    state.speed = 0;
    state.brakeTime = 0;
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

  // Hard physical collision between player's taxi and all street traffic vehicles
  if (state.mode === 'taxi') {
    const allTraffic = [
      ...(autoTraffic?.getPositions?.() || []),
      ...(jettaTraffic?.getPositions?.() || []),
      ...(taxiTraffic?.getPositions?.() || []),
      ...(busTraffic?.getPositions?.() || []),
    ];
    for (const v of allTraffic) {
      const dx = state.lateral - v.x;
      const dz = state.z - v.z;
      const minX = 1.95;
      const minZ = 2.35 + (v.halfLen ?? 2.25);
      if (Math.abs(dx) < minX && Math.abs(dz) < minZ) {
        const pushX = minX - Math.abs(dx);
        const pushZ = minZ - Math.abs(dz);
        if (pushX < pushZ) {
          state.lateral += (dx >= 0 ? 1 : -1) * pushX;
        } else {
          state.z += (dz >= 0 ? 1 : -1) * pushZ;
        }
        state.speed = 0;
        const nowSec = performance.now() * 0.001;
        if (!state.lastTrafficBumpHorn || nowSec - state.lastTrafficBumpHorn > 1.4) {
          state.lastTrafficBumpHorn = nowSec;
          traffic.honk();
        }
      }
    }
  }

  state.distance += Math.abs(moveStep);

  const motionScale = Math.min(1, Math.abs(state.speed) / 25);
  const bridgeY = getVehicleElevationY(state.lateral, state.z);
  const bridgePitch = Math.atan((getVehicleElevationY(state.lateral, state.z - 1) - getVehicleElevationY(state.lateral, state.z + 1)) * 0.5);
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
  const focusX = state.mode === 'taxi' ? state.lateral : state.humanX;
  const focusZ = state.mode === 'taxi' ? state.z : state.humanZ;
  const focusHeading = state.mode === 'taxi' ? state.heading : state.humanYaw;
  openWorld?.update(focusX, focusZ, dt);
  const trafficFocusSpeed = state.mode === 'taxi' ? state.speed : 0;
  const autoPos = autoTraffic?.getPositions?.() || [];
  const jettaPos = jettaTraffic?.getPositions?.() || [];
  const taxiPosList = taxiTraffic?.getPositions?.() || [];
  const busPos = busTraffic?.getPositions?.() || [];
  autoTraffic?.update(focusX, focusZ, trafficFocusSpeed, dt, trafficHorn, [...jettaPos, ...taxiPosList, ...busPos]);
  jettaTraffic?.update(focusX, focusZ, trafficFocusSpeed, dt, isNight, trafficHorn, [...autoPos, ...taxiPosList, ...busPos]);
  taxiTraffic?.update(focusX, focusZ, trafficFocusSpeed, dt, isNight, trafficHorn, [...autoPos, ...jettaPos, ...busPos]);
  busTraffic?.update(focusX, focusZ, trafficFocusSpeed, dt, isNight, trafficHorn, [...autoPos, ...jettaPos, ...taxiPosList]);
  pedestrians?.update(focusZ, dt);
  collegeStreet?.update?.(dt, performance.now() * 0.001);
  howrahBridge?.update?.(dt, performance.now() * 0.001);
  hotelLandmark?.update?.(dt, focusX, focusZ);
  pujoMelaLandmark?.update?.(dt, performance.now() * 0.001);
  passengers.update(state.lateral, state.z, state.speed, dt);
  companion.update({
    dt,
    time: performance.now() * 0.001,
    mode: state.partnerBoarded ? state.mode : 'human',
    humanX: state.humanX,
    humanZ: state.humanZ,
    humanYaw: state.humanYaw,
    getGroundY: getHumanGroundY,
    taxiPos: taxi.position,
    taxiHeading: state.heading,
    taxiVisible: taxi.userData.body.visible,
    musicPlaying: state.musicEnabled && state.mode === 'taxi' && !taxiRadio.paused,
    isNight,
    waitingAtPresidency: !state.partnerBoarded,
    boardingTaxi: state.autoPhase === 'presidencyPickup',
  });
  dancingDadu.update(dt, performance.now() * 0.001, focusX, focusZ, isNight, () => {
    const greeting = 'Nomoskar, Kemon achhen dada';
    showCompanionBubble({
      speaker: 'Dadu 👋',
      text: greeting,
    });
    playerAvatar.waveBack();
    setTimeout(() => {
      showCompanionBubble({
        speaker: 'You 👋',
        text: 'Nomoskar Dadu! Bhalo achhi, apni kemon achhen?',
      });
    }, 1500);
    try {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(greeting);
        utter.lang = 'en-IN';
        utter.rate = 0.92;
        utter.pitch = 0.85;
        window.speechSynthesis.speak(utter);
      }
    } catch {
      // Ignore speech synthesis errors
    }
  });
  const inTaxi = state.mode === 'taxi';
  const driverSeat = inTaxi ? localToWorld(0.44, -0.18, -0.26) : null;
  playerAvatar.update({
    dt,
    time: performance.now() * 0.001,
    visible: true,
    seated: inTaxi,
    x: inTaxi ? driverSeat.x : state.humanX,
    y: inTaxi ? driverSeat.y : getHumanGroundY(state.humanX, state.humanZ),
    z: inTaxi ? driverSeat.z : state.humanZ,
    yaw: inTaxi ? state.heading + Math.PI : state.humanYaw,
    moving: state.humanMoving && state.mode === 'human',
    running: state.humanRunning && state.mode === 'human',
    firstPerson: inTaxi ? state.camera === 'driver' : !state.humanThirdPerson,
    steer: state.steer,
    taxiPos: taxi.position,
    taxiHeading: state.heading,
  });
  hud.update(passengers.getSnapshot(focusX, focusZ), focusX, focusZ, focusHeading);
  traffic.update(focusX, focusZ, state.speed, dt, camera.position);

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

function setFirstPersonLook(originWorld, yaw, pitch, dist = 16) {
  const cosP = Math.cos(pitch);
  localDirection.set(-Math.sin(yaw) * cosP, Math.sin(pitch), -Math.cos(yaw) * cosP);
  chaseTarget.copy(originWorld).addScaledVector(localDirection, dist);
  camera.lookAt(chaseTarget);
}

function setCamera(dt) {
  const alpha = 1 - Math.exp(-CONFIG.cameraSmooth * dt);
  if (state.mode === 'sunrise') {
    const p = Math.min(1, state.sunriseTimer / 5.5);
    const camPos = _humanTmp.set(HOTEL_X + 22, 2.6 + p * 0.6, HOTEL_Z - 6);
    camera.position.lerp(camPos, Math.min(1, dt * 3 + 0.08));
    chaseTarget.set(HOTEL_X + 95, 4 + p * 18, HOTEL_Z - 6);
    camera.lookAt(chaseTarget);
    road.update(camera.position, camera.position);
    return;
  }
  if (state.mode === 'human') {
    taxi.userData.body.visible = true;
    cabinInterior.group.visible = false;
    if (camera.fov !== 74) {
      camera.fov = 74;
      camera.updateProjectionMatrix();
    }
    const groundY = getHumanGroundY(state.humanX, state.humanZ);
    const bob = state.walkBobPhase > 0 ? Math.sin(state.walkBobPhase) * 0.042 : 0;
    if (state.humanThirdPerson) {
      const camX = state.humanX + Math.sin(state.humanYaw) * 3.1;
      const camZ = state.humanZ + Math.cos(state.humanYaw) * 3.1;
      camera.position.lerp(_humanTmp.set(camX, groundY + 2.1, camZ), alpha);
      chaseTarget.set(
        state.humanX - Math.sin(state.humanYaw) * 2.5,
        groundY + 1.35 + state.humanPitch * 2.0,
        state.humanZ - Math.cos(state.humanYaw) * 2.5
      );
      camera.lookAt(chaseTarget);
    } else {
      camera.position.set(state.humanX, groundY + 1.68 + bob, state.humanZ);
      setFirstPersonLook(camera.position, state.humanYaw, state.humanPitch, 18);
    }
    road.update(camera.position, camera.position);
    return;
  }

  if (state.mode === 'boarding' || state.mode === 'exiting') {
    taxi.userData.body.visible = true;
    cabinInterior.group.visible = false;
    if (camera.fov !== 75) {
      camera.fov = 75;
      camera.updateProjectionMatrix();
    }
    const dur = state.mode === 'boarding' ? 0.85 : 0.75;
    const t = Math.min(1, state.boardTimer / dur);
    const smooth = t * t * (3 - 2 * t);
    const seatPos = _boardSeatPos.copy(localToWorld(0.42, 1.26, 0.62));
    const doorOut = getTaxiDoorWorldPos(_boardDoorPos);
    const outEye = _humanTmp.set(
      doorOut.x - Math.cos(state.heading) * 0.7,
      getHumanGroundY(doorOut.x, doorOut.z) + 1.68,
      doorOut.z + Math.sin(state.heading) * 0.7
    );
    const fromPos = state.mode === 'boarding' ? state.boardStartPos : seatPos;
    const toPos = state.mode === 'boarding' ? seatPos : outEye;
    camera.position.lerpVectors(fromPos, toPos, smooth);
    const targetYaw = state.heading;
    const yaw = state.mode === 'boarding'
      ? state.boardStartYaw + normalizeAngle(targetYaw - state.boardStartYaw) * smooth
      : targetYaw;
    const pitch = state.mode === 'boarding' ? state.boardStartPitch * (1 - smooth) : 0;
    setFirstPersonLook(camera.position, yaw, pitch, 18);
    road.update(taxi.position, camera.position);
    return;
  }

  const isExterior = state.camera === 'chase' || state.camera === 'orbit';
  taxi.userData.body.visible = isExterior;
  cabinInterior.group.visible = !isExterior;
  cabinInterior.setDriverVisible(false);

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
  if (state.introActive) {
    state.introElapsed += rawDt;
    if (!state.introCompiled && state.introElapsed >= 1.5) {
      state.introCompiled = true;
      try {
        renderer.compile(scene, camera);
      } catch {}
      if (controls.introStatusText) {
        controls.introStatusText.textContent = 'Kolkata Airport & Taxis ready — enjoy the flight!';
      }
    }
  } else {
    if (rawDt > 1 / 40) slowFrameSeconds += Math.min(rawDt, 0.1);
    else slowFrameSeconds = 0;
    if (slowFrameSeconds >= 3 && qualityIndex > 0) {
      qualityIndex--;
      applyQuality();
      slowFrameSeconds = 0;
      showToast('RENDER QUALITY REDUCED', `Performance preset: ${qualityLevels[qualityIndex]}`);
    }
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
    state.lookYaw = -0.16;
  } else {
    state.lookYaw = 0;
  }
}

function toggleCamera() {
  if (state.mode === 'human') {
    state.humanThirdPerson = !state.humanThirdPerson;
    syncPlayerModeUI();
    showToast(
      'CAMERA VIEW',
      state.humanThirdPerson ? 'Third-person suit view · Press V for eye view' : 'First-person eye view · Press V for 3rd person'
    );
    return;
  }
  const idx = CAMERA_MODES.findIndex((m) => m.id === state.camera);
  const next = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
  state.camera = next.id;
  resetLookForMode(next.id);
  if (controls.viewLabel) controls.viewLabel.textContent = next.label;
  showToast('CAMERA VIEW', next.desc);
}

canvas?.addEventListener('pointerdown', (event) => {
  if (state.mode === 'taxi' && state.camera === 'chase') return;
  if (event.target.closest('.touch-controls, .touch-joystick, button, .board-prompt')) return;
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

  if (state.mode === 'human') {
    const sensitivity = 0.0045;
    state.humanYaw -= dx * sensitivity;
    state.humanPitch = THREE.MathUtils.clamp(state.humanPitch - dy * sensitivity, -0.95, 1.05);
    return;
  }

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

const VENDOR_MENU = [
  {
    category: 'Street Food',
    items: [
      { name: 'Samosa', price: 20 },
      { name: 'Jalebi', price: 20 },
      { name: 'Roasted Peanuts', price: 15 },
      { name: 'Phuchka', price: 20 },
      { name: 'Cotton Candy', price: 10 },
    ],
  },
  {
    category: 'Snacks & Fast Food',
    items: [
      { name: 'Veg Momo', price: 40 },
      { name: 'Chicken Momo', price: 60 },
      { name: 'Fish Fry (per piece)', price: 30 },
    ],
  },
  {
    category: 'Sweets & Beverages',
    items: [
      { name: 'Rasgolla (2 pieces)', price: 20 },
      { name: 'Mishti Doi', price: 20 },
      { name: 'Special Sweets (Pantua / Nolen Gurer)', price: 40 },
      { name: 'Coffee (per cup)', price: 10 },
    ],
  },
  {
    category: 'Main Meals',
    items: [
      { name: 'Chicken Biryani', price: 120 },
      { name: 'Mutton Biryani', price: 200 },
      { name: 'Dab Chingri', price: 200 },
      { name: 'Bengali Thali', price: 175, label: '150 - 200 MC' },
    ],
  },
  {
    category: 'Transport',
    items: [
      { name: 'Auto Rickshaw Fare', price: 10 },
      { name: 'Taxi Fare', price: 75, label: '50 - 100 MC' },
      { name: 'Boat Ride', price: 40 },
    ],
  },
];

function syncVendorBalance() {
  if (!controls.vendorBalance) return;
  const snap = passengers.getSnapshot(state.lateral, state.z);
  controls.vendorBalance.textContent = `${snap.wallet} MC`;
}

function renderVendorMenu() {
  if (!controls.vendorMenuGrid) return;
  controls.vendorMenuGrid.innerHTML = '';
  for (const group of VENDOR_MENU) {
    const card = document.createElement('section');
    card.className = 'vendor-cat';
    const h4 = document.createElement('h4');
    h4.textContent = group.category;
    card.appendChild(h4);
    for (const item of group.items) {
      const row = document.createElement('div');
      row.className = 'vendor-item';
      const nameSpan = document.createElement('span');
      nameSpan.textContent = item.name;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vendor-buy-btn';
      btn.textContent = item.label || `${item.price} MC`;
      btn.addEventListener('click', () => {
        if (!passengers.spendCoins(item.price)) {
          showToast('NEED MORE MAHEN COINS', `${item.name} costs ${item.price} Mahen Coins`);
          return;
        }
        syncVendorBalance();
        showToast('ORDER ENJOYED', `${COIN_BADGE}-${item.price} MC · Bought ${item.name}`);
        showCompanionBubble({
          speaker: 'Partner ❤️',
          text: `Mmm, ${item.name}! Sharing Kolkata treats with you is the best!`,
        });
      });
      row.append(nameSpan, btn);
      card.appendChild(row);
    }
    controls.vendorMenuGrid.appendChild(card);
  }
}

function toggleVendorModal(forceOpen = null) {
  if (!controls.vendorModal) return;
  const shouldOpen = forceOpen === null ? controls.vendorModal.hidden : Boolean(forceOpen);
  controls.vendorModal.hidden = !shouldOpen;
  if (shouldOpen) {
    renderVendorMenu();
    syncVendorBalance();
  }
}

controls.vendorButton?.addEventListener('click', () => {
  toggleVendorModal();
  controls.vendorButton.blur();
});
controls.closeVendorModal?.addEventListener('click', () => toggleVendorModal(false));
controls.vendorModal?.addEventListener('click', (event) => {
  if (event.target === controls.vendorModal) toggleVendorModal(false);
});
controls.vendorInteractBtn?.addEventListener('click', () => {
  if (state.vendorCooldown > 0) return;
  const reward = 30 + Math.floor(Math.random() * 21); // 30 to 50 Mahen Coins
  passengers.addCoins(reward);
  state.vendorCooldown = 15;
  syncVendorBalance();
  showToast('VENDOR BONUS', `${COIN_BADGE}+${reward} Mahen Coins for helping the vendor!`);
  showCompanionBubble({
    speaker: 'Street Vendor 🙏',
    text: `Thank you so much! Here is ${reward} Mahen Coins for your help!`,
  });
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
  hotelLandmark?.setNightMode(nextMode === 'night');
  mallLandmark?.setNightMode(nextMode === 'night');
  pujoMelaLandmark?.setNightMode(nextMode === 'night');
  edenGardens?.setNightMode(nextMode === 'night');
  stPaulsCathedral?.setNightMode(nextMode === 'night');
  howrahBridge?.setNightMode(nextMode === 'night');
  airport?.setNightMode(nextMode === 'night');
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
  { title: 'ধিনাক ড্রিপ', src: `./music/${encodeURIComponent('ধিনাক ড্রিপ.wav')}` },
  { title: 'Maa Elen Ghore', src: './music/Maa%20Elen%20Ghore%20.wav' },
  { title: 'Echoes of Solitude', src: './music/Echoes%20of%20Solitude%20.wav' },
];
const taxiRadio = new Audio();
taxiRadio.preload = 'none';
taxiRadio.volume = 0.55;
const trackBlobCache = new Map();
const trackFetchInFlight = new Map();
state.musicEnabled = true;
state.musicTrackIndex = 0;

function syncMusicButton() {
  if (!controls.music) return;
  const active = state.musicEnabled && state.mode === 'taxi';
  controls.music.dataset.playing = active ? 'true' : 'false';
  const track = MUSIC_TRACKS[state.musicTrackIndex];
  controls.music.title = active
    ? `Stop taxi music: ${track.title} (Ctrl+I)`
    : state.mode === 'taxi'
      ? 'Start taxi music (Ctrl+I)'
      : 'Taxi music starts when you board the taxi (Ctrl+B)';
  controls.music.setAttribute('aria-label', active ? 'Stop taxi music' : 'Start taxi music');
}

async function resolveCachedTrackUrl(src) {
  if (trackBlobCache.has(src)) return trackBlobCache.get(src);
  if (!trackFetchInFlight.has(src)) {
    const p = fetch(src)
      .then((res) => (res.ok ? res.blob() : Promise.reject(new Error('Audio fetch failed'))))
      .then((blob) => {
        const blobUrl = URL.createObjectURL(blob);
        trackBlobCache.set(src, blobUrl);
        trackFetchInFlight.delete(src);
        return blobUrl;
      })
      .catch(() => {
        trackFetchInFlight.delete(src);
        return src;
      });
    trackFetchInFlight.set(src, p);
  }
  return trackFetchInFlight.get(src);
}

async function playCurrentTrack() {
  if (!state.musicEnabled || state.mode !== 'taxi') return;
  const targetSrc = MUSIC_TRACKS[state.musicTrackIndex].src;
  const cachedUrl = await resolveCachedTrackUrl(targetSrc);
  if (!state.musicEnabled || state.mode !== 'taxi') return;
  if (taxiRadio.src !== cachedUrl) {
    taxiRadio.src = cachedUrl;
  }
  const playPromise = taxiRadio.play();
  if (playPromise && typeof playPromise.then === 'function') {
    playPromise
      .then(() => {
        if (!state.musicEnabled || state.mode !== 'taxi') taxiRadio.pause();
      })
      .catch(() => {
        // Browser autoplay policy may defer audio until first user interaction; unlocked below.
      });
  }
}

function ensureMusicPlaying() {
  if (state.mode === 'taxi' && state.musicEnabled && taxiRadio.paused) playCurrentTrack();
}

function toggleMusic() {
  if (state.mode !== 'taxi') {
    showToast('TAXI RADIO', 'Board the taxi first (Ctrl+B) to play taxi music');
    return;
  }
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
  syncMusicButton();
  if (state.musicEnabled && state.mode === 'taxi') playCurrentTrack();
});

syncMusicButton();
window.addEventListener('pointerdown', (event) => {
  if (state.partnerBoarded) companion.greetPlayer();
  if (event.target.closest('#musicButton')) return;
  ensureMusicPlaying();
}, { passive: true });
controls.music?.addEventListener('click', (event) => {
  event.stopPropagation();
  toggleMusic();
  controls.music.blur();
});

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
document.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && !event.altKey && (event.code === 'KeyI' || event.key.toLowerCase() === 'i')) {
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) toggleMusic();
    return;
  }
  if ((event.ctrlKey || event.metaKey) && !event.altKey && (event.code === 'KeyB' || event.key.toLowerCase() === 'b')) {
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) handleBoardOrExit();
    return;
  }
}, { capture: true });
window.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && !event.altKey && (event.code === 'KeyI' || event.key.toLowerCase() === 'i')) {
    event.preventDefault();
    return;
  }
  if ((event.ctrlKey || event.metaKey) && !event.altKey && (event.code === 'KeyB' || event.key.toLowerCase() === 'b')) {
    event.preventDefault();
    return;
  }
  ensureMusicPlaying();
  if (state.partnerBoarded) companion.greetPlayer();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
  if (state.introActive && (event.key === ' ' || event.key === 'Enter' || event.key === 'Escape') && !event.repeat) {
    finishIntro();
    return;
  }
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
  if (event.key.toLowerCase() === 'v' && !event.repeat && (state.mode === 'taxi' || state.mode === 'human')) toggleCamera();
  if (event.key.toLowerCase() === 'm' && !event.repeat) toggleBigMap();
  if (event.key.toLowerCase() === 'u' && !event.repeat) toggleVendorModal();
  if (event.key === 'Escape') {
    if (controls.bigMapModal && !controls.bigMapModal.hidden) toggleBigMap(false);
    if (controls.vendorModal && !controls.vendorModal.hidden) toggleVendorModal(false);
  }
  if (event.key.toLowerCase() === 'p' && !event.repeat) controls.pause?.click();
  if (event.key.toLowerCase() === 'g' && !event.repeat && state.mode === 'taxi') setAutoDrive(!state.autoDrive);
  if (event.key.toLowerCase() === 'h' && !event.repeat) {
    traffic.honk();
    companion.reactToEvent('honk');
  }
  if (event.key.toLowerCase() === 'j' && !event.repeat) {
    if (state.partnerBoarded) companion.tellJoke();
    else showToast('PICK UP PARTNER FIRST', 'Your partner is waiting at Presidency University on College Street');
  }
  if (event.key.toLowerCase() === 'k' && !event.repeat) {
    if (state.partnerBoarded) companion.sweetTalk();
    else showToast('PICK UP PARTNER FIRST', 'Your partner is waiting at Presidency University on College Street');
  }
  if (event.key.toLowerCase() === 'f' && !event.repeat) {
    if (state.partnerBoarded) companion.highFive();
    else showToast('PICK UP PARTNER FIRST', 'Your partner is waiting at Presidency University on College Street');
  }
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
  state.joyPointer = null;
  state.joyX = 0;
  state.joyY = 0;
  controls.joystick?.classList.remove('active');
  if (controls.joystickKnob) controls.joystickKnob.style.transform = 'translate(0px, 0px)';
  document.querySelectorAll('.pedal.active').forEach((pedal) => pedal.classList.remove('active'));
});

function updateJoystickFromPointer(event) {
  if (!controls.joystick) return;
  const bounds = controls.joystick.getBoundingClientRect();
  const maxR = bounds.width * 0.36;
  const dx = event.clientX - (bounds.left + bounds.width / 2);
  const dy = event.clientY - (bounds.top + bounds.height / 2);
  const dist = Math.hypot(dx, dy);
  const clamped = dist > maxR ? maxR / dist : 1;
  const cx = dx * clamped;
  const cy = dy * clamped;
  state.joyX = cx / maxR;
  state.joyY = -cy / maxR;
  if (controls.joystickKnob) {
    controls.joystickKnob.style.transform = `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px)`;
  }
}

controls.joystick?.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  event.stopPropagation();
  state.joyPointer = event.pointerId;
  controls.joystick.classList.add('active');
  controls.joystick.setPointerCapture?.(event.pointerId);
  updateJoystickFromPointer(event);
});
controls.joystick?.addEventListener('pointermove', (event) => {
  if (state.joyPointer !== event.pointerId) return;
  updateJoystickFromPointer(event);
});
function releaseJoystick(event) {
  if (state.joyPointer !== event.pointerId) return;
  state.joyPointer = null;
  state.joyX = 0;
  state.joyY = 0;
  controls.joystick?.classList.remove('active');
  if (controls.joystickKnob) controls.joystickKnob.style.transform = 'translate(0px, 0px)';
}
controls.joystick?.addEventListener('pointerup', releaseJoystick);
controls.joystick?.addEventListener('pointercancel', releaseJoystick);
controls.joystick?.addEventListener('lostpointercapture', releaseJoystick);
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
controls.boardPrompt?.addEventListener('click', handleBoardOrExit);
controls.doorActionBtn?.addEventListener('click', () => {
  handleBoardOrExit();
  controls.doorActionBtn.blur();
});
controls.jokeButton?.addEventListener('click', () => {
  if (state.partnerBoarded) companion.tellJoke();
  else showToast('PICK UP PARTNER FIRST', 'Your partner is waiting at Presidency University on College Street');
  controls.jokeButton.blur();
});
controls.sweetButton?.addEventListener('click', () => {
  if (state.partnerBoarded) companion.sweetTalk();
  else showToast('PICK UP PARTNER FIRST', 'Your partner is waiting at Presidency University on College Street');
  controls.sweetButton.blur();
});
controls.highFiveButton?.addEventListener('click', () => {
  if (state.partnerBoarded) companion.highFive();
  else showToast('PICK UP PARTNER FIRST', 'Your partner is waiting at Presidency University on College Street');
  controls.highFiveButton.blur();
});
syncPlayerModeUI();
if (!state.introActive) {
  showToast('NIGHT 0 · KOLKATA AIRPORT (CCU)', 'Head right down the ramp to Taxi Parking & board any of the 7 taxis (Ctrl+B)');
}
requestAnimationFrame(frame);
