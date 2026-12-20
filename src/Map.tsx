import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { zones } from "../shared";
const points = [
  [-1, 1],
  [-4, -2],
  [2, 2],
  [5, 0],
  [2, -3],
  [-5, 1.6],
  [0, -4.3],
  [-2, 3.7],
];
export default function Map({ select }: { select: (i: number) => void }) {
  const [available, setAvailable] = useState(true);
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = el.current!,
      canvas = document.createElement("canvas");
    if (!canvas.getContext("webgl2")) {
      setAvailable(false);
      return;
    }
    const renderer = new T.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
    });
    root.prepend(canvas);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const scene = new T.Scene(),
      camera = new T.OrthographicCamera(-8, 8, 6, -6, 0.1, 100);
    camera.position.set(0, 14, 15);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const sun = new T.DirectionalLight(0xffedd4, 2.7);
    sun.position.set(-4, 9, 3);
    scene.add(sun, new T.HemisphereLight(0xddeeff, 0x9882ff, 1.8));
    const world = new T.Group();
    scene.add(world);
    function add(
      parent: T.Group,
      geo: T.BufferGeometry,
      color: number,
      x: number,
      y: number,
      z: number,
    ) {
      const mesh = new T.Mesh(
        geo,
        new T.MeshStandardMaterial({ color, flatShading: true }),
      );
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    }
    const islands = points.map(([x, z], i) => {
      const g = new T.Group();
      g.position.set(x, 0, z);
      world.add(g);
      add(g, new T.CylinderGeometry(1.43, 0.37, 1.6, 8), 0x554478, 0, -0.85, 0);
      add(g, new T.CylinderGeometry(1.5, 1.4, 0.24, 8), 0x68ca95, 0, 0, 0);
      const tint = [
        0xff7547, 0x42afff, 0xffc34f, 0xfb6092, 0x8884ff, 0x45d8cd, 0xafaaff,
        0xfb916a,
      ][i];
      for (let k = 0; k < 5; k++) {
        const a = k * 2.4,
          h = 0.5 + ((i + k * 3) % 5) * 0.23,
          xx = 0.74 * Math.cos(a),
          zz = 0.74 * Math.sin(a);
        add(
          g,
          new T.BoxGeometry(0.48, h, 0.5),
          k % 2 ? tint : 0xffeed4,
          xx,
          0.12 + h / 2,
          zz,
        );
        add(
          g,
          new T.ConeGeometry(0.43, 0.42, 4),
          tint,
          xx,
          h + 0.32,
          zz,
        ).rotation.y = Math.PI / 4;
        for (let j = 0; j < 3; j++)
          add(
            g,
            new T.BoxGeometry(0.13, 0.1, 0.51),
            0x354060,
            xx,
            h - j * 0.15,
            zz,
          );
        add(
          g,
          new T.IcosahedronGeometry(0.22),
          0x258552,
          xx * 1.53,
          0.29,
          zz * 1.53,
        );
      }
      add(g, new T.CylinderGeometry(0.28, 0.35, 2, 6), tint, 0, 1, 0);
      add(g, new T.OctahedronGeometry(0.32), 0xc6ff54, 0, 2.42, 0);
      return g;
    });
    points.forEach(([x, z], i) => {
      const [u, v] = points[(i + 1) % 8];
      add(
        world,
        new T.TubeGeometry(
          new T.QuadraticBezierCurve3(
            new T.Vector3(x, 0, z),
            new T.Vector3((x + u) / 2, -1, (z + v) / 2),
            new T.Vector3(u, 0, v),
          ),
          20,
          0.055,
          5,
          false,
        ),
        0xb7fa55,
        0,
        0,
        0,
      );
    });
    const buttons = Array.from(root.querySelectorAll("button"));
    let down = false,
      x = 0,
      frame = 0,
      dirty = true;
    canvas.onpointerdown = (e) => {
      down = true;
      x = e.clientX;
      canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove = (e) => {
      if (down) {
        world.rotation.y += (e.clientX - x) * 0.008;
        x = e.clientX;
        dirty = true;
      }
    };
    canvas.onlostpointercapture = canvas.onpointerup = () => (down = false);
    const observer = new ResizeObserver(() => {
      const w = root.clientWidth,
        h = root.clientHeight;
      renderer.setSize(w, h);
      camera.top = (8 * h) / w;
      camera.bottom = -camera.top;
      camera.updateProjectionMatrix();
      dirty = true;
    });
    observer.observe(root);
    const motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    let last = 0;
    function draw(now: number) {
      frame = requestAnimationFrame(draw);
      if (!dirty && (!motion || now - last < 40)) return;
      dirty = false;
      last = now;
      islands.forEach((g, i) => {
        g.position.y = motion ? Math.sin(now * 0.001 + i) * 0.1 : 0;
        const v = g.getWorldPosition(new T.Vector3()).project(camera);
        buttons[i].style.left = (v.x + 1) * 50 + "%";
        buttons[i].style.top = (1 - v.y) * 50 + "%";
      });
      renderer.render(scene, camera);
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      world.traverse((m) => {
        if (m instanceof T.Mesh) {
          m.geometry.dispose();
          m.material.dispose();
        }
      });
      renderer.dispose();
      canvas.remove();
    };
  }, []);
  return (
    <>
      <p>
        {available
          ? "Choose a district to explore. Drag the 3D map to rotate."
          : "3D view unavailable. Choose any district below to keep playing."}
      </p>
      <div
        className="map"
        ref={el}
        style={available ? undefined : { display: "none" }}
      >
        {zones.map((z, i) => (
          <button
            data-id={i + 1}
            aria-label={z}
            key={z}
            onClick={() => select(i)}
          >
            {z}
          </button>
        ))}
      </div>
    </>
  );
}
