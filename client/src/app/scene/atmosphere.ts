/**
 * Atmosphere helpers for the city backdrop: ground-haze bands near the horizon
 * and slowly sweeping additive searchlight cones rising from rooftops.
 */
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  type Texture,
} from 'three';
import { clamp } from './rng';

interface HazeLayer {
  material: MeshBasicMaterial;
  nightColor: Color;
  dawnColor: Color;
  nightOpacity: number;
  dawnOpacity: number;
}

interface BeamSpec {
  x: number;
  y: number;
  z: number;
  baseZ: number;
  baseX: number;
  ampZ: number;
  ampX: number;
  speed: number;
  phase: number;
}

// Apexes sit at rooftop height on the mid skyline, so the low part of each
// cone is naturally occluded by the city while the upper shaft crosses the sky.
const BEAMS: readonly BeamSpec[] = [
  { x: -128, y: 82, z: -26, baseZ: 0.32, baseX: 0.1, ampZ: 0.22, ampX: 0.07, speed: 0.21, phase: 0.0 },
  { x: 118, y: 76, z: -26, baseZ: -0.3, baseX: 0.09, ampZ: 0.22, ampX: 0.06, speed: 0.18, phase: 2.1 },
  { x: -196, y: 86, z: -18, baseZ: 0.44, baseX: 0.16, ampZ: 0.2, ampX: 0.08, speed: 0.16, phase: 4.0 },
];

export interface AtmosphereBuild {
  group: Group;
  /** Advances beam sweeps (pass sweep=false for 'low' quality / static). */
  update(time: number, sweep: boolean, dawn: number, flash: number): void;
}

/** Builds haze bands + searchlight cones and returns their controller. */
export function buildAtmosphere(hazeTexture: Texture, beamTexture: Texture): AtmosphereBuild {
  const group = new Group();
  const haze: HazeLayer[] = [];

  const addHaze = (
    width: number,
    height: number,
    x: number,
    y: number,
    z: number,
    nightColor: number,
    dawnColor: number,
    nightOpacity: number,
    dawnOpacity: number,
  ): void => {
    const material = new MeshBasicMaterial({
      map: hazeTexture,
      color: new Color(nightColor),
      transparent: true,
      opacity: nightOpacity,
      depthWrite: false,
      fog: false,
      side: DoubleSide,
    });
    const mesh = new Mesh(new PlaneGeometry(width, height), material);
    mesh.position.set(x, y, z);
    mesh.renderOrder = 0;
    group.add(mesh);
    haze.push({
      material,
      nightColor: new Color(nightColor),
      dawnColor: new Color(dawnColor),
      nightOpacity,
      dawnOpacity,
    });
  };

  // Far mist band sitting between the far and mid skyline layers.
  addHaze(1300, 150, 0, 34, -120, 0x273b53, 0xffc978, 0.62, 0.5);
  // Low haze hugging the street canyon around the tower base.
  addHaze(940, 76, 0, 10, -26, 0x2e3e50, 0xffd08a, 0.3, 0.22);

  // Searchlight shafts: two crossed additive planes per beam, rising from a
  // rooftop apex (+y) with a feathered cone texture, so they stay soft-edged
  // and never look like flat cut-outs from any camera angle.
  const beamWidth = 128;
  const beamHeight = 300;
  const beamGeo = new PlaneGeometry(beamWidth, beamHeight);
  beamGeo.translate(0, beamHeight / 2, 0);
  const beamMat = new MeshBasicMaterial({
    map: beamTexture,
    color: new Color(0xffe6c0),
    transparent: true,
    opacity: 0.5,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
    side: DoubleSide,
  });
  const beamGroups: Group[] = [];
  for (const spec of BEAMS) {
    const pivot = new Group();
    pivot.position.set(spec.x, spec.y, spec.z);
    pivot.rotation.set(spec.baseX, 0, spec.baseZ);
    const planeA = new Mesh(beamGeo, beamMat);
    const planeB = new Mesh(beamGeo, beamMat);
    planeB.rotation.y = Math.PI / 2;
    for (const plane of [planeA, planeB]) {
      plane.renderOrder = 1;
      plane.frustumCulled = false;
      pivot.add(plane);
    }
    group.add(pivot);
    beamGroups.push(pivot);
  }

  const update = (time: number, sweep: boolean, dawn: number, flash: number): void => {
    const d = clamp(dawn, 0, 1);
    const f = clamp(flash, 0, 1);
    for (const h of haze) {
      h.material.color.copy(h.nightColor).lerp(h.dawnColor, d);
      h.material.opacity = h.nightOpacity + (h.dawnOpacity - h.nightOpacity) * d;
    }
    beamMat.opacity = clamp(0.5 - 0.26 * d + 0.12 * f, 0, 1);
    for (let i = 0; i < BEAMS.length; i++) {
      const spec = BEAMS[i]!;
      const pivot = beamGroups[i]!;
      if (sweep) {
        pivot.rotation.z = spec.baseZ + Math.sin(time * spec.speed + spec.phase) * spec.ampZ;
        pivot.rotation.x = spec.baseX + Math.sin(time * spec.speed * 0.83 + spec.phase * 1.4) * spec.ampX;
      } else {
        pivot.rotation.z = spec.baseZ;
        pivot.rotation.x = spec.baseX;
      }
    }
  };

  update(0, false, 0, 0);
  return { group, update };
}
