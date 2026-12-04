import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Menu, X } from 'lucide-react'
import { UI_COPY, type Language } from '../data/portfolio'
import { usePortfolio } from '../context/PortfolioContext'

interface NavbarProps {
  lang: Language
  onToggleLanguage: () => void
}

const NAV_IDS = ['trang-chu', 've-toi', 'tac-pham', 'lien-he'] as const

export function Navbar({ lang, onToggleLanguage }: NavbarProps) {
  const { state } = usePortfolio()
  const brand = state.brand
  const [scrolled, setScrolled] = useState(false)
  const [activeId, setActiveId] = useState<string>('trang-chu')
  const [mobileOpen, setMobileOpen] = useState(false)

  const navLinks = [
    { id: 'trang-chu', href: '/', label: UI_COPY.nav.home[lang] },
    { id: 've-toi', href: '#ve-toi', label: UI_COPY.nav.about[lang] },
    { id: 'tac-pham', href: '#tac-pham', label: UI_COPY.nav.works[lang] },
    { id: 'lien-he', href: '#lien-he', label: UI_COPY.nav.contact[lang] },
  ]

  const handleGoHome = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    setMobileOpen(false)
    if (window.location.hash) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`
      )
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 40)

      const scrollPos = window.scrollY + window.innerHeight * 0.35
      for (let i = NAV_IDS.length - 1; i >= 0; i--) {
        const section = document.getElementById(NAV_IDS[i])
        if (section && section.offsetTop <= scrollPos) {
          setActiveId(NAV_IDS[i])
          break
        }
      }
    }

    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-all duration-400 ${
        scrolled
          ? 'h-[76px] bg-white/97 text-[#111111] shadow-[0_2px_20px_rgba(0,0,0,0.06)] backdrop-blur-md'
          : 'h-[88px] bg-transparent text-white'
      }`}
    >
      <div className="mx-auto flex h-full max-w-[1400px] items-center justify-between px-6 sm:px-10 lg:px-14">
        {/* Bold Geometric Brand Wordmark */}
        <a
          href="/"
          onClick={handleGoHome}
          title={brand.name}
          aria-label={brand.name}
          className="group flex min-w-0 items-center gap-2.5 tracking-[0.16em]"
        >
          <span
            className={`max-w-[190px] truncate text-[19px] font-bold uppercase transition-colors duration-300 sm:max-w-[340px] sm:text-[21px] lg:max-w-none ${
              scrolled ? 'text-[#B56B27]' : 'text-[#E8A864]'
            }`}
          >
            {brand.name}
          </span>
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C48F56]" />
        </a>

        {/* Desktop Uppercase Navigation + VIE/ENG Toggle Switch */}
        <div className="flex items-center gap-6 lg:gap-10">
          <nav
            aria-label={UI_COPY.nav.ariaNav[lang]}
            className="hidden items-center gap-8 md:flex lg:gap-9"
          >
            {navLinks.map((link) => {
              const isActive = activeId === link.id
              return (
                <a
                  key={link.id}
                  href={link.href}
                  onClick={link.id === 'trang-chu' ? handleGoHome : undefined}
                  className={`relative py-2 text-[12px] font-medium tracking-[0.14em] transition-colors duration-300 ${
                    scrolled
                      ? isActive
                        ? 'text-[#111111]'
                        : 'text-[#555555] hover:text-[#111111]'
                      : isActive
                        ? 'text-white'
                        : 'text-white/80 hover:text-white'
                  }`}
                >
                  {link.label}
                  <span
                    className={`absolute inset-x-0 bottom-0 h-[2px] bg-[#C48F56] transition-transform duration-300 origin-left ${
                      isActive ? 'scale-x-100' : 'scale-x-0'
                    }`}
                  />
                </a>
              )
            })}
          </nav>

          {/* Bilingual VIE / ENG Toggle Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={lang === 'en'}
            aria-label={UI_COPY.nav.langToggle[lang]}
            onClick={onToggleLanguage}
            className={`relative inline-grid h-8 w-[84px] grid-cols-2 items-center rounded-full border p-[3px] transition-colors duration-300 cursor-pointer select-none ${
              scrolled
                ? 'border-[#E2E2E2] bg-[#F3F3F3]'
                : 'border-white/30 bg-black/25 backdrop-blur-xs'
            }`}
          >
            {/* Sliding Gold Switch Thumb */}
            <motion.span
              aria-hidden="true"
              animate={{ x: lang === 'vi' ? 0 : 38 }}
              transition={{ type: 'spring', stiffness: 460, damping: 34 }}
              className="pointer-events-none absolute left-[3px] top-[3px] h-[24px] w-[38px] rounded-full bg-[#C48F56] shadow-xs"
            />
            <span
              className={`relative z-10 text-center text-[10px] font-semibold tracking-[0.08em] transition-colors duration-200 ${
                lang === 'vi'
                  ? 'text-white'
                  : scrolled
                    ? 'text-[#666666]'
                    : 'text-white/75'
              }`}
            >
              VIE
            </span>
            <span
              className={`relative z-10 text-center text-[10px] font-semibold tracking-[0.08em] transition-colors duration-200 ${
                lang === 'en'
                  ? 'text-white'
                  : scrolled
                    ? 'text-[#666666]'
                    : 'text-white/75'
              }`}
            >
              ENG
            </span>
          </button>

          {/* Mobile Menu Trigger */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={
              mobileOpen
                ? UI_COPY.nav.closeMenu[lang]
                : UI_COPY.nav.openMenu[lang]
            }
            aria-expanded={mobileOpen}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-full border md:hidden cursor-pointer ${
              scrolled
                ? 'border-[#E5E5E5] bg-white text-[#111111]'
                : 'border-white/35 bg-black/20 text-white'
            }`}
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#E5E5E5] bg-white px-6 py-5 text-[#111111] shadow-lg md:hidden">
          <nav className="flex flex-col gap-3">
            {navLinks.map((link) => (
              <a
                key={link.id}
                href={link.href}
                onClick={(e) => {
                  if (link.id === 'trang-chu') {
                    handleGoHome(e)
                  } else {
                    setMobileOpen(false)
                  }
                }}
                className={`py-1.5 text-[13px] font-medium tracking-[0.14em] transition-colors ${
                  activeId === link.id
                    ? 'text-[#C48F56]'
                    : 'text-[#222222] hover:text-[#C48F56]'
                }`}
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>
      )}
    </header>
  )
}
