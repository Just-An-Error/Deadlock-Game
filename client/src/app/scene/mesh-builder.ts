/**
 * Tiny geometry accumulator used to merge hundreds of art-deco building parts
 * (boxes, window quads, brass trims, spires) into a handful of BufferGeometries.
 * Every vertex carries a baked color, so one material can paint a whole layer.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Matrix3,
  Matrix4,
  Vector3,
} from 'three';

/** UV rectangle (v0 = bottom, v1 = top) used for window-atlas quads. */
export interface UvRect {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

/** Per-face shading for `box()`. Multipliers are applied to the base color. */
export interface BoxOptions {
  /** Front-face brightness at the bottom (default 0.82). */
  bottom?: number;
  /** Front-face brightness at the top (default 1.12). */
  top?: number;
  /** Extra multiplier for the -x side face (default 0.66). */
  left?: number;
  /** Extra multiplier for the +x side face (default 0.8). */
  right?: number;
  /** Multiplier for the +y roof face (default 1.08). */
  roof?: number;
  /**
   * Optional color the facade transitions to at the top (sky-glow tint).
   * When omitted the box fades from `color * bottom` to `color * top`.
   */
  topTint?: Color;
  skipFront?: boolean;
  skipSides?: boolean;
  skipRoof?: boolean;
}

/** Accumulates colored, textured triangles for one merged mesh. */
export class MeshBuilder {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly col: number[] = [];
  private readonly uv: number[] = [];

  /** Number of vertices accumulated so far (3 per triangle). */
  get vertexCount(): number {
    return this.pos.length / 3;
  }

  /**
   * Adds a quad. `p0..p3` are bottom-left, bottom-right, top-right, top-left
   * as seen from outside; `colors` map to the same corners.
   */
  quad(
    p0: readonly number[],
    p1: readonly number[],
    p2: readonly number[],
    p3: readonly number[],
    normal: readonly number[],
    c0: Color,
    c1: Color,
    c2: Color,
    c3: Color,
    uvRect?: UvRect,
  ): void {
    const order = [p0, p1, p2, p0, p2, p3];
    const cols = [c0, c1, c2, c0, c2, c3];
    const uvs = uvRect
      ? [
          [uvRect.u0, uvRect.v0],
          [uvRect.u1, uvRect.v0],
          [uvRect.u1, uvRect.v1],
          [uvRect.u0, uvRect.v0],
          [uvRect.u1, uvRect.v1],
          [uvRect.u0, uvRect.v1],
        ]
      : null;
    for (let i = 0; i < 6; i++) {
      const p = order[i]!;
      const c = cols[i]!;
      this.pos.push(p[0]!, p[1]!, p[2]!);
      this.nor.push(normal[0]!, normal[1]!, normal[2]!);
      this.col.push(c.r, c.g, c.b);
      if (uvs) {
        this.uv.push(uvs[i]![0]!, uvs[i]![1]!);
      } else {
        this.uv.push(0, 0);
      }
    }
  }

  /**
   * Adds an axis-aligned box without its back (-z) or bottom (-y) faces — the
   * camera never sees them. The front face gets a bottom→top color gradient.
   */
  box(
    cx: number,
    y0: number,
    y1: number,
    cz: number,
    w: number,
    d: number,
    color: Color,
    opts: BoxOptions = {},
  ): void {
    const x0 = cx - w / 2;
    const x1 = cx + w / 2;
    const z0 = cz - d / 2;
    const z1 = cz + d / 2;
    const bottom = opts.bottom ?? 0.82;
    const top = opts.top ?? 1.12;
    const cB = _tmpA.copy(color).multiplyScalar(bottom);
    const cT = _tmpB.copy(opts.topTint ?? color).multiplyScalar(top);

    if (!opts.skipFront) {
      this.quad(
        [x0, y0, z1],
        [x1, y0, z1],
        [x1, y1, z1],
        [x0, y1, z1],
        [0, 0, 1],
        cB,
        cB,
        cT,
        cT,
      );
    }
    if (!opts.skipSides) {
      const left = opts.left ?? 0.66;
      const right = opts.right ?? 0.8;
      const cLB = _tmpA.copy(cB).multiplyScalar(left);
      const cLT = _tmpB.copy(cT).multiplyScalar(left);
      // -x face (visible for buildings right of the camera).
      this.quad(
        [x0, y0, z0],
        [x0, y0, z1],
        [x0, y1, z1],
        [x0, y1, z0],
        [-1, 0, 0],
        cLB,
        cLB,
        cLT,
        cLT,
      );
      const cRB = _tmpA.copy(cB).multiplyScalar(right);
      const cRT = _tmpB.copy(cT).multiplyScalar(right);
      // +x face (visible for buildings left of the camera).
      this.quad(
        [x1, y0, z1],
        [x1, y0, z0],
        [x1, y1, z0],
        [x1, y1, z1],
        [1, 0, 0],
        cRB,
        cRB,
        cRT,
        cRT,
      );
    }
    if (!opts.skipRoof) {
      const roof = _tmpA.copy(cT).multiplyScalar(opts.roof ?? 1.08);
      this.quad(
        [x0, y1, z1],
        [x1, y1, z1],
        [x1, y1, z0],
        [x0, y1, z0],
        [0, 1, 0],
        roof,
        roof,
        roof,
        roof,
      );
    }
  }

  /**
   * Adds a flat unlit quad facing +z (used for emissive windows, glows and
   * 2D deco spikes). Vertices are given directly in world space.
   */
  quadZ(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    z: number,
    cBottom: Color,
    cTop: Color,
    uvRect?: UvRect,
  ): void {
    this.quad(
      [x0, y0, z],
      [x1, y0, z],
      [x1, y1, z],
      [x0, y1, z],
      [0, 0, 1],
      cBottom,
      cBottom,
      cTop,
      cTop,
      uvRect,
    );
  }

  /**
   * Appends an arbitrary (indexed or not) geometry transformed by `matrix`,
   * painted with a single flat color. Used for torus/ring details.
   */
  addGeometry(
    geometry: BufferGeometry,
    matrix: Matrix4,
    color: Color,
    uvRect?: UvRect,
  ): void {
    const posAttr = geometry.getAttribute('position');
    const norAttr = geometry.getAttribute('normal');
    const uvAttr = geometry.getAttribute('uv');
    const index = geometry.getIndex();
    const count = index ? index.count : posAttr.count;
    const v = new Vector3();
    const n = new Vector3();
    const normalMatrix = new Matrix3().getNormalMatrix(matrix);
    const mapUv = (u: number, vv: number): number[] => {
      if (!uvRect) return [u, vv];
      return [uvRect.u0 + (uvRect.u1 - uvRect.u0) * u, uvRect.v0 + (uvRect.v1 - uvRect.v0) * vv];
    };
    for (let i = 0; i < count; i++) {
      const vi = index ? index.getX(i) : i;
      v.fromBufferAttribute(posAttr as BufferAttribute, vi).applyMatrix4(matrix);
      this.pos.push(v.x, v.y, v.z);
      if (norAttr) {
        n.fromBufferAttribute(norAttr as BufferAttribute, vi).applyMatrix3(normalMatrix).normalize();
        this.nor.push(n.x, n.y, n.z);
      } else {
        this.nor.push(0, 0, 1);
      }
      this.col.push(color.r, color.g, color.b);
      if (uvAttr) {
        const uv = mapUv(uvAttr.getX(vi), uvAttr.getY(vi));
        this.uv.push(uv[0]!, uv[1]!);
      } else {
        this.uv.push(0, 0);
      }
    }
  }

  /** Freezes the accumulated vertices into a BufferGeometry. */
  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3));
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
    geometry.computeBoundingSphere();
    return geometry;
  }
}

const _tmpA = new Color();
const _tmpB = new Color();
