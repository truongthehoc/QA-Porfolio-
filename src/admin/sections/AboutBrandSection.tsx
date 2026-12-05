import { useEffect, useMemo, useRef, useState } from 'react'
import { Eye, EyeOff, Save, Upload } from 'lucide-react'
import { usePortfolio } from '../../context/PortfolioContext'
import { formatBytes, optimizeAndStoreImage } from '../../services/imageOptimizer'
import { isIdbUrl } from '../../services/mediaStorage'
import { SmartImage } from '../../components/SmartImage'

interface AboutBrandSectionProps {
  onNotify: (msg: string) => void
}

export function AboutBrandSection({ onNotify }: AboutBrandSectionProps) {
  const { state, updateAbout, updateBrand } = usePortfolio()
  const [brandDraft, setBrandDraft] = useState(state.brand)
  const [aboutDraft, setAboutDraft] = useState(state.about)
  const portraitInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setBrandDraft(state.brand)
    setAboutDraft(state.about)
  }, [state.brand, state.about])

  const isDirty = useMemo(
    () =>
      JSON.stringify(brandDraft) !== JSON.stringify(state.brand) ||
      JSON.stringify(aboutDraft) !== JSON.stringify(state.about),
    [brandDraft, aboutDraft, state.brand, state.about]
  )

  const handlePortraitUpload = async (files: FileList | null) => {
    if (!files || !files[0]) return
    try {
      const preset = state.settings.imageQualityPreset ?? 'balanced'
      const processed = await optimizeAndStoreImage(files[0], preset)
      setAboutDraft((prev) => ({ ...prev, portraitSrc: processed.src }))
      onNotify(
        `Đã tối ưu ảnh chân dung (${formatBytes(processed.meta.originalBytes)} → ${formatBytes(processed.meta.optimizedBytes)} ${processed.meta.format.toUpperCase()}) — nhấn Lưu để áp dụng`
      )
    } catch {
      onNotify('Không thể xử lý tệp ảnh chân dung')
    }
  }

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanName = brandDraft.name.trim() || state.brand.name
    const nextBrand = {
      ...brandDraft,
      name: cleanName,
      pageTitle: {
        vi: brandDraft.pageTitle.vi.startsWith(state.brand.name)
          ? `${cleanName}${brandDraft.pageTitle.vi.slice(state.brand.name.length)}`
          : brandDraft.pageTitle.vi,
        en: brandDraft.pageTitle.en.startsWith(state.brand.name)
          ? `${cleanName}${brandDraft.pageTitle.en.slice(state.brand.name.length)}`
          : brandDraft.pageTitle.en,
      },
    }
    const brandOk = await updateBrand(nextBrand, 'about')
    const aboutOk = await updateAbout(aboutDraft)
    if (brandOk && aboutOk) {
      onNotify('Đã lưu thông tin About & Thương hiệu và đồng bộ ra Portfolio')
    } else {
      onNotify('Có lỗi khi lưu vào MySQL — vui lòng kiểm tra kết nối máy chủ')
    }
  }

  return (
    <form onSubmit={handleSaveAll} className="space-y-7">
      {/* Sticky Action Bar */}
      <div className="sticky top-[72px] z-10 flex flex-wrap items-center justify-between gap-4 border border-[#EAEAE6] bg-white/95 p-5 shadow-[0_6px_20px_rgba(0,0,0,0.04)] backdrop-blur-md">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-[16px] font-bold text-[#111111]">
              Hồ sơ cá nhân, Thương hiệu & Liên hệ
            </h3>
            {isDirty && (
              <span className="border border-[#C48F56]/40 bg-[#FCF9F4] px-2 py-0.5 text-[10px] font-semibold tracking-[0.08em] text-[#C48F56] uppercase">
                Chưa lưu
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[12.5px] font-light text-[#666662]">
            Chỉnh sửa toàn bộ nội dung song ngữ VIE / ENG hiển thị trên Header, About và Footer.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {isDirty && (
            <button
              type="button"
              onClick={() => {
                setBrandDraft(state.brand)
                setAboutDraft(state.about)
              }}
              className="border border-[#E2E2DC] bg-white px-4 py-2.5 text-[11.5px] font-semibold tracking-[0.1em] text-[#555552] uppercase transition-colors hover:border-[#111111] hover:text-[#111111] cursor-pointer"
            >
              Hoàn tác
            </button>
          )}
          <button
            type="submit"
            className="inline-flex items-center gap-2 bg-[#966D29] px-6 py-2.5 text-[12px] font-semibold tracking-[0.14em] text-white uppercase transition-colors hover:bg-[#78551D] cursor-pointer"
          >
            <Save className="h-4 w-4" />
            Lưu tất cả thay đổi
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-7 xl:grid-cols-12">
        {/* Left: About Profile + Portrait + Stats */}
        <div className="space-y-6 xl:col-span-7">
          <div className="border border-[#EAEAE6] bg-white p-6">
            <span className="text-[11px] font-semibold tracking-[0.16em] text-[#C48F56] uppercase">
              PHẦN ABOUT
            </span>
            <h4 className="mt-1 text-[16px] font-bold text-[#111111]">
              Ảnh chân dung & Tiểu sử song ngữ
            </h4>

            {/* Circular Portrait Preview + Upload */}
            <div className="mt-5 flex flex-col items-start gap-5 border border-[#EAEAE6] bg-[#FAFAFA] p-4 sm:flex-row sm:items-center">
              <div className="h-24 w-24 shrink-0 overflow-hidden rounded-full bg-white p-1 shadow-sm">
                <SmartImage
                  src={aboutDraft.portraitSrc}
                  alt={brandDraft.name}
                  className="h-full w-full rounded-full object-cover"
                />
              </div>
              <div className="flex-1">
                <p className="text-[13px] font-semibold text-[#111111]">
                  Ảnh chân dung khung tròn (About Me)
                </p>
                <p className="mt-0.5 text-[12px] font-light text-[#666662]">
                  Tải ảnh từ máy tính (tự tối ưu WebP) hoặc nhập đường dẫn ảnh có sẵn.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2.5">
                  <input
                    ref={portraitInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handlePortraitUpload(e.target.files)}
                  />
                  <button
                    type="button"
                    onClick={() => portraitInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 bg-[#966D29] px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.08em] text-white uppercase transition-colors hover:bg-[#78551D] cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Tải ảnh mới
                  </button>
                  <input
                    value={isIdbUrl(aboutDraft.portraitSrc) ? '' : aboutDraft.portraitSrc}
                    placeholder={
                      isIdbUrl(aboutDraft.portraitSrc)
                        ? 'Đã lưu ảnh tối ưu WebP trong Media Vault'
                        : '/photos/portrait-02.jpg'
                    }
                    onChange={(e) =>
                      setAboutDraft({
                        ...aboutDraft,
                        portraitSrc: e.target.value,
                      })
                    }
                    className="min-w-[200px] flex-1 border border-[#E2E2DC] bg-white px-3 py-1.5 text-[12px] focus:border-[#C48F56] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Headings */}
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                  Tiêu đề chính (VIE)
                </label>
                <input
                  value={aboutDraft.headingLead.vi}
                  onChange={(e) =>
                    setAboutDraft({
                      ...aboutDraft,
                      headingLead: {
                        ...aboutDraft.headingLead,
                        vi: e.target.value,
                      },
                    })
                  }
                  className="mt-1.5 w-full border border-[#E2E2DC] px-3.5 py-2 text-[13px] focus:border-[#C48F56] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                  Từ nhấn vàng đồng (VIE)
                </label>
                <input
                  value={aboutDraft.headingAccent.vi}
                  onChange={(e) =>
                    setAboutDraft({
                      ...aboutDraft,
                      headingAccent: {
                        ...aboutDraft.headingAccent,
                        vi: e.target.value,
                      },
                    })
                  }
                  className="mt-1.5 w-full border border-[#E2E2DC] px-3.5 py-2 text-[13px] focus:border-[#C48F56] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                  Main Heading (ENG)
                </label>
                <input
                  value={aboutDraft.headingLead.en}
                  onChange={(e) =>
                    setAboutDraft({
                      ...aboutDraft,
                      headingLead: {
                        ...aboutDraft.headingLead,
                        en: e.target.value,
                      },
                    })
                  }
                  className="mt-1.5 w-full border border-[#E2E2DC] px-3.5 py-2 text-[13px] focus:border-[#C48F56] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                  Gold Accent Word (ENG)
                </label>
                <input
                  value={aboutDraft.headingAccent.en}
                  onChange={(e) =>
                    setAboutDraft({
                      ...aboutDraft,
                      headingAccent: {
                        ...aboutDraft.headingAccent,
                        en: e.target.value,
                      },
                    })
                  }
                  className="mt-1.5 w-full border border-[#E2E2DC] px-3.5 py-2 text-[13px] focus:border-[#C48F56] focus:outline-none"
                />
              </div>
            </div>

            {/* Bio Paragraphs VIE & ENG */}
            <div className="mt-5 space-y-4">
              <div>
                <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                  Nội dung giới thiệu Tiếng Việt (mỗi đoạn cách nhau 1 dòng trống)
                </label>
                <textarea
                  rows={5}
                  value={aboutDraft.paragraphs.vi.join('\n\n')}
                  onChange={(e) =>
                    setAboutDraft({
                      ...aboutDraft,
                      paragraphs: {
                        ...aboutDraft.paragraphs,
                        vi: e.target.value
                          .split(/\n\s*\n/)
                          .map((s) => s.trim())
                          .filter(Boolean),
                      },
                    })
                  }
                  className="mt-1.5 w-full border border-[#E2E2DC] px-3.5 py-2.5 text-[13px] leading-relaxed focus:border-[#C48F56] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                  Biography English (separate paragraphs with a blank line)
                </label>
                <textarea
                  rows={5}
                  value={aboutDraft.paragraphs.en.join('\n\n')}
                  onChange={(e) =>
                    setAboutDraft({
                      ...aboutDraft,
                      paragraphs: {
                        ...aboutDraft.paragraphs,
                        en: e.target.value
                          .split(/\n\s*\n/)
                          .map((s) => s.trim())
                          .filter(Boolean),
                      },
                    })
                  }
                  className="mt-1.5 w-full border border-[#E2E2DC] px-3.5 py-2.5 text-[13px] leading-relaxed focus:border-[#C48F56] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* 3 Animated Stats */}
          <div className="border border-[#EAEAE6] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-[15px] font-bold text-[#111111]">
                  3 Chỉ số thống kê nổi bật (Animated Counters)
                </h4>
                <p className="mt-0.5 text-[12px] font-light text-[#666662]">
                  Chủ động bật hoặc tắt từng chỉ số hiển thị trên mục Về tôi.
                </p>
              </div>
              <span className="border border-[#E2E2DC] bg-[#FAFAFA] px-2.5 py-1 text-[11px] font-semibold text-[#555552] tabular-nums">
                Đang hiển thị{' '}
                {aboutDraft.stats.filter((s) => s.enabled !== false).length}/
                {aboutDraft.stats.length}
              </span>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
              {aboutDraft.stats.map((stat, idx) => {
                const isEnabled = stat.enabled !== false
                return (
                  <div
                    key={idx}
                    className={`space-y-2.5 border p-4 transition-colors ${
                      isEnabled
                        ? 'border-[#EAEAE6] bg-[#FAFAFA]'
                        : 'border-dashed border-[#DCDCD6] bg-[#F5F5F2]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-[#EAEAE6] pb-2.5">
                      <span className="text-[10.5px] font-semibold tracking-[0.08em] text-[#666662] uppercase">
                        Chỉ số #{idx + 1}
                      </span>
                      <button
                        type="button"
                        aria-pressed={isEnabled}
                        title={
                          isEnabled
                            ? 'Tắt hiển thị chỉ số này trên Portfolio'
                            : 'Bật hiển thị chỉ số này trên Portfolio'
                        }
                        onClick={() => {
                          const next = [...aboutDraft.stats]
                          next[idx] = {
                            ...next[idx],
                            enabled: !isEnabled,
                          }
                          setAboutDraft({ ...aboutDraft, stats: next })
                        }}
                        className={`inline-flex items-center gap-1 border px-2 py-1 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                          isEnabled
                            ? 'border-[#DCECE5] bg-[#F3FAF7] text-[#1F7A5A] hover:bg-[#E7F5EE]'
                            : 'border-[#E2E2DC] bg-white text-[#777772] hover:border-[#111111] hover:text-[#111111]'
                        }`}
                      >
                        {isEnabled ? (
                          <>
                            <Eye className="h-3 w-3" />
                            Hiển thị
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3 w-3" />
                            Đang ẩn
                          </>
                        )}
                      </button>
                    </div>

                    <div
                      className={`space-y-2.5 transition-opacity ${
                        isEnabled ? 'opacity-100' : 'opacity-50'
                      }`}
                    >
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-semibold text-[#666662] uppercase">
                            Số
                          </label>
                          <input
                            type="number"
                            disabled={!isEnabled}
                            value={stat.value}
                            onChange={(e) => {
                              const next = [...aboutDraft.stats]
                              next[idx] = {
                                ...next[idx],
                                value: Number(e.target.value) || 0,
                              }
                              setAboutDraft({ ...aboutDraft, stats: next })
                            }}
                            className="mt-1 w-full border border-[#E2E2DC] bg-white px-2.5 py-1.5 text-[13px] font-semibold focus:border-[#C48F56] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#EFEFEB] disabled:text-[#8E8E88]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-semibold text-[#666662] uppercase">
                            Hậu tố
                          </label>
                          <input
                            disabled={!isEnabled}
                            value={stat.suffix}
                            onChange={(e) => {
                              const next = [...aboutDraft.stats]
                              next[idx] = { ...next[idx], suffix: e.target.value }
                              setAboutDraft({ ...aboutDraft, stats: next })
                            }}
                            className="mt-1 w-full border border-[#E2E2DC] bg-white px-2.5 py-1.5 text-[13px] focus:border-[#C48F56] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#EFEFEB] disabled:text-[#8E8E88]"
                          />
                        </div>
                      </div>
                      <input
                        disabled={!isEnabled}
                        value={stat.label.vi}
                        onChange={(e) => {
                          const next = [...aboutDraft.stats]
                          next[idx] = {
                            ...next[idx],
                            label: { ...next[idx].label, vi: e.target.value },
                          }
                          setAboutDraft({ ...aboutDraft, stats: next })
                        }}
                        placeholder="Nhãn VIE"
                        className="w-full border border-[#E2E2DC] bg-white px-2.5 py-1.5 text-[12px] focus:border-[#C48F56] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#EFEFEB] disabled:text-[#8E8E88]"
                      />
                      <input
                        disabled={!isEnabled}
                        value={stat.label.en}
                        onChange={(e) => {
                          const next = [...aboutDraft.stats]
                          next[idx] = {
                            ...next[idx],
                            label: { ...next[idx].label, en: e.target.value },
                          }
                          setAboutDraft({ ...aboutDraft, stats: next })
                        }}
                        placeholder="Label ENG"
                        className="w-full border border-[#E2E2DC] bg-white px-2.5 py-1.5 text-[12px] focus:border-[#C48F56] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#EFEFEB] disabled:text-[#8E8E88]"
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Right: Brand Identity & Contacts */}
        <div className="space-y-6 xl:col-span-5">
          <div className="border border-[#EAEAE6] bg-white p-6">
            <span className="text-[11px] font-semibold tracking-[0.16em] text-[#C48F56] uppercase">
              THƯƠNG HIỆU & LIÊN HỆ
            </span>
            <h4 className="mt-1 text-[16px] font-bold text-[#111111]">
              Định danh & Kênh kết nối
            </h4>

            <div className="mt-5 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                    Tên thương hiệu
                  </label>
                  <input
                    value={brandDraft.name}
                    onChange={(e) =>
                      setBrandDraft({ ...brandDraft, name: e.target.value })
                    }
                    className="mt-1.5 w-full border border-[#E2E2DC] px-3.5 py-2 text-[13.5px] font-semibold focus:border-[#C48F56] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                    Chữ lồng
                  </label>
                  <input
                    value={brandDraft.monogram}
                    onChange={(e) =>
                      setBrandDraft({ ...brandDraft, monogram: e.target.value })
                    }
                    className="mt-1.5 w-full border border-[#E2E2DC] px-3 py-2 text-[13.5px] font-bold uppercase focus:border-[#C48F56] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                  Khẩu hiệu thương hiệu (VIE)
                </label>
                <textarea
                  rows={2}
                  value={brandDraft.tagline.vi}
                  onChange={(e) =>
                    setBrandDraft({
                      ...brandDraft,
                      tagline: { ...brandDraft.tagline, vi: e.target.value },
                    })
                  }
                  className="mt-1.5 w-full border border-[#E2E2DC] px-3.5 py-2 text-[13px] focus:border-[#C48F56] focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                  Brand Tagline (ENG)
                </label>
                <textarea
                  rows={2}
                  value={brandDraft.tagline.en}
                  onChange={(e) =>
                    setBrandDraft({
                      ...brandDraft,
                      tagline: { ...brandDraft.tagline, en: e.target.value },
                    })
                  }
                  className="mt-1.5 w-full border border-[#E2E2DC] px-3.5 py-2 text-[13px] focus:border-[#C48F56] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                    Email liên hệ
                  </label>
                  <input
                    type="email"
                    value={brandDraft.email}
                    onChange={(e) =>
                      setBrandDraft({ ...brandDraft, email: e.target.value })
                    }
                    className="mt-1.5 w-full border border-[#E2E2DC] px-3.5 py-2 text-[13px] focus:border-[#C48F56] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                    Số điện thoại
                  </label>
                  <input
                    value={brandDraft.phone}
                    onChange={(e) =>
                      setBrandDraft({ ...brandDraft, phone: e.target.value })
                    }
                    className="mt-1.5 w-full border border-[#E2E2DC] px-3.5 py-2 text-[13px] focus:border-[#C48F56] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                    Khu vực (VIE)
                  </label>
                  <input
                    value={brandDraft.location.vi}
                    onChange={(e) =>
                      setBrandDraft({
                        ...brandDraft,
                        location: {
                          ...brandDraft.location,
                          vi: e.target.value,
                        },
                      })
                    }
                    className="mt-1.5 w-full border border-[#E2E2DC] px-3.5 py-2 text-[13px] focus:border-[#C48F56] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                    Location (ENG)
                  </label>
                  <input
                    value={brandDraft.location.en}
                    onChange={(e) =>
                      setBrandDraft({
                        ...brandDraft,
                        location: {
                          ...brandDraft.location,
                          en: e.target.value,
                        },
                      })
                    }
                    className="mt-1.5 w-full border border-[#E2E2DC] px-3.5 py-2 text-[13px] focus:border-[#C48F56] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                  Instagram URL
                </label>
                <input
                  value={brandDraft.instagram}
                  onChange={(e) =>
                    setBrandDraft({ ...brandDraft, instagram: e.target.value })
                  }
                  className="mt-1.5 w-full border border-[#E2E2DC] px-3.5 py-2 text-[13px] focus:border-[#C48F56] focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                  Facebook URL
                </label>
                <input
                  value={brandDraft.facebook}
                  onChange={(e) =>
                    setBrandDraft({ ...brandDraft, facebook: e.target.value })
                  }
                  className="mt-1.5 w-full border border-[#E2E2DC] px-3.5 py-2 text-[13px] focus:border-[#C48F56] focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </form>
  )
}
