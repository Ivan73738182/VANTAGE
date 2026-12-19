/**
 * Input layer. Touch (floating joystick, look pad, action buttons) is the
 * primary target; keyboard and mouse are wired too so the build can be tested
 * on a PC. Everything writes into one InputState that the game reads per step.
 */
import { el } from '../ui/dom';

export interface InputState {
  /** Movement: x = strafe right, y = forward, both in -1..1. */
  moveX: number;
  moveY: number;
  /** 0..1 strength of the current movement input. */
  moveMag: number;
  /** Accumulated look delta in CSS pixels since the last game step. */
  lookDX: number;
  lookDY: number;
  fire: boolean;
  sprint: boolean;
  jumpPressed: boolean;
  crouchToggle: boolean;
}

export interface InputOptions {
  onPauseToggle: () => void;
  onFireTap?: () => void;
}

const JOY_RADIUS = 60;
const DEADZONE = 0.08;

export function createInput(opts: InputOptions): InputState {
  const state: InputState = {
    moveX: 0,
    moveY: 0,
    moveMag: 0,
    lookDX: 0,
    lookDY: 0,
    fire: false,
    sprint: false,
    jumpPressed: false,
    crouchToggle: false,
  };

  // ---- Movement sources: joystick (touch) and WASD (keyboard) ----
  let joyX = 0;
  let joyY = 0;
  let joyMag = 0;
  const keys = new Set<string>();

  const refreshMove = () => {
    const kx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const ky = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const x = clamp(joyX + kx, -1, 1);
    const y = clamp(joyY + ky, -1, 1);
    state.moveX = x;
    state.moveY = y;
    state.moveMag = Math.min(1, Math.max(joyMag, Math.hypot(kx, ky)));
  };

  // ---- Joystick (left zone, floating base) ----
  const zoneLeft = el('zone-left');
  const joyBase = el('joy-base');
  const joyKnob = el('joy-knob');
  let joyPointer = -1;
  let joyCX = 0;
  let joyCY = 0;

  zoneLeft.addEventListener('pointerdown', (e) => {
    if (joyPointer !== -1) return;
    joyPointer = e.pointerId;
    zoneLeft.setPointerCapture(e.pointerId);
    joyCX = e.clientX;
    joyCY = e.clientY;
    joyBase.style.left = `${joyCX}px`;
    joyBase.style.top = `${joyCY}px`;
    joyBase.classList.remove('hidden');
    joyKnob.style.transform = 'translate(0px, 0px)';
    joyX = 0;
    joyY = 0;
    joyMag = 0;
    refreshMove();
  });
  const onJoyMove = (e: PointerEvent) => {
    if (e.pointerId !== joyPointer) return;
    const dx = e.clientX - joyCX;
    const dy = e.clientY - joyCY;
    const dist = Math.hypot(dx, dy);
    const k = dist > JOY_RADIUS ? JOY_RADIUS / dist : 1;
    const kx = dx * k;
    const ky = dy * k;
    joyKnob.style.transform = `translate(${kx}px, ${ky}px)`;
    const mag = Math.min(1, dist / JOY_RADIUS);
    if (mag < DEADZONE) {
      joyX = 0;
      joyY = 0;
      joyMag = 0;
    } else {
      // Screen Y grows downward; forward is up on the stick.
      joyX = (kx / JOY_RADIUS);
      joyY = -(ky / JOY_RADIUS);
      joyMag = mag;
    }
    refreshMove();
  };
  const onJoyEnd = (e: PointerEvent) => {
    if (e.pointerId !== joyPointer) return;
    joyPointer = -1;
    joyBase.classList.add('hidden');
    joyX = 0;
    joyY = 0;
    joyMag = 0;
    refreshMove();
  };
  zoneLeft.addEventListener('pointermove', onJoyMove);
  zoneLeft.addEventListener('pointerup', onJoyEnd);
  zoneLeft.addEventListener('pointercancel', onJoyEnd);

  // ---- Look pad (right zone) ----
  const zoneRight = el('zone-right');
  let lookPointer = -1;
  let lastX = 0;
  let lastY = 0;
  zoneRight.addEventListener('pointerdown', (e) => {
    if (lookPointer !== -1) return;
    lookPointer = e.pointerId;
    zoneRight.setPointerCapture(e.pointerId);
    lastX = e.clientX;
    lastY = e.clientY;
  });
  zoneRight.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lookPointer) return;
    state.lookDX += e.clientX - lastX;
    state.lookDY += e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
  });
  const endLook = (e: PointerEvent) => {
    if (e.pointerId === lookPointer) lookPointer = -1;
  };
  zoneRight.addEventListener('pointerup', endLook);
  zoneRight.addEventListener('pointercancel', endLook);

  // ---- Action buttons ----
  const holdButtons = document.querySelectorAll<HTMLElement>('[data-hold]');
  holdButtons.forEach((btn) => {
    const field = btn.dataset.hold as 'fire' | 'sprint';
    const press = (e: PointerEvent) => {
      e.preventDefault();
      btn.setPointerCapture(e.pointerId);
      state[field] = true;
      btn.classList.add('active');
      if (field === 'fire') opts.onFireTap?.();
    };
    const release = () => {
      state[field] = false;
      btn.classList.remove('active');
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
  });

  el('btn-jump').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    state.jumpPressed = true;
  });

  el('btn-crouch').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    state.crouchToggle = true;
  });

  el('btn-pause').addEventListener('click', () => opts.onPauseToggle());

  // ---- Keyboard (PC testing) ----
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    keys.add(e.code);
    refreshMove();
    switch (e.code) {
      case 'Space':
        state.jumpPressed = true;
        e.preventDefault();
        break;
      case 'KeyC':
        state.crouchToggle = true;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        state.sprint = true;
        break;
      case 'KeyF':
        state.fire = true;
        opts.onFireTap?.();
        break;
      case 'Escape':
        opts.onPauseToggle();
        break;
    }
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    refreshMove();
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') state.sprint = false;
    if (e.code === 'KeyF') state.fire = false;
  });
  // Clear held keys when the window loses focus (e.g. switching apps on Android)
  window.addEventListener('blur', () => {
    keys.clear();
    state.fire = false;
    state.sprint = false;
    refreshMove();
  });

  return state;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
