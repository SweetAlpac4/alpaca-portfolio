import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { Experience, Project, Skill } from '../data/types'
import { useLang } from '../i18n'
import { BiomeBackground } from '../components/BiomeBackground'
import { HiddenItem } from '../components/HiddenItem'
import { ProjectCard } from '../components/ProjectCard'

type Props = {
  education: Experience[]
  skills: Skill[]
  projects: Project[]
}

const techKey = (name: string) => name.trim().toLowerCase()

function CardStars() {
  return (
    <div className="skill-projects__stars" aria-hidden="true">
      <span /><span /><span /><span />
    </div>
  )
}

const cardHover = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)'

function positionHand(hand: HTMLDivElement, highlighted: string) {
  const { clientWidth, clientHeight } = document.documentElement
  const handRect = hand.getBoundingClientRect()
  const cards = Array.from(hand.querySelectorAll<HTMLElement>('.skill-projects__card'), card => ({
    card,
    left: handRect.left + card.offsetLeft - hand.scrollLeft,
    top: handRect.top + card.offsetTop - hand.scrollTop,
    width: card.offsetWidth,
    height: card.offsetHeight,
  }))
  const activeIndex = cards.findIndex(({ card }) => card.dataset.projectId === highlighted)
  if (activeIndex === -1) return

  const { width } = cards[activeIndex]
  const handWidth = hand.clientWidth
  const mostCardsOnOneSide = Math.max(activeIndex, cards.length - activeIndex - 1, 1)
  const focusGap = 20
  const sideGap = Math.min(12, handWidth * .04 / mostCardsOnOneSide)
  const focusScale = cards.length === 1 ? 1.06 : Math.min(1.06, handWidth * .57 / width)
  const sideWidth = (handWidth - width * focusScale) / 2 - focusGap - 8
  const sideScale = Math.min(
    .56,
    (sideWidth - sideGap * (mostCardsOnOneSide - 1)) / (width * mostCardsOnOneSide),
  )

  cards.forEach(({ card, left, top, width: cardWidth, height }, index) => {
    const active = index === activeIndex
    const before = index < activeIndex
    const distanceFromFocus = Math.abs(index - activeIndex) - 1
    const sideOffset = width * (focusScale + sideScale) / 2 + focusGap +
      distanceFromFocus * (width * sideScale + sideGap)
    const x = clientWidth / 2 + (active ? 0 : before ? -sideOffset : sideOffset)
    const y = clientHeight / 2 - 12
    card.style.setProperty('--highlight-x', `${Math.round(x - left - cardWidth / 2)}px`)
    card.style.setProperty('--highlight-y', `${Math.round(y - top - height / 2)}px`)
    card.style.setProperty('--highlight-scale', String(active ? focusScale : sideScale))
  })
}

function CaveProjectCard({ project, index, count, highlighted }: { project: Project; index: number; count: number; highlighted: boolean }) {
  const { pick } = useLang()
  const [revealed, setRevealed] = useState(false)

  return (
    <div
      className="skill-projects__card"
      role="group"
      aria-label={pick(project.title)}
      tabIndex={-1}
      data-project-id={project.id}
      data-revealed={revealed}
      data-highlighted={highlighted}
      style={{
        '--deal-delay': `${Math.min(index, 5) * 85}ms`,
        '--card-slot': (count - 1) / 2 - index,
      } as CSSProperties}
    >
      <div className="skill-projects__flip" onAnimationEnd={event => {
        if (event.target !== event.currentTarget || event.animationName !== 'skill-card-flip') return
        setRevealed(true)
      }}>
        <div className="skill-projects__back" aria-hidden="true">
          <CardStars />
          <span className="skill-projects__emblem" />
        </div>
        <div className="skill-projects__front">
          <ProjectCard project={project} variant="cave" />
          <CardStars />
        </div>
      </div>
    </div>
  )
}

function CaveProjectHand({ projects }: { projects: Project[] }) {
  const handRef = useRef<HTMLDivElement>(null)
  const [highlighted, setHighlighted] = useState<string | null>(null)
  const keyboardNavigation = useRef(false)
  const pending = useRef<{ id: string | null; timer: number } | null>(null)

  function cancelPending() {
    if (pending.current) window.clearTimeout(pending.current.timer)
    pending.current = null
  }

  useEffect(() => {
    handRef.current?.focus({ preventScroll: true })
    return cancelPending
  }, [])

  return (
    <div
      ref={handRef}
      className="skill-projects__hand"
      tabIndex={0}
      data-has-highlight={highlighted !== null}
      style={{ '--project-count': projects.length } as CSSProperties}
      onKeyDown={event => {
        if (projects.length === 0 || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return
        event.preventDefault()
        cancelPending()
        keyboardNavigation.current = true
        const hand = event.currentTarget
        const current = projects.findIndex(project => project.id === highlighted)
        const step = event.key === 'ArrowLeft' ? -1 : 1
        const next = current < 0
          ? step < 0 ? projects.length - 1 : 0
          : (current + step + projects.length) % projects.length
        const { id } = projects[next]
        const card = hand.querySelectorAll<HTMLElement>('.skill-projects__card')[next]
        card?.focus({ preventScroll: true })
        if (window.matchMedia(cardHover).matches) positionHand(hand, id)
        else card?.scrollIntoView({ block: 'nearest', inline: 'center' })
        setHighlighted(id)
      }}
      onPointerMove={event => {
        if (event.pointerType === 'touch' || !window.matchMedia(cardHover).matches) return
        const target = event.target instanceof Element
          ? event.target.closest<HTMLElement>('.skill-projects__card[data-revealed="true"]')
          : null
        const id = target?.dataset.projectId
        if (id && id === pending.current?.id) return
        cancelPending()
        if (!id || id === highlighted) return
        const hand = event.currentTarget
        pending.current = {
          id,
          timer: window.setTimeout(() => {
            keyboardNavigation.current = false
            positionHand(hand, id)
            setHighlighted(id)
            pending.current = null
          }, 180),
        }
      }}
      onPointerLeave={() => {
        cancelPending()
        if (highlighted === null || keyboardNavigation.current) return
        pending.current = {
          id: null,
          timer: window.setTimeout(() => {
            setHighlighted(null)
            pending.current = null
          }, 220),
        }
      }}
    >
      {projects.map((project, index) => (
        <CaveProjectCard key={project.id} project={project} index={index} count={projects.length} highlighted={project.id === highlighted} />
      ))}
    </div>
  )
}

export function Cave({ education, skills, projects }: Props) {
  const { t, pick } = useLang()
  const dialog = useRef<HTMLDialogElement>(null)
  const [selected, setSelected] = useState<Skill | null>(null)
  const projectsByTech = new Map<string, Project[]>()
  for (const project of projects) {
    for (const tech of new Set(project.tech.map(techKey))) {
      const matches = projectsByTech.get(tech)
      if (matches) matches.push(project)
      else projectsByTech.set(tech, [project])
    }
  }
  const matches = selected ? projectsByTech.get(techKey(selected.name)) ?? [] : []

  const groups = new Map<string, { label: string; items: Skill[] }>()
  for (const skill of skills) {
    const key = skill.category.en || skill.category.id || 'other'
    const label = pick(skill.category) || key
    const group = groups.get(key)
    if (group) group.items.push(skill)
    else groups.set(key, { label, items: [skill] })
  }

  return (
    <section id="cave" className="biome biome--cave">
      <BiomeBackground name="cave" />
      <div className="biome__scrim" />
      <HiddenItem section="cave" />

      <div className="biome__inner">
        <header className="section-head">
          <p className="eyebrow">02 — {t('nav_cave')}</p>
          <h2 className="section-title">{t('education')} &amp; {t('skills')}</h2>
          <p className="section-sub">{t('cave_sub')}</p>
        </header>

        <div className="cave-grid">
          <div>
            <p className="subhead">{t('education')}</p>
            {education.length === 0 ? (
              <p className="empty">{t('empty_experience')}</p>
            ) : (
              <div className="timeline">
                {education.map((item) => (
                  <article
                    key={item.id}
                    className="timeline__item"
                    style={{ ['--accent' as string]: '#c9a227' }}
                  >
                    <p className="timeline__period">{item.period}</p>
                    <h3 className="timeline__title">{pick(item.role)}</h3>
                    <p className="timeline__org">{item.company}</p>
                    <p className="timeline__desc">{pick(item.description)}</p>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div>
            <p className="subhead">{t('skills')}</p>
            {skills.length === 0 ? (
              <p className="empty">{t('empty_skills')}</p>
            ) : (
              Array.from(groups.values()).map((group) => (
                <div className="skill-group" key={group.label}>
                  <p className="skill-group__name">{group.label}</p>
                  <div className="skill-list">
                    {group.items.map(skill => {
                      const className = `skill skill--${skill.tier}`
                      const title = t(`tier_${skill.tier}`)
                      const label = <><span className="skill__gem" aria-hidden="true" />{skill.name}</>
                      return projectsByTech.has(techKey(skill.name)) ? (
                        <button key={skill.id} type="button" className={className} title={title} aria-haspopup="dialog" onClick={() => {
                          setSelected(skill)
                          dialog.current?.showModal()
                        }}>
                          {label}<span className="skill__projects-icon" aria-hidden="true">↗</span>
                        </button>
                      ) : (
                        <span key={skill.id} className={className} title={title}>{label}</span>
                      )
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
      <dialog
        ref={dialog}
        className={`skill-projects skill--${selected?.tier ?? 'coal'}`}
        aria-labelledby="skill-projects-title"
        onClose={() => setSelected(null)}
        onClick={event => {
          if (event.target instanceof Element &&
              !event.target.closest('.skill-projects__card') &&
              window.matchMedia('(pointer: coarse)').matches) {
            event.currentTarget.close()
          }
        }}
      >
        <h3 id="skill-projects-title" className="sr-only">{t('skill_projects')} {selected?.name}</h3>
        {selected && <CaveProjectHand key={selected.id} projects={matches} />}
      </dialog>
    </section>
  )
}
