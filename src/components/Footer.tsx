import { ArrowUp } from 'lucide-react'
import {
  UI_COPY,
  type Language,
  type PhotoItem,
} from '../data/portfolio'
import { usePortfolio } from '../context/PortfolioContext'
import { SmartImage } from './SmartImage'
import { BrandMark } from './BrandMark'

interface FooterProps {
  lang: Language
  latestPhotos: PhotoItem[]
  onSelectPhoto: (photo: PhotoItem) => void
}

export function Footer({
  lang,
  latestPhotos,
  onSelectPhoto,
}: FooterProps) {
  const { state } = usePortfolio()
  const brand = state.brand

  const handleGoHome = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    if (window.location.hash) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`
      )
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <footer id="lien-he" className="bg-[#F0F0F0] text-[#111111]">
      {/* Novo Social Bar */}
      <div className="border-b border-[#E2E2E2] py-5">
        <div className="mx-auto flex max-w-[1320px] items-center justify-center gap-5 px-6 text-[12px] font-medium tracking-[0.12em] text-[#444444]">
          <a
            href={brand.instagram}
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-[#C48F56]"
          >
            instagram
          </a>
          <span className="h-1 w-1 rounded-full bg-[#C48F56]" />
          <a
            href={brand.facebook}
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-[#C48F56]"
          >
            facebook
          </a>
          <span className="h-1 w-1 rounded-full bg-[#C48F56]" />
          <a
            href={`mailto:${brand.email}`}
            className="transition-colors hover:text-[#C48F56]"
          >
            email
          </a>
        </div>
      </div>

      {/* Novo 3-Column Footer Body */}
      <div className="relative mx-auto max-w-[1320px] px-6 py-14 sm:px-10 lg:px-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Col 1: Brand & Short Quote */}
          <div className="md:col-span-4">
            <a
              href="/"
              onClick={handleGoHome}
              title={brand.name}
              aria-label={brand.name}
              className="inline-flex items-center gap-1.5 transition-opacity hover:opacity-85"
            >
              <BrandMark brand={brand} size="footer" />
            </a>
            <p className="mt-4 max-w-xs text-[13.5px] leading-[1.8] font-light text-[#666666]">
              {brand.tagline[lang]}
            </p>
            <div className="mt-5 text-[12px] font-light text-[#8E8E8E]">
              <span>
                © {brand.copyrightYear} {brand.name}.{' '}
                {UI_COPY.footer.copyright[lang]}
              </span>
            </div>
          </div>

          {/* Col 2: Latest Photos */}
          <div className="md:col-span-4">
            <h3 className="text-[16px] font-bold text-[#111111]">
              {UI_COPY.footer.latestPhotos[lang]}
            </h3>
            <div className="mt-2.5 h-[2px] w-7 bg-[#C48F56]" />
            <div className="mt-5 grid max-w-[260px] grid-cols-4 gap-2">
              {latestPhotos.slice(0, 4).map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => onSelectPhoto(photo)}
                  aria-label={photo.title[lang]}
                  className="group aspect-square overflow-hidden bg-[#DCDCDC] cursor-pointer"
                >
                  <SmartImage
                    src={photo.thumbSrc ?? photo.src}
                    blurDataUrl={photo.blurDataUrl}
                    alt={photo.title[lang]}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Col 3: Contacts */}
          <div className="md:col-span-4">
            <h3 className="text-[16px] font-bold text-[#111111]">
              {UI_COPY.footer.contacts[lang]}
            </h3>
            <div className="mt-2.5 h-[2px] w-7 bg-[#C48F56]" />
            <div className="mt-5 space-y-2.5 text-[13.5px] font-light text-[#555555]">
              <p>
                <span className="font-medium text-[#111111]">
                  {UI_COPY.footer.phoneLabel[lang]}{' '}
                </span>
                <a
                  href={`tel:${brand.phone.replace(/\s+/g, '')}`}
                  className="transition-colors hover:text-[#C48F56]"
                >
                  {brand.phone}
                </a>
              </p>
              <p>
                <span className="font-medium text-[#111111]">
                  {UI_COPY.footer.emailLabel[lang]}{' '}
                </span>
                <a
                  href={`mailto:${brand.email}`}
                  className="transition-colors hover:text-[#C48F56]"
                >
                  {brand.email}
                </a>
              </p>
              <p>
                <span className="font-medium text-[#111111]">
                  {UI_COPY.footer.locationLabel[lang]}{' '}
                </span>
                {brand.location[lang]}
              </p>
            </div>
          </div>
        </div>

        {/* Bottom-Right Square Scroll-To-Top Button */}
        <a
          href="/"
          onClick={handleGoHome}
          aria-label={UI_COPY.footer.backToTop[lang]}
          className="mt-8 inline-flex h-10 w-10 items-center justify-center border border-[#D4D4D4] bg-white text-[#111111] transition-colors hover:border-[#C48F56] hover:bg-[#C48F56] hover:text-white md:absolute md:bottom-12 md:right-14 md:mt-0"
        >
          <ArrowUp className="h-4 w-4" strokeWidth={1.8} />
        </a>
      </div>
    </footer>
  )
}
