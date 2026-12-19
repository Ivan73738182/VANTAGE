import './style.css';
import * as THREE from 'three';
import { CONFIG } from './game/config';
import { loadModel, prepareModel } from './assets/loader';
import { buildMap } from './world/map';
import { PlayerController } from './player/controller';
import { ViewModel } from './weapons/viewmodel';
import { Soldier } from './characters/soldier';
import { TEAMS, Team } from './team/teams';
import { createInput, type InputState } from './input/input';
import { Hud } from './ui/hud';
import { el } from './ui/dom';

type Phase = 'start' | 'playing' | 'paused';

async function main(): Promise<void> {
  // ---------- Renderer / scene ----------
  const canvas = el<HTMLCanvasElement>('game');
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, CONFIG.maxPixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = false; // shadows are off for mobile performance

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xa9bccb);
  scene.fog = new THREE.Fog(0xa9bccb, 70, 260);

  const camera = new THREE.PerspectiveCamera(
    CONFIG.fov,
    window.innerWidth / window.innerHeight,
    CONFIG.nearPlane,
    CONFIG.farPlane,
  );
  scene.add(camera);

  // Natural daylight: sky/ground hemisphere + one warm sun, no shadows.
  scene.add(new THREE.HemisphereLight(0xdfeaff, 0x5a5a45, 1.6));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.0);
  sun.position.set(40, 60, 20);
  scene.add(sun);

  // ---------- World ----------
  const map = buildMap(scene);
  const player = new PlayerController(camera, map);

  // ---------- Assets ----------
  const [handsSrc, rifleSrc, allySrc, enemySrc] = await Promise.all([
    loadModel('assets/models/hands_player.glb'),
    loadModel('assets/models/rifle_ak.glb'),
    loadModel(TEAMS[Team.WHITE].modelUrl),
    loadModel(TEAMS[Team.YELLOW].modelUrl),
  ]);

  // Hands: sleeves run along X, so the axis is 'x'. Rifle: barrel along Z.
  const viewModel = new ViewModel(
    camera,
    prepareModel(handsSrc, 'x', CONFIG.viewModel.hands.length),
    prepareModel(rifleSrc, 'z', CONFIG.weapon.rifleLength),
  );

  // Test range: our team (WHITE) near the start, opposing team (YELLOW) down range.
  const soldiers: Soldier[] = [
    new Soldier(allySrc, Team.WHITE, -2.5, -2, 0),
    new Soldier(allySrc, Team.WHITE, -4.0, -3.5, 0.3),
    new Soldier(enemySrc, Team.YELLOW, 1.5, -18, 0),
    new Soldier(enemySrc, Team.YELLOW, -3.0, -22, -0.2),
  ];
  for (const s of soldiers) scene.add(s.root);

  const hud = new Hud();
  hud.setScore(0, 0);

  // ---------- Game state ----------
  let phase: Phase = 'start';
  let ammo = CONFIG.weapon.magSize;
  let reserve = CONFIG.weapon.reserve;
  let fireCooldown = 0;

  const overlayStart = el('overlay-start');
  const overlayPause = el('overlay-pause');

  const showPause = (show: boolean) => {
    overlayPause.classList.toggle('hidden', !show);
  };

  const pause = () => {
    if (phase !== 'playing') return;
    phase = 'paused';
    input.fire = false;
    input.sprint = false;
    input.lookDX = 0;
    input.lookDY = 0;
    showPause(true);
  };

  const resume = () => {
    if (phase !== 'paused') return;
    phase = 'playing';
    last = performance.now();
    acc = 0;
    showPause(false);
  };

  const togglePause = () => (phase === 'playing' ? pause() : resume());

  const restart = () => {
    ammo = CONFIG.weapon.magSize;
    reserve = CONFIG.weapon.reserve;
    fireCooldown = 0;
    player.reset();
    resume();
  };

  const input: InputState = createInput({ onPauseToggle: togglePause });

  el('btn-start').addEventListener('click', () => {
    void requestLandscape();
    overlayStart.classList.add('hidden');
    phase = 'playing';
    last = performance.now();
  });
  el('btn-resume').addEventListener('click', resume);
  el('btn-restart').addEventListener('click', restart);

  // Pause automatically when the app goes to the background (Android).
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });

  // ---------- Resize ----------
  const onResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);

  // ---------- Fixed-step loop ----------
  let last = performance.now();
  let acc = 0;

  const step = (dt: number) => {
    player.update(dt, input);

    if (fireCooldown > 0) fireCooldown -= dt;
    if (input.fire && fireCooldown <= 0 && ammo > 0) {
      ammo -= 1;
      fireCooldown = CONFIG.weapon.fireInterval;
      viewModel.fireVisual();
    }

    viewModel.update(dt, player.speed01, player.moving);
    for (const s of soldiers) s.update(dt, 0);
    hud.setAmmo(ammo, reserve);
  };

  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (phase === 'playing') {
      acc += dt;
      while (acc >= CONFIG.fixedStep) {
        step(CONFIG.fixedStep);
        acc -= CONFIG.fixedStep;
      }
    }
    renderer.render(scene, camera);
  };
  requestAnimationFrame(frame);
}

/** Asks for fullscreen and landscape. Both are optional; failures are ignored. */
async function requestLandscape(): Promise<void> {
  try {
    await document.documentElement.requestFullscreen?.();
  } catch {
    /* not allowed in this context */
  }
  try {
    const orientation = screen.orientation as unknown as { lock?: (o: string) => Promise<void> };
    await orientation.lock?.('landscape');
  } catch {
    /* not supported (desktop or some WebViews) */
  }
}

main().catch((err: unknown) => {
  const box = el('error');
  box.textContent = `Ошибка запуска VANTAGE:\n${err instanceof Error ? err.message : String(err)}`;
  box.classList.remove('hidden');
  console.error(err);
});
