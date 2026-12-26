import * as THREE from "three";
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; float: boolean }
const MAX = 260;
/** One pooled set of low poly sparks plus a few ground rings. */
export class Fx {
  group = new THREE.Group();
  private bits: Bit[] = [];
  private mesh: THREE.InstancedMesh;
  private cursor = 0;
  private rings: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; r0: number; r1: number; t: number; max: number }[] = [];
  private ringGeo = new THREE.RingGeometry(0.86, 1, 28).rotateX(-Math.PI / 2);
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private v = new THREE.Vector3(); private s = new THREE.Vector3(); private c = new THREE.Color();
  constructor() {
    this.mesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.2), new THREE.MeshBasicMaterial(), MAX);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < MAX; i++) { this.bits.push({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 1, float: false }); this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0)); this.mesh.setColorAt(i, this.c); }
    this.group.add(this.mesh);
  }
  burst(x: number, y: number, z: number, color: string, n: number, speed = 5, o: { float?: boolean; size?: number; life?: number } = {}) {
    this.c.set(color);
    for (let i = 0; i < n; i++) {
      const b = this.bits[this.cursor], a = Math.random() * 6.283, u = Math.random();
      b.x = x; b.y = y; b.z = z; b.vx = Math.cos(a) * speed * u; b.vz = Math.sin(a) * speed * u; b.vy = speed * (0.4 + Math.random() * 0.8);
      b.life = b.max = (o.life ?? 0.6) * (0.6 + Math.random() * 0.6); b.size = (o.size ?? 1) * (0.6 + Math.random() * 0.8); b.float = o.float ?? false;
      this.mesh.setColorAt(this.cursor, this.c);
      this.cursor = (this.cursor + 1) % MAX;
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  ring(x: number, y: number, z: number, color: string, r0: number, r1: number, time: number) {
    const mesh = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    mesh.position.set(x, y + 0.16, z); mesh.scale.setScalar(r0); this.group.add(mesh);
    this.rings.push({ mesh, r0, r1, t: 0, max: time });
  }
  update(dt: number) {
    for (let i = 0; i < MAX; i++) {
      const b = this.bits[i];
      if (b.life <= 0) continue;
      b.life -= dt; b.vy -= (b.float ? -1 : 14) * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      const k = Math.max(0, b.life / b.max) * b.size;
      this.mesh.setMatrixAt(i, this.m.compose(this.v.set(b.x, b.y, b.z), this.q.setFromEuler(this.e.set(b.life * 9, b.life * 7, i)), this.s.setScalar(k)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.rings = this.rings.filter((r) => {
      r.t += dt; const k = Math.min(1, r.t / r.max);
      r.mesh.scale.setScalar(r.r0 + (r.r1 - r.r0) * k); r.mesh.material.opacity = 0.85 * (1 - k * k);
      if (k < 1) return true;
      this.group.remove(r.mesh); r.mesh.material.dispose(); return false;
    });
  }
  clear() { this.bits.forEach((b, i) => { b.life = 0; this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0)); }); this.rings.forEach((r) => { this.group.remove(r.mesh); r.mesh.material.dispose(); }); this.rings = []; }
}
