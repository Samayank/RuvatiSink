import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { motion, MotionConfig, useReducedMotion } from 'framer-motion'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Box,
  PanelsTopLeft,
  MoveHorizontal,
  ChevronDown,
  Menu,
  MessageCircle,
  Phone,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react'
import {
  bowls,
  describe,
  finishNames,
  phone,
  photo,
  products,
  selection,
  sizesFor,
  whatsapp,
  type Selection,
} from './catalogue'

import { Network, Support } from './Network'
import { Voices } from './Voices'

gsap.registerPlugin(ScrollTrigger)
const LiveSink = lazy(() => import('./LiveSink').catch(() => ({ default: () => <></> })))
const Model = lazy(() => import('./Model'))
const [handmade, twin, vanity] = products
const slides = [
  {
    image: 'hero',
    label: 'Kitchen & Bath Collection',
    line: 'Form meets',
    italic: 'flow.',
    cta: 'Explore collections',
    item: selection(handmade),
    caption: 'Matte Black',
  },
  {
    image: 'duo',
    label: 'The double bowl',
    line: 'Room for',
    italic: 'more.',
    cta: 'Discover Handmade 304',
    item: selection(twin, 'brushed', '37×18'),
    caption: 'Double Bowl',
  },
  {
    image: 'bath',
    label: 'Bathroom vanities',
    line: 'A quieter',
    italic: 'ritual.',
    cta: 'Discover Golden Vanity',
    item: selection(vanity),
    caption: 'Golden Mica',
  },
] as const
const filters = ['All', 'Kitchen sinks', 'Vanities'] as const
type Filter = (typeof filters)[number]
type Panel = 'menu' | 'search' | 'enquiry' | 'detail' | 'support' | null
type Open = (item: Selection) => void
const storage = 'ruvati.selection.v1'
function restore(): Selection[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(storage) || '[]')
    if (!Array.isArray(ids)) return []
    const variants = products.flatMap((p) =>
      p.finishes.flatMap((f) => (p.sizes.length ? sizesFor(p, f) : ['']).map((s) => selection(p, f, s))),
    )
    return variants.filter((v) => ids.includes(v.id))
  } catch {
    return []
  }
}
function CabinetControl({ opened, change }: { opened: boolean; change: (v: boolean) => void }) {
  return (
    <button className="cabinet-control" aria-expanded={opened} onClick={() => change(!opened)}>
      <PanelsTopLeft size={18} />
      {opened ? 'Close cabinet' : 'Open cabinet'}
    </button>
  )
}
function VanityDetail() {
  const [opened, setOpened] = useState(false)
  const [live, setLive] = useState(false)
  return (
    <>
      <div className={live ? 'cabinet-detail interactive' : 'cabinet-detail'}>
        <img
          src={photo(opened ? 'cabinet-open' : 'cabinet-closed')}
          alt={
            opened
              ? 'Golden Vanity with two drawers and cabinet open'
              : 'Golden Vanity with a green marble pattern and gold trim'
          }
        />
        <Suspense fallback={null}>
          <LiveSink inset kind="bath" ready={setLive} active={opened} change={setOpened} />
        </Suspense>
      </div>
      <div className="cabinet-actions">
        <CabinetControl opened={opened} change={setOpened} />
        {live && <span>Drag to rotate</span>}
      </div>
    </>
  )
}
function Hero({ browse, open }: { browse: () => void; open: Open }) {
  const [index, setIndex] = useState(() =>
    location.hash === '#double-bowl' ? 1 : location.hash === '#golden-vanity' ? 2 : 0,
  )
  const slide = slides[index]
  const reduce = useReducedMotion()
  const [live, setLive] = useState(false)
  const bath = index === 2
  const [right, setRight] = useState(false)
  const [opened, setOpened] = useState(false)
  const root = useRef<HTMLElement>(null)
  const touch = useRef<[number, number] | null>(null)
  useEffect(() => {
    if (reduce) return
    const ctx = gsap.context(() => {
      gsap.from('.hero-copy > *', {
        y: 22,
        opacity: 0,
        duration: 0.84,
        stagger: 0.09,
        ease: 'power3.out',
        clearProps: 'all',
      })
      gsap.from('.active-photo', {
        scale: 1.055,
        duration: 2.4,
        ease: 'power2.out',
        clearProps: 'transform',
      })
    }, root)
    return () => ctx.revert()
  }, [index, reduce])
  useEffect(() => {
    if (reduce) return
    const ctx = gsap.context(() => {
      gsap.to('.stage', {
        yPercent: 12,
        scale: 1.06,
        ease: 'none',
        scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true },
      })
    }, root)
    return () => ctx.revert()
  }, [reduce])
  const showSlide = (next: number) => {
    if (next !== index) {
      setLive(false)
      setIndex(next)
    }
  }
  useEffect(() => {
    function jump() {
      if (!['#double-bowl', '#golden-vanity'].includes(location.hash)) return
      const next = location.hash === '#double-bowl' ? 1 : 2
      if (index !== next) {
        setLive(false)
        setIndex(next)
      }
      root.current?.scrollIntoView()
    }
    window.addEventListener('hashchange', jump)
    return () => window.removeEventListener('hashchange', jump)
  }, [index])
  const move = (n: number) => showSlide((index + n + slides.length) % slides.length)
  return (
    <section
      className="hero"
      id="home"
      ref={root}
      aria-label="Featured designs"
      aria-roledescription="carousel"
      onTouchStart={(e) => {
        if (e.target instanceof HTMLCanvasElement) {
          touch.current = null
          return
        }
        const t = e.touches[0]
        touch.current = e.touches.length === 1 ? [t.clientX, t.clientY] : null
      }}
      onTouchEnd={(e) => {
        if (!touch.current) return
        const [x, y] = touch.current,
          t = e.changedTouches[0],
          dx = t.clientX - x
        touch.current = null
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(t.clientY - y) * 2) move(dx < 0 ? 1 : -1)
      }}
    >
      <div className={live ? 'stage interactive' : 'stage'}>
        {slides.map((s, i) => (
          <img
            key={s.image}
            className={i === index ? 'active-photo' : ''}
            src={photo(
              i === 2
                ? opened
                  ? 'cabinet-open'
                  : 'cabinet-closed'
                : i === 1
                  ? right
                    ? 'flow-right'
                    : 'flow-left'
                  : 'flow-black',
            )}
            alt=""
            loading={i ? 'lazy' : 'eager'}
          />
        ))}
        <Suspense fallback={null}>
          <LiveSink
            key={slide.image}
            kind={slide.image}
            ready={setLive}
            active={bath ? opened : index === 1 && right}
            change={bath ? setOpened : setRight}
          />
        </Suspense>
      </div>
      <div className="hero-copy" key={index} aria-live="polite">
        <span className="overline">{slide.label}</span>
        <h1>
          {slide.line}
          <br />
          <em>{slide.italic}</em>
        </h1>
        <div className="hero-buttons">
          <button className="cta light" onClick={() => (index ? open(slide.item) : browse())}>
            {slide.cta}
            <ArrowRight />
          </button>
          {bath && <CabinetControl opened={opened} change={setOpened} />}
          {index === 1 && (
            <div className="bowl-switch" role="group" aria-label="Direct water to a bowl">
              {[false, true].map((side) => (
                <button key={String(side)} aria-pressed={side === right} onClick={() => setRight(side)}>
                  {side ? 'Right bowl' : 'Left bowl'}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="hero-nav">
        <div className="pagination">
          <span>0{index + 1}</span>
          <div>
            {slides.map((s, i) => (
              <button
                aria-current={index === i}
                aria-label={'Show ' + s.item.product.name}
                key={i}
                onClick={() => showSlide(i)}
              />
            ))}
          </div>
          <span>03</span>
        </div>
        {live ? (
          <span className="scroll-hint drag-hint">
            <MoveHorizontal size={18} />
            {index === 1 ? 'Drag the tap' : 'Drag to rotate'}
          </span>
        ) : (
          <button className="scroll-hint" onClick={browse}>
            <ArrowDown size={16} /> Scroll to discover
          </button>
        )}
        <div className="slider">
          <button className="caption" onClick={() => open(slide.item)}>
            {slide.item.product.name}
            <span>{slide.caption}</span>
          </button>
          <button className="circle" onClick={() => move(-1)} aria-label="Previous design">
            <ArrowLeft />
          </button>
          <button className="circle" onClick={() => move(1)} aria-label="Next design">
            <ArrowRight />
          </button>
        </div>
      </div>
    </section>
  )
}
function Swatches({ value, onChange }: { value: string; onChange: (key: string) => void }) {
  return (
    <div className="swatches">
      {handmade.finishes.map((f) => (
        <button
          key={f}
          aria-label={finishNames[f]}
          title={finishNames[f]}
          aria-pressed={f === value}
          onClick={() => onChange(f)}
        >
          <i className={f} />
        </button>
      ))}
    </div>
  )
}
function Studio({ open, initial }: { open: Open; initial: string }) {
  const [finish, change] = useState(initial || 'black')
  const [three, setThree] = useState(!!initial)
  return (
    <section className="studio" id="finishes">
      <div className="sample">
        {three ? (
          <Suspense fallback={<p>Loading 3D preview…</p>}>
            <Model finish={finish} />
          </Suspense>
        ) : (
          <motion.img
            key={finish}
            initial={{ opacity: 0.5 }}
            animate={{ opacity: 1 }}
            loading="lazy"
            src={photo(finish)}
            alt={'Handmade 202 in ' + finishNames[finish]}
          />
        )}
        <button className="view" onClick={() => setThree(!three)}>
          <Box size={18} />
          {three ? 'View photograph' : 'View in 3D'}
        </button>
      </div>
      <div className="editorial">
        <span className="overline">Handmade 202</span>
        <h2>
          Five finishes.
          <br />
          <em>One form.</em>
        </h2>
        <p>
          See how each surface catches the light. Compare the warmth of rose gold with the cool
          reflection of mirror steel.
        </p>
        <Swatches value={finish} onChange={change} />
        <strong aria-live="polite">{finishNames[finish]}</strong>
        <button className="link" onClick={() => open(selection(handmade, finish))}>
          Choose your size <ArrowUpRight />
        </button>
      </div>
    </section>
  )
}
function Sheet({ close, children, title }: { close: () => void; children: ReactNode; title: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialog.querySelector('input')?.focus()
    return () => {
      dialog.close()
      document.body.style.overflow = before
    }
  }, [])
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="sheet">
        <div className="sheet-top">
          <span className="eyebrow">{title}</span>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
function Finder({ open }: { open: Open }) {
  const [query, set] = useState('')
  const norm = (s: string) => s.toLowerCase().replace(/\s*[x×]\s*/g, '×')
  const results = products.filter((p) =>
    norm(
      [
        p.name,
        p.type,
        p.material,
        p.form,
        p === twin ? 'Handmade 304 double bowl single bowl' : '',
        p.description,
        ...p.finishes.map((f) => finishNames[f]),
        ...p.sizes,
      ].join(' '),
    ).includes(norm(query.trim())),
  )
  return (
    <>
      <label className="query">
        <Search />
        <input
          type="search"
          value={query}
          onChange={(e) => set(e.target.value)}
          placeholder="Search products, sizes or finishes"
          aria-label="Search products"
        />
      </label>
      {!results.length && <p>No matches. Try “304”, “gold” or “vanity”.</p>}
      {results.map((p) => {
        const q = norm(query.trim())
        const f =
          p.finishes.find((key) => finishNames[key].toLowerCase().includes(q)) ||
          p.finishes.find((key) => sizesFor(p, key).some((s) => s.includes(q))) ||
          p.finishes[0]
        const item = selection(
          p,
          f,
          sizesFor(p, f).find(
            (s) => q && (s.includes(q) || (q.includes('double') && s === bowls[1].sizes[0])),
          ),
        )
        return (
          <button className="row" key={p.id} onClick={() => open(item)}>
            <img src={photo(item.image)} alt="" />
            <span>
              {p.name}
              <small>{p.form}</small>
            </span>
            <ArrowUpRight />
          </button>
        )
      })}
    </>
  )
}
function Details({
  initial,
  add,
  saved,
  preview,
}: {
  initial: Selection
  add: Open
  saved: Selection[]
  preview: (f: string) => void
}) {
  const [item, set] = useState(initial)
  const { product: p, finish, size } = item
  return (
    <>
      {p === vanity ? (
        <VanityDetail />
      ) : (
        <div className="detail-img" style={{ backgroundImage: 'url(' + photo(item.image) + ')' }}>
          <motion.img
            key={item.image}
            initial={{ opacity: 0.6 }}
            animate={{ opacity: 1 }}
            src={photo(item.image)}
            alt={p.name + ' ' + describe(item)}
          />
        </div>
      )}
      {p === twin && (
        <div className="bowl-choice" role="group" aria-label="Bowl configuration">
          {bowls.map((option) => (
            <button
              key={option.image}
              aria-pressed={item.image === option.image}
              onClick={() => {
                if (item.image !== option.image) set(selection(p, finish, option.sizes[0]))
              }}
            >
              <img src={photo(option.image)} alt="" />
              {option.label}
            </button>
          ))}
        </div>
      )}
      <h2>{p.name}</h2>
      <small>
        {p.material} · {item.form}
      </small>
      {p.id === '202' && (
        <button className="link detail-preview" onClick={() => preview(finish)}>
          <Box size={18} />
          Preview {finishNames[finish]} in 3D
        </button>
      )}
      <p>{p.description}</p>
      <strong>Finish · {finishNames[finish]}</strong>
      {p.finishes.length > 1 && <Swatches value={finish} onChange={(f) => set(selection(p, f))} />}
      {size ? (
        <>
          <strong>Size in inches</strong>
          <div className="sizes">
            {(p === twin ? bowls.find((b) => b.image === item.image)!.sizes : sizesFor(p, finish)).map(
              (s) => (
                <button key={s} aria-pressed={s === size} onClick={() => set(selection(p, finish, s))}>
                  {s}
                </button>
              ),
            )}
          </div>
        </>
      ) : (
        <p>Enquire for cabinet dimensions and availability.</p>
      )}
      <button className="cta dark" onClick={() => add(item)}>
        {saved.some((v) => v.id === item.id) ? 'View in enquiry' : 'Add to enquiry'}
        <ShoppingBag />
      </button>
    </>
  )
}
function App() {
  const [panel, setPanel] = useState<Panel>(null)
  const [filter, setFilter] = useState<Filter>('All')
  const [chosen, choose] = useState(selection(handmade))
  const [saved, save] = useState(restore)
  const [drop, setDrop] = useState(false)
  const [studio, setStudio] = useState({ finish: '', version: 0 })
  const [supportCity, setSupportCity] = useState('')
  function preview(finish: string) {
    setStudio((v) => ({ finish, version: v.version + 1 }))
    go('finishes')
  }
  const [note, setNote] = useState('')
  const header = useRef<HTMLElement>(null)
  useEffect(() => {
    const scroll = () => header.current?.toggleAttribute('data-solid', window.scrollY > 36)
    const outside = (e: Event) => {
      if (!header.current?.contains(e.target as Node)) setDrop(false)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrop(false)
    }
    scroll()
    window.addEventListener('scroll', scroll, { passive: true })
    window.addEventListener('pointerdown', outside)
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('scroll', scroll)
      window.removeEventListener('pointerdown', outside)
      window.removeEventListener('keydown', escape)
    }
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(storage, JSON.stringify(saved.map((s) => s.id)))
    } catch {
      /* Session only when storage is disabled. */
    }
  }, [saved])
  function show(key: Panel) {
    setDrop(false)
    setPanel(key)
  }
  function open(item: Selection) {
    choose(item)
    show('detail')
  }
  function go(id: string) {
    show(null)
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView())
  }
  function browse(f: Filter = 'All') {
    setFilter(f)
    go('collections')
  }
  function add(item: Selection) {
    if (!saved.some((s) => s.id === item.id)) save([...saved, item])
    show('enquiry')
  }
  const message = [
    'Hello Ruvati, I’d like to enquire about pricing and availability.',
    ...saved.map((s) => s.product.name + ' — ' + describe(s)),
    note.trim(),
  ]
    .filter(Boolean)
    .join('\n')
  const menu = (
    <>
      <button onClick={() => browse('Kitchen sinks')}>Kitchen Sinks</button>
      <button onClick={() => browse('Vanities')}>Vanities</button>
      <button onClick={() => go('finishes')}>Finishes</button>
      <button onClick={() => go('story')}>Our Story</button>
      <button onClick={() => go('voices')}>Customer Stories</button>
      <button onClick={() => go('network')}>Delivery Network</button>
    </>
  )
  const titles = {
    menu: 'Menu',
    search: 'Search',
    detail: chosen.product.type,
    enquiry: 'Enquiries',
    support: 'Delivery coverage',
  }
  return (
    <MotionConfig reducedMotion="user">
      <a className="skip" href="#collections">
        Skip to collections
      </a>
      <header className={drop ? 'expanded' : ''} ref={header}>
        <a className="logo" href="#home" onClick={() => setDrop(false)}>
          RUVATI
        </a>
        <nav aria-label="Main">
          <button onClick={() => setDrop(!drop)} aria-expanded={drop}>
            Kitchen Sinks <ChevronDown size={14} />
          </button>
          <button onClick={() => browse('Vanities')}>Vanities</button>
          <button onClick={() => go('finishes')}>Finishes</button>
          <button onClick={() => go('story')}>Our Story</button>
          <button onClick={() => go('network')}>Delivery</button>
        </nav>
        <div className="actions">
          <button className="icon" aria-label="Search" onClick={() => show('search')}>
            <Search />
          </button>
          <button
            className="icon"
            aria-label={'Enquiry bag, ' + saved.length + ' items'}
            onClick={() => show('enquiry')}
          >
            <ShoppingBag />
            {!!saved.length && <b>{saved.length}</b>}
          </button>
          <button className="enquire" onClick={() => show('enquiry')}>
            Enquire Now <ArrowUpRight size={17} />
          </button>
          <button className="icon mobile" aria-label="Menu" onClick={() => show('menu')}>
            <Menu />
          </button>
        </div>
        {drop && (
          <div className="dropdown">
            {products
              .filter((p) => p !== vanity)
              .map((p) => (
                <button key={p.id} onClick={() => open(selection(p))}>
                  {p.name}
                  <ArrowUpRight size={16} />
                </button>
              ))}
            <button onClick={() => browse('Kitchen sinks')}>
              All kitchen sinks <ArrowRight size={16} />
            </button>
          </div>
        )}
      </header>
      <main>
        <Hero browse={() => browse()} open={open} />
        <section id="collections" className="collection">
          <span className="overline">The Ruvati range</span>
          <div className="section-title">
            <h2>
              Our <em>collections</em>
            </h2>
            <div className="filters">
              {filters.map((f) => (
                <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                  {f}
                </button>
              ))}
            </div>
          </div>
          <div className="grid">
            {products
              .filter((p) => filter === 'All' || p.type === filter)
              .map((p) => (
                <motion.button
                  key={p.id}
                  initial={{ opacity: 0, y: 22 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.55 }}
                  className="card"
                  onClick={() =>
                    open(p === twin ? selection(twin, 'brushed', bowls[1].sizes[0]) : selection(p))
                  }
                >
                  <div>
                    <img
                      loading="lazy"
                      src={photo(p === twin ? 'double' : p.finishes[0])}
                      alt={p === twin ? 'Handmade 304 double bowl sink' : ''}
                    />
                    <span className="circle">
                      <Plus size={18} />
                    </span>
                  </div>
                  <h3>{p.name}</h3>
                  <small>
                    {p.form} · {p.id === '202' ? '5 finishes' : finishNames[p.finishes[0]]}
                  </small>
                </motion.button>
              ))}
          </div>
        </section>
        <Studio key={studio.version} initial={studio.finish} open={open} />
        <section id="story" className="story">
          <div className="editorial">
            <span className="overline">Our story</span>
            <h2>
              Made for
              <br />
              <em>daily rituals.</em>
            </h2>
            <p>
              Ruvati is a brand of Goyal Ispaat Udyog Pvt. Ltd. We design for the moments you repeat
              every day, from rinsing fruit at the kitchen sink to reaching for a fresh towel before bed.
            </p>
            <p>
              Made in India, our collection pairs stainless steel kitchen sinks with a vanity in deep
              green and gold. Each piece is chosen for the way it fits into a lived-in home.
            </p>
            <button className="link" onClick={() => show('enquiry')}>
              Talk to us <ArrowUpRight />
            </button>
          </div>
          <img
            src={photo('bath')}
            alt="Golden Vanity in green and gold against warm stone"
            loading="lazy"
          />
        </section>
        <Voices />
        <Network
          support={(city) => {
            setSupportCity(city)
            show('support')
          }}
        />
      </main>
      <footer>
        <a className="logo" href="#home">
          RUVATI
        </a>
        <div>{menu}</div>
        <a href={'tel:+' + phone}>+91 98731 08210</a>
        <button className="circle" aria-label="Back to top" onClick={() => go('home')}>
          <ArrowUp />
        </button>
        <small>© {new Date().getFullYear()} Ruvati · Made in India</small>
      </footer>
      {panel && (
        <Sheet key={panel} title={titles[panel]} close={() => show(null)}>
          {panel === 'menu' && (
            <div className="menu">
              {menu}
              <button onClick={() => show('enquiry')}>Enquire Now ↗</button>
            </div>
          )}
          {panel === 'support' && <Support city={supportCity} />}
          {panel === 'search' && <Finder open={open} />}
          {panel === 'detail' && <Details initial={chosen} saved={saved} add={add} preview={preview} />}
          {panel === 'enquiry' && (
            <>
              <h2>Your enquiry</h2>
              <p>
                {saved.length
                  ? 'Review your selection and ask us for a quote.'
                  : 'Ask us about sizes, finishes and pricing, or add a product from the collection.'}
              </p>
              {saved.map((s) => (
                <div key={s.id} className="row">
                  <img src={photo(s.image)} alt="" />
                  <span>
                    {s.product.name}
                    <small>{describe(s)}</small>
                  </span>
                  <button
                    aria-label={'Remove ' + s.product.name}
                    className="icon"
                    onClick={() => save(saved.filter((v) => v.id !== s.id))}
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              ))}
              <button className="link" onClick={() => browse()}>
                {saved.length ? 'Add another product' : 'Browse collections'}
                <Plus />
              </button>
              <label className="note">
                Message (optional)
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={500}
                  placeholder="Tell us about your space…"
                />
              </label>
              <a className="cta dark" target="_blank" rel="noreferrer" href={whatsapp(message)}>
                Continue to WhatsApp <MessageCircle />
              </a>
              <small>You can review the message before sending.</small>
              <a className="link" href={'tel:+' + phone}>
                <Phone /> +91 98731 08210
              </a>
            </>
          )}
        </Sheet>
      )}
    </MotionConfig>
  )
}
export default App
