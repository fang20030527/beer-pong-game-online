import * as THREE from "three";
import {
  CAMERA_VIEW,
  getCameraFrame,
} from "./camera-view.js";
import { GAME_CONFIG } from "./config.js";
import { chargeToSpeed } from "./game-state.js";
import { createRackPositions } from "./rack-layout.js";

const COLORS = Object.freeze({
  wall: 0x3a332d,
  woodDark: 0x241711,
  wood: 0x682b20,
  woodLight: 0x8b3a28,
  floor: 0x6f6b65,
  sofa: 0x60777a,
  cup: 0xcb332b,
  cream: 0xfff5dc,
  beer: 0xe6a23b,
});

function addBox(scene, {
  size,
  position,
  material,
  rotation = [0, 0, 0],
  shadows = false,
}) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(...size),
    material,
  );
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.castShadow = shadows;
  mesh.receiveShadow = shadows;
  scene.add(mesh);
  return mesh;
}

function createRoom(scene, quality) {
  const wallMaterial = new THREE.MeshStandardMaterial({
    color: COLORS.wall,
    roughness: 0.94,
  });
  const trimMaterial = new THREE.MeshStandardMaterial({
    color: COLORS.woodDark,
    roughness: 0.82,
  });
  const floorMaterial = new THREE.MeshStandardMaterial({
    color: COLORS.floor,
    roughness: 0.97,
  });

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 7),
    floorMaterial,
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = quality.shadows;
  scene.add(floor);

  addBox(scene, {
    size: [7, 3.2, 0.12],
    position: [0, 1.58, -3],
    material: wallMaterial,
  });
  addBox(scene, {
    size: [0.12, 3.2, 6],
    position: [-3.5, 1.58, 0],
    material: wallMaterial,
  });
  addBox(scene, {
    size: [0.12, 3.2, 6],
    position: [3.5, 1.58, 0],
    material: wallMaterial,
  });

  for (let index = -4; index <= 4; index += 1) {
    addBox(scene, {
      size: [0.035, 2.8, 0.04],
      position: [index * 0.72, 1.58, -2.92],
      material: trimMaterial,
    });
  }

  const barMaterial = new THREE.MeshStandardMaterial({
    color: COLORS.woodDark,
    roughness: 0.76,
  });
  addBox(scene, {
    size: [3, 0.78, 0.38],
    position: [0, 0.42, -2.55],
    material: barMaterial,
    shadows: quality.shadows,
  });
  addBox(scene, {
    size: [3.3, 0.09, 0.58],
    position: [0, 0.84, -2.5],
    material: new THREE.MeshStandardMaterial({
      color: COLORS.woodLight,
      roughness: 0.64,
    }),
    shadows: quality.shadows,
  });

  if (quality.roomDetail > 0) {
    for (const y of [1.25, 1.75, 2.25]) {
      addBox(scene, {
        size: [3.2, 0.06, 0.25],
        position: [0, y, -2.85],
        material: barMaterial,
      });
    }

    const bottleGeometry = new THREE.CylinderGeometry(0.025, 0.03, 0.22, 8);
    const bottleMaterial = new THREE.MeshStandardMaterial({
      color: 0x6d4b2e,
      roughness: 0.5,
      metalness: 0.08,
    });
    const bottleCount = quality.roomDetail > 1 ? 28 : 16;
    const bottles = new THREE.InstancedMesh(
      bottleGeometry,
      bottleMaterial,
      bottleCount,
    );
    const matrix = new THREE.Matrix4();
    for (let index = 0; index < bottleCount; index += 1) {
      const row = index % 2;
      const column = Math.floor(index / 2);
      const columns = Math.ceil(bottleCount / 2);
      matrix.setPosition(
        (column - (columns - 1) / 2) * 0.18,
        1.4 + row * 0.5,
        -2.69,
      );
      bottles.setMatrixAt(index, matrix);
    }
    scene.add(bottles);
  }

  const glowMaterial = new THREE.MeshBasicMaterial({ color: 0xe98a34 });
  addBox(scene, {
    size: [1.25, 0.035, 0.035],
    position: [0, 2.65, -2.83],
    material: glowMaterial,
  });

  return { floor };
}

function createSofa(scene, x, quality) {
  const material = new THREE.MeshStandardMaterial({
    color: COLORS.sofa,
    roughness: 0.9,
  });
  const group = new THREE.Group();
  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.28, 0.58),
    material,
  );
  const back = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.78, 0.2),
    material,
  );
  back.position.set(0, 0.38, -0.23);
  const armGeometry = new THREE.BoxGeometry(0.18, 0.48, 0.62);
  const leftArm = new THREE.Mesh(armGeometry, material);
  const rightArm = new THREE.Mesh(armGeometry, material);
  leftArm.position.set(-0.58, 0.14, 0);
  rightArm.position.set(0.58, 0.14, 0);
  group.add(seat, back, leftArm, rightArm);
  group.position.set(x, 0.34, -0.55);
  group.rotation.y = x < 0 ? -0.22 : 0.22;
  group.traverse((object) => {
    if (!object.isMesh) return;
    object.castShadow = quality.shadows;
    object.receiveShadow = quality.shadows;
  });
  scene.add(group);
}

function createTable(scene, quality) {
  const topMaterial = new THREE.MeshStandardMaterial({
    color: COLORS.wood,
    roughness: 0.62,
    metalness: 0.03,
  });
  const edgeMaterial = new THREE.MeshStandardMaterial({
    color: COLORS.woodDark,
    roughness: 0.72,
  });

  const top = addBox(scene, {
    size: [1.24, 0.07, 2.5],
    position: [0, 0.72, -0.1],
    material: topMaterial,
    shadows: quality.shadows,
  });
  addBox(scene, {
    size: [1.3, 0.035, 2.56],
    position: [0, 0.68, -0.1],
    material: edgeMaterial,
    shadows: quality.shadows,
  });

  for (const x of [-0.5, 0.5]) {
    for (const z of [-1.12, 0.92]) {
      addBox(scene, {
        size: [0.11, 0.68, 0.11],
        position: [x, 0.34, z],
        material: edgeMaterial,
        shadows: quality.shadows,
      });
    }
  }

  return top;
}

function createBall(scene, quality) {
  const group = new THREE.Group();
  const radius = GAME_CONFIG.physics.ballRadius;
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 24, 16),
    new THREE.MeshStandardMaterial({
      color: 0xf7f5ef,
      roughness: 0.42,
    }),
  );
  sphere.castShadow = quality.shadows;
  group.add(sphere);

  const seamMaterial = new THREE.MeshBasicMaterial({ color: 0x8d8d8d });
  const seam = new THREE.Mesh(
    new THREE.TorusGeometry(radius + 0.0002, 0.0007, 5, 28),
    seamMaterial,
  );
  seam.rotation.x = Math.PI / 2;
  group.add(seam);
  scene.add(group);
  return group;
}

function createCupMesh(quality) {
  const group = new THREE.Group();
  const {
    outerRadius,
    bottomRadius,
    height,
    rimTubeRadius,
  } = GAME_CONFIG.cup;
  const cupMaterial = new THREE.MeshStandardMaterial({
    color: COLORS.cup,
    roughness: 0.52,
    side: THREE.DoubleSide,
  });
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(
      outerRadius,
      bottomRadius,
      height,
      20,
      1,
      true,
    ),
    cupMaterial,
  );
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(outerRadius, rimTubeRadius, 8, 24),
    cupMaterial,
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = height / 2;
  group.add(body, rim);
  group.traverse((object) => {
    if (!object.isMesh) return;
    object.castShadow = quality.shadows;
    object.receiveShadow = quality.shadows;
  });
  return group;
}

function createAimGuide(scene) {
  const pointCount = 20;
  const positions = new Float32Array(pointCount * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.BufferAttribute(positions, 3),
  );
  const material = new THREE.LineDashedMaterial({
    color: COLORS.beer,
    transparent: true,
    opacity: 0.82,
    dashSize: 0.035,
    gapSize: 0.024,
  });
  const line = new THREE.Line(geometry, material);
  scene.add(line);

  return {
    line,
    update(aim, charge) {
      const speed = chargeToSpeed(charge);
      const velocity = {
        x: Math.sin(aim.yaw) * Math.cos(aim.pitch) * speed,
        y: Math.sin(aim.pitch) * speed,
        z: -Math.cos(aim.yaw) * Math.cos(aim.pitch) * speed,
      };
      const attribute = geometry.getAttribute("position");
      for (let index = 0; index < pointCount; index += 1) {
        const time = index * 0.04;
        attribute.setXYZ(
          index,
          velocity.x * time,
          0.92
            + velocity.y * time
            + 0.5 * GAME_CONFIG.physics.gravity * time * time,
          0.92 + velocity.z * time,
        );
      }
      attribute.needsUpdate = true;
      line.computeLineDistances();
    },
  };
}

function disposeScene(scene) {
  const materials = new Set();
  scene.traverse((object) => {
    object.geometry?.dispose?.();
    if (Array.isArray(object.material)) {
      object.material.forEach((material) => materials.add(material));
    } else if (object.material) {
      materials.add(object.material);
    }
  });
  materials.forEach((material) => material.dispose());
}

export function createSceneRenderer({
  canvas,
  host,
  quality,
  reducedMotion = false,
}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: quality.antialias,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = quality.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(quality.pixelRatio);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x211c18);
  scene.fog = new THREE.Fog(0x211c18, 3.1, 7.2);

  const camera = new THREE.PerspectiveCamera(
    CAMERA_VIEW.fov,
    16 / 9,
    0.02,
    20,
  );
  camera.position.set(
    CAMERA_VIEW.position.x,
    CAMERA_VIEW.position.y,
    CAMERA_VIEW.position.z,
  );
  camera.lookAt(
    CAMERA_VIEW.initialTarget.x,
    CAMERA_VIEW.initialTarget.y,
    CAMERA_VIEW.initialTarget.z,
  );

  scene.add(new THREE.HemisphereLight(0xdfc9a7, 0x292420, 1.55));
  const keyLight = new THREE.DirectionalLight(0xffd29a, 2.2);
  keyLight.position.set(-1.5, 2.8, 1.2);
  keyLight.castShadow = quality.shadows;
  scene.add(keyLight);
  const barLight = new THREE.PointLight(0xe88430, 11, 4.5, 2);
  barLight.position.set(0, 2.5, -2.3);
  scene.add(barLight);

  createRoom(scene, quality);
  createSofa(scene, -1.35, quality);
  createSofa(scene, 1.35, quality);
  createTable(scene, quality);

  const ball = createBall(scene, quality);
  const aimGuide = createAimGuide(scene);
  const cupMeshes = new Map();
  for (const cup of createRackPositions()) {
    const mesh = createCupMesh(quality);
    mesh.position.set(cup.x, cup.y + 0.055, cup.z);
    mesh.userData.homeY = mesh.position.y;
    cupMeshes.set(cup.id, mesh);
    scene.add(mesh);
  }

  function resize() {
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(
      1,
      host.clientHeight || Math.round(width * 9 / 16),
    );
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function updateCupAnimations(now) {
    for (const cup of cupMeshes.values()) {
      if (cup.userData.sinkStarted === undefined) continue;
      const progress = Math.min(
        1,
        (now - cup.userData.sinkStarted) / 450,
      );
      cup.position.y =
        cup.userData.homeY - progress * progress * 0.15;
      cup.scale.setScalar(1 + Math.sin(progress * Math.PI) * 0.08);
      cup.rotation.y = progress * 0.45;
      if (progress === 1) cup.visible = false;
    }
  }

  function updateCamera(ballSample, aim, elapsedSeconds) {
    if (reducedMotion) return;
    const frame = getCameraFrame(ballSample, aim);
    camera.position.x +=
      (frame.followX - camera.position.x)
      * Math.min(1, elapsedSeconds * 4);
    camera.lookAt(
      frame.target.x,
      frame.target.y,
      frame.target.z,
    );
  }

  return {
    render({
      ball: ballSample,
      aim,
      charge,
      phase,
      elapsedSeconds = 0,
    }) {
      ball.position.set(
        ballSample.position.x,
        ballSample.position.y,
        ballSample.position.z,
      );
      ball.rotation.x += elapsedSeconds * 2.4;
      ball.rotation.z += elapsedSeconds * 1.5;
      aimGuide.line.visible = ["ready", "aiming", "charging"].includes(
        phase,
      );
      if (aimGuide.line.visible) aimGuide.update(aim, charge);
      updateCupAnimations(performance.now());
      updateCamera(ballSample, aim, elapsedSeconds);
      renderer.render(scene, camera);
    },
    resize,
    removeCup(cupId) {
      const cup = cupMeshes.get(cupId);
      if (!cup) return;
      if (reducedMotion) {
        cup.visible = false;
      } else {
        cup.userData.sinkStarted = performance.now();
      }
    },
    resetRack() {
      for (const cup of cupMeshes.values()) {
        cup.visible = true;
        cup.position.y = cup.userData.homeY;
        cup.rotation.set(0, 0, 0);
        cup.scale.setScalar(1);
        delete cup.userData.sinkStarted;
      }
    },
    applyQuality(nextQuality) {
      renderer.setPixelRatio(nextQuality.pixelRatio);
      renderer.shadowMap.enabled = nextQuality.shadows;
      resize();
    },
    dispose() {
      renderer.dispose();
      disposeScene(scene);
    },
  };
}
