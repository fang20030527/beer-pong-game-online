import RAPIER from "@dimforge/rapier3d-compat";
import { GAME_CONFIG } from "./config.js";
import { applyCupAssist } from "./cup-assist.js";
import { createRackPositions } from "./rack-layout.js";

const READY_POSITION = Object.freeze({ x: 0, y: 0.92, z: 0.92 });
const PLAY_BOUNDS = Object.freeze({
  minX: -1.4,
  maxX: 1.4,
  minY: -0.4,
  maxY: 3,
  minZ: -2.3,
  maxZ: 1.8,
});

function createTable(world) {
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.fixed().setTranslation(0, 0.72, -0.1),
  );
  const collider = RAPIER.ColliderDesc.cuboid(0.62, 0.035, 1.25)
    .setFriction(0.48)
    .setRestitution(0.55)
    .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);

  world.createCollider(collider, body);
}

function createCup(world, position) {
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.fixed().setTranslation(
      position.x,
      position.y,
      position.z,
    ),
  );
  const segments = 12;
  const {
    wallRadius,
    wallHalfWidth,
    wallHalfHeight,
    wallHalfDepth,
    rimRestitution,
    bottomRadius,
    bottomRestitution,
  } = GAME_CONFIG.cup;

  for (let index = 0; index < segments; index += 1) {
    const angle = (index / segments) * Math.PI * 2;
    const wall = RAPIER.ColliderDesc.cuboid(
      wallHalfWidth,
      wallHalfHeight,
      wallHalfDepth,
    )
      .setTranslation(
        Math.cos(angle) * wallRadius,
        wallHalfHeight,
        Math.sin(angle) * wallRadius,
      )
      .setRotation({
        x: 0,
        y: Math.sin(-angle / 2),
        z: 0,
        w: Math.cos(-angle / 2),
      })
      .setFriction(0.35)
      .setRestitution(rimRestitution);
    world.createCollider(wall, body);
  }

  const bottom = RAPIER.ColliderDesc.cylinder(0.006, bottomRadius)
    .setTranslation(0, 0.006, 0)
    .setFriction(0.45)
    .setRestitution(bottomRestitution);
  world.createCollider(bottom, body);

  return body;
}

function createBall(world) {
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(
        READY_POSITION.x,
        READY_POSITION.y,
        READY_POSITION.z,
      )
      .setCcdEnabled(true)
      .setLinearDamping(0.12)
      .setAngularDamping(0.08),
  );
  const collider = RAPIER.ColliderDesc.ball(GAME_CONFIG.physics.ballRadius)
    .setMass(GAME_CONFIG.physics.ballMass)
    .setFriction(0.38)
    .setRestitution(0.64)
    .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
  world.createCollider(collider, body);
  body.setEnabled(false);
  return body;
}

function copyBallSample(body) {
  const position = body.translation();
  const velocity = body.linvel();

  return {
    x: position.x,
    y: position.y,
    z: position.z,
    velocityY: velocity.y,
    position: { x: position.x, y: position.y, z: position.z },
    velocity: { x: velocity.x, y: velocity.y, z: velocity.z },
  };
}

function isOutOfBounds({ x, y, z }) {
  return x < PLAY_BOUNDS.minX
    || x > PLAY_BOUNDS.maxX
    || y < PLAY_BOUNDS.minY
    || y > PLAY_BOUNDS.maxY
    || z < PLAY_BOUNDS.minZ
    || z > PLAY_BOUNDS.maxZ;
}

export async function createPhysicsWorld({
  assistEnabled = GAME_CONFIG.assist.enabled,
} = {}) {
  await RAPIER.init();

  const world = new RAPIER.World({
    x: 0,
    y: GAME_CONFIG.physics.gravity,
    z: 0,
  });
  world.timestep = GAME_CONFIG.physics.timestep;

  createTable(world);
  const ballBody = createBall(world);
  const eventQueue = new RAPIER.EventQueue(true);
  const cupPositions = new Map(
    createRackPositions().map((position) => [position.id, position]),
  );
  const cups = new Map(
    cupPositions.values().map((position) => [
      position.id,
      createCup(world, position),
    ]),
  );
  let accumulator = 0;

  function resetBall() {
    ballBody.setEnabled(false);
    ballBody.setTranslation(READY_POSITION, true);
    ballBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
    ballBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }

  function launch({ yaw, pitch, speed }) {
    resetBall();
    ballBody.setEnabled(true);
    ballBody.setLinvel({
      x: Math.sin(yaw) * Math.cos(pitch) * speed,
      y: Math.sin(pitch) * speed,
      z: -Math.cos(yaw) * Math.cos(pitch) * speed,
    }, true);
  }

  function step(deltaSeconds) {
    accumulator = Math.min(
      accumulator + Math.max(0, deltaSeconds),
      GAME_CONFIG.physics.timestep * 5,
    );
    let steps = 0;

    while (accumulator >= GAME_CONFIG.physics.timestep && steps < 5) {
      if (assistEnabled && ballBody.isEnabled()) {
        const ball = copyBallSample(ballBody);
        const rimPositions = [...cups.keys()].map((cupId) => {
          const position = cupPositions.get(cupId);
          return {
            ...position,
            y: position.y + GAME_CONFIG.cup.height,
          };
        });
        const velocity = applyCupAssist(ball, rimPositions);
        ballBody.setLinvel(velocity, true);
      }
      world.step(eventQueue);
      accumulator -= GAME_CONFIG.physics.timestep;
      steps += 1;
    }

    const ball = copyBallSample(ballBody);
    let impactStrength = 0;
    eventQueue.drainCollisionEvents((_first, _second, started) => {
      if (!started) return;
      impactStrength = Math.max(
        impactStrength,
        Math.min(
          1,
          Math.hypot(
            ball.velocity.x,
            ball.velocity.y,
            ball.velocity.z,
          ) / 10,
        ),
      );
    });

    return {
      ball,
      outOfBounds: isOutOfBounds(ball),
      impactStrength,
      steps,
    };
  }

  return {
    launch,
    step,
    resetBall,
    getBallSample() {
      return copyBallSample(ballBody);
    },
    setBallTranslation(position) {
      ballBody.setTranslation(position, true);
    },
    setBallVelocity(velocity) {
      ballBody.setLinvel(velocity, true);
    },
    getActiveCupIds() {
      return [...cups.keys()];
    },
    removeCup(cupId) {
      const body = cups.get(cupId);
      if (!body) throw new Error(`Unknown cup: ${cupId}`);
      world.removeRigidBody(body);
      cups.delete(cupId);
    },
    resetRack() {
      for (const position of createRackPositions()) {
        if (cups.has(position.id)) continue;
        cups.set(position.id, createCup(world, position));
      }
      resetBall();
    },
    dispose() {
      world.free();
    },
  };
}
