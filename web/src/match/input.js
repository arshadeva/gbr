// Kontrol sentuh (analog tetap + 5 tombol) dan keyboard
import { I } from '../icons.js';
export class Input {
  constructor(root) {
    this.root = root;
    this.stick = { x: 0, y: 0, active: false };
    this.btn = { pass: false, through: false, shoot: false, sprint: false, press: false };
    this.pressed = {}; this.released = {}; this.holdT = {};
    this.keys = {};
    this.build();
    this.onKey = (e) => {
      const down = e.type === 'keydown';
      this.keys[e.code] = down;
      const map = { KeyJ: 'pass', KeyL: 'through', KeyK: 'shoot', ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyU: 'press' };
      if (map[e.code]) this.setBtn(map[e.code], down);
      if (down && e.code === 'Escape') this.pressed.pause = true;
    };
    window.addEventListener('keydown', this.onKey); window.addEventListener('keyup', this.onKey);
  }

  build() {
    const el = document.createElement('div');
    el.className = 'ctrl';
    el.innerHTML = `
      <div class="stickzone"><div class="stickbase"><div class="stickknob"></div></div></div>
      <div class="btns">
        <div class="b b-sprint" data-b="sprint">${I('sprint')}<span>LARI</span></div>
        <div class="b b-press" data-b="press">${I('press')}<span>PRESS</span></div>
        <div class="b b-through" data-b="through">${I('through')}<span>TEROBOSAN</span></div>
        <div class="b b-pass" data-b="pass">${I('pass')}<span>PASS</span></div>
        <div class="b b-shoot" data-b="shoot">${I('shot')}<span>SHOT</span></div>
      </div>`;
    this.root.appendChild(el);
    this.el = el;
    const zone = el.querySelector('.stickzone'), base = el.querySelector('.stickbase'), knob = el.querySelector('.stickknob');
    let id = null, cx = 0, cy = 0;
    const R = 60;
    const center = () => { const r = base.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; };
    const move = (x, y) => {
      let dx = x - cx, dy = y - cy; const d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      const m = Math.min(1, d / R);
      this.stick.x = d > 6 ? (dx / R) : 0; this.stick.y = d > 6 ? (dy / R) : 0; this.stick.active = d > 6; this.stick.mag = m;
    };
    zone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.changedTouches[0]; id = t.identifier;
      center(); base.classList.add('on');
      move(t.clientX, t.clientY);
    }, { passive: false });
    zone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) if (t.identifier === id) move(t.clientX, t.clientY);
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) if (t.identifier === id) {
        id = null; this.stick.x = 0; this.stick.y = 0; this.stick.active = false;
        knob.style.transform = ''; base.classList.remove('on');
      }
    };
    zone.addEventListener('touchend', end); zone.addEventListener('touchcancel', end);
    // mouse fallback
    let md = false;
    zone.addEventListener('mousedown', (e) => { md = true; center(); base.classList.add('on'); move(e.clientX, e.clientY); });
    window.addEventListener('mousemove', (e) => { if (md) move(e.clientX, e.clientY); });
    window.addEventListener('mouseup', () => { if (md) { md = false; this.stick.x = 0; this.stick.y = 0; this.stick.active = false; knob.style.transform = ''; base.classList.remove('on'); } });
    for (const b of el.querySelectorAll('.b')) {
      const name = b.dataset.b;
      const on = (e) => { e.preventDefault(); this.setBtn(name, true); b.classList.add('on'); };
      const off = (e) => { e.preventDefault(); this.setBtn(name, false); b.classList.remove('on'); };
      b.addEventListener('touchstart', on, { passive: false }); b.addEventListener('touchend', off, { passive: false }); b.addEventListener('touchcancel', off, { passive: false });
      b.addEventListener('mousedown', on); b.addEventListener('mouseup', off); b.addEventListener('mouseleave', (e) => { if (this.btn[name]) off(e); });
    }
  }

  // nama tombol tetap; saat bertahan ikon menunjukkan fungsinya (ganti pemain, sliding, pres)
  setLabels(attack) {
    if (this.lastAttack === attack) return;
    this.lastAttack = attack;
    const IC = attack ? { pass: 'pass', through: 'through', shoot: 'shot', press: 'press', sprint: 'sprint' } : { pass: 'switch', through: 'users', shoot: 'slide', press: 'press', sprint: 'sprint' };
    for (const b of this.el.querySelectorAll('.b')) { const ic = b.querySelector('svg'); if (ic) ic.outerHTML = I(IC[b.dataset.b]); }
    this.el.classList.toggle('def', !attack);
  }

  setBtn(name, down) {
    if (down && !this.btn[name]) { this.pressed[name] = true; this.holdT[name] = performance.now(); }
    if (!down && this.btn[name]) { this.released[name] = (performance.now() - (this.holdT[name] || 0)) / 1000; }
    this.btn[name] = down;
  }

  // arah gabungan (stick atau keyboard). y layar ke bawah = +z dunia
  dir() {
    let x = this.stick.x, y = this.stick.y, a = this.stick.active;
    const k = this.keys;
    const kx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    const ky = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0);
    if (kx || ky) { const d = Math.hypot(kx, ky); x = kx / d; y = ky / d; a = true; }
    return { x, z: y, active: a, mag: a ? Math.max(0.35, Math.min(1, Math.hypot(x, y))) : 0 };
  }

  holding(name) { return this.btn[name] ? (performance.now() - (this.holdT[name] || 0)) / 1000 : 0; }

  endFrame() { this.pressed = {}; this.released = {}; }

  destroy() {
    window.removeEventListener('keydown', this.onKey); window.removeEventListener('keyup', this.onKey);
    this.el.remove();
  }
}
