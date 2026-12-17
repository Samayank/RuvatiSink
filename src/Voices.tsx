import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight } from 'lucide-react'

// Excerpt from a review of the parent company’s sink. Keep its original wording.
const reviews = [
  {
    quote:
      '…the quality is outstanding. Stainless steel finish is scratch-resistant and the drain system works perfectly.',
    author: 'Rajesh Sharma',
    city: 'Mumbai, Maharashtra',
    product: 'RUVATI · Double bowl collection',
  },
]

export function Voices() {
  const [index, setIndex] = useState(0)
  const reduce = useReducedMotion()
  const review = reviews[index]
  const move = (step: number) => setIndex((i) => (i + step + reviews.length) % reviews.length)
  return (
    <section id="voices" className="voices" aria-labelledby="voices-title">
      <div className="voices-title">
        <span className="overline">Customer stories</span>
        <h2 id="voices-title">
          In their <em>words.</em>
        </h2>
        {reviews.length > 1 && (
          <div className="voice-controls">
            <button className="circle" aria-label="Previous review" onClick={() => move(-1)}>
              <ArrowLeft />
            </button>
            <span>
              {index + 1} / {reviews.length}
            </span>
            <button className="circle" aria-label="Next review" onClick={() => move(1)}>
              <ArrowRight />
            </button>
          </div>
        )}
      </div>
      <div className="voice-body" aria-live="polite">
        <span className="quote-mark" aria-hidden="true">
          “
        </span>
        <AnimatePresence mode="wait">
          <motion.figure
            key={index}
            initial={reduce ? false : { opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            viewport={{ once: true }}
            transition={{ duration: reduce ? 0 : 0.6 }}
          >
            <blockquote>{review.quote}</blockquote>
            <figcaption>
              <strong>{review.author}</strong>
              <small>
                {review.city} <span>·</span> {review.product}
              </small>
              <small>Excerpt from a review of our parent company’s double bowl sink.</small>
            </figcaption>
          </motion.figure>
        </AnimatePresence>
      </div>
    </section>
  )
}
