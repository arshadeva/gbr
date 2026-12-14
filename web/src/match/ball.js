// Fisika bola: gravitasi, hambatan udara, efek Magnus (spin), pantulan, menggelinding natural, angin
import * as THREE from 'three';
import { PITCH } from './stadium.js';

export const BALL_R = 0.11;
const GRAV = 9.81;
const ROLL_DECEL = 1.6; // m/s^2 gesekan menggelinding
const AIR_K = 0.012; // drag kuadrat
const MAGNUS = 0.0045;

function ballTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#f7f7f7'; g.fillRect(0, 0, 512, 256);
  // panel-panel modern
  const cols = ['#1d3fa8', '#e2231a', '#111'];
  for (let i = 0; i < 12; i++) {
    const x = (i % 6) * 85 + (i < 6 ? 20 : 62), y = i < 6 ? 70 : 180;
    g.fillStyle = cols[i % 3];
    g.beginPath();
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + i; g.lineTo(x + Math.cos(a) * 26, y + Math.sin(a) * 20); }
    g.closePath(); g.fill();
    g.strokeStyle = '#ccc'; g.lineWidth = 2; g.stroke();
  }
  g.fillStyle = '#111'; g.font = 'bold 22px Arial'; g.fillText('GBL27', 220, 130);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export class Ball {
  constructor(scene) {
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 24, 16), new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.45 }));
    this.mesh.castShadow = true;
    scene.add(this.mesh);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; scene.add(sh); this.shadow = sh;
    this.pos = new THREE.Vector3(0, BALL_R, 0);
    this.vel = new THREE.Vector3();
    this.spin = new THREE.Vector3(); // sumbu*kecepatan (rad/s) untuk efek melengkung
    this.q = new THREE.Quaternion();
    this.lastTouch = null; this.owner = null;
    this.trail = [];
  }

  place(x, z, y = BALL_R) { this.pos.set(x, y, z); this.vel.set(0, 0, 0); this.spin.set(0, 0, 0); }

  // simulasi satu langkah; mengembalikan event (pantulan tiang dsb.)
  step(dt, wind) {
    const p = this.pos, v = this.vel;
    const air = p.y > BALL_R + 0.02;
    if (air) {
      v.y -= GRAV * dt;
      // relatif terhadap angin
      const rx = v.x - wind.x, ry = v.y, rz = v.z - wind.z;
      const sp = Math.hypot(rx, ry, rz);
      v.x -= AIR_K * sp * rx * dt; v.y -= AIR_K * sp * ry * dt; v.z -= AIR_K * sp * rz * dt;
      // Magnus: spin x vel
      const mx = this.spin.y * v.z - this.spin.z * v.y;
      const my = this.spin.z * v.x - this.spin.x * v.z;
      const mz = this.spin.x * v.y - this.spin.y * v.x;
      v.x += mx * MAGNUS * dt; v.y += my * MAGNUS * dt; v.z += mz * MAGNUS * dt;
      this.spin.multiplyScalar(Math.exp(-0.4 * dt));
    } else {
      // menggelinding
      const sp = Math.hypot(v.x, v.z);
      if (sp > 0) {
        const dec = (ROLL_DECEL + sp * 0.06) * dt;
        const k = Math.max(0, sp - dec) / sp;
        v.x *= k; v.z *= k;
        // spin samping masih bikin sedikit belok saat menggelinding
        v.x += this.spin.y * v.z * 0.0006 * dt * 10; v.z -= this.spin.y * v.x * 0.0006 * dt * 10;
      }
      this.spin.multiplyScalar(Math.exp(-2.5 * dt));
      if (v.y < 0) v.y = 0;
    }
    p.addScaledVector(v, dt);
    let ev = null;
    if (p.y < BALL_R) {
      p.y = BALL_R;
      if (v.y < -1.6) { v.y = -v.y * 0.45; v.x *= 0.8; v.z *= 0.8; ev = 'bounce'; }
      else v.y = 0;
    }
    // tiang & mistar
    for (const s of [-1, 1]) {
      const gx = s * PITCH.HL;
      if (Math.abs(p.x - gx) < 0.5) {
        for (const pz of [-PITCH.GOAL_W / 2, PITCH.GOAL_W / 2]) {
          if (p.y < PITCH.GOAL_H) {
            const dx = p.x - gx, dz = p.z - pz, d = Math.hypot(dx, dz);
            if (d < BALL_R + 0.06 && d > 1e-4) {
              const nx = dx / d, nz = dz / d, vn = v.x * nx + v.z * nz;
              if (vn < 0) { v.x -= 1.7 * vn * nx; v.z -= 1.7 * vn * nz; p.x = gx + nx * (BALL_R + 0.061); p.z = pz + nz * (BALL_R + 0.061); ev = 'post'; }
            }
          }
        }
        if (Math.abs(p.z) < PITCH.GOAL_W / 2) {
          const dx = p.x - gx, dy = p.y - PITCH.GOAL_H, d = Math.hypot(dx, dy);
          if (d < BALL_R + 0.06 && d > 1e-4) {
            const nx = dx / d, ny = dy / d, vn = v.x * nx + v.y * ny;
            if (vn < 0) { v.x -= 1.7 * vn * nx; v.y -= 1.7 * vn * ny; p.x = gx + nx * (BALL_R + 0.061); p.y = PITCH.GOAL_H + ny * (BALL_R + 0.061); ev = 'post'; }
          }
        }
      }
      // di dalam gawang: jaring menahan bola
      if (s * p.x > PITCH.HL && Math.abs(p.z) < PITCH.GOAL_W / 2 && p.y < PITCH.GOAL_H && this.inGoal) {
        if (s * p.x > PITCH.HL + 2.0) { p.x = s * (PITCH.HL + 2.0); v.x *= -0.15; v.z *= 0.4; ev = 'net'; }
        if (Math.abs(p.z) > PITCH.GOAL_W / 2 - 0.12) { v.z *= -0.2; p.z = Math.sign(p.z) * (PITCH.GOAL_W / 2 - 0.12); }
        if (p.y > PITCH.GOAL_H - 0.12) { v.y = -Math.abs(v.y) * 0.2; }
      }
    }
    return ev;
  }

  updateVisual(dt) {
    this.mesh.position.copy(this.pos);
    // rotasi bola sesuai arah gelinding (natural)
    const sp = Math.hypot(this.vel.x, this.vel.z);
    if (sp > 0.01) {
      const axis = new THREE.Vector3(this.vel.z, 0, -this.vel.x).normalize();
      const ang = (sp * dt) / BALL_R;
      const dq = new THREE.Quaternion().setFromAxisAngle(axis, ang);
      this.mesh.quaternion.premultiply(dq);
    }
    if (this.spin.lengthSq() > 1) {
      const dq = new THREE.Quaternion().setFromAxisAngle(this.spin.clone().normalize(), this.spin.length() * dt * 0.5);
      this.mesh.quaternion.premultiply(dq);
    }
    this.shadow.position.set(this.pos.x + this.pos.y * 0.25, 0.015, this.pos.z + this.pos.y * 0.15);
    const s = Math.max(0.4, 1 - this.pos.y * 0.08);
    this.shadow.scale.setScalar(s);
    this.shadow.material.opacity = 0.35 * s;
  }

  // prediksi posisi bola ke depan (untuk intersep / auto-lari penerima)
  predict(t, wind) {
    const save = { p: this.pos.clone(), v: this.vel.clone(), s: this.spin.clone(), ig: this.inGoal };
    const dt = 1 / 30;
    const out = [];
    for (let k = 0; k < t / dt; k++) { this.step(dt, wind); out.push(this.pos.clone()); }
    this.pos.copy(save.p); this.vel.copy(save.v); this.spin.copy(save.s); this.inGoal = save.ig;
    return out; // out[i] = posisi pada (i+1)*dt
  }
}

// kecepatan awal untuk umpan datar agar tiba di jarak d dengan sisa kecepatan vEnd
export function groundPassSpeed(d, vEnd = 5) {
  // aproksimasi decel konstan (ROLL + drag kecil)
  const a = ROLL_DECEL + 0.6;
  return Math.sqrt(vEnd * vEnd + 2 * a * d);
}

// kecepatan untuk umpan lambung: jatuh di titik target setelah waktu T
export function lobVelocity(from, to, T) {
  const dx = to.x - from.x, dz = to.z - from.z;
  const k = 1 + 0.18 * T; // kompensasi drag
  return new THREE.Vector3((dx / T) * k, (GRAV * T) / 2 + 0.3, (dz / T) * k);
}
