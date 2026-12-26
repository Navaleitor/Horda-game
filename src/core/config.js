// Cifras de balance y tuning. ÚNICO lugar con números de juego.
// Dueño del archivo: game-architect. Cada agente puede AÑADIR claves solo dentro de su sección
// (Edit puntual, sin reescribir el archivo). Valores marcados (prov.) se ajustan jugando.
// Unidades: metros, segundos, radianes, HP.

const DEG = Math.PI / 180;

const config = {
  // ── core (game-architect) ────────────────────────────────────────────────
  core: {
    fixedDt: 1 / 60,
    maxStepsPerFrame: 5,
    maxFrameDt: 0.25,         // un frame más largo (pestaña en segundo plano) se recorta
    seed: 1337,
    pixelRatioMax: 2,
    shadowMapSize: 2048,
  },

  // ── debug (game-architect) ───────────────────────────────────────────────
  debug: {
    statsWindow: 300,         // frames para fpsAvg / fpsP5
  },

  // ── input (controls-camera-engineer) ─────────────────────────────────────
  input: {
    stickDeadzone: 0.18,      // radial
    triggerThreshold: 0.35,   // LT/RT cuentan como "down" a partir de aquí
    doubleTapWindow: 0.28,    // s entre dos pulsaciones = doble toque
    holdThreshold: 0.25,      // s para considerar "mantener" (X revivir…)
    menuRepeatDelay: 0.4,     // s antes de autorepetir en menús
    menuRepeatRate: 0.12,     // s entre repeticiones
    mouseSensitivity: 0.0022, // rad por píxel
    lookSensitivity: 3.2,     // rad/s con el stick a fondo
    lookSensitivityAim: 1.6,
    lookCurve: 1.6,           // exponente de respuesta del stick derecho
    lookDeadzone: 0.15,       // radial, stick derecho
    lookInvertY: false,       // inversión opcional del eje vertical (RS y ratón)
    lookAccel: {              // aceleración horizontal con RS a fondo (giros rápidos; no al apuntar)
      threshold: 0.92,        // magnitud del stick a partir de la que acelera
      delay: 0.2,             // s a fondo antes de empezar a acelerar
      time: 0.35,             // s hasta alcanzar el máximo
      max: 1.7,               // multiplicador máximo
    },
    mouseAimScale: 0.6,       // sensibilidad del ratón al apuntar (fracción)
    menuStickThreshold: 0.5,  // inclinación de LS que cuenta como dirección en menús
  },

  // ── physics (physics-engineer) ───────────────────────────────────────────
  physics: {
    gravity: 22,              // m/s² (algo más que la real para que el salto sea seco)
    stepHeight: 0.35,
    skin: 0.01,
    maxSubsteps: 48,          // tope de sub-pasos horizontales por moveCapsule; por encima, barrido anti-túnel
    substepFraction: 0.5,     // longitud de sub-paso = radio × esto
    resolveIterations: 4,     // pasadas de depenetración por sub-paso
    hashCellSize: 4,
    groundSnap: 0.2,
    terminalVelocity: 40,
    groundPlane: true,        // plano de suelo implícito (boxId 0 en raycast)
    groundY: 0,
    dynamicMargin: 0.5,       // m de holgura de las hitboxes en el hash dinámico
    maxRayCells: 512,         // celdas máx. recorridas por raycast
    ledgeReach: 0.75,         // m delante de la cápsula para detectar vault/climb
    vaultMaxHeight: 1.25,
    vaultMaxDepth: 1.0,       // fondo máx. del obstáculo para saltarlo por encima
    vaultClearance: 0.6,      // hueco libre exigido sobre la cima
    vaultMaxDrop: 3.0,        // caída máx. detrás del obstáculo
    climbMaxHeight: 2.4,
  },

  // ── player (controls-camera-engineer) ────────────────────────────────────
  player: {
    radius: 0.35,
    height: 1.8,
    crouchHeight: 1.1,
    maxHp: 100,
    speed: {
      walk: 1.6,
      jog: 3.4,
      run: 4.6,               // stick a fondo (§1)
      aim: 2.2,
      crouch: 1.8,
      cover: 2.4,             // desplazamiento lateral en cobertura
    },
    accel: 28,
    decel: 34,
    airControl: 0.3,
    turnRate: 12,             // rad/s girando el cuerpo hacia la dirección de movimiento
    jump: { velocity: 7.6, coyoteTime: 0.1 },   // 6.2·√1.5: salto un 50 % más alto (~2.9 m de cima)
    vault: { maxHeight: 1.2, duration: 0.45, clearance: 0.25, exitSpeed: 3.4 },
    climb: { maxHeight: 2.4, duration: 0.8, minAirDuration: 0.35, upFraction: 0.6 },   // agarrado en el aire: duración ∝ altura que falta, [minAirDuration, duration]   // maxHeight: también tope sobre el suelo al agarrarse en el aire
    airGrab: { groundProbe: 30 },   // m de rayo hacia abajo para medir el suelo al agarrarse en el aire
    // Umbrales del stick izquierdo para el modo de locomoción
    stickIdle: 0.05,
    stickWalkMax: 0.55,       // < → walk
    stickRunMin: 0.9,         // ≥ → run; entre ambos → jog
    queryStickMin: 0.3,       // inclinación mínima para usar el stick como dirección de consultas (cobertura/saliente)
    faceMinSpeed: 0.3,        // m/s para girar el cuerpo hacia la dirección de movimiento
    aimTurnRate: 25,          // rad/s girando hacia la cámara al apuntar/disparar
    actionTurnRate: 14,       // evadir, vault, trepar, entrar en cobertura
    groundStick: 2,           // m/s hacia abajo pegado al suelo
    landMinSpeed: 4,          // m/s de caída para la pose de aterrizaje
    hardLandSpeed: 9,         // m/s de caída para sacudida/vibración
    landTime: 0.18,
    landShake: { amp: 0.012, dur: 0.2 },
    moveToSlack: 0.35,        // s extra para llegar al anclaje de cobertura antes de rendirse
    moveToSnap: 0.6,          // m: si se atasca más cerca que esto, completa la entrada
    teleportProbeHeight: 20,  // debug teleport: altura desde la que se busca el suelo
    promptInterval: 0.1,      // s entre consultas de prompts contextuales
    emptySlotPromptTime: 1.2, // s que se muestra "Vacía"
    blindFireHold: 0.35,      // s que se mantiene la pose de disparo a ciegas tras soltar RT
    grenadeGesture: 0.6,      // s del gesto de lanzar la granada (sale en el instante 0)
    headSize: 0.14,           // semilado de la hitbox de cabeza
    rumble: {                 // [strong, weak, ms]
      fire: [0.0, 0.18, 45],
      reloadPerfect: [0.25, 0.55, 140],
      reloadGood: [0.1, 0.3, 90],
      reloadFailed: [0.6, 0.2, 220],
      meleeHit: [0.55, 0.35, 120],
      cover: [0.2, 0.1, 70],
      land: [0.35, 0.2, 90],
    },
  },

  // ── camera (controls-camera-engineer) ────────────────────────────────────
  camera: {
    fov: 70,
    fovAim: 50,
    near: 0.1,
    far: 400,
    // offsets relativos al jugador (x = lateral según hombro, y = arriba, z = atrás)
    shoulder: { x: 0.55, y: 1.65, z: 2.8 },
    crouch: { x: 0.55, y: 1.30, z: 2.8 },     // agachado (L3): 0,35 m más baja que shoulder, mismo suavizado (lerpSpeed)
    aim: { x: 0.65, y: 1.6, z: 1.4 },
    coverLow: { x: 0.7, y: 1.25, z: 2.6 },
    coverHigh: { x: 0.9, y: 1.7, z: 2.6 },
    pitchMin: -70 * DEG,
    pitchMax: 60 * DEG,
    lerpSpeed: 12,            // suavizado de offsets (1/s)
    collisionRadius: 0.2,
    shakeDecay: 6,
    peekLow: { x: 0.65, y: 1.6, z: 1.6 },   // asomarse por encima de cobertura baja
    peekHigh: { x: 1.05, y: 1.65, z: 1.6 }, // asomarse por el borde de cobertura alta (lado = cover.side)
    shoulderSwapSpeed: 9,     // 1/s transición de hombro (R3)
    fovLerpSpeed: 10,
    collisionReturnSpeed: 5,  // 1/s al alejarse tras una colisión (acercarse es instantáneo)
    minDistance: 0.35,        // distancia mínima pivote→cámara
    spawnPitch: -0.12,
    fireShake: { amp: 0.004, dur: 0.08 },
    meleeShake: { amp: 0.015, dur: 0.18 },
    menuOrbit: { center: [0, 1, 0], radius: 26, height: 12, speed: 0.06 },
  },

  // ── cover (controls-camera-engineer + physics-engineer) ──────────────────
  cover: {
    lowHeight: 1.0,           // cobertura media (§13)
    highHeight: 2.2,          // cobertura alta (§13)
    lowMax: 1.4,              // caja con topY <= lowMax cuenta como 'low'
    snapDistance: 2.5,        // distancia máx. para pegarse con A
    snapSpeed: 4.6,           // m/s corriendo hacia la cobertura (= speed.run, sin slide)
    edgePeekMargin: 0.3,
    swatMaxGap: 1.5,          // hueco mayor → deslizar a la contigua (§1)
    slideAdjacentMaxGap: 6.0,
    exitStickHold: 0.15,      // s tirando del stick hacia atrás para salir
    // comportamiento (controls-camera-engineer)
    exitStickAway: 0.6,       // componente del stick alejándose de la cobertura para salir (y A+atrás)
    exitStickMin: 0.5,
    transferStickMin: 0.5,    // componente lateral para SWAT / deslizar a la contigua con A
    moveStickMin: 0.2,        // componente lateral mínima para desplazarse por el borde
    refreshDistance: 0.6,     // m extra al re-consultar la cobertura mientras te desplazas
    swatSpeed: 7,             // m/s de la transferencia SWAT
    swatMinTime: 0.45,
    swatBulge: 0.35,          // m de abombamiento hacia fuera de la trayectoria
    adjacentSpeed: 6,
    adjacentMinTime: 0.35,
    adjacentBulge: 0.45,
    // clasificación/geometría (physics-engineer)
    coverMinHeight: 0.8,      // sin tag 'cover', una caja es cobertura si su altura sobre los pies ∈ [min, max]
    coverMaxHeight: 2.6,
    maxAngle: 60 * DEG,       // desviación máx. entre la dirección pedida y −normal de la cara
    minFaceWidth: 0.4,
    edgeInset: 0.2,           // el anclaje no pasa de tMin+inset / tMax−inset
    edgeEpsilon: 0.05,        // tolerancia para atLeftEdge/atRightEdge
    mergeGap: 0.05,           // cajas coplanares a menos de esto se fusionan en una sola cara
    adjacentDepthTol: 0.5,    // |Δplano| máx. para cobertura contigua
    swatDepthTol: 1.5,        // |Δplano| máx. para SWAT
    swatMinGap: 0.5,          // hueco mínimo para SWAT
    probeHeight: 0.5,         // altura (sobre los pies) de los rayos de oclusión/paso
  },

  // ── weapons (gameplay-programmer) — GDD §7 ───────────────────────────────
  weapons: {
    assaultRifle: {
      hip: { range: 22, near: 1.6 * DEG, far: 4 * DEG },
      kick: { up: 0.32 * DEG, side: 0.12 * DEG, keep: 0.3 },
      name: 'Rifle de asalto',
      damage: 20,
      fireRate: 10,           // disparos/s
      auto: true,
      magSize: 60,
      reserve: 240,           // (prov.)
      reloadTime: 2.2,        // (prov.)
      activeWindow: [0.45, 0.6],   // fracción 0..1 de la recarga: "perfecta" (prov.)
      goodWindow: [0.35, 0.75],    // "buena", contiene a la perfecta (prov.)
      range: 120,
      spread: 1.2 * DEG,
      spreadAim: 0.4 * DEG,
      headshotMult: 2.0,      // (prov.)
      swapTime: 0.45,
    },
    pistol: {
      hip: { range: 16, near: 1.5 * DEG, far: 4.2 * DEG },
      kick: { up: 0.9 * DEG, side: 0.2 * DEG, keep: 0.15 },
      name: 'Pistola',
      damage: 35,
      fireRate: 4,            // semi: tope de cadencia (prov.)
      auto: false,
      magSize: 12,
      reserve: 72,            // (prov.)
      reloadTime: 1.5,        // (prov.)
      activeWindow: [0.4, 0.58],   // (prov.)
      goodWindow: [0.3, 0.72],     // (prov.)
      range: 80,
      spread: 0.8 * DEG,
      spreadAim: 0.25 * DEG,
      headshotMult: 2.0,      // (prov.)
      swapTime: 0.35,
    },
    // Armas de la tienda (ranura 1). pellets/falloff: escopeta; projectile: lanzacohetes; moveMult: peso.
    shotgun: {
      hip: { range: 11, near: 5 * DEG, far: 7 * DEG },
      kick: { up: 2.6 * DEG, side: 0.5 * DEG, keep: 0.2 },
      name: 'Escopeta', damage: 16, pellets: 9, falloffStart: 8, falloffEnd: 20, falloffMin: 0.25,
      fireRate: 1.3, auto: true, magSize: 8, reserve: 48, reloadTime: 2.4,
      activeWindow: [0.48, 0.6], goodWindow: [0.36, 0.74], range: 40,
      spread: 5 * DEG, spreadAim: 3.4 * DEG, headshotMult: 1.5, swapTime: 0.5,
    },
    sniper: {
      hip: { range: 9, near: 2.5 * DEG, far: 6 * DEG },
      kick: { up: 2.2 * DEG, side: 0.4 * DEG, keep: 0.15 },
      name: 'Francotirador', short: 'Franco', damage: 170, fireRate: 0.9, auto: false, magSize: 5, reserve: 35, reloadTime: 2.6,
      activeWindow: [0.5, 0.6], goodWindow: [0.4, 0.72], range: 160, pierce: 2,
      spread: 4 * DEG, spreadAim: 0.02 * DEG, headshotMult: 2.5, swapTime: 0.6, fovAim: 24,
    },
    hmg: {
      hip: { range: 18, near: 2.2 * DEG, far: 4.6 * DEG },
      kick: { up: 0.26 * DEG, side: 0.22 * DEG, keep: 0.4 },
      name: 'Ametralladora pesada', short: 'Pesada', damage: 19, fireRate: 15, auto: true, magSize: 150, reserve: 450, reloadTime: 4.2,
      activeWindow: [0.5, 0.6], goodWindow: [0.4, 0.72], range: 110,
      spread: 2.6 * DEG, spreadAim: 1.1 * DEG, headshotMult: 1.7, swapTime: 0.8, moveMult: 0.7,
    },
    launcher: {
      hip: { range: 16, near: 0.8 * DEG, far: 2.5 * DEG },
      kick: { up: 3.0 * DEG, side: 0.6 * DEG, keep: 0.2 },
      name: 'Lanzacohetes', short: 'Cohetes', damage: 340, fireRate: 0.8, auto: false, magSize: 1, reserve: 8, reloadTime: 2.6,
      activeWindow: [0.5, 0.62], goodWindow: [0.38, 0.75], range: 160,
      spread: 0.6 * DEG, spreadAim: 0.1 * DEG, headshotMult: 1, swapTime: 0.8, moveMult: 0.85,
      projectile: { kind: 'rocket', speed: 38, gravity: 0, radius: 4.2, life: 5 },
    },
    startSlots: ['assaultRifle', null, 'pistol'],
    // Boca del cañón en la simulación (no se lee object3d): x lateral según hombro, y altura
    // desde los pies (yLow agachado / cobertura baja sin asomar), z hacia la mira. (prov.)
    // edgeX: salida lateral en el extremo de una cobertura alta · wallGap: m que se queda antes de un muro · lowLift: m de más al comprobar agachado
    muzzleOffset: { x: 0.22, y: 1.42, yLow: 1.0, z: 0.7, edgeX: 0.34, wallGap: 0.06, lowLift: 0.06 },
    spreadMove: { jog: 1.25, run: 1.6, air: 2, crouchStill: 0.8 },   // × dispersión según movimiento
    spreadCoverPeekMult: 0.75,  // en cobertura asomado / apuntando por encima (prov.)
    spreadBlindFireMult: 2.5,   // disparo a ciegas desde cobertura (prov.)
    sameHitTolerance: 0.05,     // m: el rayo desde la boca "llega" al punto de la mira (técnico)
    headshotImpactColor: 0xff3030, // color del fx 'impact' en headshot (fx:spawn.color)
  },

  // ── activeReload (gameplay-programmer) — GDD §7 ──────────────────────────
  // Zonas por arma en weapons.<id>: activeWindow = perfecta (estrecha) DENTRO de goodWindow = buena.
  // Fuera de goodWindow = fallida. Un solo intento por recarga.
  activeReload: {
    perfectDamageMult: 1.10,  // +10% daño
    perfectBuffDuration: 5,   // s
    perfectSpeedMult: 0.5,    // perfecta también acelera: tiempo restante × 0.5 (prov.)
    goodSpeedMult: 0.7,       // buena: tiempo restante × 0.7, sin bonus de daño (prov.)
    failedJamTime: 1.5,       // encasquillada
  },

  // ── melee (gameplay-programmer) ──────────────────────────────────────────
  // ── hipfire (gameplay-programmer) — disparo desde la cadera; alcance y dispersión por arma: weapons.<arma>.hip
  hipfire: {
    circleRadius: 0.235,      // radio del círculo, en fracción de la altura de la pantalla
    stickiness: 1.5,          // m de ventaja del objetivo actual frente a otro más cercano
  },

  // ── recoil — cuánto empuja la mira cada disparo del jugador; fuerza por arma: weapons.<arma>.kick
  //    { up: hacia arriba, side: a los lados (máx.), keep: fracción que NO vuelve sola y hay que corregir }
  recoil: {
    scale: 1,                 // todo el retroceso a la vez: 0 = sin retroceso
    rise: 30,                 // 1/s: rapidez del golpe
    recover: 7,               // 1/s: rapidez con la que la mira vuelve
    hipMult: 0.25,            // sin apuntar: solo se nota, y vuelve entero
    crouchMult: 0.8,          // agachado
    coverMult: 0.7,           // asomado desde una cobertura
  },

  // ── vaultKick (gameplay-programmer) — patada al pasar por encima de una cobertura
  vaultKick: {
    damage: 50, stun: 1.5, noStun: ['brute'],   // los jefes nunca se aturden
    at: 0.5,                  // fracción del salto en la que golpea
    reach: 1.4,               // m alrededor del punto de caída
    heightTolerance: 1.2,
  },

  melee: {
    damage: 50,               // (prov.)
    range: 1.6,
    arc: 70 * DEG,
    duration: 0.6,
    hitTime: 0.2,             // s desde el inicio del golpe
    cooldown: 0.3,            // s tras terminar el golpe
    targetRadius: 0.4,        // radio supuesto del objetivo si no tiene `radius`
    heightTolerance: 1.2,     // m de diferencia vertical máx. entre pecho y objetivo
    chestHeight: 1.2,         // m desde los pies (origen del golpe)
  },

  // ── grenades (gameplay-programmer) — LB: mantener = ver la trayectoria, soltar = lanzar ──
  grenades: {
    start: 2, max: 4, cooldown: 0.9, speed: 17, up: 4.2, gravity: 18, fuse: 1.7,
    damage: 220, radius: 5, bounce: 0.35,
    preview: {                // trayectoria (src/combat/grenadeArc.js)
      delay: 0.15,            // s de LB mantenido hasta mostrarla (un toque rápido no la enseña)
      color: 0xffa050,
      spacing: 0.45, skip: 0.9, maxDots: 80,        // m entre puntos, m sin puntos junto a la mano
      dotMin: 0.03, dotMax: 0.15, dotPerMeter: 0.006,
      ringWidth: 0.12, wall: 0.5, spot: 0.7,        // m: borde del alcance, su altura y marca del centro
    },
  },

  // ── targets (level-designer) — dianas de prueba de la Fase 1a ────────────
  targets: {
    hp: 100,
    respawn: 3,               // s caída hasta volver a levantarse
    fallTime: 0.35,
    riseTime: 0.5,
    hitWobble: 0.07,          // fracción de setDown al recibir un impacto sin morir
    hitWobbleTime: 0.18,      // s
  },

  // ── level (level-designer) ───────────────────────────────────────────────
  level: {
    map: 'outpost',
    size: 90,
    fog: { color: 0x7a5446, near: 35, far: 170 },
    showDebugMarkers: true,
    uvTile: 2,                // m por baldosa de la textura de rejilla (UV en espacio de mundo)
    sky: { zenith: 0x24304f, horizon: 0xd9844f, ground: 0x2a2026, sunGlow: 0xffb36b, radius: 320 },
    hemi: { sky: 0xffd6b8, ground: 0x4a3a42, intensity: 1.7 },
    sun: {
      color: 0xffbc80, intensity: 2.8,
      dir: [-0.74, 0.56, 0.36],   // hacia el sol (oeste, bajo: atardecer)
      shadowExtent: 66,           // semilado de la cámara de sombra (cubre el mapa en diagonal)
      shadowBias: -0.0004, shadowNormalBias: 0.04,
    },
    fabLights: { color: 0x9fe8ff, intensity: 90, angle: 0.55, penumbra: 0.6, height: 7 },
    markerOpacity: 0.35,
  },

  // ── anim (animation-engineer y animadores) ───────────────────────────────
  anim: {
    crossfade: 0.2,           // s por defecto entre estados
    upperCrossfade: 0.12,
    aimBlendSpeed: 10,
    footstepMinSpeed: 0.5,
    // poses de torso con arma (weapon-animator, src/anim/weapons/). [px,py,pz,rx,ry,rz] en el marco de la mira.
    weapons: {
      breath: { freq: 0.28, aim: 0.0025, ready: 0.008 },   // Hz, amplitud (m / rad)
      recoil: {               // back/up: impulsos del muelle; wrist/yaw/roll/chest: patada visual (rad)
        assaultRifle: { back: 0.9, up: 1.4, kickTime: 0.09, wrist: 0.05, yaw: 0.015, roll: 0.03, chest: 0.02 },
        pistol:       { back: 1.1, up: 2.4, kickTime: 0.14, wrist: 0.22, yaw: 0.01, roll: 0.02, chest: 0.015 },
      },
      reload: {               // claves de curva [t, v, …] sobre la fracción de la recarga
        assaultRifle: {
          tilt: [-0.04, 0.06, 0.04, 0.25, 0.2, 0.5],
          tiltKeys: [0, 0, 0.12, 1, 0.82, 1, 1, 0],
          toMag: [0, 0, 0.15, 1, 0.75, 1, 0.9, 0],
          away: [0.2, 0, 0.32, 1, 0.45, 1, 0.57, 0],
          magOut: [0.18, 0, 0.26, 1, 0.5, 1, 0.6, 0],
          pouch: [-0.18, 0.95, 0.02], drop: 0.25, insertAt: 0.62,
        },
        pistol: {
          tilt: [-0.02, 0.08, 0.06, 0.35, 0.35, 0.25],
          tiltKeys: [0, 0, 0.1, 1, 0.85, 1, 1, 0],
          toMag: [0, 0, 0.12, 0.6, 0.22, 0, 0.42, 1, 0.68, 1, 0.82, 0],
          away: [0.18, 0, 0.28, 1, 0.45, 1, 0.55, 0],
          magOut: [0.1, 0, 0.2, 1, 0.5, 1, 0.58, 0],
          pouch: [-0.14, 0.98, -0.04], drop: 0.35, insertAt: 0.6,
        },
      },
      activeReload: {
        punchTime: 0.25, perfectPunch: 1.4, goodPunch: 0.9,
        jamShake: 0.06, jamShakeFreq: 38, jamRoll: 0.35, jamHitFreq: 2.2,
      },
      stow: {                 // cambio de arma: hacia dónde se guarda (offset sobre 'low')
        assaultRifle: { offset: [0.06, 0.18, 0.2, 1.1, 0.5, 0.6], twist: -0.25, shrug: 0.2 },
        pistol:       { offset: [0.1, -0.12, 0.12, -0.6, 0.1, 0], twist: -0.1, shrug: 0 },
      },
      melee: {                // wind = recoger, strike = golpe; leftHand: la izq. sigue en el arma
        assaultRifle: { wind: [0.05, 0.08, 0.12, -0.2, -0.5, 0], strike: [-0.12, 0.1, -0.3, -0.9, 0.5, 0], chestTwist: 0.15, leftHand: true },
        pistol:       { wind: [0.08, 0.22, 0.18, 0.9, -0.2, 0.2], strike: [-0.02, -0.12, -0.32, -1.1, 0.25, -0.2], chestTwist: 0.2, leftHand: false },
      },
    },
    playbackRef: {            // velocidad (m/s) a la que el clip va a ×1 (respaldo: el rig mide la zancada real)
      walk: 1.6,
      run: 4.6,
    },
    // núcleo (animation-engineer): rig, capas, IK. Ver cabecera de src/anim/core/characterRig.js
    core: {
      locoClips: ['Walk', 'Run'],   // clips calibrados (zancada y contactos) y sincronizados en fase
      idleToWalk: [0.05, 0.6],  // m/s: mezcla Idle→Walk
      strafeMaxHips: 70 * DEG,  // giro máx. de caderas hacia la dirección de marcha
      backpedalAngle: 110 * DEG, // a partir de aquí el ciclo se reproduce hacia atrás
      poseSmoothing: 30,        // 1/s: suavizado de aditivos por hueso y cadera
      holdBlendSpeed: 16,       // 1/s: suavizado de la pose del arma
      ikBlendSpeed: 12,         // 1/s: suavizado de pesos de IK
      aimYawMax: 85 * DEG,
      aimPitchMin: -70 * DEG,
      aimPitchMax: 70 * DEG,
      aimYawSplit: [0.2, 0.25, 0.25, 0.15, 0.15],   // spine, spine1, spine2, neck, head (suma 1)
      aimPitchSplit: [0.25, 0.25, 0.25, 0.1, 0.15],
      headLook: 0.8,            // la cabeza sigue la mira aunque el torso no apunte
      elbowPole: [0.5, -0.7, 0.35], // polo del codo respecto al hombro (x hacia fuera, m)
      recoil: { stiffness: 260, damping: 24, back: 0.9, up: 1.6 },   // impulsos (m/s, rad/s) por disparo
      fingerCurl: { axis: 'z', amount: [0.9, 1.1, 0.8], thumb: 0.5, right: 1, left: 1 },
      // Pose del arma por id: [px, py, pz, rx, ry, rz] del grip respecto al pecho (spine2), en el marco
      // de la mira (m, rad; Euler YXZ; −Z delante). stance = giro de columna (rad, − = hombro izq. adelante).
      hold: {
        assaultRifle: {
          aim:   [0.11, 0.07, -0.27, 0, 0, 0],
          ready: [0.08, -0.2, -0.24, -0.35, 0.3, 0.15],
          low:   [0.12, -0.36, -0.14, -0.85, 0.55, 0.35],
          stance: { aim: -0.7, ready: -0.35 },
          protract: { aim: 0.35, ready: 0.2 },   // adelanto de la clavícula izq. (rad)
        },
        pistol: {
          aim:   [0.04, 0.0, -0.42, 0, 0, 0],
          ready: [0.1, -0.2, -0.3, -0.5, 0.15, 0],
          low:   [0.2, -0.42, -0.06, -1.2, 0.1, 0],
          stance: { aim: -0.2, ready: -0.1 },
          protract: { aim: 0.15, ready: 0.05 },
        },
      },
      // Agarre de cada mano en espacio del arma: wrist = muñeca respecto al anclaje (grip/support),
      // finger = dirección muñeca→nudillos, palm = normal de la palma.
      grip: {
        default: {
          right: { wrist: [0.03, -0.035, 0.075], finger: [-0.35, 0.3, -1], palm: [-1, -0.2, 0] },
          left:  { wrist: [-0.03, -0.06, 0.05], finger: [0.3, 0.35, -1], palm: [1, 0, 0] },
        },
        pistol: {
          left:  { wrist: [-0.045, -0.05, 0.05], finger: [0.6, 0.2, -1], palm: [1, 0.3, 0] },
        },
      },
      fireHold: 0.22,           // s que dura el estado 'fire' tras el último disparo
      reloadInsertPhase: 0.62,  // fracción de la recarga en que se emite anim:reload:insert (por defecto)
      crouchHips: -0.36,        // m
      coverLowHips: -0.42,
    },

    // cobertura (cover-animator): src/anim/cover/. Unidades m, s, rad. "Marco de la pared": +X = derecha del
    // jugador mirando a la pared, −Z = hacia la pared (la pared está a −0.36 del anclaje). En cobertura el
    // personaje se gira π (espalda a la pared); asomándose gira de cara a la mira.
    cover: {
      // Geometría del Xbot en Idle (espacio de personaje, medida) para el IK analítico de piernas.
      legs: {
        hips: [0.002, 1.025, -0.017],
        hipJoint: [[0.080, -0.066, 0.026], [-0.083, -0.067, 0.015]],   // [derecha, izquierda] respecto a la cadera
        thigh: 0.442, shin: 0.442, ankleH: 0.087,
        restThigh: [0.066, -0.436, -0.033],   // dirección muslo en Idle (pierna derecha; la izquierda es el espejo en x)
        restShin: [0.070, -0.436, 0.043],
      },
      // Pose por altura × (agazapado | asomado). drop = bajada de cadera, back = cadera hacia la pared,
      // lean = inclinación del tronco hacia delante del cuerpo (rad), headUp = cabeza arriba (rad),
      // footW = semianchura de pisada, footF = pie por delante de la cadera, gun = [subir arma (rad), x, y, z] sobre 'ready'.
      high:     { drop: 0.06, back: 0.17, lean: 0.10, headUp: 0.0,  footW: 0.17, footF: 0.02, gunPitch: 1.55, gunYaw: 0.0, gunY: 0.02 },
      low:      { drop: 0.68, back: 0.17, lean: 1.25, headUp: -0.3, footW: 0.19, footF: 0.06, gunPitch: 0.3,  gunYaw: 1.2, gunY: 0.0 },
      peekHigh: { drop: 0.04, back: -0.12, lean: 0.0,  headUp: 0.0,  footW: 0.17, footF: 0.0,  gunPitch: 0.0,  gunYaw: 0.0, gunY: 0.0 },
      peekLow:  { drop: 0.16, back: 0.0,  lean: 0.1,  headUp: 0.0,  footW: 0.19, footF: 0.0,  gunPitch: 0.0,  gunYaw: 0.0, gunY: 0.0 },
      bodyBackZ: 0.17,          // z (marco de personaje, Idle) de la superficie de la espalda; lo que sobresalga (mochila…) se descuenta de `back`
      headComp: 0.3,            // fracción de la inclinación del tronco que la cabeza devuelve (mira al frente)
      peekShift: 0.32,          // m que se adelanta la cadera hacia el borde al asomarse en alta
      peekClear: 0.12,          // m mínimos de la boca del cañón sobre el borde al asomarse por encima (cobertura baja)
      peekLiftMax: 0.4,         // m máx. que se sube el cuerpo para cumplirlo (apuntando hacia abajo)
      peekRoll: 0.18,           // rad de inclinación lateral del tronco al asomarse en alta
      // Entrada: impacto y giro hasta quedar con la espalda a la pared (s desde la llegada)
      entry: { impactDrop: 0.10, impactTime: 0.28, squatStart: 0.05, squatTime: 0.38, turnStart: 0.08, turnTime: 0.32, handTime: 0.3, braceDist: 0.9 },
      // Desplazamiento lateral (paso de lado): amplitud de zancada, elevación y velocidad mínima para cadenciar
      step: { amp: 0.15, lift: 0.07, minSpeed: 0.12 },
      // SWAT y deslizamiento a la contigua (carrera agachada hacia la dirección de marcha)
      dash: {
        swat:  { drop: 0.40, lean: 0.70, amp: 0.34, lift: 0.15, footW: 0.13 },
        slide: { drop: 0.30, lean: 0.45, amp: 0.34, lift: 0.15, footW: 0.13 },
        headTurn: 25,           // 1/s: suavizado del rumbo
      },
      // Disparo a ciegas: arma por encima del borde (baja) o por el extremo (alta)
      blind: { lowLeanLess: 0.1, lowClear: 0.17, lowX: 0.15, wallZ: -0.28, highReach: 0.40, highShift: 0.03, highY: 1.28, pitch: 0.15 },
    },

    // locomoción (locomotion-animator): src/anim/locomotion/. Unidades m, s, rad.
    locomotion: {
      // Velocidad media (m/s) del pie apoyado de cada clip a ×1, medida con el tobillo en el suelo (la que
      // mide el núcleo subestima la del Run). La cadencia se deduce de aquí: cero patinaje.
      contactSpeed: { walk: 1.54, run: 3.65 },
      fade: { vault: 0.07, climb: 0.08, jump: 0.06 },   // s de crossfade de entrada (el rig usa 0.2 s)
      handLead: 0,              // s de adelanto de los puntos de agarre (0 es lo que menos error da: el hombro ya se filtra)
      lead: 0.065,              // s de adelanto de la pose en vault/trepar (compensa el suavizado de aditivos)
      blend: [1.75, 3.1],       // m/s: Walk puro hasta [0], Run puro desde [1]
      leanRun: 0.1,             // rad de inclinación extra del tronco a velocidad máxima de carrera
      // Arranque (inclina hacia delante) y frenada (contrapeso hacia atrás): ∝ (v − v filtrada)
      lean: { rate: 7, gain: 0.07, maxFwd: 0.2, maxBack: 0.22, headComp: 0.5 },
      // Inclinación lateral en curvas al correr: ∝ velocidad de giro × velocidad
      bank: { rate: 9, smooth: 12, gain: 0.032, max: 0.16, minSpeed: 1.6 },
      // Giro en el sitio con pasos (cuerpo quieto y yaw cambiando)
      turnSteps: { minRate: 1.3, maxRate: 4, maxSpeed: 0.45, stepSpeed: [0.45, 1.0] },
      crouch: { depth: -0.4, back: 0.11, lean: 0.32 },
      air: {
        stretchTime: 0.14,      // s de extensión al despegar
        tuckTime: 0.3,          // s hasta recoger las piernas
        fallRef: 8,             // m/s de caída para la pose de caída completa
      },
      land: {
        fade: 0.05,
        speeds: [3, 12],        // m/s de caída: aterrizaje suave → fuerte
        minImpact: 0.25,
        dip: [0.1, 0.4],        // m de bajada de cadera (suave, fuerte)
        down: 0.05,             // s hasta el punto más bajo
        recover: [0.14, 0.34],  // s totales de recuperación (suave, fuerte)
      },
      vault: { coverHeight: 1.0, span: 2.0, legLead: 0.1, handAhead: 0.62, hipsClear: 0.46, pitch: 1.15, tuckThigh: 2.0, tuckShin: -2.5 },
      climb: { height: 2.2, span: 0.9, reachHips: 0.22, bentHips: 0.42, handAhead: 0.5, handSide: 0.23 },
      // Esqueleto Xbot medido en reposo (espacio de personaje, m): para llevar las manos a un punto.
      arm: {
        upper: 0.278, fore: 0.283, hipsY: 1.025, shoulderX: 0.152, shoulderY: 0.381,
        spineSeg: [0.101, 0.101, 0.092, 0.087],   // cadera→spine→spine1→spine2→hombro (alturas)
        pole: [0.55, -0.6, 0.45],                 // hacia dónde se dobla el codo (x hacia fuera)
        restU: { l: [-0.234, -0.972, 0.004], r: [0.202, -0.979, -0.022] },
        restF: { l: [-0.117, -0.975, -0.187], r: [0.167, -0.975, -0.145] },
      },
    },
  },

  // ── classes (gameplay-programmer; color: character-artist) — GDD §3 ──────
  classes: {
    // color/accessory: character-artist (ver cabecera de src/assets/models.js)
    // perks: ventaja permanente de clase (la aplican player, economy y fortifications).
    medic:   { id: 'medic',   name: 'Médico',          color: 0x3fbf6f, accessory: 'medpack',
      perks: { maxHp: 1.25, regen: 1.6 } },
    support: { id: 'support', name: 'Apoyo',           color: 0xf08419, accessory: 'ammo',
      perks: { reserve: 1.5, grenades: 2 } },
    engineer:{ id: 'engineer',name: 'Ingeniero',       color: 0xf0c419, accessory: 'hardhat',
      perks: { fortCost: 0.8, fortHp: 1.25, repair: 1.5 } },
    recon:   { id: 'recon',   name: 'Reconocimiento',  color: 0x2a4fa0, accessory: 'antenna',
      perks: { speed: 1.12, headshot: 1.25 } },
  },
  classOrder: ['medic', 'support', 'engineer', 'recon'],

  // ── difficulties (gameplay-programmer) — GDD §2 ──────────────────────────
  // Fácil = todo a la mitad; Insano = vida ×3 y daño ×3.
  difficulties: {
    facil:   { id: 'facil',   name: 'Fácil',   enemyHp: 0.5, enemyDamage: 0.5, points: 1.0 },
    normal:  { id: 'normal',  name: 'Normal',  enemyHp: 1.0, enemyDamage: 1.0, points: 1.0 },
    dificil: { id: 'dificil', name: 'Difícil', enemyHp: 1.5, enemyDamage: 1.5, points: 1.5 },
    insano:  { id: 'insano',  name: 'Insano',  enemyHp: 3.0, enemyDamage: 3.0, points: 2.0 },
  },
  difficultyOrder: ['facil', 'normal', 'dificil', 'insano'],
  defaultDifficulty: 'normal',

  // ── hud (ui-hud-designer) ────────────────────────────────────────────────
  hud: {
    hitmarker: {              // sobre el enemigo, uno por enemigo y disparo
      time: 0.18, timeStrong: 0.32,   // s visible: normal / cabeza o baja
      refDistance: 9,         // m a los que mide su tamaño base; más lejos encoge, más cerca crece
      minScale: 0.4, maxScale: 1.8, pool: 24,
    },
    promptFade: 0.15,
    reloadBarWidth: 220,      // px de referencia a 720p (escala con la ventana)
    ammoLowFraction: 0.25,
    lowHpFraction: 0.3,       // barra de vida en rojo pulsante por debajo de esta fracción
    reloadResultHold: 0.45,   // s que sigue visible el resultado de la recarga activa tras terminar
  },

  // ── fx (vfx-artist) ──────────────────────────────────────────────────────
  fx: {
    tracerPool: 128,
    tracerSpeed: 220,         // m/s
    tracerLength: 3,
    muzzleFlashTime: 0.05,
    impactPool: 64,
    impactLife: 0.4,
    sparkCount: 6,
    // Trazadoras (cinta orientada a cámara, InstancedMesh)
    tracerWidth: 0.05,        // m
    tracerMaxDist: 80,        // m, si el payload no trae `end`
    tracerColor: 0xffc070,
    // Fogonazo + destellos (billboards aditivos, InstancedMesh) y luz compartida
    flashPool: 96,
    muzzleSize: 0.45,         // m
    muzzleMinFrames: 2,       // frames visibles como mínimo
    muzzleColor: 0xffb050,
    muzzleLightIntensity: 6,
    muzzleLightDistance: 7,   // m
    muzzleLightTime: 0.06,    // s
    impactFlashSize: 0.3,     // m
    // Chispas (Points, buffer fijo)
    sparkPool: 512,
    sparkSize: 0.07,          // m
    sparkSpeed: 5.5,          // m/s
    sparkLife: 0.35,          // s (±30 %)
    sparkGravity: 14,         // m/s²
    sparkDrag: 3,             // 1/s
    sparkColor: 0xffd27a,
    meleeSparkColor: 0xffffff,
    // Marcas de impacto (pool circular de quads)
    decalPool: 64,
    decalSize: 0.16,          // m
    decalLife: 14,            // s (se encogen el último segundo)
    // Recarga activa perfecta
    activeReloadColor: 0x9fd8ff,
    activeReloadSize: 0.7,    // m
    activeReloadHeight: 1.3,  // m sobre los pies si el payload no trae pos
  },
  // ── horde (gameplay-programmer) — GDD §2 y §14 ───────────────────────────
  horde: {
    waves: 50,
    firstPrepTime: 45,        // s de la primera preparación
    prepTime: 30,
    readyHold: 0.6,           // s manteniendo D-pad ↑ para empezar ya
    recapTime: 4,             // s de aviso «oleada superada» antes de la preparación
    startPoints: 1000,
    // Enemigos de la oleada N: base + perWave·N (siempre más que en la anterior); los jefes van aparte
    sizeBase: 16, sizePerWave: 3.7,
    // Escuadras: entran juntas y por la misma puerta; ocupan tantos huecos como miembros
    squads: [
      { from: 1, weight: 4, members: ['rifleman', 'rifleman', 'assault'] },
      { from: 3, weight: 3.4, members: ['rifleman', 'assault', 'rifleman', 'assault'] },
      { from: 6, weight: 2.4, members: ['assault', 'assault', 'assault'] },
    ],
    bossEscortMaxCost: 1.2,   // la escolta de un jefe es numerosa pero ligera: solo tipos con cost ≤ esto
    maxAliveBase: 13, maxAlivePerWave: 0.9, maxAliveCap: 48,
    spawnIntervalStart: 1, spawnIntervalMin: 0.22, spawnIntervalPerWave: 0.03, packInterval: 0.15, squadSize: 4,
    // Escalado por oleada (se multiplica por la dificultad)
    hpPerWave: 0.055, damagePerWave: 0.016, speedPerWave: 0.004,
    bonusBase: 300, bonusPerWave: 50, bonusNoLoss: 0.25,
    headshotBonus: 0.5, meleeBonus: 0.25,
    markLast: 4,              // con ≤ N enemigos vivos se marcan en pantalla
    saveKey: 'horda.save.v1',
    // Entradas activas desde la oleada N
    spawnFrom: { north: 1, east: 3, west: 6, south: 9 },   // 'south' solo existe en los mapas de 4 entradas
    // Los primeros jefes llegan debilitados: fracción de vida y daño en la oleada 5 → 1 en `rampTo`
    bossRamp: { hp: 0.4, damage: 0.5, rampFrom: 5, rampTo: 20 },
    bosses: { every: 5, order: ['coloso', 'matriarca', 'ariete'], final: ['coloso', 'matriarca'] },
  },

  // ── vitals (gameplay-programmer) — vida del jugador en la horda ──────────
  vitals: { regenDelay: 4, regenRate: 28, hitShake: { amp: 0.012, dur: 0.18 } },

  // ── enemies (ai-engineer) — GDD §8. targets: peso base por tipo de objetivo (§9) ─
  enemies: {
    maxPerType: 60,
    retarget: 0.5, hysteresis: 1.2, losInterval: 0.2, flinchFraction: 0.3, flinchTime: 0.35,
    corpseTime: 1.6, spawnTime: 0.6, turnRate: 9, coverSearch: 8, muzzleY: 1.35,
    navBudget: 12000,         // nodos de navegación recalculados por paso fijo (reparte el coste en mapas grandes)
    // Turnos de ataque: cuántos pueden disparar a la vez AL JUGADOR (los demás se mueven, se cubren o esperan)
    turns: { base: 3, perWave: 0.09, max: 7, wait: [0.15, 0.4] },
    // Cuerpo de los soldados (src/ai/humanRig.js): zancadas (m por ciclo), inclinación al correr y arma respecto al pecho
    human: { walkSpeed: 1.7, runSpeed: 4.4, walkStride: 1.5, runStride: 3.1, lean: 0.2, kneelDrop: 0.42, kick: 0.05, kickTime: 0.08,
      gun: { ready: [0.1, 0.0, -0.24], readyRot: [-0.55, 0.5, 0.1], aim: [0.13, 0.2, -0.28], aimRot: [0, 0, 0], grip: [0, -0.04, 0.05], support: [-0.01, 0.0, -0.3] } },
    // Rutas alternativas por mapa: cada grupo sigue una. cost = recargo por paso en los pasillos ya usados (recto = 10)
    lanes: { count: 4, radius: 3, cost: 9, free: 9, near: 9, follow: 3, weights: [0.31, 0.25, 0.23, 0.21], group: [2, 4] },
    // Avance irregular: vaivén lateral (m, s), cambios de ritmo y quiebro al recibir un disparo
    sway: { amp: [0.5, 1.7], period: [3.5, 7], fade: [3, 9] },
    pace: { range: [0.8, 1.2], every: [1.2, 3] },
    dodge: { time: 0.42, speed: 1.25, cooldown: [1.6, 3] },
    direct: 4.5,              // m: a esta distancia, y sin obstáculos, va directo al objetivo
    strafeFire: 0.35,         // fracción de la velocidad al andar de lado mientras dispara
    bound: { every: [2.5, 6], maxDist: 38, gain: 3, hold: [1.6, 3.4] },   // salto de cobertura en cobertura: s, m, m que debe ganar, s
    elevatedReach: 2.4,       // m de altura extra que alcanza el cuerpo a cuerpo (nadie está a salvo subido a una caja)
    types: {
      grunt: { name: 'Rasero', ai: 'ranged', dodge: true, hp: 110, speed: 3.4, radius: 0.42, height: 1.8, points: 50, cost: 1, from: 1, weight: 5.5,
        prefer: [8, 17], damage: 5, burst: 5, fireRate: 7, pause: [1.2, 2.2], windup: 0.35, spread: 2.4 * DEG, range: 45, useCover: true,
        targets: { player: 1, turret: 0.7, sentry: 0.7, decoy: 0.7, barrier: 0 } },
      runner: { name: 'Corredor', ai: 'melee', dodge: true, hp: 55, speed: 6.2, radius: 0.36, height: 1.5, points: 30, cost: 0.6, from: 1, weight: 6,
        damage: 12, reach: 1.5, windup: 0.28, attackCd: 0.9,
        targets: { player: 1, turret: 0.45, sentry: 0.45, decoy: 0.7, barrier: 0 } },
      sniper: { name: 'Tirador', ai: 'sniper', hp: 95, speed: 3, radius: 0.38, height: 1.9, points: 80, cost: 2, from: 3, weight: 1.6, max: 3,
        prefer: [24, 36], damage: 28, aimTime: 1.6, lockTime: 0.35, postTime: 12, postMax: 40,
        // Tras disparar cambia de sitio (s) y se acerca (×closeIn, mín. minRange); al final de la oleada va a por ti (huntRange)
        reposition: [0.9, 1.6], closeIn: 0.85, minRange: 14, huntRange: 11, pause: [2.6, 4], spread: 0.25 * DEG, range: 90,
        targets: { player: 1.4, turret: 0.6, sentry: 0.8, decoy: 0.25, barrier: 0 } },
      brute: { name: 'Bruto', ai: 'brute', sway: 0.4, hp: 620, speed: 2.6, radius: 0.62, height: 2.4, points: 200, cost: 4, from: 7, weight: 1.5, armor: 0.15,
        damage: 30, reach: 2.2, windup: 0.5, attackCd: 1.4, fortMult: 3,
        shotDamage: 7, pellets: 6, shotSpread: 5 * DEG, shotRange: 13, shotCd: 2.6,
        targets: { player: 0.8, turret: 1.3, sentry: 1.3, decoy: 1, barrier: 1 } },
      // Escudo: para las balas de frente; quedan al aire las piernas (bajo `gap`), los costados y la espalda.
      shielder: { name: 'Escudero', ai: 'shield', sway: 0.4, hp: 170, speed: 2.3, radius: 0.45, height: 1.9, points: 120, cost: 2.5, from: 6, weight: 1.1, max: 3,
        turn: 0.9,             // rad/s: gira despacio, se le puede rodear de cerca
        shield: { width: 1.04, thick: 0.12, gap: 0.72, top: 1.98, forward: 0.52, segments: 4 },
        legBreak: 0.35,        // fracción de su vida en daño a las piernas que lo hace tropezar
        stagger: 1.6, blastOpen: 2.2,   // s con el escudo bajado: tropiezo / explosión
        prefer: [7, 11], damage: 6, burst: 3, fireRate: 5, pause: [1.8, 2.8], windup: 0.4, spread: 2.6 * DEG, range: 30,
        bash: 18, reach: 1.7, bashWindup: 0.5, attackCd: 1.8, fortMult: 1.5,
        targets: { player: 1, turret: 0.9, sentry: 1, decoy: 0.8, barrier: 0 } },
      // Topo: bajo tierra es invulnerable pero deja rastro; sale con aviso, golpea alrededor y se queda aturdido.
      mole: { name: 'Topo', ai: 'mole', sway: 0, hp: 150, speed: 3.2, radius: 0.42, height: 1.5, points: 100, cost: 2.2, from: 9, weight: 1, max: 3,
        tunnelSpeed: 5, tunnelMin: 1.5, tunnelMax: 20, trail: 0.12,   // m/s, s, s y s entre nubes de polvo
        riseDist: 1.5, riseTime: 0.95, riseDamage: 26, blast: 2.3, blastHeight: 2.4,
        daze: 1.3, fightTime: 5, digTime: 1, blastOut: 2,             // s aturdido al salir / arriba / hundiéndose / si lo saca una explosión
        damage: 13, reach: 1.6, windup: 0.35, attackCd: 1.1,
        targets: { player: 1.4, turret: 0.5, sentry: 0.5, decoy: 0.6, barrier: 0 } },
      // Enjambre: drones frágiles que entran en grupos de `pack` (cada uno cuenta como un enemigo) y vuelan a `alt` m.
      drone: { name: 'Dron', ai: 'drone', hp: 24, speed: 5, radius: 0.3, height: 2.5, points: 15, cost: 0.5, from: 12, weight: 0.45, max: 8, pack: 4,
        flying: true, alt: 1.55, bodyHalf: 0.2, orbitSpeed: 0.6, turnEvery: [1, 2.4],
        prefer: [6, 10], damage: 4, burst: 1, fireRate: 4, pause: [1.7, 2.8], windup: 0.3, spread: 2.2 * DEG, range: 30,
        targets: { player: 1.2, turret: 0.6, sentry: 0.6, decoy: 0.8, barrier: 0 } },
      // Infantería «Guardia Férrea»: humanos con arma. Entran en escuadras (config.horde.squads).
      rifleman: { name: 'Fusilero', ai: 'soldier', human: true, group: 'squad', hp: 60, speed: 3.9, radius: 0.36, height: 1.8, points: 28, cost: 0.9, from: 1, weight: 0,
        prefer: [14, 21], preferMin: 10, push: 0.88, engage: 40, coverChance: 0.95, think: [0.6, 1.4],
        spotRange: 13, spotMin: 5.5, spotGain: 2, hide: [0.9, 1.9], peekMax: 1.8, peeks: 3, holdMax: 11,
        openTime: [2, 3.5], openMove: 0.6, fireMove: 0.45, strafeEvery: [0.9, 1.8],
        damage: 3.5, burst: 4, fireRate: 8, pause: [1, 1.8], windup: 0.32, spread: 2.4 * DEG, range: 50, dodge: true,
        targets: { player: 1.1, turret: 0.7, sentry: 0.7, decoy: 0.7, barrier: 0 } },
      assault: { name: 'Asaltante', ai: 'soldier', human: true, group: 'squad', flank: true, hp: 46, speed: 4.9, radius: 0.36, height: 1.8, points: 28, cost: 0.9, from: 1, weight: 0,
        prefer: [7, 10], preferMin: 5.5, push: 0.9, engage: 26, coverChance: 0.45, think: [0.8, 1.8],
        spotRange: 10, spotMin: 4.5, spotGain: 4, hide: [0.4, 0.9], peekMax: 1.3, peeks: 1, holdMax: 5,
        openTime: [3, 5], openMove: 0.85, fireMove: 0.7, strafeEvery: [0.6, 1.4],
        damage: 2.5, burst: 6, fireRate: 12, pause: [1.1, 1.9], windup: 0.25, spread: 4.5 * DEG, range: 26, dodge: true,
        targets: { player: 1.3, turret: 0.5, sentry: 0.6, decoy: 0.7, barrier: 0 } },
      exploder: { name: 'Explosivo', ai: 'exploder', hp: 45, speed: 5.2, radius: 0.42, height: 1.4, points: 40, cost: 1.2, from: 8, weight: 3,
        damage: 65, reach: 1.7, windup: 0.4, blast: 3.6, fortMult: 2,
        targets: { player: 0.9, turret: 1.4, sentry: 1.4, decoy: 1.2, barrier: 1 } },
      coloso: { name: 'Coloso', ai: 'coloso', boss: true, sway: 0,  hp: 4600, speed: 2.1, radius: 0.9, height: 4.2, points: 1000, cost: 0, from: 5,
        damage: 38, reach: 4.2, windup: 0.8, attackCd: 3.2, blast: 5.5, fortMult: 4, weakBack: 2,
        cannonCd: 4.5, cannonDamage: 28, cannonRadius: 3.6, cannonSpeed: 22, cannonRange: 45,
        targets: { player: 1.2, turret: 1, sentry: 1, decoy: 0.8, barrier: 0.4 } },
      matriarca: { name: 'Matriarca', ai: 'matriarca', boss: true, sway: 0,  hp: 3400, speed: 2.5, radius: 0.8, height: 3.4, points: 1000, cost: 0, from: 10,
        damage: 15, prefer: [12, 20], shotCd: 2.6, volley: 3, boltSpeed: 20, boltRadius: 2, range: 45,
        summonCd: 11, summonTime: 3, summonCount: 3, shieldFactor: 0.45,
        targets: { player: 1.2, turret: 0.8, sentry: 0.8, decoy: 0.8, barrier: 0 } },
      // Ariete: marca un carril, embiste sin girar y, si choca, abre el núcleo (openMult) durante openTime.
      ariete: { name: 'Ariete', ai: 'ariete', boss: true, sway: 0,  hp: 4000, speed: 2.7, radius: 0.85, height: 3.2, points: 1000, cost: 0, from: 15, armor: 0.3,
        damage: 28, reach: 2.4, windup: 0.6, attackCd: 1.8, fortMult: 3,
        chargeRange: [6, 26], aimTime: 1.3, lockTime: 0.35, chargeSpeed: 13, chargeMax: 2.4, chargeCd: 4, chargeDamage: 42, chargeMargin: 0.3,
        crashDot: 0.55, openTime: 4, openMult: 2, core: { y: 2.92, back: 0.1, r: 0.46 }, recover: 1,
        targets: { player: 1.4, turret: 0.9, sentry: 0.9, decoy: 0.9, barrier: 0 } },
    },
  },

  // ── forts (fortifications-engineer) — GDD §10–11 ─────────────────────────
  forts: {
    maxLevel: 4,
    placeDistance: 2.4, snapDistance: 1.8, minSpawnDistance: 9, minFabDistance: 2.6,
    interactRange: 2.6, carrySpeed: 0.7,
    repairRate: 90, repairHpPerPoint: 4, instantRepairMult: 1.5, rebuildFraction: 0.5,
    repairHold: 0.3,          // s de X mantenida para reparar (toque = menú)
    retarget: 0.25,
    order: ['barrier', 'turret', 'sentry', 'decoy'],
    unlock: [0, 0, 1000, 2500, 5000],   // desbloquear Nv2 / Nv3 / Nv4 de cada tipo
    types: {
      barrier: { name: 'Barrera', button: 'pinchos → alambre → láser → láser azul', radius: 0.9, width: 2.6, depth: 1.2, height: 0.9,
        cost: [0, 300, 450, 800, 1200], wear: 0.2,   // wear: HP perdidos por punto de daño infligido
        levels: [null,
          { name: 'Pinchos', hp: 400, slow: 0.3, dps: 14 },
          { name: 'Concertina', hp: 750, slow: 0.5, dps: 30 },
          { name: 'Láser rojo', hp: 1200, slow: 0.4, dps: 85 },
          { name: 'Láser azul', hp: 2000, slow: 0.6, dps: 140, freeze: 1.5 }] },
      turret: { name: 'Torreta manual', button: 'la disparas tú', radius: 0.6, height: 1.4,
        cost: [0, 700, 600, 1000, 1500], cool: 0.5, overheatTime: 2.5, spread: 0.7 * DEG, range: 90, muzzleY: 1.25,
        levels: [null,
          { name: 'Ametralladora', hp: 600, damage: 30, rate: 9, heat: 4 },
          { name: 'Blindada', hp: 900, damage: 42, rate: 10, heat: 6, shield: 0.5 },
          { name: 'Cañón pesado', hp: 1400, damage: 60, rate: 12, heat: 8, shield: 0.5, slow: 0.15 },
          { name: 'Explosiva', hp: 2000, damage: 70, rate: 12, heat: 10, shield: 0.6, slow: 0.15, splash: 1.6, splashDamage: 45 }] },
      sentry: { name: 'Centinela', button: 'dispara sola', radius: 0.5, height: 1.3,
        cost: [0, 1000, 800, 1300, 2000], spread: 1.4 * DEG, turnRate: 5, muzzleY: 1.1,
        levels: [null,
          { name: 'Básico', hp: 400, range: 15, arc: 120, damage: 10, rate: 4 },
          { name: 'Rastreador', hp: 650, range: 20, arc: 180, damage: 16, rate: 5 },
          { name: 'Blindado', hp: 1000, range: 22, arc: 360, damage: 24, rate: 6, armor: 0.25 },
          { name: 'Incendiario', hp: 1500, range: 26, arc: 360, damage: 32, rate: 8, armor: 0.3, burn: 20, burnTime: 3 }] },
      decoy: { name: 'Señuelo', button: 'atrae enemigos', radius: 0.45, height: 1.8,
        cost: [0, 400, 400, 700, 1000],
        levels: [null,
          { name: 'Maniquí', hp: 500, aggro: 8, weight: 3 },
          { name: 'Reforzado', hp: 1000, aggro: 12, weight: 4 },
          { name: 'Trampa', hp: 1600, aggro: 15, weight: 5, blast: 4, blastDamage: 220 },
          { name: 'Pulso', hp: 2500, aggro: 18, weight: 6, blast: 5, blastDamage: 350, pulse: 8, pulseRadius: 5, stun: 1.2 }] },
    },
  },

  // ── shop (gameplay-programmer) — GDD §5 ──────────────────────────────────
  shop: {
    range: 3.2,
    weapons: { shotgun: 800, sniper: 1200, hmg: 1800, launcher: 2200 },
    ammo: 200, grenade: 150,
    // Mejoras del arsenal: también por niveles
    upgrades: {
      damage: { name: 'Munición perforante', desc: '+20 % de daño de tus armas por nivel', step: 0.2, cost: [800, 1600, 2800, 4500, 7000] },
      vitality: { name: 'Blindaje corporal', desc: '+20 de vida máxima por nivel', step: 20, cost: [700, 1400, 2500, 4000, 6000] },
    },
  },

  // ── audio (vfx-artist) — todo sintetizado con WebAudio ───────────────────
  audio: { master: 0.5, maxDistance: 60, minInterval: 0.035 },
};

export default config;
