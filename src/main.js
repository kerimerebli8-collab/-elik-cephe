import * as THREE from 'three'
import './style.css'
import { waveEnemyCount } from './game-rules.js'

const canvas = document.querySelector('#scene')
const overlay = document.querySelector('#overlay')
const overlayTitle = document.querySelector('#overlay-title')
const overlayCopy = document.querySelector('#overlay-copy')
const startButton = document.querySelector('#start')
const hud = document.querySelector('#hud')
const waveLabel = document.querySelector('#wave')
const killsLabel = document.querySelector('#kills')
const healthLabel = document.querySelector('#health')
const ammoLabel = document.querySelector('#ammo')
const statusLabel = document.querySelector('#status')

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.12

const scene = new THREE.Scene()
scene.background = new THREE.Color('#73818a')
scene.fog = new THREE.FogExp2('#73818a', 0.012)

const camera = new THREE.PerspectiveCamera(76, window.innerWidth / window.innerHeight, 0.1, 120)
camera.position.set(0, 1.7, 12)
camera.rotation.order = 'YXZ'
scene.add(camera)

scene.add(new THREE.HemisphereLight('#cfdeeb', '#252b30', 2.1))
const sun = new THREE.DirectionalLight('#fff0d2', 3.2)
sun.position.set(-14, 24, 10)
sun.castShadow = true
sun.shadow.mapSize.set(1024, 1024)
sun.shadow.camera.left = -35
sun.shadow.camera.right = 35
sun.shadow.camera.top = 35
sun.shadow.camera.bottom = -35
scene.add(sun)

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(90, 90),
  new THREE.MeshStandardMaterial({ color: '#59605e', roughness: 0.86, metalness: 0.12 }),
)
ground.rotation.x = -Math.PI / 2
ground.receiveShadow = true
scene.add(ground)

const grid = new THREE.GridHelper(80, 40, '#7b827c', '#656c68')
grid.position.y = 0.015
grid.material.transparent = true
grid.material.opacity = 0.24
scene.add(grid)

const solids = []
const coverMeshes = []
const coverMaterial = new THREE.MeshStandardMaterial({ color: '#43515a', roughness: 0.76, metalness: 0.34 })
const rustMaterial = new THREE.MeshStandardMaterial({ color: '#8a5133', roughness: 0.79, metalness: 0.22 })
const stripeMaterial = new THREE.MeshStandardMaterial({ color: '#c88a38', roughness: 0.7, metalness: 0.18 })

function addCover(x, z, width, depth, height, material = coverMaterial) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material)
  mesh.position.set(x, height / 2, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  scene.add(mesh)
  solids.push({ x, z, width, depth })
  coverMeshes.push(mesh)

  const ribCount = Math.max(2, Math.floor(width / 0.48))
  for (let i = 1; i < ribCount; i += 1) {
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, height * 0.94, depth + 0.025),
      stripeMaterial,
    )
    rib.position.set(x - width / 2 + (width * i) / ribCount, height / 2, z)
    scene.add(rib)
  }
}

for (let i = -4; i <= 4; i += 1) {
  addCover(i * 7.5, -24, 6.4, 2.2, 5.2, i % 2 ? coverMaterial : rustMaterial)
  addCover(i * 7.5, 24, 6.4, 2.2, 5.2, i % 2 ? rustMaterial : coverMaterial)
}
addCover(-13, -10, 5.8, 2.3, 3.2, rustMaterial)
addCover(13, -10, 5.8, 2.3, 3.2)
addCover(-13, 10, 5.8, 2.3, 3.2)
addCover(13, 10, 5.8, 2.3, 3.2, rustMaterial)

const wallMaterial = new THREE.MeshStandardMaterial({ color: '#29363d', roughness: 0.9 })
for (const [x, z, w, d] of [[0, -40, 84, 1], [0, 40, 84, 1], [-42, 0, 1, 80], [42, 0, 1, 80]]) {
  const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 5, d), wallMaterial)
  wall.position.set(x, 2.5, z)
  wall.receiveShadow = true
  scene.add(wall)
}

const gun = new THREE.Group()
const gunBody = new THREE.Mesh(
  new THREE.BoxGeometry(0.22, 0.2, 0.78),
  new THREE.MeshStandardMaterial({ color: '#202a30', metalness: 0.72, roughness: 0.3 }),
)
gunBody.position.set(0.31, -0.28, -0.63)
gun.add(gunBody)
const barrel = new THREE.Mesh(
  new THREE.CylinderGeometry(0.035, 0.045, 0.52, 10),
  new THREE.MeshStandardMaterial({ color: '#68777b', metalness: 0.82, roughness: 0.22 }),
)
barrel.rotation.x = Math.PI / 2
barrel.position.set(0.31, -0.24, -1.15)
gun.add(barrel)
const grip = new THREE.Mesh(
  new THREE.BoxGeometry(0.12, 0.24, 0.15),
  new THREE.MeshStandardMaterial({ color: '#11181b', roughness: 0.9 }),
)
grip.position.set(0.31, -0.47, -0.51)
gun.add(grip)
const muzzleFlash = new THREE.Mesh(
  new THREE.SphereGeometry(0.11, 8, 6),
  new THREE.MeshBasicMaterial({ color: '#ffd36e' }),
)
muzzleFlash.position.set(0.31, -0.24, -1.43)
muzzleFlash.visible = false
gun.add(muzzleFlash)
camera.add(gun)

const enemyBody = new THREE.BoxGeometry(0.7, 1.05, 0.42)
const enemyHead = new THREE.SphereGeometry(0.24, 12, 10)
const enemies = []
const enemyParts = []
const obstacleRaycaster = new THREE.Raycaster()
const shotRaycaster = new THREE.Raycaster()
const shotCenter = new THREE.Vector2(0, 0)
const direction = new THREE.Vector3()
const forward = new THREE.Vector3()
const side = new THREE.Vector3()
const keys = new Set()
const ammo = { magazine: 30, reserve: 120, health: 100, kills: 0, wave: 1 }
let reloadTimer = 0
let muzzleTimer = 0
let waveTimer = 0
let started = false
let gameOver = false
let lastFrame = 0
let messageTimer = 0
let pitch = 0
let yaw = 0

function showOverlay(mode) {
  overlay.hidden = false
  hud.hidden = true
  if (mode === 'gameover') {
    overlayTitle.textContent = 'DÖYÜŞ BİTDİ'
    overlayCopy.textContent = `${ammo.kills} muzdəlini zərərsizləşdirdin. Yenidən cəhd et.`
    startButton.textContent = 'YENİDƏN BAŞLA'
  } else if (mode === 'paused') {
    overlayTitle.textContent = 'FASİLƏ'
    overlayCopy.textContent = 'Döyüş davam edir. Limanı müdafiə etməyə hazırsansa qayıt.'
    startButton.textContent = 'DÖYÜŞƏ QAYIT'
  } else {
    overlayTitle.textContent = 'IRON RIFT'
    overlayCopy.textContent = 'Dalğalarla gələn muzdluları dayandır. Bu limandan sağ çıx.'
    startButton.textContent = 'OYUNA BAŞLA'
  }
}

function updateHud() {
  waveLabel.textContent = String(ammo.wave)
  killsLabel.textContent = String(ammo.kills)
  healthLabel.textContent = String(Math.ceil(ammo.health))
  ammoLabel.textContent = `${ammo.magazine} / ${ammo.reserve}`
}

function announce(text) {
  statusLabel.textContent = text
  messageTimer = 2.2
}

function randomSpawn() {
  const edge = Math.floor(Math.random() * 4)
  const along = (Math.random() - 0.5) * 58
  if (edge === 0) return { x: along, z: -34 }
  if (edge === 1) return { x: along, z: 34 }
  if (edge === 2) return { x: -34, z: along }
  return { x: 34, z: along }
}

function spawnEnemy() {
  const group = new THREE.Group()
  const armor = new THREE.MeshStandardMaterial({
    color: Math.random() > 0.5 ? '#593b35' : '#35434c',
    roughness: 0.68,
    metalness: 0.28,
  })
  const headMaterial = new THREE.MeshStandardMaterial({ color: '#b98f69', roughness: 0.8 })
  const torso = new THREE.Mesh(enemyBody, armor)
  torso.position.y = 0.92
  torso.castShadow = true
  const head = new THREE.Mesh(enemyHead, headMaterial)
  head.position.y = 1.62
  head.castShadow = true
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.07, 0.27),
    new THREE.MeshBasicMaterial({ color: '#df4c34' }),
  )
  visor.position.set(0, 1.65, 0.12)
  group.add(torso, head, visor)
  const spawn = randomSpawn()
  group.position.set(spawn.x, 0, spawn.z)
  scene.add(group)
  const enemy = { group, parts: [torso, head, visor], health: 100, fireTimer: 1 + Math.random() * 2 }
  enemies.push(enemy)
  enemyParts.push(...enemy.parts)
}

function startWave() {
  for (let i = 0; i < waveEnemyCount(ammo.wave); i += 1) spawnEnemy()
  announce(`DALĞA ${ammo.wave} — DÜŞMƏN TƏMASI`)
}

function resetGame() {
  for (const enemy of enemies) {
    scene.remove(enemy.group)
    for (const part of enemy.parts) part.material.dispose()
  }
  enemies.length = 0
  enemyParts.length = 0
  ammo.magazine = 30
  ammo.reserve = 120
  ammo.health = 100
  ammo.kills = 0
  ammo.wave = 1
  reloadTimer = 0
  waveTimer = 0
  gameOver = false
  yaw = 0
  pitch = 0
  camera.position.set(0, 1.7, 12)
  camera.rotation.set(0, 0, 0)
  startWave()
  updateHud()
}

function tryReload() {
  if (reloadTimer > 0 || ammo.magazine === 30 || ammo.reserve === 0) return
  reloadTimer = 1.15
  announce('DOLDURULUR...')
}

function shoot() {
  if (!started || gameOver || document.pointerLockElement !== canvas || reloadTimer > 0) return
  if (ammo.magazine === 0) {
    tryReload()
    return
  }
  ammo.magazine -= 1
  muzzleFlash.visible = true
  muzzleTimer = 0.065
  shotRaycaster.setFromCamera(shotCenter, camera)
  const enemyHits = shotRaycaster.intersectObjects(enemyParts, false)
  const obstacleHits = shotRaycaster.intersectObjects(coverMeshes, false)
  const target = enemyHits.find((hit) => {
    const block = obstacleHits[0]
    return !block || block.distance > hit.distance
  })
  if (target) {
    const enemy = enemies.find((candidate) => candidate.parts.includes(target.object))
    if (enemy) {
      enemy.health -= target.object === enemy.parts[1] ? 65 : 42
      if (enemy.health <= 0) {
        scene.remove(enemy.group)
        enemies.splice(enemies.indexOf(enemy), 1)
        for (const part of enemy.parts) {
          enemyParts.splice(enemyParts.indexOf(part), 1)
          part.material.dispose()
        }
        ammo.kills += 1
        announce('HƏDƏF ZƏRƏRSİZLƏŞDİRİLDİ')
      } else {
        announce('HƏDƏF VURULDU')
      }
    }
  }
  updateHud()
}

function canMoveTo(x, z) {
  if (Math.abs(x) > 39 || Math.abs(z) > 38) return false
  return !solids.some((solid) => (
    Math.abs(x - solid.x) < solid.width / 2 + 0.55
    && Math.abs(z - solid.z) < solid.depth / 2 + 0.55
  ))
}

function applyDamage(amount) {
  ammo.health = Math.max(0, ammo.health - amount)
  updateHud()
  if (ammo.health === 0 && !gameOver) {
    gameOver = true
    document.exitPointerLock()
    showOverlay('gameover')
  }
}

function update(delta) {
  if (!started || gameOver || document.pointerLockElement !== canvas) return

  if (keys.has('KeyR')) tryReload()
  if (reloadTimer > 0) {
    reloadTimer = Math.max(0, reloadTimer - delta)
    if (reloadTimer === 0) {
      const loaded = Math.min(30 - ammo.magazine, ammo.reserve)
      ammo.magazine += loaded
      ammo.reserve -= loaded
      updateHud()
    }
  }
  if (muzzleTimer > 0) {
    muzzleTimer -= delta
    if (muzzleTimer <= 0) muzzleFlash.visible = false
  }
  if (messageTimer > 0) {
    messageTimer -= delta
    if (messageTimer <= 0) statusLabel.textContent = ''
  }

  camera.rotation.set(pitch, yaw, 0)
  camera.getWorldDirection(forward)
  forward.y = 0
  forward.normalize()
  side.crossVectors(forward, camera.up).normalize()
  direction.set(0, 0, 0)
  if (keys.has('KeyW') || keys.has('ArrowUp')) direction.add(forward)
  if (keys.has('KeyS') || keys.has('ArrowDown')) direction.sub(forward)
  if (keys.has('KeyD') || keys.has('ArrowRight')) direction.add(side)
  if (keys.has('KeyA') || keys.has('ArrowLeft')) direction.sub(side)
  if (direction.lengthSq() > 0) {
    direction.normalize().multiplyScalar((keys.has('ShiftLeft') ? 8.5 : 5.6) * delta)
    const nextX = camera.position.x + direction.x
    const nextZ = camera.position.z + direction.z
    if (canMoveTo(nextX, camera.position.z)) camera.position.x = nextX
    if (canMoveTo(camera.position.x, nextZ)) camera.position.z = nextZ
  }

  for (const enemy of enemies) {
    const dx = camera.position.x - enemy.group.position.x
    const dz = camera.position.z - enemy.group.position.z
    const distance = Math.hypot(dx, dz)
    enemy.group.lookAt(camera.position.x, 0.9, camera.position.z)
    if (distance > 4) {
      enemy.group.position.x += (dx / distance) * Math.min(1.35 * delta, distance - 4)
      enemy.group.position.z += (dz / distance) * Math.min(1.35 * delta, distance - 4)
    }
    enemy.fireTimer -= delta
    if (distance < 28 && enemy.fireTimer <= 0) {
      enemy.fireTimer = 1.6 + Math.random() * 1.2
      obstacleRaycaster.set(
        enemy.group.position.clone().add(new THREE.Vector3(0, 1.4, 0)),
        direction.set(dx, 0, dz).normalize(),
      )
      const block = obstacleRaycaster.intersectObjects(coverMeshes, false)[0]
      if (!block || block.distance > distance) applyDamage(4 + Math.random() * 5)
    }
  }

  if (enemies.length === 0 && waveTimer <= 0) {
    waveTimer = 2.5
    ammo.wave += 1
    ammo.health = Math.min(100, ammo.health + 20)
    ammo.reserve = Math.min(180, ammo.reserve + 30)
    updateHud()
    announce('NÖVBƏTİ DALĞA YAXINLAŞIR')
  } else if (waveTimer > 0) {
    waveTimer -= delta
    if (waveTimer <= 0 && started && !gameOver) startWave()
  }
}

startButton.addEventListener('click', () => {
  if (!started || gameOver) resetGame()
  started = true
  canvas.requestPointerLock()
})

document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas) {
    overlay.hidden = true
    hud.hidden = false
  } else if (started && !gameOver) {
    showOverlay('paused')
  }
})

document.addEventListener('mousemove', (event) => {
  if (document.pointerLockElement !== canvas || gameOver) return
  yaw -= event.movementX * 0.0022
  pitch = THREE.MathUtils.clamp(pitch - event.movementY * 0.0022, -1.35, 1.35)
})

document.addEventListener('keydown', (event) => {
  keys.add(event.code)
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault()
})
document.addEventListener('keyup', (event) => keys.delete(event.code))
document.addEventListener('mousedown', (event) => {
  if (event.button === 0) shoot()
})
document.addEventListener('contextmenu', (event) => event.preventDefault())

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
  renderer.setSize(window.innerWidth, window.innerHeight)
})

function frame(now) {
  const delta = Math.min((now - lastFrame) / 1000, 0.05)
  lastFrame = now
  update(delta)
  renderer.render(scene, camera)
  requestAnimationFrame(frame)
}

showOverlay('title')
updateHud()
requestAnimationFrame(frame)
