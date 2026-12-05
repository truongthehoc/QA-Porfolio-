import { useEffect, useRef, useState } from 'react'
import { motion, useInView } from 'framer-motion'
import { ChevronRight } from 'lucide-react'
import { UI_COPY, type Language } from '../data/portfolio'
import { usePortfolio } from '../context/PortfolioContext'
import { SmartImage } from './SmartImage'

interface AboutSectionProps {
  lang: Language
  isMotionPlaying: boolean
}

function AnimatedCounter({ target, suffix }: { target: number; suffix: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, margin: '-40px' })
  const [display, setDisplay] = useState(0)

  useEffect(() => {
    if (!inView) return
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced) {
      setDisplay(target)
      return
    }

    let rafId = 0
    const duration = 1200
    const start = performance.now()

    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplay(Math.round(eased * target))
      if (progress < 1) {
        rafId = requestAnimationFrame(step)
      }
    }

    rafId = requestAnimationFrame(step)
    return () => cancelAnimationFrame(rafId)
  }, [inView, target])

  return (
    <span ref={ref}>
      {display}
      {suffix}
    </span>
  )
}

export function AboutSection({ lang, isMotionPlaying }: AboutSectionProps) {
  const { state } = usePortfolio()
  const about = state.about
  const brand = state.brand
  const visibleStats = about.stats.filter((stat) => stat.enabled !== false)
  const statGridClass =
    visibleStats.length === 1
      ? 'grid-cols-1'
      : visibleStats.length === 2
        ? 'grid-cols-2'
        : 'grid-cols-3'

  return (
    <section
      id="ve-toi"
      className="relative overflow-hidden bg-[#F0F0F0] py-20 sm:py-28 lg:py-32"
    >
      <div className="mx-auto max-w-[1320px] px-6 sm:px-10 lg:px-14">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Left: Signature Circular-Masked Portrait with Subtle Monogram Watermark */}
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex justify-center lg:col-span-5"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-6 left-2 select-none text-[110px] leading-none font-bold tracking-[0.14em] text-black/[0.035] sm:text-[140px]"
            >
              {brand.monogram}
            </span>

            <div className="relative h-[300px] w-[300px] overflow-hidden rounded-full bg-white p-2 shadow-[16px_22px_48px_rgba(0,0,0,0.09)] sm:h-[380px] sm:w-[380px] lg:h-[420px] lg:w-[420px]">
              <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-[#E5E5E5]">
                {about.portraitSrc ? (
                  <SmartImage
                    src={about.portraitSrc}
                    loading="eager"
                    alt={brand.name}
                    className={`h-full w-full object-cover ${
                      isMotionPlaying ? 'animate-slow-breathe' : ''
                    }`}
                  />
                ) : (
                  <span className="text-[64px] font-bold tracking-[0.12em] text-[#B56B27]/50 uppercase select-none">
                    {brand.monogram || brand.name.slice(0, 2)}
                  </span>
                )}
              </div>
            </div>
          </motion.div>

          {/* Right: Editorial Bio + Gold Accent + Animated Stats */}
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-7"
          >
            <span className="inline-block text-[12px] font-semibold tracking-[0.22em] text-[#C48F56] uppercase">
              {about.eyebrow[lang]}
            </span>

            <h2 className="mt-3 text-[30px] leading-[1.2] font-bold tracking-[-0.015em] text-[#111111] sm:text-[40px] lg:text-[44px]">
              {about.headingLead[lang]}{' '}
              <span className="text-[#C48F56]">{about.headingAccent[lang]}</span>
            </h2>

            <div className="mt-5 h-[2px] w-12 bg-[#C48F56]" />

            <div className="mt-6 max-w-2xl space-y-4 text-[15px] leading-[1.85] font-light text-[#666666]">
              {about.paragraphs[lang].map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>

            {/* Animated Counter Stats */}
            {visibleStats.length > 0 && (
              <div
                className={`mt-9 grid ${statGridClass} gap-6 border-t border-[#DFDFDF] pt-8`}
              >
                {visibleStats.map((stat, idx) => (
                  <div key={`${stat.label.en}-${idx}`}>
                    <div className="text-[32px] leading-none font-extralight tracking-tight text-[#C48F56] sm:text-[42px]">
                      <AnimatedCounter target={stat.value} suffix={stat.suffix} />
                    </div>
                    <p className="mt-2.5 text-[12px] leading-snug font-normal text-[#444444] sm:text-[13px]">
                      {stat.label[lang]}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Clean Uppercase CTA */}
            <div className="mt-9 flex flex-wrap items-center gap-7">
              <a
                href={`mailto:${brand.email}`}
                className="group inline-flex items-center gap-2 text-[12px] font-semibold tracking-[0.18em] text-[#C48F56] uppercase transition-colors hover:text-[#111111]"
              >
                <span>{UI_COPY.about.cta[lang]}</span>
                <ChevronRight
                  className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
                  strokeWidth={2.2}
                />
              </a>
              <span className="text-[12.5px] font-light text-[#777777]">
                {brand.location[lang]}
              </span>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
