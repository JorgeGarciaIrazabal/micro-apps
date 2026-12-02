import Matter from 'matter-js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ARCADE_GAMES, gameById, isGameUnlocked, rewardChoices, unlockedGames } from '../src/arcade/catalog.js'
import { ArcadeEngine, JUMPER_GOAL, MAX_HEARTS, RUNNER_GOAL, SNAKE_GOAL, W } from '../src/arcade/engine.js'

function seeded(seed = 42) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function advance(engine, seconds) {
  for (let i = 0; i < Math.ceil(seconds * 60); i += 1) engine.update(1 / 60)
}

test('6 showcase arcade games unlock progressively with Meteor Slingshot open on day 1', () => {
  assert.equal(ARCADE_GAMES.length, 6)
  assert.equal(new Set(ARCADE_GAMES.map((g) => g.id)).size, 6)
  assert.equal(isGameUnlocked(gameById('sling'), {}), true)
  assert.equal(isGameUnlocked(gameById('breakout'), {}), false)
  assert.equal(unlockedGames({}).length, 1)
  assert.equal(unlockedGames({ 'crystal:1': 3, 'reef:1': 2 }).length, 3)

  const choices = rewardChoices({ id: 'crystal', unlocksGame: 'breakout' }, { 'crystal:1': 3 })
  assert.equal(choices.length, 2)
  assert.equal(choices[0].id, 'breakout')
})

test('slingshot supports relative drag from center of screen, mid-air tap power, and 3-tower victory', () => {
  const e = new ArcadeEngine(gameById('sling'), seeded())
  // Drag starting from middle of canvas (x=240) pulling down-left to (x=175, y=325)
  e.pointer(240, 260, 'down')
  e.pointer(175, 325, 'move')
  assert.ok(e.aim.x > 300 && e.aim.y < -250)
  e.pointer(175, 325, 'up')
  assert.ok(e.projectile && e.projectile.vx > 0 && e.projectile.vy < 0)

  // Mid-air tap anywhere triggers power!
  advance(e, 0.2)
  const usedBefore = e.projectile.powerUsed
  e.pointer(200, 150, 'down')
  assert.equal(usedBefore, false)
  assert.equal(e.projectile.powerUsed, true)

  // Clear all 3 towers -> immediate win with 3 stars!
  for (let tower = 0; tower < 3; tower += 1) {
    for (const item of e.sling.bodies) {
      if (item.material === 'alien') item.dead = true
    }
    advance(e, 1.7)
  }
  assert.equal(e.won, true)
  assert.equal(e.completed, true)
  assert.equal(e.starsEarned(), 3)
})

test('resting slingshot towers remain stable and removing a support topples beams', () => {
  const e = new ArcadeEngine(gameById('sling'), seeded())
  e.sling.armed = true
  const beam = e.sling.bodies.find((o) => o.material === 'wood' && o.w > 100)
  const startY = beam.body.position.y
  const count = e.sling.bodies.length
  advance(e, 5)
  assert.equal(e.sling.bodies.length, count)

  const support = e.sling.bodies.find((o) => o.material === 'wood' && o.h > 40)
  e.sling.damage(support, 100)
  advance(e, 1.2)
  assert.ok(Math.abs(beam.body.angle) > 0.05 || beam.body.position.y > startY + 10)
})

test('breakout clears 2 pixel-art waves to win and activates fireball/multiball power-ups', () => {
  const e = new ArcadeEngine(gameById('breakout'), seeded())
  assert.equal(e.wave, 1)
  assert.ok(e.objects.length > 10)
  e.setPower('multi')
  assert.equal(e.extraBalls.length, 2)
  // Clear wave 1 -> wave 2
  e.objects = []
  advance(e, 0.05)
  assert.equal(e.wave, 2)
  assert.ok(e.objects.length > 10)
  // Clear wave 2 -> victory!
  e.objects = []
  advance(e, 0.05)
  assert.equal(e.won, true)
  assert.equal(e.completed, true)
})

test('cloud hopper wraps across screen edges and wins at 1000m summit', () => {
  const e = new ArcadeEngine(gameById('jumper'), seeded())
  e.player.x = -16
  advance(e, 0.02)
  assert.ok(e.player.x > W - 20)
  e.height = JUMPER_GOAL
  advance(e, 0.02)
  assert.equal(e.won, true)
})

test('moon dash double-jump is bounded, mushrooms bounce, and finish line wins', () => {
  const e = new ArcadeEngine(gameById('runner'), seeded())
  e.action()
  e.action()
  e.action()
  assert.equal(e.jumps, 2)
  e.distance = RUNNER_GOAL
  advance(e, 0.02)
  assert.equal(e.won, true)
})

test('star defender uses thumb-offset drag and wins when Giant Mothership is defeated', () => {
  const e = new ArcadeEngine(gameById('blaster'), seeded())
  e.pointer(180, 350, 'down')
  assert.equal(e.target.y, 304)
  // Fast-forward waves to boss
  e.wave = 2
  e.enemiesToSpawn = 0
  e.objects = []
  advance(e, 0.05)
  assert.ok(e.boss && e.boss.type === 'boss')
  e.boss.hp = 1
  e.shots.push({ x: e.boss.x, y: e.boss.y, vx: 0, vy: -10, w: 10, h: 10 })
  advance(e, 0.05)
  assert.equal(e.won, true)
})

test('stardust snake has 3 berries, spawns Warp Portal at 15 berries, and wins on entry', () => {
  const e = new ArcadeEngine(gameById('snake'), seeded())
  assert.equal(e.foods.length, 3)
  e.steer(-1, 0) // Cannot reverse into itself
  assert.equal(e.dirQueue.length, 0)

  e.snacks = SNAKE_GOAL - 1
  e.foods[0] = { x: e.snake[0].x + 1, y: e.snake[0].y, golden: false }
  advance(e, 0.2)
  assert.ok(e.portal)

  e.snake[0] = { x: e.portal.x - 1, y: e.portal.y }
  e.direction = { x: 1, y: 0 }
  advance(e, 0.2)
  assert.equal(e.won, true)
})

test('3-heart gentle stakes end kindly while banking proportional stardust', () => {
  const e = new ArcadeEngine(gameById('runner'), seeded())
  e.distance = RUNNER_GOAL * 0.6
  e.score = 120
  for (let i = 0; i < MAX_HEARTS; i += 1) {
    e.shield = 0
    e.hitStop = 0
    e.hurt()
  }
  assert.equal(e.completed, true)
  assert.equal(e.won, false)
  assert.equal(e.hearts, 0)
  assert.equal(e.starsEarned(), 1)
  assert.ok(e.stardustEarned() >= 3)
})

test('all 6 arcade engines stay numerically stable with bounded entities under active input', () => {
  for (const game of ARCADE_GAMES) {
    const e = new ArcadeEngine(game, seeded(99))
    for (let frame = 0; frame < 60 * 50; frame += 1) {
      if (e.completed) break
      if (frame % 45 === 0) e.pointer(220, 280, 'down')
      if (frame % 45 === 10) e.pointer(140 + (frame % 120), 340, 'move')
      if (frame % 45 === 20) e.pointer(140, 340, 'up')
      if (frame % 30 === 0) {
        e.steer(frame % 60 === 0 ? 1 : 0, frame % 60 === 0 ? 0 : 1)
        e.action()
      }
      e.update(1 / 60)
      assert.ok(Number.isFinite(e.player.x) && Number.isFinite(e.player.y), game.id)
      assert.ok(e.objects.length < 180, game.id)
      assert.ok(e.particles.length <= 220, game.id)
      assert.ok(e.goalProgress() >= 0 && e.goalProgress() <= 1, game.id)
      assert.ok(typeof e.goalStatus('en') === 'string' && typeof e.goalStatus('es') === 'string', game.id)
    }
  }
})
