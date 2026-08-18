import * as THREE from "three";
import { clamp } from "./math";
import { DEFAULT_STITCH } from "./constants";
import { effectiveRows } from "./chartUtils";

/**
 * The sock's centerline is a single bent curve (cuff top -> ankle -> toe
 * tip), lying flat in the X-Y plane. Each region is a partial "band" of a
 * tube swept along that curve, defined by an arc-length range
 * (tStart..tEnd) and an angular range (thetaStart..thetaStart+thetaLength).
 *
 * Because the curve never leaves the X-Y plane, using the Z axis as a fixed
 * "side" reference vector avoids any twisting in the swept cross-sections
 * (no need for Frenet frames, which can flip unpredictably).
 */
export function buildTubeSegment({ curve, tStart, tEnd, thetaStart, thetaLength, radiusFn, radialSegments, lengthSegments, sideVec }) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= lengthSegments; i++) {
    const t = clamp(tStart + (tEnd - tStart) * (i / lengthSegments), 0, 1);
    const center = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).clone().normalize();
    const upLocal = new THREE.Vector3().crossVectors(tangent, sideVec).normalize();
    const r = radiusFn(t);
    for (let j = 0; j <= radialSegments; j++) {
      const theta = thetaStart + thetaLength * (j / radialSegments);
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const offset = new THREE.Vector3()
        .addScaledVector(upLocal, cosT * r)
        .addScaledVector(sideVec, sinT * r);
      const pos = center.clone().add(offset);
      positions.push(pos.x, pos.y, pos.z);
      // Guard against a zero-length offset (e.g. the toe tapering to a true
      // point) — normalizing a zero vector produces NaN.
      const n = offset.lengthSq() > 1e-10 ? offset.clone().normalize() : tangent.clone();
      normals.push(n.x, n.y, n.z);
      uvs.push(j / radialSegments, i / lengthSegments);
    }
  }
  const cols = radialSegments + 1;
  for (let i = 0; i < lengthSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * cols + j;
      const b = a + cols;
      const c = a + 1;
      const d = b + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds every region mesh for the current sock spec/dimensions, plus the
 * bounding-box centroid (used as the rotation pivot so the model spins
 * around its visual center rather than the ankle point).
 */
export function buildRegionGeometries(spec, cuffLengthCm, legLengthCm) {
  const heelDepthCm = spec.heelDepthCm;
  const toeLenCm = spec.toeLengthCm;
  const straightFootCm = spec.straightFootCm;
  const radiusCm = spec.effCirc / (2 * Math.PI);

  const P0 = new THREE.Vector3(0, cuffLengthCm + legLengthCm, 0);
  const P1 = new THREE.Vector3(0, 0, 0);
  const P2 = new THREE.Vector3(radiusCm * 0.4, -heelDepthCm * 0.6, 0);
  const P3 = new THREE.Vector3(radiusCm * 1.2, -heelDepthCm, 0);
  const P4 = new THREE.Vector3(radiusCm * 1.2 + straightFootCm * 0.6, -heelDepthCm - radiusCm * 0.05, 0);
  const P5 = new THREE.Vector3(radiusCm * 1.2 + straightFootCm + toeLenCm, -heelDepthCm, 0);
  const curve = new THREE.CatmullRomCurve3([P0, P1, P2, P3, P4, P5]);

  const totalLen = cuffLengthCm + legLengthCm + heelDepthCm + straightFootCm + toeLenCm;
  const t1 = cuffLengthCm / totalLen;
  const t2 = (cuffLengthCm + legLengthCm) / totalLen;
  const t3 = (cuffLengthCm + legLengthCm + heelDepthCm) / totalLen;
  const t4 = (cuffLengthCm + legLengthCm + heelDepthCm + straightFootCm) / totalLen;
  const tMid = (t2 + t3) / 2;

  function radiusFn(t) {
    if (t < t1) return radiusCm * 0.92; // cuff, slightly narrower (ribbed look)
    if (t < t2) return radiusCm; // leg
    if (t < t3) {
      // ankle transition: a gentle bulge for the heel
      const lt = (t - t2) / Math.max(1e-6, t3 - t2);
      return radiusCm * (1 + 0.08 * Math.sin(Math.PI * lt));
    }
    if (t < t4) return radiusCm; // foot
    // toe: quarter-circle taper all the way to a true point (no separate cap needed)
    const lt = (t - t4) / Math.max(1e-6, 1 - t4);
    return radiusCm * Math.sqrt(Math.max(0, 1 - lt * lt));
  }

  const sideVec = new THREE.Vector3(0, 0, 1);
  const RS = 22;
  const RS_HALF = 12;
  const seg = (tStart, tEnd, thetaStart, thetaLength, radialSegments, lengthSegments) =>
    buildTubeSegment({ curve, tStart, tEnd, thetaStart, thetaLength, radiusFn, radialSegments, lengthSegments, sideVec });

  // These four angular bands must tile the full circle with no gaps or overlaps:
  // BACK(-30,30) -> RIGHT(30,90) -> FRONT(90,270) -> LEFT(270,330) -> back to BACK(330=-30).
  const BACK = -Math.PI / 6, BACK_W = Math.PI / 3;
  const RIGHT = Math.PI / 6, SIDE_W = Math.PI / 3;
  const LEFT = -Math.PI / 2;
  const FRONT = Math.PI / 2, FRONT_W = Math.PI;

  const defs = [
    { id: "cuff", key: "cuff", geometry: seg(0, t1, 0, 2 * Math.PI, RS, 6) },
    { id: "leg-main", key: "leg", geometry: seg(t1, t2, 0, 2 * Math.PI, RS, 16) },
    { id: "leg-front", key: "ankle", geometry: seg(t2, t3, FRONT, FRONT_W, RS_HALF, 8) },
    { id: "heelFlap", key: "heelFlap", geometry: seg(t2, tMid, BACK, BACK_W, RS_HALF, 6) },
    { id: "heelTurn", key: "heelTurn", geometry: seg(tMid, t3, BACK, BACK_W, RS_HALF, 6) },
    { id: "gusset-r", key: "gusset", geometry: seg(t2, t3, RIGHT, SIDE_W, RS_HALF, 8) },
    { id: "gusset-l", key: "gusset", geometry: seg(t2, t3, LEFT, SIDE_W, RS_HALF, 8) },
    { id: "foot", key: "foot", geometry: seg(t3, t4, 0, 2 * Math.PI, RS, 14) },
    { id: "toe", key: "toe", geometry: seg(t4, 1, 0, 2 * Math.PI, RS, 10) },
  ];

  const box = new THREE.Box3();
  defs.forEach((d) => {
    d.geometry.computeBoundingBox();
    box.union(d.geometry.boundingBox);
  });
  const centroid = box.getCenter(new THREE.Vector3());

  return { defs, centroid };
}

/** Renders a chart's cells onto a CanvasTexture, one texel per stitch (nearest-neighbor, crisp). */
export function chartToTexture(chart) {
  const rows = effectiveRows(chart);
  const cvs = document.createElement("canvas");
  cvs.width = chart.cols;
  cvs.height = rows;
  const ctx = cvs.getContext("2d");
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < chart.cols; c++) {
      ctx.fillStyle = chart.cells[r][c] || DEFAULT_STITCH;
      ctx.fillRect(c, r, 1, 1);
    }
  }
  const tex = new THREE.CanvasTexture(cvs);
  tex.flipY = false; // CanvasTexture defaults to flipY=true, which would invert row order vs our UVs
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = chart.mode === "repeat" ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(1, chart.mode === "repeat" ? chart.fullRows / chart.repeatRows : 1);
  tex.needsUpdate = true;
  return tex;
}
