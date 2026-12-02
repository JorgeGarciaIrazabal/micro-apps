import { SHOTS_PER_TOWER, SlingWorld, TOWERS_TO_WIN } from './sling.js'

export const W = 360
export const H = 480
export const MAX_HEARTS = 3
export const JUMPER_GOAL = 1000
export const RUNNER_GOAL = 5600
export const SNAKE_GOAL = 15

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const hit = (a, b, pad = 0) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 + pad && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + pad
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

// Handcrafted pixel-art brick shapes for Crystal Smash (Wave 1: Heart, Wave 2: Space Invader)
const BRICK_SHAPES = [
  [
    '.11.11.',
    '1211121',
    '11*1*11',
    '.11111.',
    '..111..',
    '...1...',
  ],
  [
    '..1...1..',
    '...1.1...',
    '..11111..',
    '.11*1*11.',
    '111212111',
    '1.11111.1',
  ],
]

export class ArcadeEngine {
  constructor(game, random = Math.random, look = null) {
    this.game = game
    this.random = random
    this.look = look
    this.time = 0
    this.score = 0
    this.hearts = MAX_HEARTS
    this.won = false
    this.completed = false
    this.hitStop = 0

    this.particles = []
    this.objects = []
    this.shots = []
    this.enemyShots = []
    this.popups = []
    this.pickups = []
    this.extraBalls = []
    this.events = []

    this.shield = 1.5
    this.shake = 0
    this.streak = 0
    this.combo = 1
    this.comboClock = 0
    this.power = null
    this.powerTime = 0
    this.notice = null

    this.input = { left: false, right: false, up: false, down: false }
    this.target = { x: 180, y: 390 }
    this.hasTarget = false
    this.dragging = false
    this.dragStart = null
    this.pullOffset = { x: 0, y: 0 }

    this.player = { x: 180, y: 380, w: 30, h: 30, vx: 0, vy: 0 }
    this.spawn = 0
    this.shotClock = 0
    this.distance = 0
    this.height = 0
    this.snacks = 0
    this.wave = 1
    this.enemiesDefeated = 0
    this.enemiesToSpawn = 0
    this.boss = null
    this.coyote = 0
    this.jumpBuffer = 0
    this.jumps = 0
    this.dirQueue = []

    this.init()
  }

  rand(a, b) {
    return a + this.random() * (b - a)
  }

  init() {
    const k = this.game.kind
    if (k === 'sling') {
      this.anchor = { x: 82, y: 356 }
      this.aim = { x: 280, y: -300 }
      this.projectile = null
      this.reload = 0
      this.sling = new SlingWorld(this)
    } else if (k === 'breakout') {
      this.player = { x: 180, y: 438, w: 94, h: 14, vx: 0, vy: 0 }
      this.ball = { x: 180, y: 360, vx: 130, vy: -205, r: 8 }
      this.wave = 1
      this.loadBricks(0)
    } else if (k === 'jumper') {
      this.player = { x: 180, y: 360, w: 28, h: 28, vx: 0, vy: -340 }
      this.height = 0
      this.summitSpawned = false
      this.platforms = Array.from({ length: 9 }, (_, i) => ({
        x: i === 0 ? 180 : this.rand(52, 308),
        y: 444 - i * 58,
        w: i === 0 ? 120 : 86,
        h: 13,
        phase: this.rand(0, 6),
        kind: i === 0 ? 'normal' : i === 4 ? 'spring' : 'normal',
      }))
    } else if (k === 'runner') {
      this.player = { x: 76, y: 382, w: 28, h: 32, vx: 0, vy: 0 }
      this.distance = 0
      this.jumps = 0
      this.coyote = 0.12
      this.jumpBuffer = 0
      this.spawn = 0.9
    } else if (k === 'blaster') {
      this.player = { x: 180, y: 400, w: 30, h: 30, vx: 0, vy: 0 }
      this.wave = 1
      this.enemiesToSpawn = 6
      this.enemiesDefeated = 0
      this.spawn = 0.5
    } else if (k === 'snake') {
      // Chunky 12x16 grid (30px tiles) with 3 simultaneous berries
      this.cols = 12
      this.rows = 16
      this.cell = 30
      this.snake = [
        { x: 5, y: 8 },
        { x: 4, y: 8 },
        { x: 3, y: 8 },
      ]
      this.direction = { x: 1, y: 0 }
      this.dirQueue = []
      this.snakeTick = 0
      this.foods = []
      this.portal = null
      for (let i = 0; i < 3; i += 1) this.foods.push(this.spawnFood(i === 2))
    }
  }

  loadBricks(shapeIndex) {
    const grid = BRICK_SHAPES[shapeIndex % BRICK_SHAPES.length]
    const cols = grid[0].length
    const margin = 16
    const gap = 5
    const bw = (W - margin * 2 - gap * (cols - 1)) / cols
    const bh = 22
    const bricks = []
    grid.forEach((row, r) => {
      for (let c = 0; c < cols; c += 1) {
        const ch = row[c]
        if (ch === '.') continue
        bricks.push({
          x: margin + c * (bw + gap) + bw / 2,
          y: 66 + r * (bh + gap) + bh / 2,
          w: bw,
          h: bh,
          type: 'brick',
          hp: ch === '2' ? 2 : 1,
          bomb: ch === '*',
          color: (r + c) % 6,
        })
      }
    })
    this.objects = bricks
    this.waveBricksTotal = bricks.length
  }

  spawnFood(golden = false) {
    for (let i = 0; i < 300; i += 1) {
      const p = { x: Math.floor(this.rand(0, this.cols)), y: Math.floor(this.rand(0, this.rows)) }
      const busy =
        this.snake.some((s) => s.x === p.x && s.y === p.y) ||
        this.foods.some((f) => f.x === p.x && f.y === p.y) ||
        (this.portal && this.portal.x === p.x && this.portal.y === p.y)
      if (!busy) return { ...p, golden }
    }
    return { x: 1, y: 1, golden }
  }

  burst(x, y, color = '#ffd166', n = 12) {
    for (let i = 0; i < n; i += 1) {
      this.particles.push({
        x,
        y,
        vx: this.rand(-140, 140),
        vy: this.rand(-165, 110),
        life: this.rand(0.28, 0.72),
        color,
        r: this.rand(2.2, 5.2),
      })
    }
    if (this.particles.length > 220) this.particles.splice(0, this.particles.length - 220)
  }

  announce(type, data = {}) {
    this.notice = { type, data, life: 2.2 }
  }

  gain(x, y, n = 10) {
    this.streak = this.comboClock > 0 ? this.streak + 1 : 1
    this.comboClock = 3.6
    this.combo = Math.min(4, 1 + Math.floor(this.streak / 4))
    const points = n * this.combo
    this.score += points
    this.burst(x, y, this.game.color, 10)
    this.popups.push({ x, y, text: `+${points}`, life: 0.85 })
    if (this.popups.length > 20) this.popups.shift()
    if (this.streak % 4 === 0) this.announce('combo', { combo: this.combo })
    this.events.push('score')
  }

  setPower(type, seconds = 7) {
    this.power = type
    this.powerTime = seconds
    this.announce(type)
    this.events.push('power')
    if (type === 'multi' && this.ball) {
      this.player.w = 122
      for (const sign of [-1, 1]) {
        this.extraBalls.push({ x: this.ball.x, y: this.ball.y, vx: sign * 165, vy: -215, r: 8 })
      }
      this.extraBalls = this.extraBalls.slice(-4)
    }
    if (type === 'wide') this.player.w = 132
  }

  hurt() {
    if (this.completed || this.shield > 0 || ['ghost', 'bubble', 'rocket'].includes(this.power)) return false
    this.hearts = Math.max(0, this.hearts - 1)
    this.shield = 2.0
    this.shake = 0.28
    this.hitStop = 0.04
    this.streak = 0
    this.combo = 1
    this.comboClock = 0
    this.burst(this.player.x, this.player.y, '#ff8fb8', 20)
    this.events.push('bump')
    if (this.hearts <= 0) {
      this.finish(false)
    } else {
      this.announce('ouch')
    }
    return true
  }

  win() {
    if (this.completed) return
    this.burst(180, 220, '#ffd166', 40)
    this.burst(120, 170, '#7ef0b0', 26)
    this.burst(240, 170, '#ff8fb8', 26)
    this.finish(true)
  }

  finish(won) {
    if (this.completed) return
    this.won = won
    this.completed = true
    this.events.push('complete')
  }

  starsEarned() {
    if (this.won) return this.hearts >= 3 ? 3 : this.hearts === 2 ? 2 : 1
    return this.goalProgress() >= 0.5 ? 1 : 0
  }

  stardustEarned() {
    if (this.won) return 8 + this.starsEarned() * 4
    if (this.time < 2 && this.score === 0) return 0
    return Math.max(3, Math.round(this.goalProgress() * 9))
  }

  goalProgress() {
    const k = this.game.kind
    if (this.won) return 1
    if (k === 'sling') return clamp((this.sling?.towersCleared || 0) / TOWERS_TO_WIN, 0, 1)
    if (k === 'breakout') {
      const total = Math.max(1, this.waveBricksTotal || 18)
      const done = clamp(1 - this.objects.length / total, 0, 1)
      return clamp((this.wave - 1 + done) / 2, 0, 1)
    }
    if (k === 'jumper') return clamp(this.height / JUMPER_GOAL, 0, 1)
    if (k === 'runner') return clamp(this.distance / RUNNER_GOAL, 0, 1)
    if (k === 'blaster') {
      if (this.boss && !this.boss.dead) {
        return clamp(0.6 + 0.4 * (1 - this.boss.hp / this.boss.maxHp), 0, 1)
      }
      return clamp((this.enemiesDefeated / 14) * 0.6, 0, 0.6)
    }
    if (k === 'snake') {
      return this.portal ? 0.95 : clamp((this.snacks / SNAKE_GOAL) * 0.92, 0, 0.92)
    }
    return 0
  }

  goalStatus(lang = 'en') {
    const es = lang === 'es'
    const k = this.game.kind
    if (k === 'sling') {
      const t = Math.min(TOWERS_TO_WIN, (this.sling?.towersCleared || 0) + 1)
      return es ? `Torre ${t}/${TOWERS_TO_WIN}` : `Tower ${t}/${TOWERS_TO_WIN}`
    }
    if (k === 'breakout') {
      return es ? `Ola ${this.wave}/2 · ${this.objects.length} 💎` : `Wave ${this.wave}/2 · ${this.objects.length} 💎`
    }
    if (k === 'jumper') {
      return `${Math.min(JUMPER_GOAL, Math.round(this.height))}m / ${JUMPER_GOAL}m`
    }
    if (k === 'runner') {
      return `${Math.round(this.goalProgress() * 100)}% 🚀`
    }
    if (k === 'blaster') {
      if (this.boss && !this.boss.dead) {
        return es ? `Jefe ${Math.max(0, Math.ceil((this.boss.hp / this.boss.maxHp) * 100))}%` : `Boss ${Math.max(0, Math.ceil((this.boss.hp / this.boss.maxHp) * 100))}%`
      }
      return es ? `Ola ${this.wave}/2` : `Wave ${this.wave}/2`
    }
    if (k === 'snake') {
      if (this.portal) return es ? '¡Al portal! 🌀' : 'Hit portal! 🌀'
      return `🍓 ${Math.min(SNAKE_GOAL, this.snacks)}/${SNAKE_GOAL}`
    }
    return ''
  }

  action() {
    if (this.completed) return
    const k = this.game.kind
    if (k === 'runner') {
      this.jumpBuffer = 0.14
      this.tryRunnerJump()
    } else if (k === 'sling') {
      if (this.projectile) {
        this.sling.activate()
      } else if (this.reload <= 0) {
        this.sling.launch(this.aim)
      }
    }
  }

  tryRunnerJump() {
    const maxJumps = this.power === 'wings' ? 3 : 2
    const canGroundJump = this.coyote > 0 && this.jumps === 0
    if (canGroundJump || this.jumps < maxJumps) {
      this.player.vy = this.jumps === 0 ? -390 : -350
      this.jumps = canGroundJump ? 1 : this.jumps + 1
      this.coyote = 0
      this.jumpBuffer = 0
      this.burst(this.player.x, this.player.y + 16, '#ffd9a3', 8)
      this.events.push('boing')
      return true
    }
    return false
  }

  steer(dx, dy = 0) {
    if (this.game.kind !== 'snake') return
    const last = this.dirQueue.at(-1) || this.direction
    if (dx === last.x && dy === last.y) return
    if (dx === -last.x && dy === -last.y) return
    if (this.dirQueue.length < 2) this.dirQueue.push({ x: dx, y: dy })
  }

  pointer(x, y, phase) {
    if (this.completed) return
    const k = this.game.kind

    if (k === 'sling') {
      if (phase === 'down') {
        if (this.projectile) {
          this.sling.activate()
          return
        }
        if (this.reload <= 0 && !this.sling.cleared) {
          this.dragging = true
          this.dragStart = { x, y }
          this.pullOffset = { x: -34, y: 26 }
          this.aim = { x: 240, y: -230 }
        }
        return
      }
      if (phase === 'move' && this.dragging && this.dragStart) {
        let rx = x - this.dragStart.x
        let ry = y - this.dragStart.y
        const len = Math.hypot(rx, ry)
        if (len > 96) {
          rx = (rx / len) * 96
          ry = (ry / len) * 96
        }
        // Keep aim firing rightward & upward naturally even on casual pulls
        const px = clamp(rx, -96, -10)
        const py = clamp(ry, -25, 92)
        this.pullOffset = { x: px, y: py }
        this.aim = {
          x: clamp(-px * 5.8, 120, 560),
          y: clamp(-py * 5.6, -540, -100),
        }
        return
      }
      if (phase === 'up' && this.dragging) {
        this.dragging = false
        this.dragStart = null
        this.action()
      }
      return
    }

    if (k === 'runner') {
      if (phase === 'down') this.action()
      return
    }

    if (['breakout', 'jumper'].includes(k)) {
      this.target = { x, y }
      this.hasTarget = true
    } else if (k === 'blaster') {
      // Offset ship 46px above finger so thumbs never cover Cosmo's starship
      this.target = { x, y: clamp(y - 46, 80, 440) }
      this.hasTarget = true
    }
  }

  update(dt) {
    if (this.completed) return
    dt = clamp(dt, 0, 0.05)

    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - dt)
      this.shake = Math.max(0, this.shake - dt)
      return
    }

    this.time += dt
    this.shield = Math.max(0, this.shield - dt)
    this.shake = Math.max(0, this.shake - dt)
    this.comboClock = Math.max(0, this.comboClock - dt)
    if (this.comboClock === 0) {
      this.streak = 0
      this.combo = 1
    }
    if (this.notice && (this.notice.life -= dt) <= 0) this.notice = null
    if (this.powerTime > 0) {
      this.powerTime = Math.max(0, this.powerTime - dt)
      if (this.powerTime === 0 && this.power) {
        if (this.game.kind === 'breakout' && (this.power === 'multi' || this.power === 'wide')) {
          this.player.w = 94
        }
        this.power = null
      }
    }

    this.particles = this.particles.filter((o) => (o.life -= dt) > 0)
    for (const o of this.particles) {
      o.x += o.vx * dt
      o.y += o.vy * dt
      o.vy += 150 * dt
    }
    this.popups = this.popups.filter((o) => (o.life -= dt) > 0)
    for (const o of this.popups) o.y -= 36 * dt

    const k = this.game.kind
    if (k === 'sling') this.updateSling(dt)
    else if (k === 'breakout') this.updateBreakout(dt)
    else if (k === 'jumper') this.updateJumper(dt)
    else if (k === 'runner') this.updateRunner(dt)
    else if (k === 'blaster') this.updateBlaster(dt)
    else if (k === 'snake') this.updateSnake(dt)
  }

  updateSling(dt) {
    this.reload = Math.max(0, this.reload - dt)
    this.sling.step(dt)
  }

  updateBreakout(dt) {
    const p = this.player
    if (this.input.left || this.input.right) {
      p.x += (Number(this.input.right) - Number(this.input.left)) * 320 * dt
      this.hasTarget = false
    } else if (this.hasTarget) {
      p.x += (clamp(this.target.x, p.w / 2, W - p.w / 2) - p.x) * Math.min(1, dt * 18)
    }
    p.x = clamp(p.x, p.w / 2, W - p.w / 2)

    // Power-up capsules falling from smashed bricks
    for (const cap of this.pickups) {
      cap.y += 125 * dt
      if (hit(cap, p, 10)) {
        cap.dead = true
        this.setPower(cap.power, 7.5)
        this.gain(cap.x, cap.y, 25)
      }
    }
    this.pickups = this.pickups.filter((o) => !o.dead && o.y < H + 20)

    const balls = [this.ball, ...this.extraBalls]
    for (const b of balls) {
      b.x += b.vx * dt
      b.y += b.vy * dt

      if (b.x < b.r) {
        b.x = b.r
        b.vx = Math.abs(b.vx)
      } else if (b.x > W - b.r) {
        b.x = W - b.r
        b.vx = -Math.abs(b.vx)
      }
      if (b.y < 14) {
        b.y = 14
        b.vy = Math.abs(b.vy)
      }

      if (b.vy > 0 && hit({ x: b.x, y: b.y, w: b.r * 2, h: b.r * 2 }, p, 3)) {
        const offset = clamp((b.x - p.x) / (p.w / 2), -1, 1)
        const speed = Math.min(320, Math.max(235, Math.hypot(b.vx, b.vy) * 1.015))
        const angle = -Math.PI / 2 + offset * 1.05
        b.vx = Math.cos(angle) * speed
        b.vy = Math.sin(angle) * speed
        b.y = p.y - p.h / 2 - b.r - 1
        this.events.push('boing')
      }

      for (const o of this.objects) {
        if (o.dead) continue
        if (!hit({ x: b.x, y: b.y, w: b.r * 2, h: b.r * 2 }, o)) continue

        // Proper horizontal vs vertical bounce unless Fireball plows straight through!
        if (this.power !== 'fire') {
          const overlapX = o.w / 2 + b.r - Math.abs(b.x - o.x)
          const overlapY = o.h / 2 + b.r - Math.abs(b.y - o.y)
          if (overlapX < overlapY) b.vx *= -1
          else b.vy *= -1
          if (Math.abs(b.vy) < 110) b.vy = Math.sign(b.vy || -1) * 110
        }

        o.hp -= this.power === 'fire' ? 2 : 1
        if (o.hp <= 0) {
          o.dead = true
          this.gain(o.x, o.y, 15)
          this.events.push('shatter')
          if (o.bomb) {
            this.announce('boom')
            this.shake = 0.22
            this.hitStop = 0.03
            this.events.push('boom')
            for (const other of this.objects) {
              if (!other.dead && distance(o, other) < 82) {
                other.dead = true
                this.gain(other.x, other.y, 15)
              }
            }
          } else if (this.random() < 0.24 && this.pickups.length < 3) {
            const powers = ['multi', 'fire', 'wide']
            const chosen = powers[Math.floor(this.random() * powers.length)]
            this.pickups.push({ x: o.x, y: o.y, w: 26, h: 26, power: chosen })
          }
        }
        if (this.power !== 'fire') break
      }

      if (b.y > H + 18) b.dead = true
    }

    // Handle dropped balls gently
    if (this.ball.dead) {
      if (this.extraBalls.some((eb) => !eb.dead)) {
        const next = this.extraBalls.find((eb) => !eb.dead)
        this.ball = next
        this.extraBalls = this.extraBalls.filter((eb) => eb !== next && !eb.dead)
      } else {
        this.ball.dead = false
        this.hurt()
        this.ball = { x: p.x, y: p.y - 24, vx: this.rand(-110, 110), vy: -210, r: 8 }
      }
    }
    this.extraBalls = this.extraBalls.filter((eb) => !eb.dead)
    this.objects = this.objects.filter((o) => !o.dead)

    if (!this.objects.length) {
      if (this.wave === 1) {
        this.wave = 2
        this.loadBricks(1)
        this.gain(180, 200, 80)
        this.announce('wave2')
        this.events.push('power')
        this.ball = { x: p.x, y: p.y - 28, vx: 135, vy: -220, r: 8 }
        this.extraBalls = []
      } else {
        this.gain(180, 200, 120)
        this.win()
      }
    }
  }

  updateJumper(dt) {
    const p = this.player
    if (this.input.left || this.input.right) {
      p.x += (Number(this.input.right) - Number(this.input.left)) * 300 * dt
      this.hasTarget = false
    } else if (this.hasTarget) {
      // Allow smooth steering toward touch, wrapping across edges cleanly
      let dx = this.target.x - p.x
      if (Math.abs(dx) > W / 2) dx -= Math.sign(dx) * W
      p.x += dx * Math.min(1, dt * 15)
    }
    // Screen-edge wrap-around!
    if (p.x < -14) p.x = W + 14
    if (p.x > W + 14) p.x = -14

    const oldY = p.y
    if (this.power === 'rocket') {
      p.vy = -420
    } else {
      p.vy += 690 * dt
    }
    p.y += p.vy * dt

    for (const o of this.platforms) {
      if (o.kind === 'moving') {
        o.x = clamp(o.x + Math.sin(this.time * 1.9 + o.phase) * 58 * dt, 48, W - 48)
      }
      if (p.vy > 0 && oldY + 14 <= o.y + 4 && p.y + 14 >= o.y - 4 && Math.abs(p.x - o.x) < o.w / 2 + 12) {
        p.y = o.y - 15
        if (o.kind === 'summit') {
          this.height = JUMPER_GOAL
          this.gain(p.x, p.y, 120)
          this.win()
          return
        }
        const isSpring = o.kind === 'spring'
        p.vy = isSpring ? -520 : -365
        if (o.kind === 'crumble') o.used = true
        this.events.push('boing')
        if (isSpring) {
          this.gain(p.x, p.y, 35)
          this.announce('spring')
        }
        break
      }
    }
    this.platforms = this.platforms.filter((o) => !o.used)

    // Collect floating stars & rocket helmets
    for (const cap of this.pickups) {
      if (hit(cap, p, 12)) {
        cap.dead = true
        if (cap.kind === 'rocket') {
          this.setPower('rocket', 3.2)
          this.gain(cap.x, cap.y, 40)
        } else {
          this.gain(cap.x, cap.y, 20)
        }
      }
    }

    if (p.y < 215) {
      const dy = 215 - p.y
      p.y = 215
      this.height += dy * 0.42
      for (const o of this.platforms) o.y += dy
      for (const cap of this.pickups) cap.y += dy

      this.platforms = this.platforms.filter((o) => o.y < H + 30)
      this.pickups = this.pickups.filter((o) => !o.dead && o.y < H + 30)

      if (this.height >= JUMPER_GOAL - 90 && !this.summitSpawned) {
        this.summitSpawned = true
        const topY = this.platforms.reduce((min, o) => Math.min(min, o.y), 200)
        this.platforms.push({ x: 180, y: topY - 72, w: 220, h: 18, phase: 0, kind: 'summit' })
        this.announce('summit')
      }

      while (!this.summitSpawned && this.platforms.length < 9) {
        const topY = this.platforms.reduce((min, o) => Math.min(min, o.y), 260)
        const r = this.random()
        const kind =
          r < 0.2 ? 'spring' : r < 0.4 && this.height > 200 ? 'moving' : r < 0.55 && this.height > 450 ? 'crumble' : 'normal'
        const x = this.rand(50, W - 50)
        const y = topY - this.rand(54, 68)
        this.platforms.push({ x, y, w: kind === 'spring' ? 86 : 82, h: 13, phase: this.rand(0, 6), kind })
        if (this.random() < 0.25) {
          this.pickups.push({ x, y: y - 28, w: 24, h: 24, kind: this.random() < 0.22 ? 'rocket' : 'star' })
        }
      }
    }

    if (this.height >= JUMPER_GOAL) {
      this.win()
      return
    }

    if (p.y > H + 20) {
      this.hurt()
      if (!this.completed) {
        p.y = 390
        p.vy = -410
        this.platforms.push({ x: clamp(p.x, 70, W - 70), y: 428, w: 130, h: 13, phase: 0, kind: 'normal' })
      }
    }
  }

  updateRunner(dt) {
    const p = this.player
    const speed = 175 + this.goalProgress() * 45
    const oldY = p.y

    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt)
    p.vy += (this.power === 'wings' ? 580 : 940) * dt
    p.y += p.vy * dt

    let grounded = false
    if (p.y >= 382) {
      p.y = 382
      p.vy = 0
      this.jumps = 0
      grounded = true
    }

    // Elevated star bridges you can land & run on!
    for (const o of this.objects) {
      if (o.type !== 'bridge') continue
      if (p.vy >= 0 && oldY + 16 <= o.y + 4 && p.y + 16 >= o.y - 4 && Math.abs(p.x - o.x) < o.w / 2 + 10) {
        p.y = o.y - 16
        p.vy = 0
        this.jumps = 0
        grounded = true
      }
    }

    if (grounded) this.coyote = 0.11
    else this.coyote = Math.max(0, this.coyote - dt)

    if (this.jumpBuffer > 0) this.tryRunnerJump()

    this.distance += speed * dt
    if (this.distance >= RUNNER_GOAL) {
      this.gain(p.x, p.y - 30, 120)
      this.win()
      return
    }

    this.spawn -= dt
    if (this.spawn <= 0 && this.distance < RUNNER_GOAL - 520) {
      this.spawn = this.rand(1.25, 1.8)
      const pattern = this.random()
      if (pattern < 0.36) {
        // Bouncy alien mushroom to stomp!
        this.objects.push({ x: 405, y: 382, w: 34, h: 32, type: 'mushroom', passed: false })
        for (let i = 0; i < 3; i += 1) {
          this.objects.push({ x: 405 + (i - 1) * 32, y: 292 - (i === 1 ? 26 : 0), w: 20, h: 20, type: 'star' })
        }
      } else if (pattern < 0.68) {
        // Elevated Star Bridge + ground rock below (choose high or low road!)
        this.objects.push({ x: 440, y: 312, w: 112, h: 12, type: 'bridge' })
        for (let i = 0; i < 3; i += 1) {
          this.objects.push({ x: 406 + i * 34, y: 282, w: 20, h: 20, type: 'star' })
        }
        this.objects.push({ x: 445, y: 385, w: 30, h: 30, type: 'rock', passed: false })
      } else {
        // Ground moon rock + arc of stars
        this.objects.push({ x: 405, y: 385, w: 30, h: 30, type: 'rock', passed: false })
        for (let i = 0; i < 4; i += 1) {
          this.objects.push({ x: 375 + i * 28, y: 322 - Math.sin((i / 3) * Math.PI) * 52, w: 20, h: 20, type: 'star' })
        }
      }
      if (this.random() < 0.22 && !this.power) {
        this.objects.push({ x: 470, y: 270, w: 26, h: 26, type: 'wings' })
      }
    }

    for (const o of this.objects) {
      o.x -= speed * dt
      if (o.type === 'bridge') continue
      if (hit(o, p, -3)) {
        if (o.type === 'star') {
          o.dead = true
          this.gain(o.x, o.y, 20)
        } else if (o.type === 'wings') {
          o.dead = true
          this.setPower('wings', 7)
          this.gain(o.x, o.y, 30)
        } else if (o.type === 'mushroom' && p.vy > 0 && oldY < o.y - 4) {
          o.dead = true
          p.vy = -420
          this.jumps = 1
          this.events.push('boing')
          this.gain(o.x, o.y, 35)
          this.announce('stomp')
        } else if (o.type === 'rock' || o.type === 'mushroom') {
          o.dead = true
          this.hurt()
        }
      }
      if ((o.type === 'rock' || o.type === 'mushroom') && !o.passed && o.x < p.x - 24) {
        o.passed = true
        this.score += 10
      }
    }
    this.objects = this.objects.filter((o) => !o.dead && o.x > -90)
  }

  updateBlaster(dt) {
    const p = this.player
    if (this.input.left || this.input.right || this.input.up || this.input.down) {
      p.x += (Number(this.input.right) - Number(this.input.left)) * 270 * dt
      p.y += (Number(this.input.down) - Number(this.input.up)) * 250 * dt
      this.hasTarget = false
    } else if (this.hasTarget) {
      p.x += (clamp(this.target.x, 24, W - 24) - p.x) * Math.min(1, dt * 16)
      p.y += (clamp(this.target.y, 85, H - 34) - p.y) * Math.min(1, dt * 16)
    }
    p.x = clamp(p.x, 24, W - 24)
    p.y = clamp(p.y, 85, H - 34)

    // Auto-fire crisp lasers
    this.shotClock -= dt
    if (this.shotClock <= 0) {
      const triple = this.power === 'triple'
      this.shotClock = triple ? 0.14 : 0.19
      const spreads = triple ? [-95, 0, 95] : [-12, 12]
      for (const offset of spreads) {
        this.shots.push({
          x: triple ? p.x : p.x + offset,
          y: p.y - 20,
          vx: triple ? offset : 0,
          vy: -430,
          w: 6,
          h: 18,
          super: triple,
        })
      }
      this.events.push('laser')
    }

    // Spawn waves -> Giant Mothership Boss
    this.spawn -= dt
    if (this.enemiesToSpawn > 0 && this.spawn <= 0) {
      this.spawn = this.wave === 1 ? 0.95 : 0.78
      this.enemiesToSpawn -= 1
      this.objects.push({
        x: this.rand(36, W - 36),
        y: -26,
        w: 34,
        h: 26,
        type: 'enemy',
        hp: this.wave === 2 ? 3 : 2,
        maxHp: this.wave === 2 ? 3 : 2,
        phase: this.rand(0, 6),
        speed: this.wave === 2 ? 78 : 64,
      })
    } else if (this.enemiesToSpawn === 0 && !this.objects.some((o) => o.type === 'enemy') && !this.boss) {
      if (this.wave === 1) {
        this.wave = 2
        this.enemiesToSpawn = 8
        this.spawn = 0.7
      } else {
        this.boss = {
          x: 180,
          y: -48,
          w: 112,
          h: 48,
          type: 'boss',
          hp: 36,
          maxHp: 36,
          shotClock: 1.2,
          telegraph: 0,
        }
        this.objects.push(this.boss)
        this.announce('boss')
        this.events.push('power')
      }
    }

    // Move enemies & boss
    for (const o of this.objects) {
      if (o.type === 'boss') {
        o.y = Math.min(92, o.y + 52 * dt)
        o.x = 180 + Math.sin(this.time * 0.95) * 102
        o.shotClock -= dt
        if (o.shotClock <= 0.45 && o.shotClock > 0) o.telegraph = 1
        else o.telegraph = 0
        if (o.shotClock <= 0) {
          o.shotClock = 1.65
          for (const vx of [-75, 0, 75]) {
            this.enemyShots.push({ x: o.x, y: o.y + 24, vx, vy: 155, w: 12, h: 12 })
          }
        }
      } else {
        o.y += o.speed * dt
        o.x = clamp(o.x + Math.sin(this.time * 2.4 + o.phase) * (this.wave === 2 ? 64 : 38) * dt, 24, W - 24)
        if (o.y > H + 30) {
          o.dead = true
          this.enemiesDefeated += 1
        }
      }
      if (hit(o, p, -4)) {
        this.hurt()
        if (o.type !== 'boss') {
          o.dead = true
          this.enemiesDefeated += 1
        }
      }
    }

    // Player shots vs enemies
    for (const b of this.shots) {
      b.x += b.vx * dt
      b.y += b.vy * dt
      for (const o of this.objects) {
        if (o.dead || b.dead || !hit(b, o)) continue
        o.hp -= 1
        b.dead = true
        this.burst(b.x, b.y, '#9bfff2', 4)
        if (o.hp <= 0) {
          o.dead = true
          if (o.type === 'boss') {
            this.hitStop = 0.08
            this.shake = 0.45
            this.events.push('boom')
            this.gain(o.x, o.y, 250)
            this.announce('bossClear')
            this.win()
            return
          }
          this.enemiesDefeated += 1
          this.gain(o.x, o.y, 25)
          this.events.push('shatter')
          if (this.random() < 0.28) {
            const types = ['triple', 'nova', 'bubble']
            this.pickups.push({ x: o.x, y: o.y, w: 26, h: 26, power: types[Math.floor(this.random() * types.length)] })
          }
        }
      }
    }

    // Enemy shots & pickups
    for (const b of this.enemyShots) {
      b.x += b.vx * dt
      b.y += b.vy * dt
      if (hit(b, p, -3)) {
        b.dead = true
        this.hurt()
      }
    }

    for (const cap of this.pickups) {
      cap.y += 100 * dt
      if (hit(cap, p, 12)) {
        cap.dead = true
        if (cap.power === 'nova') {
          this.enemyShots = []
          this.shake = 0.3
          this.burst(p.x, p.y, '#9bfff2', 36)
          this.announce('nova')
          this.events.push('boom')
          for (const o of this.objects) {
            if (o.dead) continue
            o.hp -= 5
            if (o.hp <= 0) {
              o.dead = true
              if (o.type === 'boss') {
                this.gain(o.x, o.y, 250)
                this.win()
                return
              }
              this.enemiesDefeated += 1
              this.gain(o.x, o.y, 25)
            }
          }
        } else {
          this.setPower(cap.power, 7.5)
          this.gain(cap.x, cap.y, 30)
        }
      }
    }

    this.objects = this.objects.filter((o) => !o.dead)
    this.shots = this.shots.filter((b) => !b.dead && b.y > -25)
    this.enemyShots = this.enemyShots.filter((b) => !b.dead && b.y < H + 25)
    this.pickups = this.pickups.filter((o) => !o.dead && o.y < H + 25)
  }

  updateSnake(dt) {
    this.snakeTick += dt
    const interval = Math.max(0.115, 0.165 - (this.snacks / SNAKE_GOAL) * 0.035)
    if (this.snakeTick < interval) return
    this.snakeTick -= interval

    if (this.dirQueue.length) {
      this.direction = this.dirQueue.shift()
    }

    const head = {
      x: (this.snake[0].x + this.direction.x + this.cols) % this.cols,
      y: (this.snake[0].y + this.direction.y + this.rows) % this.rows,
    }

    // Check Rainbow Warp Portal win!
    if (this.portal && head.x === this.portal.x && head.y === this.portal.y) {
      this.gain(head.x * this.cell + 15, head.y * this.cell + 15, 120)
      this.win()
      return
    }

    const eatenIdx = this.foods.findIndex((f) => f.x === head.x && f.y === head.y)
    const bodyToCheck = this.snake.slice(0, eatenIdx >= 0 ? undefined : -1)
    if (bodyToCheck.some((s) => s.x === head.x && s.y === head.y)) {
      if (this.power !== 'ghost' && this.shield <= 0) {
        this.hurt()
        this.snake = this.snake.slice(0, 3)
      }
    }

    this.player.x = head.x * this.cell + this.cell / 2
    this.player.y = head.y * this.cell + this.cell / 2
    this.snake.unshift(head)

    if (eatenIdx >= 0) {
      const eaten = this.foods[eatenIdx]
      this.foods.splice(eatenIdx, 1)
      this.snacks += 1
      this.gain(this.player.x, this.player.y, eaten.golden ? 55 : 20)
      if (eaten.golden) this.setPower('ghost', 6.5)
      if (this.snacks >= SNAKE_GOAL && !this.portal) {
        this.portal = { x: Math.floor(this.cols / 2), y: Math.floor(this.rows / 2) }
        this.announce('portalReady')
        this.events.push('power')
      } else if (this.foods.length < 3) {
        this.foods.push(this.spawnFood(this.snacks % 4 === 3))
      }
    } else {
      this.snake.pop()
    }
  }
}

export { SHOTS_PER_TOWER, TOWERS_TO_WIN }
