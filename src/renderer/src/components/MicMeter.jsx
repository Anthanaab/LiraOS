import { useEffect, useRef } from 'react'
import { useT } from '../lib/i18n.js'

// Barre de niveau du micro pendant une prise. `level` lit le niveau courant, de 0 à 1.
export default function MicMeter({ level }) {
  const t = useT()
  const bar = useRef(null)
  const read = useRef(level)
  read.current = level
  useEffect(() => {
    let frame,
      shown = 0
    function draw() {
      // Échelle en décibels : une voix normale occupe la moitié haute de la barre.
      const db = 20 * Math.log10(Math.max(read.current() || 0, 0.001))
      shown = Math.max((db + 60) / 60, shown - 0.02)
      if (bar.current) bar.current.style.transform = `scaleX(${shown})`
      frame = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [])
  return (
    <div className="mic-meter" role="img" aria-label={t('Niveau du micro')}>
      <span ref={bar} />
    </div>
  )
}
