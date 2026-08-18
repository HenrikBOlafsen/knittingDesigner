import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { clamp } from "../lib/math";
import { DEFAULT_STITCH, LOCKED_DEFAULT, CHARTABLE } from "../lib/constants";
import { buildRegionGeometries, chartToTexture } from "../lib/sockGeometry";

/**
 * Renders the rotatable 3D sock and handles region picking.
 *
 * Note: OrbitControls isn't available in every Three.js setup this project
 * might run under, so rotate/zoom are hand-rolled (pointer drag + wheel)
 * rather than using the standard controls addon. Swap in OrbitControls here
 * if you'd like inertia/damping — it's a drop-in replacement for the
 * onDown/onMove/onWheel handlers below.
 */
export default function Sock3DViewer({ spec, cuffLength, legLength, charts, lockedColors, onOpenRegion, onOpenLocked }) {
  const [webglError, setWebglError] = useState(false);

  const mountRef = useRef(null);
  const rendererRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const groupRef = useRef(null);
  const modelGroupRef = useRef(null);
  const materialsRef = useRef({});
  const frameRef = useRef(null);
  const rotRef = useRef({ x: 0.3, y: 0.7 });
  const zoomRef = useRef({ dist: 85 });
  const pointerRef = useRef({ down: false, moved: false, lastX: 0, lastY: 0 });

  // Always-fresh callback refs so the mount-once effect's event handlers
  // never close over stale onOpenRegion/onOpenLocked props.
  const actionsRef = useRef({});
  actionsRef.current = { onOpenRegion, onOpenLocked };

  /* ---- mount three.js once ---- */
  useEffect(() => {
    if (!mountRef.current) return;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (e) {
      setWebglError(true);
      return;
    }
    const W = 640, H = 460;
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    mountRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    const camera = new THREE.PerspectiveCamera(45, W / H, 0.1, 1000);
    camera.position.set(0, 0, zoomRef.current.dist);
    cameraRef.current = camera;

    scene.add(new THREE.AmbientLight(0xffffff, 0.65));
    const dir = new THREE.DirectionalLight(0xffffff, 0.75);
    dir.position.set(6, 10, 8);
    scene.add(dir);
    const dir2 = new THREE.DirectionalLight(0xffffff, 0.3);
    dir2.position.set(-6, -4, -6);
    scene.add(dir2);

    const group = new THREE.Group();
    scene.add(group);
    groupRef.current = group;

    // modelGroup is offset by -centroid (see the geometry-rebuild effect
    // below) so that `group`'s own origin — the rotation pivot — sits at
    // the sock's visual center rather than at the ankle point.
    const modelGroup = new THREE.Group();
    group.add(modelGroup);
    modelGroupRef.current = modelGroup;

    const raycaster = new THREE.Raycaster();
    const dom = renderer.domElement;

    function getNDC(e) {
      const rect = dom.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
        y: -(((e.clientY - rect.top) / rect.height) * 2 - 1),
      };
    }

    function onDown(e) {
      pointerRef.current = { down: true, moved: false, lastX: e.clientX, lastY: e.clientY };
    }
    function onMove(e) {
      if (!pointerRef.current.down) return;
      const dx = e.clientX - pointerRef.current.lastX;
      const dy = e.clientY - pointerRef.current.lastY;
      if (Math.abs(dx) + Math.abs(dy) > 3) pointerRef.current.moved = true;
      rotRef.current.y += dx * 0.008;
      rotRef.current.x = clamp(rotRef.current.x + dy * 0.008, -1.3, 1.3);
      pointerRef.current.lastX = e.clientX;
      pointerRef.current.lastY = e.clientY;
    }
    function onUp(e) {
      if (pointerRef.current.down && !pointerRef.current.moved) {
        const ndc = getNDC(e);
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(modelGroup.children, false);
        if (hits.length) {
          const { regionKey, chartable } = hits[0].object.userData;
          if (chartable) actionsRef.current.onOpenRegion(regionKey);
          else actionsRef.current.onOpenLocked(regionKey);
        }
      }
      pointerRef.current.down = false;
    }
    function onWheel(e) {
      e.preventDefault();
      zoomRef.current.dist = clamp(zoomRef.current.dist + e.deltaY * 0.08, 35, 180);
    }

    dom.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    dom.addEventListener("wheel", onWheel, { passive: false });

    function animate() {
      group.rotation.x = rotRef.current.x;
      group.rotation.y = rotRef.current.y;
      camera.position.z = zoomRef.current.dist;
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
      frameRef.current = requestAnimationFrame(animate);
    }
    animate();

    return () => {
      cancelAnimationFrame(frameRef.current);
      dom.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      dom.removeEventListener("wheel", onWheel);
      Object.values(materialsRef.current).forEach((m) => m.dispose());
      modelGroup.children.forEach((m) => m.geometry.dispose());
      renderer.dispose();
      if (mountRef.current && dom.parentNode === mountRef.current) mountRef.current.removeChild(dom);
    };
  }, []);

  /* ---- rebuild region geometries whenever the sock's shape changes ---- */
  useEffect(() => {
    const modelGroup = modelGroupRef.current;
    if (!modelGroup) return;
    const { defs, centroid } = buildRegionGeometries(spec, cuffLength, legLength);

    while (modelGroup.children.length) {
      const m = modelGroup.children.pop();
      m.geometry.dispose();
    }

    defs.forEach((def) => {
      let mat = materialsRef.current[def.key];
      if (!mat) {
        mat = new THREE.MeshStandardMaterial({
          color: CHARTABLE.has(def.key) ? DEFAULT_STITCH : lockedColors[def.key] || LOCKED_DEFAULT,
          roughness: 0.85,
          metalness: 0,
          side: THREE.DoubleSide,
        });
        materialsRef.current[def.key] = mat;
      }
      const mesh = new THREE.Mesh(def.geometry, mat);
      mesh.userData = { regionKey: def.key, chartable: CHARTABLE.has(def.key) };
      modelGroup.add(mesh);
    });

    modelGroup.position.set(-centroid.x, -centroid.y, -centroid.z);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec, cuffLength, legLength]);

  /* ---- keep locked-region colors in sync ---- */
  useEffect(() => {
    Object.entries(lockedColors).forEach(([key, hex]) => {
      const mat = materialsRef.current[key];
      if (mat) mat.color.set(hex);
    });
  }, [lockedColors]);

  /* ---- keep chartable-region textures in sync ---- */
  useEffect(() => {
    CHARTABLE.forEach((key) => {
      const mat = materialsRef.current[key];
      const chart = charts[key];
      if (!mat) return;
      const hasContent = chart && chart.cells.some((row) => row.some((c) => c));
      if (hasContent) {
        if (mat.map) mat.map.dispose();
        mat.map = chartToTexture(chart);
        mat.color.set("#ffffff");
      } else {
        if (mat.map) {
          mat.map.dispose();
          mat.map = null;
        }
        mat.color.set(DEFAULT_STITCH);
      }
      mat.needsUpdate = true;
    });
  }, [charts]);

  if (webglError) {
    return (
      <div className="text-zinc-500 text-sm p-10 text-center max-w-sm">
        3D preview couldn't start in this browser. Try a different browser or device — the rest of the
        tool still works once that's resolved.
      </div>
    );
  }

  return (
    <>
      <div ref={mountRef} style={{ width: 640, height: 460, cursor: "grab" }} className="rounded-xl overflow-hidden ring-1 ring-zinc-800" />
      <p className="text-zinc-600 mt-3" style={{ fontSize: "11px" }}>
        Drag to rotate · scroll to zoom · click a region to chart or recolor it
      </p>
    </>
  );
}
