// Kontrol sentuh (joystick virtual + tombol) dan keyboard
export class Input {
  constructor(root) {
    this.root = root;
    this.stick = { x: 0, y: 0, active: false };
    this.btn = { pass: false, through: false, lob: false, shoot: false, sprint: false, press: false };
    this.pressed = {}; this.released = {}; this.holdT = {};
    this.keys = {};
    this.build();
    this.onKey = (e) => {
      const down = e.type === 'keydown';
      this.keys[e.code] = down;
      const map = { KeyJ: 'pass', KeyL: 'through', KeyI: 'lob', KeyK: 'shoot', ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyU: 'press' };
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
        <div class="b b-sprint" data-b="sprint">LARI</div>
        <div class="b b-press" data-b="press">PRES</div>
        <div class="b b-lob" data-b="lob">LAMBUNG</div>
        <div class="b b-through" data-b="through">TEROBOSAN</div>
        <div class="b b-pass" data-b="pass">OPER</div>
        <div class="b b-shoot" data-b="shoot">TENDANG</div>
      </div>`;
    this.root.appendChild(el);
    this.el = el;
    const zone = el.querySelector('.stickzone'), base = el.querySelector('.stickbase'), knob = el.querySelector('.stickknob');
    let id = null, cx = 0, cy = 0;
    const R = 60;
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
      const r = zone.getBoundingClientRect();
      cx = t.clientX; cy = t.clientY;
      base.style.left = (cx - r.left) + 'px'; base.style.top = (cy - r.top) + 'px'; base.classList.add('on');
      move(cx, cy);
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
    zone.addEventListener('mousedown', (e) => { md = true; const r = zone.getBoundingClientRect(); cx = e.clientX; cy = e.clientY; base.style.left = (cx - r.left) + 'px'; base.style.top = (cy - r.top) + 'px'; base.classList.add('on'); });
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

  setLabels(attack) {
    const L = attack ? { pass: 'OPER', through: 'TEROBOSAN', lob: 'LAMBUNG', shoot: 'TENDANG', press: 'MINTA', sprint: 'LARI' }
      : { pass: 'GANTI', through: 'TEKAN', lob: 'JAGA', shoot: 'SLIDING', press: 'PRES 2', sprint: 'LARI' };
    if (this.lastAttack === attack) return;
    this.lastAttack = attack;
    for (const b of this.el.querySelectorAll('.b')) b.textContent = L[b.dataset.b];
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
