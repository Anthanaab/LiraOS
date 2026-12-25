// Effets des voix de vaisseau, appliqués à un son mono en Float32Array.
// Mêmes réglages que les filtres ffmpeg de scripts/make-voices.py (dépôt LiraDeck).
const db = (value) => 10 ** (value / 20)

function biquad(x, [b0, b1, b2, a0, a1, a2]) {
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0
  for (let i = 0; i < x.length; i++) {
    const v = x[i]
    const y = (b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0
    x2 = x1
    x1 = v
    y2 = y1
    y1 = y
    x[i] = y
  }
  return x
}

const pass = (high) => (hz) => (x, rate) => {
  const w = (2 * Math.PI * hz) / rate
  const cos = Math.cos(w)
  const alpha = Math.sin(w) / (2 * 0.707)
  const side = high ? 1 + cos : 1 - cos
  return biquad(x, [side / 2, high ? -side : side, side / 2, 1 + alpha, -2 * cos, 1 - alpha])
}
const highpass = pass(true)
const lowpass = pass(false)

const treble = (gain, hz) => (x, rate) => {
  const A = 10 ** (gain / 40)
  const w = (2 * Math.PI * hz) / rate
  const cos = Math.cos(w)
  const beta = 2 * Math.sqrt(A) * Math.sin(w) // Q = 0,5
  return biquad(x, [
    A * (A + 1 + (A - 1) * cos + beta),
    -2 * A * (A - 1 + (A + 1) * cos),
    A * (A + 1 + (A - 1) * cos - beta),
    A + 1 - (A - 1) * cos + beta,
    2 * (A - 1 - (A + 1) * cos),
    A + 1 - (A - 1) * cos - beta
  ])
}

const compressor = (threshold, ratio, attack, release, makeup) => (x, rate) => {
  const knee = 2.82843
  const limit = Math.log(db(threshold))
  const start = limit - Math.log(knee) / 2
  const stop = limit + Math.log(knee) / 2
  const stopGain = (stop - limit) / ratio + limit
  const up = Math.min(1, 4000 / (attack * rate))
  const down = Math.min(1, 4000 / (release * rate))
  let power = 0
  for (let i = 0; i < x.length; i++) {
    const now = x[i] * x[i]
    power += (now - power) * (now > power ? up : down)
    let gain = 1
    const level = power > 0 ? Math.log(power) / 2 : -Infinity
    if (level > start) {
      let out = (level - limit) / ratio + limit
      if (level < stop) {
        // Raccord progressif (Hermite) autour du seuil.
        const width = stop - start
        const t = (level - start) / width
        const m1 = width / ratio
        out =
          (2 * t ** 3 - 3 * t ** 2 + 1) * start +
          (t ** 3 - 2 * t ** 2 + t) * width +
          (3 * t ** 2 - 2 * t ** 3) * stopGain +
          (t ** 3 - t ** 2) * m1
      }
      gain = Math.exp(out - level)
    }
    x[i] *= gain * makeup
  }
  return x
}

const echo = (gain, taps) => (x, rate) => {
  const lines = taps.map(([ms, decay]) => [Math.round((ms * rate) / 1000), decay])
  // À rebours : les échantillons passés sont encore ceux d’origine.
  for (let i = x.length - 1; i >= 0; i--) {
    let sum = x[i]
    for (const [delay, decay] of lines) if (i >= delay) sum += x[i - delay] * decay
    x[i] = Math.max(-1, Math.min(1, sum * gain))
  }
  return x
}

const softclip = (x) => {
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i])
  return x
}

// `pitch` abaisse la voix en la lisant moins vite : Kokoro la génère plus rapide d’autant.
const effects = {
  ordinateur: {
    pitch: 1,
    tail: 0.12,
    chain: [highpass(110), treble(3, 3000), compressor(-22, 3, 5, 80, 2), echo(0.9, [[22, 0.28], [41, 0.16]])]
  },
  intercom: {
    pitch: 0.944,
    tail: 0.04,
    chain: [highpass(330), highpass(330), lowpass(3700), lowpass(3700), compressor(-28, 8, 2, 60, 5), softclip]
  },
  synthetique: {
    pitch: 0.97,
    tail: 0.06,
    chain: [highpass(120), echo(0.75, [[5.8, 0.72], [11.6, 0.35], [17.4, 0.18]]), treble(2, 3000)]
  },
  doux: { pitch: 1, tail: 0.2, chain: [treble(2, 4000), echo(0.9, [[60, 0.25], [95, 0.15]])] }
}
export const shipSpeed = (voice) => 1 / effects[voice].pitch

function peak(x) {
  let max = 0
  for (const v of x) max = Math.max(max, Math.abs(v))
  return max
}

// Coupe les silences du début et de la fin, puis met toutes les phrases au même niveau.
function level(x, rate) {
  const floor = 0.01 * peak(x)
  let from = 0,
    to = x.length - 1
  while (from < to && Math.abs(x[from]) <= floor) from++
  while (to > from && Math.abs(x[to]) <= floor) to--
  const part = x.slice(Math.max(0, from - Math.round(0.02 * rate)), to + Math.round(0.05 * rate))
  let sum = 0,
    count = 0
  for (const v of part)
    if (Math.abs(v) > 2 * floor) {
      sum += v * v
      count++
    }
  if (!count) return part
  const gain = 0.12 / Math.sqrt(sum / count)
  return part.map((v) => v * gain)
}

function slower(x, pitch) {
  if (pitch === 1) return x
  const out = new Float32Array(Math.floor((x.length - 1) / pitch))
  const at = (i) => x[Math.max(0, Math.min(x.length - 1, i))]
  for (let n = 0; n < out.length; n++) {
    const i = Math.floor(n * pitch)
    const t = n * pitch - i
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    out[n] = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
  }
  return out
}

// Limiteur : le gain descend 5 ms avant une crête et remonte en 50 ms.
function limiter(x, rate, ceiling = 0.84) {
  const ahead = Math.round(0.005 * rate)
  const release = 1 - Math.exp(-1 / (0.05 * rate))
  const target = new Float32Array(x.length)
  let hold = 1
  for (let i = x.length - 1; i >= 0; i--) {
    const wanted = Math.min(1, ceiling / Math.max(ceiling, Math.abs(x[i])))
    hold = Math.min(wanted, hold + (1 - hold) / ahead)
    target[i] = hold
  }
  let gain = 1
  for (let i = 0; i < x.length; i++) {
    gain = Math.min(target[i], gain + (1 - gain) * release)
    x[i] *= gain
  }
  return x
}

export function shipEffect(samples, rate, voice) {
  const { pitch, tail, chain } = effects[voice]
  const clean = level(slower(samples, pitch), rate)
  let x = new Float32Array(clean.length + Math.round(tail * rate))
  x.set(clean)
  for (const step of chain) x = step(x, rate)
  for (let i = 0; i < x.length; i++) x[i] *= db(5)
  return limiter(x, rate)
}

export function wav(samples, rate) {
  const out = Buffer.alloc(44 + samples.length * 2)
  out.write('RIFF', 0)
  out.writeUInt32LE(36 + samples.length * 2, 4)
  out.write('WAVEfmt ', 8)
  out.writeUInt32LE(16, 16)
  out.writeUInt16LE(1, 20)
  out.writeUInt16LE(1, 22)
  out.writeUInt32LE(rate, 24)
  out.writeUInt32LE(rate * 2, 28)
  out.writeUInt16LE(2, 32)
  out.writeUInt16LE(16, 34)
  out.write('data', 36)
  out.writeUInt32LE(samples.length * 2, 40)
  for (let i = 0; i < samples.length; i++)
    out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), 44 + i * 2)
  return out
}
