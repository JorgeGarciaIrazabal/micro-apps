import { H, JUMPER_GOAL, RUNNER_GOAL, W } from './engine.js'
import { SHOTS_PER_TOWER } from './sling.js'

const BRICK_COLORS = ['#8ef5c5', '#ffb4d0', '#bda4ff', '#ffd586', '#8cdcff', '#ff9d89']

const round = (c, x, y, w, h, r = 10) => {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
}
function rect(c, x, y, w, h, fill, r = 8) {
  c.fillStyle = fill
  round(c, x, y, w, h, r)
  c.fill()
}
function circle(c, x, y, r, fill) {
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fillStyle = fill
  c.fill()
}
function line(c, x, y, x2, y2, color, width = 2) {
  c.strokeStyle = color
  c.lineWidth = width
  c.lineCap = 'round'
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x2, y2)
  c.stroke()
}
function star(c, x, y, r = 10, color = '#ffe49a', angle = 0) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.beginPath()
  for (let i = 0; i < 10; i += 1) {
    const a = (i * Math.PI) / 5 - Math.PI / 2
    const rad = i % 2 ? r * 0.45 : r
    if (i) c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad)
    else c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad)
  }
  c.closePath()
  c.fillStyle = color
  c.fill()
  c.restore()
}
function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, '#00000000')
  circle(c, x, y, r, g)
}
function eyes(c, x, y, space = 6) {
  circle(c, x - space, y, 3.4, '#15213c')
  circle(c, x + space, y, 3.4, '#15213c')
  circle(c, x - space + 1, y - 1, 1.1, '#fff')
  circle(c, x + space + 1, y - 1, 1.1, '#fff')
}

// Draw Cosmo — wearing the player's equipped outfit emoji inside EVERY arcade game!
function drawCosmo(c, x, y, scale = 1, look = null, t = 0) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  // Antennae
  line(c, -6, -12, -12, -21, '#3fd0a7', 3)
  line(c, 6, -12, 12, -21, '#3fd0a7', 3)
  circle(c, -12, -22, 3.6, '#ffd166')
  circle(c, 12, -22, 3.6, '#ff77ab')
  // Body
  const grad = c.createRadialGradient(-4, -6, 2, 0, 0, 20)
  grad.addColorStop(0, '#c9fff1')
  grad.addColorStop(0.55, '#5eeac0')
  grad.addColorStop(1, '#12a884')
  circle(c, 0, 0, 16, grad)
  // Eyes & rosy cheeks
  circle(c, -6, -2, 5, '#fff')
  circle(c, 6, -2, 5, '#fff')
  circle(c, -5.3, -1.5, 2.5, '#2a1c46')
  circle(c, 6.7, -1.5, 2.5, '#2a1c46')
  circle(c, -4.5, -2.5, 1, '#fff')
  circle(c, 7.5, -2.5, 1, '#fff')
  circle(c, -10.5, 4, 2.8, 'rgba(255,111,156,0.55)')
  circle(c, 10.5, 4, 2.8, 'rgba(255,111,156,0.55)')
  // Smile
  c.strokeStyle = '#1b6d58'
  c.lineWidth = 2.2
  c.beginPath()
  c.arc(0, 4, 4.5, 0.15 * Math.PI, 0.85 * Math.PI)
  c.stroke()
  // Equipped accessory from Cosmo's Ship!
  if (look?.emoji) {
    c.font = `${Math.round(18 * (look.scale || 1))}px sans-serif`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const offsetY = look.top > 60 ? 13 : look.top > 35 ? -2 : -18
    c.fillText(look.emoji, 0, offsetY + Math.sin(t * 6) * 0.8)
  }
  c.restore()
}

function alien(c, x, y, size = 1) {
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  rect(c, -15, -13, 30, 26, '#a5eebc', 12)
  circle(c, -9, -13, 5.5, '#a5eebc')
  circle(c, 9, -13, 5.5, '#a5eebc')
  eyes(c, 0, -2, 5.5)
  line(c, -3, 7, 3, 7, '#274c4e', 2)
  c.restore()
}

function rock(c, o, t) {
  c.save()
  c.translate(o.x, o.y)
  c.rotate(t * 0.4 + (o.phase || 0))
  c.fillStyle = '#7e789c'
  c.beginPath()
  for (let i = 0; i < 7; i += 1) {
    const a = (i * Math.PI * 2) / 7
    const r = (o.w || 30) * (i % 2 ? 0.44 : 0.54)
    if (i) c.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    else c.moveTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  c.closePath()
  c.fill()
  circle(c, -4, -3, 3.5, '#615a7d')
  circle(c, 5, 4, 2.5, '#a19bb4')
  c.restore()
}

function berry(c, x, y, t, golden = false) {
  if (golden) {
    glow(c, x, y, 22, '#ffd16666')
    star(c, x, y, 12, '#ffe082', t * 2)
    return
  }
  glow(c, x, y, 18, '#ff77ab44')
  circle(c, x, y + 2, 10, '#ff7ca8')
  circle(c, x - 3, y - 2, 3, '#ffffff70')
  line(c, x, y - 7, x + 5, y - 13, '#8df4c1', 3.5)
  circle(c, x + 6, y - 11, 3.5, '#8df4c1')
}

function shotColor(type) {
  return { heavy: '#ffcc8b', split: '#9ce0ff', bomb: '#e8a8ff' }[type] || '#ffcc8b'
}

function background(c, e) {
  const k = e.game.kind
  const t = e.time
  const g = c.createLinearGradient(0, 0, 0, H)
  if (k === 'jumper') {
    // Sky transitions smoothly from twilight meadow -> aurora -> deep space as you climb!
    const p = Math.min(1, e.height / JUMPER_GOAL)
    g.addColorStop(0, p > 0.65 ? '#090724' : p > 0.3 ? '#131d4a' : '#1b355c')
    g.addColorStop(1, p > 0.65 ? '#1c1545' : p > 0.3 ? '#224766' : '#2d5c74')
  } else {
    g.addColorStop(0, '#10183a')
    g.addColorStop(1, '#211c48')
  }
  c.fillStyle = g
  c.fillRect(0, 0, W, H)

  glow(c, 295, 76, 130, `${e.game.color}25`)
  circle(c, 296, 68, 30, '#e8e0ff14')
  for (let i = 0; i < 42; i += 1) {
    const x = (i * 89 + 17) % W
    const speed = k === 'blaster' ? 28 : k === 'jumper' ? 10 : 3
    const y = (i * 67 + 31 + t * speed) % H
    circle(c, x, y, i % 4 === 0 ? 1.5 : 0.8, `rgba(224,240,255,${0.25 + (Math.sin(i + t) * 0.5 + 0.5) * 0.3})`)
  }

  if (k === 'runner' || k === 'sling') {
    for (let layer = 0; layer < 2; layer += 1) {
      c.fillStyle = layer ? '#263f59' : '#20324d'
      c.beginPath()
      c.moveTo(0, 440)
      const shift = k === 'runner' ? e.distance * (layer ? 0.25 : 0.12) : 0
      for (let x = 0; x <= W; x += 10) {
        c.lineTo(x, 345 + layer * 36 + Math.sin((x + shift) / 85 + layer * 2) * 22)
      }
      c.lineTo(W, H)
      c.lineTo(0, H)
      c.fill()
    }
    const groundY = k === 'sling' ? 424 : 400
    rect(c, 0, groundY, W, H - groundY, '#233c4b', 0)
    line(c, 0, groundY, W, groundY, '#8ef5c555', 2.5)
  }
}

function drawMaterial(c, o, t) {
  c.save()
  c.translate(o.x, o.y)
  c.rotate(o.angle || 0)
  if (o.material === 'alien') {
    alien(c, 0, 0, o.w / 30)
  } else if (o.material === 'balloon') {
    c.fillStyle = '#e5b2f5'
    c.beginPath()
    c.ellipse(0, 0, 15, 17, 0, 0, Math.PI * 2)
    c.fill()
    circle(c, -5, -6, 4, '#fff6')
    eyes(c, 0, 0, 4)
  } else if (o.material === 'barrel') {
    rect(c, -o.w / 2, -o.h / 2, o.w, o.h, '#ef997c', 5)
    line(c, -o.w / 2, -6, o.w / 2, -6, '#894d67', 3)
    line(c, -o.w / 2, 6, o.w / 2, 6, '#894d67', 3)
    star(c, 0, 0, 7, '#fff0ad')
    line(c, 0, -o.h / 2, 5, -o.h / 2 - 8, '#d9c6ad', 2)
    star(c, 5, -o.h / 2 - 8, 4.5, '#ffdf8c', t * 6)
  } else {
    rect(c, -o.w / 2, -o.h / 2, o.w, o.h, o.color, 3)
    if (o.material === 'wood') {
      rect(c, -o.w / 2 + 3, -o.h / 2 + 3, o.w - 6, o.h - 6, '#b5815e44', 2)
      line(c, -o.w / 2 + 5, -o.h / 2 + 4, o.w / 2 - 5, o.h / 2 - 4, '#92624688', 2)
    }
    if (o.material === 'glass') {
      rect(c, -o.w / 2 + 2, -o.h / 2 + 2, o.w - 4, o.h - 4, '#285d8a22', 2)
      line(c, -o.w / 2 + 4, 0, o.w / 2 - 4, -o.h / 2 + 3, '#e4ffffaa', 2)
    }
    if (o.material === 'stone') {
      line(c, -o.w / 2 + 4, -o.h / 2 + 4, o.w / 2 - 4, -o.h / 2 + 4, '#d6d5e6', 2)
    }
    if (o.hp / o.maxHp < 0.72) {
      line(c, -o.w / 4, -o.h / 2, 0, -2, '#3e3b5899', 2)
      line(c, 0, -2, -3, o.h / 2, '#3e3b5899', 2)
    }
  }
  c.restore()
}

export function draw(c, e) {
  c.save()
  background(c, e)
  if (e.shake > 0) c.translate(Math.sin(e.time * 105) * 4, Math.cos(e.time * 92) * 4)

  const p = e.player
  const k = e.game.kind
  const t = e.time

  if (k === 'sling') {
    const a = e.anchor
    const pull = e.dragging ? { x: a.x + e.pullOffset.x * 0.42, y: a.y + e.pullOffset.y * 0.42 } : a
    const world = e.sling

    // Cosmo cheering beside the slingshot!
    drawCosmo(c, 36, 404 + Math.sin(t * 5) * 2, 0.85, e.look, t)

    // Slingshot fork & elastic band
    line(c, a.x - 12, a.y + 68, a.x - 9, a.y - 8, '#a07d70', 10)
    line(c, a.x + 12, a.y + 68, a.x + 8, a.y - 8, '#cda17a', 10)
    line(c, a.x - 9, a.y - 8, pull.x, pull.y, '#f0b69b', 5)
    line(c, a.x + 8, a.y - 8, pull.x, pull.y, '#f0b69b', 4)

    if (!e.projectile && world.shots < SHOTS_PER_TOWER && !world.cleared) {
      // Parabolic aim guide dots
      for (let i = 1; i < 16; i += 1) {
        const s = i * 0.068
        const dx = a.x + e.aim.x * s
        const dy = a.y + e.aim.y * s + world.gravity * 0.5 * s * s
        if (dy < 424) circle(c, dx, dy, Math.max(1.8, 3.8 - i * 0.14), '#ffdf9a88')
      }
      glow(c, pull.x, pull.y, 28, '#ffd48244')
      circle(c, pull.x, pull.y, 14, shotColor(world.nextShot))
      eyes(c, pull.x, pull.y - 2, 4)
      if (e.dragging) {
        c.strokeStyle = '#ffe6a5'
        c.lineWidth = 4
        c.beginPath()
        c.arc(a.x, a.y, 32, -Math.PI / 2, -Math.PI / 2 + Math.min(1, Math.hypot(e.aim.x, e.aim.y) / 600) * Math.PI * 2)
        c.stroke()
      }
    }

    for (const rope of world.ropes) {
      if (world.bodies.some((o) => o.body === rope.bodyB)) {
        line(c, rope.pointA.x, rope.pointA.y, rope.bodyB.position.x, rope.bodyB.position.y, '#e2c6f299', 2)
      }
    }
    for (const o of world.bodies) drawMaterial(c, o, t)
    for (const o of world.debris) {
      c.save()
      c.translate(o.body.position.x, o.body.position.y)
      c.rotate(o.body.angle)
      rect(c, -3.5, -4.5, 7, 9, o.color, 1)
      c.restore()
    }
    for (const shot of world.projectiles) {
      glow(c, shot.x, shot.y, 26, '#ffc88344')
      circle(c, shot.x, shot.y, shot.r, shotColor(shot.type))
      eyes(c, shot.x, shot.y, shot.r * 0.3)
      for (let i = 1; i < 5; i += 1) {
        circle(c, shot.x - shot.vx * 0.013 * i, shot.y - shot.vy * 0.013 * i, 6 - i, '#ffcb7b55')
      }
    }
    for (const ring of world.rings) {
      c.strokeStyle = `rgba(255,207,135,${ring.life * 1.6})`
      c.lineWidth = 7 * ring.life
      c.beginPath()
      c.arc(ring.x, ring.y, ring.radius * (1 - ring.life / 0.55), 0, Math.PI * 2)
      c.stroke()
    }

    // Remaining shots tray on the ground
    for (let i = 0; i < SHOTS_PER_TOWER; i += 1) {
      const cx = 36 + i * 28
      const used = i < world.shots
      circle(c, cx, 456, 10, used ? '#3b4a62' : shotColor(['heavy', 'split', 'bomb'][(i + world.round - 1) % 3]))
      if (!used) star(c, cx, 456, 4.5, '#fff4d6')
    }
  } else if (k === 'breakout') {
    for (const o of e.objects) {
      rect(c, o.x - o.w / 2, o.y - o.h / 2, o.w, o.h, BRICK_COLORS[o.color], 5)
      rect(c, o.x - o.w / 2 + 3, o.y - o.h / 2 + 3, o.w - 6, 4, '#ffffff44', 2)
      if (o.hp > 1) circle(c, o.x, o.y, 3.5, '#fffc')
      if (o.bomb) star(c, o.x, o.y, 8, '#4a2159', t * 2)
    }
    for (const cap of e.pickups) {
      const col = cap.power === 'fire' ? '#ff9466' : cap.power === 'multi' ? '#8ce8ff' : '#9ff5c8'
      glow(c, cap.x, cap.y, 24, `${col}55`)
      circle(c, cap.x, cap.y, 13, col)
      c.font = '14px sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(cap.power === 'fire' ? '🔥' : cap.power === 'multi' ? '⚡' : '↔️', cap.x, cap.y + 1)
    }
    for (const ball of [e.ball, ...e.extraBalls]) {
      const fire = e.power === 'fire'
      glow(c, ball.x, ball.y, fire ? 30 : 22, fire ? '#ff994466' : '#d8f8ff44')
      circle(c, ball.x, ball.y, ball.r, fire ? '#ffd266' : '#ecfbff')
    }
    // Cosmo riding his space paddle!
    drawCosmo(c, p.x, p.y - 16, 0.72, e.look, t)
    rect(c, p.x - p.w / 2, p.y - 7, p.w, 14, '#8ff5d4', 7)
    rect(c, p.x - p.w / 2 + 7, p.y - 5, p.w - 14, 3, '#ffffffaa', 2)
  } else if (k === 'jumper') {
    for (const o of e.platforms) {
      if (o.kind === 'summit') {
        glow(c, o.x, o.y, 75, '#ffe08a44')
        rect(c, o.x - o.w / 2, o.y - 8, o.w, 20, '#ffd166', 10)
        c.font = '24px sans-serif'
        c.textAlign = 'center'
        c.fillText('🛸 🎉 🛸', o.x, o.y - 18)
        continue
      }
      if (o.kind === 'spring') {
        line(c, o.x - 12, o.y - 3, o.x - 6, o.y - 12, '#ffd897', 3)
        line(c, o.x - 6, o.y - 12, o.x + 4, o.y - 5, '#ffd897', 3)
        line(c, o.x + 4, o.y - 5, o.x + 12, o.y - 13, '#ffd897', 3)
      }
      const fill =
        o.kind === 'spring' ? '#ffd995' : o.kind === 'moving' ? '#c5a4f7' : o.kind === 'crumble' ? '#79d6b3' : '#b8def5'
      rect(c, o.x - o.w / 2, o.y - 5, o.w, o.h, fill, 7)
      rect(c, o.x - o.w / 2 + 6, o.y - 5, o.w - 12, 4, '#ffffff66', 3)
    }
    for (const cap of e.pickups) {
      if (cap.kind === 'rocket') {
        glow(c, cap.x, cap.y, 26, '#ffbb7755')
        c.font = '22px sans-serif'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillText('🚀', cap.x, cap.y)
      } else {
        star(c, cap.x, cap.y, 11, '#ffe497', t * 2)
      }
    }
    if (e.power === 'rocket') {
      line(c, p.x - 6, p.y + 14, p.x - 4, p.y + 38 + Math.sin(t * 32) * 8, '#ffd166', 6)
      line(c, p.x + 6, p.y + 14, p.x + 4, p.y + 38 + Math.sin(t * 32) * 8, '#ff77ab', 6)
    }
    drawCosmo(c, p.x, p.y, 0.95, e.look, t)
  } else if (k === 'runner') {
    // Ground stripes
    for (let i = 0; i < 12; i += 1) {
      rect(c, i * 40 - (e.distance % 40), 406, 22, 4, '#65886f66', 2)
    }
    // Visible Rocket Launchpad Finish Line approaching near 100%!
    const remain = RUNNER_GOAL - e.distance
    if (remain < 360) {
      const fx = p.x + remain
      rect(c, fx - 6, 300, 12, 100, '#ffd166', 4)
      c.font = '32px sans-serif'
      c.textAlign = 'center'
      c.fillText('🏁', fx + 8, 294)
      c.fillText('🚀', fx + 34, 366)
    }
    for (const o of e.objects) {
      if (o.type === 'star') {
        star(c, o.x, o.y, 11, '#ffe497', t * 2)
      } else if (o.type === 'wings') {
        glow(c, o.x, o.y, 24, '#c7a4ff55')
        c.font = '22px sans-serif'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillText('🪽', o.x, o.y)
      } else if (o.type === 'bridge') {
        rect(c, o.x - o.w / 2, o.y - 6, o.w, 12, '#7ef0b0', 6)
        rect(c, o.x - o.w / 2 + 6, o.y - 5, o.w - 12, 3, '#ffffff88', 2)
      } else if (o.type === 'mushroom') {
        rect(c, o.x - 6, o.y - 2, 12, 22, '#e6cdb0', 4)
        c.fillStyle = '#c496f5'
        c.beginPath()
        c.ellipse(o.x, o.y - 6, 20, 14, 0, Math.PI, 0)
        c.fill()
        circle(c, o.x - 7, o.y - 12, 3, '#fff6')
        circle(c, o.x + 7, o.y - 13, 2.5, '#fff6')
      } else {
        rock(c, o, 0)
      }
    }
    const bob = p.y >= 381 ? Math.sin(t * 20) * 2.5 : 0
    if (e.power === 'wings') {
      c.font = '22px sans-serif'
      c.textAlign = 'center'
      c.fillText('🪽', p.x - 16, p.y - 4 + Math.sin(t * 16) * 4)
    }
    line(c, p.x - 7, p.y + 13, p.x - 7 + Math.sin(t * 22) * 6, p.y + 20, '#5eeac0', 4.5)
    line(c, p.x + 7, p.y + 13, p.x + 7 - Math.sin(t * 22) * 6, p.y + 20, '#5eeac0', 4.5)
    drawCosmo(c, p.x, p.y + bob, 0.92, e.look, t)
  } else if (k === 'blaster') {
    for (const b of e.shots) {
      glow(c, b.x, b.y, 12, b.super ? '#c9a6ff55' : '#8dffff33')
      rect(c, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, b.super ? '#e4beff' : '#9bfff2', 3)
    }
    for (const b of e.enemyShots) {
      glow(c, b.x, b.y, 16, '#ff8fb844')
      circle(c, b.x, b.y, 6, '#ffb0ca')
    }
    for (const cap of e.pickups) {
      const col = cap.power === 'nova' ? '#8ce8ff' : cap.power === 'triple' ? '#d9a2ff' : '#7ef0b0'
      glow(c, cap.x, cap.y, 24, `${col}55`)
      circle(c, cap.x, cap.y, 14, col)
      c.font = '14px sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(cap.power === 'nova' ? '💥' : cap.power === 'triple' ? '⚡' : '🫧', cap.x, cap.y + 1)
    }
    for (const o of e.objects) {
      if (o.type === 'boss') {
        glow(c, o.x, o.y, 76, o.telegraph ? '#ff77ab44' : '#b996f630')
        c.fillStyle = o.telegraph ? '#ff9ec7' : '#bda5ec'
        c.beginPath()
        c.ellipse(o.x, o.y + 6, 56, 22, 0, 0, Math.PI * 2)
        c.fill()
        rect(c, o.x - 30, o.y - 24, 60, 34, '#e6caff', 17)
        eyes(c, o.x, o.y - 8, 11)
        for (let i = -2; i <= 2; i += 1) circle(c, o.x + i * 19, o.y + 11, 4, '#a3f5d5')
        // Overhead Boss HP Bar
        rect(c, o.x - 46, o.y - 42, 92, 8, '#ffffff28', 4)
        rect(c, o.x - 46, o.y - 42, 92 * Math.max(0, o.hp / o.maxHp), 8, '#ff77ab', 4)
      } else {
        circle(c, o.x, o.y - 5, 13, '#bcb1ef')
        c.fillStyle = o.hp > 1 ? '#f0b1ce' : '#9da5e3'
        c.beginPath()
        c.ellipse(o.x, o.y + 4, 22, 8, 0, 0, Math.PI * 2)
        c.fill()
        eyes(c, o.x, o.y - 5, 4)
      }
    }
    // Cosmo inside his glowing starship!
    c.save()
    c.translate(p.x, p.y)
    c.fillStyle = '#77e5ff'
    c.beginPath()
    c.moveTo(0, -24)
    c.quadraticCurveTo(16, -6, 24, 18)
    c.lineTo(0, 12)
    c.lineTo(-24, 18)
    c.quadraticCurveTo(-16, -6, 0, -24)
    c.fill()
    c.fillStyle = '#ffd38b'
    c.beginPath()
    c.moveTo(-7, 16)
    c.lineTo(0, 26 + Math.sin(t * 28) * 6)
    c.lineTo(7, 16)
    c.fill()
    c.restore()
    drawCosmo(c, p.x, p.y - 2, 0.58, e.look, t)
  } else if (k === 'snake') {
    const cell = e.cell
    c.strokeStyle = '#b9ecc50c'
    c.lineWidth = 1
    for (let x = 0; x < W; x += cell) {
      c.beginPath()
      c.moveTo(x, 0)
      c.lineTo(x, H)
      c.stroke()
    }
    for (let y = 0; y < H; y += cell) {
      c.beginPath()
      c.moveTo(0, y)
      c.lineTo(W, y)
      c.stroke()
    }

    for (const f of e.foods) {
      berry(c, f.x * cell + cell / 2, f.y * cell + cell / 2, t, f.golden)
    }

    if (e.portal) {
      const px = e.portal.x * cell + cell / 2
      const py = e.portal.y * cell + cell / 2
      glow(c, px, py, 38, '#c9a6ff77')
      c.strokeStyle = '#ffe08a'
      c.lineWidth = 4
      c.beginPath()
      c.arc(px, py, 16 + Math.sin(t * 7) * 2.5, 0, Math.PI * 2)
      c.stroke()
      star(c, px, py, 10, '#9ff5db', t * 3)
    }

    for (let i = e.snake.length - 1; i >= 1; i -= 1) {
      const s = e.snake[i]
      const fill = e.power === 'ghost' ? '#b7c0ff' : i % 2 ? '#79dca3' : '#52b88a'
      rect(c, s.x * cell + 3, s.y * cell + 3, cell - 6, cell - 6, fill, 9)
    }
    const head = e.snake[0]
    drawCosmo(c, head.x * cell + cell / 2, head.y * cell + cell / 2, 0.85, e.look, t)
  }

  // Power aura & protective shield
  if (e.power && k !== 'sling') {
    glow(c, p.x, p.y, 42, '#d2b1ff2e')
    c.strokeStyle = '#e4c8ff99'
    c.lineWidth = 2.5
    c.beginPath()
    c.arc(p.x, p.y, 28, t * 2, t * 2 + Math.PI * 1.65)
    c.stroke()
  }
  if (e.shield > 0 && k !== 'sling') {
    c.strokeStyle = '#9ff5db99'
    c.lineWidth = 2.5
    c.beginPath()
    c.arc(p.x, p.y, 26 + Math.sin(t * 10) * 2, 0, Math.PI * 2)
    c.stroke()
  }

  // Particles & score popups
  for (const o of e.particles) {
    c.globalAlpha = Math.min(1, o.life * 2)
    circle(c, o.x, o.y, o.r, o.color)
  }
  c.globalAlpha = 1
  c.textAlign = 'center'
  c.font = 'bold 20px ui-rounded, system-ui'
  for (const o of e.popups) {
    c.globalAlpha = Math.min(1, o.life * 2)
    c.fillStyle = '#fff3bf'
    c.fillText(o.text, o.x, o.y)
  }
  c.globalAlpha = 1
  c.restore()
}
