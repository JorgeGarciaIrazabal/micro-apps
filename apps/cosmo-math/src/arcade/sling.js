import Matter from 'matter-js'

const { Engine, Bodies, Body, Composite, Constraint, Events, Sleeping } = Matter
const STEP = 1000 / 120

export const TOWERS_TO_WIN = 3
export const SHOTS_PER_TOWER = 4
export const SHOT_TYPES = ['heavy', 'split', 'bomb']

const MATERIALS = {
  wood: { density: 0.002, hp: 4.5, restitution: 0.12, color: '#d8ad7e' },
  glass: { density: 0.0012, hp: 2.0, restitution: 0.25, color: '#9be4ec' },
  stone: { density: 0.004, hp: 11, restitution: 0.08, color: '#9b9bb8' },
  alien: { density: 0.0018, hp: 2.5, restitution: 0.18, color: '#afe8b4' },
  barrel: { density: 0.0018, hp: 1.8, restitution: 0.1, color: '#ffad82' },
  balloon: { density: 0.0003, hp: 0.8, restitution: 0.5, color: '#e5b2f5' },
}

export class SlingWorld {
  constructor(owner) {
    this.owner = owner
    this.engine = Engine.create({ positionIterations: 8, velocityIterations: 8, enableSleeping: true })
    this.engine.gravity.y = 0.42
    this.round = 0
    this.towersCleared = 0
    this.shots = 0
    this.bodies = []
    this.projectiles = []
    this.debris = []
    this.rings = []
    this.ropes = []
    this.accumulator = 0
    this.armed = false
    this.cleared = false
    this.clearWait = 0
    Events.on(this.engine, 'collisionStart', (event) => this.collisions(event.pairs))
    this.build()
  }

  add(x, y, w, h, material, circle = false) {
    const spec = MATERIALS[material]
    const options = {
      density: spec.density,
      restitution: spec.restitution,
      friction: 0.65,
      frictionStatic: 0.9,
      frictionAir: 0.002,
      sleepThreshold: 45,
    }
    const body = circle
      ? Bodies.circle(x, y, w / 2, options)
      : Bodies.rectangle(x, y, w, h, { ...options, chamfer: { radius: 2 } })
    const item = {
      body,
      x,
      y,
      w,
      h,
      material,
      type: material === 'alien' || material === 'balloon' ? material : 'block',
      hp: spec.hp,
      maxHp: spec.hp,
      color: spec.color,
      circle,
      lastHit: -10,
    }
    body.plugin.item = item
    this.bodies.push(item)
    Composite.add(this.engine.world, body)
    return item
  }

  build() {
    Composite.clear(this.engine.world, false)
    Engine.clear(this.engine)
    this.bodies = []
    this.projectiles = []
    this.debris = []
    this.ropes = []
    this.rings = []
    this.owner.projectile = null
    this.shots = 0
    this.armed = false
    this.cleared = false
    this.round += 1
    this.clearWait = 0
    this.accumulator = 0

    Composite.add(this.engine.world, [
      Bodies.rectangle(180, 444, 900, 40, { isStatic: true, friction: 0.8, restitution: 0.15 }),
      Bodies.rectangle(430, 240, 30, 600, { isStatic: true }),
      Bodies.rectangle(-80, 240, 30, 600, { isStatic: true }),
    ])

    const layout = (this.round - 1) % 3
    if (layout === 0) {
      // Tower 1: Glass & wood arch with a tempting TNT barrel right inside
      this.add(220, 397, 22, 54, 'wood')
      this.add(314, 397, 22, 54, 'wood')
      this.add(267, 362, 124, 16, 'wood')
      this.add(242, 334, 18, 40, 'glass')
      this.add(292, 334, 18, 40, 'glass')
      this.add(267, 306, 90, 16, 'wood')
      this.add(267, 284, 28, 28, 'alien', true)
      this.add(282, 410, 28, 28, 'alien', true)
      this.add(246, 411, 24, 26, 'barrel')
    } else if (layout === 1) {
      // Tower 2: Tall 3-story glass/wood stack + bouncy balloon bandits!
      for (let floor = 0; floor < 3; floor += 1) {
        const y = 399 - floor * 62
        const left = 222 + floor * 7
        const right = 316 - floor * 7
        this.add(left, y, 20, 48, floor === 1 ? 'glass' : 'wood')
        this.add(right, y, 20, 48, 'wood')
        this.add(269, y - 31, right - left + 36, 14, floor === 2 ? 'glass' : 'wood')
      }
      this.add(269, 220, 28, 28, 'alien', true)
      this.add(269, 410, 28, 28, 'alien', true)
      this.add(269, 348, 26, 26, 'barrel')
      for (const bx of [195, 338]) {
        const balloon = this.add(bx, 225, 30, 34, 'balloon', true)
        const rope = Constraint.create({
          pointA: { x: bx, y: 295 },
          bodyB: balloon.body,
          length: 70,
          stiffness: 0.06,
          damping: 0.08,
        })
        this.ropes.push(rope)
        Composite.add(this.engine.world, rope)
      }
    } else {
      // Tower 3: Cosmic Citadel — stone shield + glass supports + twin barrels
      this.add(202, 398, 22, 52, 'glass')
      this.add(268, 398, 22, 52, 'wood')
      this.add(235, 364, 98, 16, 'wood')
      this.add(235, 342, 28, 28, 'alien', true)
      this.add(235, 410, 28, 28, 'alien', true)
      this.add(324, 397, 26, 54, 'stone')
      this.add(324, 356, 28, 28, 'alien', true)
      this.add(296, 411, 22, 26, 'barrel')
      this.add(202, 343, 22, 24, 'barrel')
    }

    for (let i = 0; i < 90; i += 1) this.physicsStep()
    this.sync()
    this.owner.announce('tower', { round: Math.min(TOWERS_TO_WIN, this.round) })
  }

  collisions(pairs) {
    if (!this.armed) return
    for (const { bodyA: a, bodyB: b } of pairs) {
      const va = a.plugin.before || a.velocity
      const vb = b.plugin.before || b.velocity
      const speed = Math.hypot(va.x - vb.x, va.y - vb.y)
      if (speed < 1.7) continue
      for (const [body, other] of [
        [a, b],
        [b, a],
      ]) {
        const item = body.plugin.item
        if (!item || item.dead || this.owner.time - item.lastHit < 0.1) continue
        const mass = other.isStatic ? body.mass : Math.min(other.mass, 4)
        const damage = (speed - 1.7) * (0.48 + mass * 0.56)
        this.damage(item, damage)
      }
    }
  }

  damage(item, amount) {
    if (item.dead) return
    item.hp -= amount
    item.lastHit = this.owner.time
    if (item.hp <= 0) {
      item.dead = true
    } else {
      this.owner.burst(item.body.position.x, item.body.position.y, item.color, 3)
    }
  }

  launch(aim) {
    if (this.owner.projectile || this.shots >= SHOTS_PER_TOWER || this.cleared) return false
    this.armed = true
    const type = SHOT_TYPES[(this.shots + this.round - 1) % SHOT_TYPES.length]
    const radius = type === 'heavy' ? 14 : 12
    const body = Bodies.circle(this.owner.anchor.x, this.owner.anchor.y, radius, {
      density: type === 'heavy' ? 0.008 : 0.0042,
      restitution: 0.45,
      friction: 0.5,
      frictionAir: 0.001,
      collisionFilter: { group: -1 },
    })
    Body.setVelocity(body, { x: aim.x / 60, y: aim.y / 60 })
    Body.setAngularVelocity(body, 0.08)
    const shot = {
      body,
      type,
      x: body.position.x,
      y: body.position.y,
      vx: aim.x,
      vy: aim.y,
      r: radius,
      age: 0,
      powerUsed: false,
      main: true,
    }
    this.projectiles.push(shot)
    this.owner.projectile = shot
    this.shots += 1
    Composite.add(this.engine.world, body)
    this.owner.events.push('launch')
    return true
  }

  activate() {
    const shot = this.owner.projectile
    if (!shot || shot.powerUsed || shot.age < 0.1) return false
    shot.powerUsed = true
    const p = shot.body.position
    const velocity = shot.body.velocity
    if (shot.type === 'bomb') {
      this.explode(p.x, p.y, 120)
      Composite.remove(this.engine.world, shot.body)
      this.projectiles = this.projectiles.filter((s) => s !== shot)
      this.owner.projectile = null
      this.owner.reload = 0.4
    } else if (shot.type === 'split') {
      for (const sign of [-1, 1]) {
        const body = Bodies.circle(p.x, p.y + sign * 18, 9, {
          density: 0.005,
          restitution: 0.42,
          collisionFilter: { group: -1 },
        })
        Body.setVelocity(body, { x: velocity.x * 1.12, y: velocity.y + sign * 2.4 })
        this.projectiles.push({ body, type: 'split', x: p.x, y: p.y, r: 9, age: shot.age, powerUsed: true })
        Composite.add(this.engine.world, body)
      }
      this.owner.announce('split')
      this.owner.events.push('power')
    } else {
      Body.setVelocity(shot.body, { x: velocity.x * 1.7, y: velocity.y * 0.78 })
      this.owner.announce('dash')
      this.owner.events.push('launch')
    }
    this.owner.burst(p.x, p.y, '#ffe2a2', 22)
    return true
  }

  explode(x, y, radius = 105) {
    this.owner.shake = 0.35
    this.owner.hitStop = 0.045
    this.owner.burst(x, y, '#ffcb84', 36)
    this.rings.push({ x, y, radius, life: 0.55 })
    this.owner.announce('boom')
    this.owner.events.push('boom')
    for (const item of this.bodies) {
      if (item.dead) continue
      const dx = item.body.position.x - x
      const dy = item.body.position.y - y
      const d = Math.hypot(dx, dy)
      if (d > radius) continue
      const strength = (1 - d / radius) * 8.4
      Sleeping.set(item.body, false)
      Body.setVelocity(item.body, {
        x: item.body.velocity.x + (dx / Math.max(15, d)) * strength,
        y: item.body.velocity.y + (dy / Math.max(15, d)) * strength - 2.2,
      })
      Body.setAngularVelocity(item.body, (dx < 0 ? -1 : 1) * strength * 0.04)
      this.damage(item, strength * 0.85)
    }
  }

  physicsStep() {
    for (const item of [...this.bodies, ...this.projectiles]) {
      item.body.plugin.before = { ...item.body.velocity }
    }
    for (const item of this.bodies) {
      if (item.material === 'balloon' && !item.dead) {
        Body.applyForce(item.body, item.body.position, {
          x: Math.sin(this.owner.time) * 0.00001,
          y: -item.body.mass * 0.0007,
        })
      }
    }
    Engine.update(this.engine, STEP)
  }

  sync() {
    for (const item of [...this.bodies, ...this.projectiles]) {
      item.x = item.body.position.x
      item.y = item.body.position.y
      item.angle = item.body.angle
      item.vx = item.body.velocity.x * 60
      item.vy = item.body.velocity.y * 60
    }
    this.owner.objects = this.bodies
  }

  step(dt) {
    this.accumulator += dt * 1000
    while (this.accumulator >= STEP) {
      this.physicsStep()
      this.accumulator -= STEP
    }

    for (const item of this.bodies) {
      if (!item.dead && (item.body.position.y > 510 || item.body.position.x < -45 || item.body.position.x > 405)) {
        item.dead = true
      }
      if (!item.dead || item.removed) continue
      item.removed = true
      const { x, y } = item.body.position
      Composite.remove(this.engine.world, item.body)
      for (const supported of this.bodies) if (!supported.dead) Sleeping.set(supported.body, false)
      for (const rope of this.ropes) if (rope.bodyB === item.body) Composite.remove(this.engine.world, rope)
      this.owner.gain(x, y, item.material === 'alien' ? 60 : item.material === 'balloon' ? 35 : 15)
      if (item.material === 'barrel') {
        this.explode(x, y, 108)
      } else if (['wood', 'glass', 'stone'].includes(item.material)) {
        this.owner.events.push('shatter')
        for (let i = 0; i < 2; i += 1) {
          const body = Bodies.rectangle(x + i * 6 - 3, y, 7, 9, {
            density: 0.0006,
            friction: 0.8,
            restitution: 0.25,
          })
          Body.setVelocity(body, { x: this.owner.rand(-2, 2), y: this.owner.rand(-3, 0) })
          this.debris.push({ body, color: item.color, life: 1.8 })
          Composite.add(this.engine.world, body)
        }
      }
    }

    this.bodies = this.bodies.filter((o) => !o.removed)
    this.rings = this.rings.filter((o) => (o.life -= dt) > 0)
    this.debris = this.debris.filter((o) => {
      o.life -= dt
      if (o.life > 0) return true
      Composite.remove(this.engine.world, o.body)
      return false
    })

    for (const shot of this.projectiles) {
      shot.age += dt
      if (shot.main && (shot.age > 3.6 || (shot.age > 1.2 && shot.body.speed < 0.5) || shot.body.position.x > 400)) {
        if (this.owner.projectile === shot) {
          this.owner.projectile = null
          this.owner.reload = 0.3
        }
      }
    }
    this.projectiles = this.projectiles.filter((s) => {
      if (s.age < 7 && s.body.position.y < 530) return true
      Composite.remove(this.engine.world, s.body)
      return false
    })

    const allAliensGone = this.bodies.every((o) => o.material !== 'alien')
    if (allAliensGone) {
      if (!this.cleared) {
        this.cleared = true
        this.towersCleared += 1
        const spare = Math.max(0, SHOTS_PER_TOWER - this.shots)
        const bonus = 80 + spare * 40
        this.owner.gain(265, 190, bonus)
        for (let i = 0; i < spare; i += 1) {
          this.owner.burst(90 + i * 45, 320 - i * 24, '#ffe49a', 14)
        }
        this.owner.announce('clear', { bonus })
        this.owner.events.push('power')
      }
      this.clearWait += dt
      if (this.clearWait >= 1.55) {
        if (this.towersCleared >= TOWERS_TO_WIN) {
          this.owner.win()
        } else {
          this.build()
        }
      }
    } else if (this.shots >= SHOTS_PER_TOWER && !this.owner.projectile) {
      if (this.clearWait === 0) {
        this.owner.hurt()
        if (!this.owner.completed) this.owner.announce('restack')
      }
      this.clearWait += dt
      if (this.clearWait >= 1.4 && !this.owner.completed) {
        // Give 3 fresh shots against the remaining damaged tower so kids never get stuck!
        this.shots = 1
        this.clearWait = 0
      }
    }

    this.sync()
  }

  get nextShot() {
    return SHOT_TYPES[(Math.min(this.shots, SHOTS_PER_TOWER - 1) + this.round - 1) % SHOT_TYPES.length]
  }

  get targets() {
    return this.bodies.filter((o) => o.material === 'alien').length
  }

  get gravity() {
    return this.engine.gravity.y * 1000
  }
}
