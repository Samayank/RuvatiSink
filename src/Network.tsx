import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useInView, useReducedMotion } from 'framer-motion'
import { ArrowUpRight, MessageCircle, Phone } from 'lucide-react'
import gsap from 'gsap'
import cities from './cities.json'
import { whatsapp, phone } from './catalogue'

const Relief = lazy(() => import('./Relief'))
const sorted = [...cities].sort((a, b) => a.name.localeCompare(b.name))
const figures = [
  { value: 20, label: 'States covered', unit: '' },
  { value: 5000, label: 'Service points', unit: '' },
  { value: 10, label: 'Homes served', unit: ' lakh' },
]
function Figure({ value, label, unit }: (typeof figures)[number]) {
  const number = useRef<HTMLSpanElement>(null)
  const visible = useInView(number, { once: true })
  const reduce = useReducedMotion()
  useEffect(() => {
    if (!visible || reduce) return
    const node = number.current
    const counter = { n: 0 }
    const tween = gsap.to(counter, {
      n: value,
      duration: 1.45,
      ease: 'power3.out',
      onUpdate() {
        if (node) node.textContent = Math.round(counter.n).toLocaleString('en-IN')
      },
    })
    return () => {
      tween.kill()
      if (node) node.textContent = value.toLocaleString('en-IN')
    }
  }, [visible, reduce, value])
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <span ref={number}>{value.toLocaleString('en-IN')}</span>
        {unit}
        <sup>+</sup>
      </dd>
    </div>
  )
}
export function Network({ support }: { support: (name: string) => void }) {
  const [selected, select] = useState('')
  const section = useRef<HTMLElement>(null)
  const near = useInView(section, { once: true, margin: '450px 0px' })
  return (
    <section ref={section} id="network" className="network" aria-labelledby="network-title">
      <div className="network-copy">
        <span className="overline">Our service network</span>
        <h2 id="network-title">
          Care beyond
          <br />
          <em>installation.</em>
        </h2>
        <p>
          From a question about your sink to a replacement request, our service team can put you in touch
          with support in your area.
        </p>
        <dl className="figures">
          {figures.map((f) => (
            <Figure key={f.label} {...f} />
          ))}
        </dl>
        <button className="light cta" onClick={() => support(selected)}>
          Find support near you <ArrowUpRight />
        </button>
      </div>
      <div className="map-wrap">
        <div className="map-area">
          {near && (
            <Suspense fallback={<div className="map-loading">Loading service map…</div>}>
              <Relief selected={selected} select={select} />
            </Suspense>
          )}
        </div>
        <div className="key">
          <span>Serviced</span>
          <span>Coming soon</span>
          <span>Key city</span>
        </div>
        <label className="city-picker">
          Explore by city
          <select aria-label="Explore by city" value={selected} onChange={(e) => select(e.target.value)}>
            <option value="">Select a city</option>
            {sorted.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name} · {c.points} service points
              </option>
            ))}
          </select>
        </label>
      </div>
    </section>
  )
}
export function Support({ city }: { city: string }) {
  const [place, setPlace] = useState(city)
  const [request, setRequest] = useState('Product support')
  const [pin, setPin] = useState('')
  const entry = sorted.find((c) => c.name.toLowerCase() === place.trim().toLowerCase())
  const message = [
    'Hello Ruvati, please help me find my nearest service point.',
    request,
    place.trim(),
    pin.trim(),
  ]
    .filter(Boolean)
    .join('\n')
  return (
    <>
      <h2>Local support</h2>
      <p>
        Choose a listed city or enter your town. Our team can confirm local availability and direct you
        to the nearest service point.
      </p>
      <div className="service-form">
        <label>
          City or town
          <input
            type="text"
            value={place}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setPlace(e.target.value)}
            list="cities"
            placeholder="Enter your city"
            maxLength={80}
          />
          <datalist id="cities">
            {sorted.map((c) => (
              <option key={c.name} value={c.name} />
            ))}
          </datalist>
        </label>
        <small aria-live="polite">
          {entry
            ? entry.points + ' service points in ' + entry.name
            : 'Contact the team to check service in your area.'}
        </small>
        <label>
          PIN code (optional)
          <input
            value={pin}
            inputMode="numeric"
            maxLength={6}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            placeholder="6-digit PIN code"
          />
        </label>
        <label>
          How can we help?
          <select value={request} onChange={(e) => setRequest(e.target.value)}>
            {['Product support', 'Replacement request', 'Refund enquiry'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      </div>
      <a href={whatsapp(message)} target="_blank" rel="noreferrer" className="cta dark">
        Continue to WhatsApp <MessageCircle />
      </a>
      <small>Review your request in WhatsApp before sending.</small>
      <a className="link" href={'tel:+' + phone}>
        <Phone /> +91 98731 08210
      </a>
    </>
  )
}
