// Synthesized WebAudio sound kit + optional Web Speech read-aloud.
// Zero network assets — works offline on phones, tablets, and desktops.

export const sound = {
  ctx: null,
  muted: false,

  ready() {
    if (this.muted || typeof window === 'undefined') return null
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    if (!this.ctx) this.ctx = new AC()
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
    return this.ctx
  },

  tone(freq, when, dur, type = 'sine', vol = 0.14, endFreq = null) {
    const ctx = this.ready()
    if (!ctx) return
    const t0 = ctx.currentTime + when
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t0)
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur)
    }
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.014)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t0)
    osc.stop(t0 + dur + 0.025)
  },

  noise(when, dur, vol = 0.1, cutoff = 1200) {
    const ctx = this.ready()
    if (!ctx) return
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur))
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length)
    }
    const src = ctx.createBufferSource()
    src.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(cutoff, ctx.currentTime + when)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(vol, ctx.currentTime + when)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + when + dur)
    src.connect(filter).connect(gain).connect(ctx.destination)
    src.start(ctx.currentTime + when)
  },

  tap() {
    this.tone(540, 0, 0.05, 'triangle', 0.06, 680)
  },

  pop() {
    this.tone(600, 0, 0.08, 'triangle', 0.11, 920)
  },

  pairHit(step = 0) {
    const notes = [523.25, 659.25, 783.99, 1046.5]
    const f = notes[Math.min(step, notes.length - 1)]
    this.tone(f, 0, 0.12, 'triangle', 0.13)
    this.tone(f * 1.25, 0.06, 0.14, 'sine', 0.1)
  },

  correct(combo = 0) {
    const base = 523.25
    this.tone(base, 0, 0.13, 'sine', 0.12)
    this.tone(base * 1.26, 0.08, 0.15, 'sine', 0.12)
    this.tone(base * 1.5, 0.17, 0.22, 'sine', 0.12)
    if (combo) this.tone(base * 2, 0.27, 0.22, 'triangle', 0.1)
  },

  wrong() {
    this.tone(310, 0, 0.14, 'sine', 0.09, 250)
    this.tone(240, 0.11, 0.18, 'sine', 0.08, 195)
  },

  coin() {
    this.tone(880, 0, 0.07, 'triangle', 0.1)
    this.tone(1174, 0.06, 0.13, 'triangle', 0.11)
  },

  pet() {
    this.tone(660, 0, 0.08, 'sine', 0.1, 990)
    this.tone(880, 0.07, 0.12, 'triangle', 0.09, 1320)
  },

  boing() {
    this.tone(240, 0, 0.18, 'sine', 0.13, 680)
    this.tone(420, 0.05, 0.14, 'triangle', 0.07, 860)
  },

  laser() {
    this.tone(920, 0, 0.08, 'sawtooth', 0.045, 320)
  },

  shatter() {
    this.noise(0, 0.14, 0.11, 3400)
    this.tone(1280, 0, 0.07, 'triangle', 0.08, 620)
  },

  boom() {
    this.noise(0, 0.3, 0.18, 700)
    this.tone(140, 0, 0.28, 'sine', 0.18, 42)
  },

  whoosh() {
    this.noise(0, 0.16, 0.09, 1800)
    this.tone(280, 0, 0.14, 'triangle', 0.08, 620)
  },

  bump() {
    this.tone(210, 0, 0.14, 'triangle', 0.13, 95)
    this.noise(0, 0.09, 0.08, 900)
  },

  powerup() {
    const notes = [523.25, 659.25, 783.99, 1046.5]
    notes.forEach((f, i) => this.tone(f, i * 0.055, 0.16, 'triangle', 0.1))
  },

  fanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5]
    notes.forEach((f, i) => this.tone(f, i * 0.1, 0.28, 'triangle', 0.11))
    this.tone(1318.5, 0.44, 0.36, 'sine', 0.09)
  },

  playArcade(event) {
    switch (event) {
      case 'score':
        this.pop()
        break
      case 'power':
        this.powerup()
        break
      case 'launch':
        this.whoosh()
        break
      case 'boing':
        this.boing()
        break
      case 'laser':
        this.laser()
        break
      case 'shatter':
        this.shatter()
        break
      case 'boom':
        this.boom()
        break
      case 'bump':
        this.bump()
        break
      case 'complete':
        this.fanfare()
        break
      default:
        break
    }
  },
}

export function canSpeak() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function speak(text, lang = 'en') {
  if (!canSpeak() || sound.muted || !text) return
  try {
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = lang === 'es' ? 'es-ES' : 'en-US'
    utter.rate = 0.94
    utter.pitch = 1.08
    window.speechSynthesis.speak(utter)
  } catch {
    /* ignore speech synthesis errors on restricted browsers */
  }
}

export function stopSpeaking() {
  if (!canSpeak()) return
  try {
    window.speechSynthesis.cancel()
  } catch {
    /* ignore */
  }
}
