import { useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import type { PhotoItem } from '../../data/portfolio'
import { usePortfolio } from '../../context/PortfolioContext'
import { formatBytes, optimizeAndStoreImage } from '../../services/imageOptimizer'
import { isIdbUrl } from '../../services/mediaStorage'
import { SmartImage } from '../../components/SmartImage'

interface BannerSectionProps {
  onNotify: (msg: string) => void
}

export function BannerSection({ onNotify }: BannerSectionProps) {
  const {
    state,
    addPhoto,
    updatePhoto,
    reorderBannerPhoto,
    updateSettings,
  } = usePortfolio()

  const bannerPhotos = state.photos.filter((p) => p.featuredInHero)
  const availablePhotos = state.photos.filter((p) => !p.featuredInHero)
  const selectableCategories = useMemo(
    () => state.categories.filter((c) => !c.isSystem),
    [state.categories]
  )

  const [drawerMode, setDrawerMode] = useState<'create' | 'edit' | null>(null)
  const [draft, setDraft] = useState<PhotoItem | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const intervals = [
    { label: '4 giây (Nhanh)', ms: 4000 },
    { label: '5.6 giây (Tiêu chuẩn)', ms: 5600 },
    { label: '7.5 giây (Chậm rãi)', ms: 7500 },
    { label: '10 giây (Triển lãm)', ms: 10000 },
  ]

  const openCreateDrawer = () => {
    const defaultCat = selectableCategories[0]?.id ?? 'portrait'
    setDraft({
      id: `banner-${Date.now()}`,
      title: { vi: '', en: '' },
      category: defaultCat,
      src: '',
      aspect: 'landscape',
      year: String(new Date().getFullYear()),
      location: { vi: 'Hà Nội', en: 'Hanoi' },
      camera: 'Sony A7R V',
      lens: 'FE 50mm f/1.2 GM',
      settings: '50mm, f/1.8, 1/640s, ISO 100',
      story: { vi: '', en: '' },
      featuredInHero: true,
    })
    setDrawerMode('create')
  }

  const openEditDrawer = (photo: PhotoItem) => {
    setDraft({
      ...photo,
      title: { ...photo.title },
      location: { ...photo.location },
      story: { ...photo.story },
    })
    setDrawerMode('edit')
  }

  const closeDrawer = () => {
    setDrawerMode(null)
    setDraft(null)
    setIsDragging(false)
  }

  const handleImageFiles = async (files: FileList | null) => {
    if (!files || !files[0] || !draft) return
    const file = files[0]
    if (!file.type.startsWith('image/')) {
      onNotify('Vui lòng chọn tệp hình ảnh (JPG, PNG, WebP)')
      return
    }
    setIsProcessing(true)
    try {
      const preset = state.settings.imageQualityPreset ?? 'balanced'
      const processed = await optimizeAndStoreImage(file, preset)
      const fallbackName = file.name
        .replace(/\.[^.]+$/, '')
        .replace(/[-_]+/g, ' ')
      const cleanName =
        fallbackName.charAt(0).toUpperCase() + fallbackName.slice(1)

      setDraft((prev) =>
        prev
          ? {
              ...prev,
              src: processed.src,
              thumbSrc: processed.thumbSrc,
              blurDataUrl: processed.blurDataUrl,
              imageMeta: processed.meta,
              aspect: processed.aspect,
              title: {
                vi: prev.title.vi || cleanName,
                en: prev.title.en || cleanName,
              },
            }
          : prev
      )
      onNotify(
        `Đã tối ưu ảnh Banner (${formatBytes(processed.meta.originalBytes)} → ${formatBytes(processed.meta.optimizedBytes)} ${processed.meta.format.toUpperCase()}, giảm ${processed.meta.savingsPercent}%)`
      )
    } catch {
      onNotify('Không thể xử lý tệp ảnh này')
    } finally {
      setIsProcessing(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft) return
    if (!draft.src.trim()) {
      onNotify('Vui lòng tải ảnh lên hoặc nhập đường dẫn ảnh cho Banner')
      return
    }

    const normalized: PhotoItem = {
      ...draft,
      title: {
        vi: draft.title.vi.trim() || 'Banner mới',
        en: draft.title.en.trim() || draft.title.vi.trim() || 'New Banner',
      },
      story: {
        vi:
          draft.story.vi.trim() ||
          'Khoảnh khắc ánh sáng tự nhiên được lưu giữ trọn vẹn.',
        en:
          draft.story.en.trim() ||
          draft.story.vi.trim() ||
          'Natural light moment preserved honestly in frame.',
      },
      featuredInHero: true,
    }

    if (drawerMode === 'create') {
      addPhoto(normalized)
      onNotify(`Đã thêm Banner mới "${normalized.title.vi}"`)
    } else if (drawerMode === 'edit') {
      updatePhoto(normalized.id, normalized)
      onNotify(`Đã cập nhật Banner "${normalized.title.vi}"`)
    }
    closeDrawer()
  }

  return (
    <div className="space-y-8">
      {/* Sticky Top Bar: Banner Status + Primary Add Banner CTA */}
      <div className="sticky top-[72px] z-10 flex flex-col justify-between gap-5 border border-[#EAEAE6] bg-white/95 p-5 shadow-[0_6px_20px_rgba(0,0,0,0.04)] backdrop-blur-md xl:flex-row xl:items-center">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.16em] text-[#C48F56] uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            ALBUM ĐỘNG ĐẦU TRANG (DYNAMIC MIRROR BANNER)
          </div>
          <h3 className="mt-1.5 text-[20px] font-bold text-[#111111]">
            Tự động chọn ngẫu nhiên từ {state.photos.length} tác phẩm ({bannerPhotos.length} ảnh nổi bật)
          </h3>
          <p className="mt-1 text-[13px] font-light text-[#666662]">
            Banner hiển thị ngẫu nhiên theo bố cục album động có hiệu ứng ánh gương (PC: 2–3 ảnh dọc hoặc 1–2 ảnh ngang mỗi lượt). Chỉnh tốc độ chuyển trang hoặc thêm tác phẩm mới tại đây.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={openCreateDrawer}
            className="inline-flex items-center gap-2 bg-[#966D29] px-5 py-2.5 text-[11.5px] font-semibold tracking-[0.14em] text-white uppercase transition-colors hover:bg-[#78551D] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Thêm Banner mới
          </button>
        </div>
      </div>

      {/* Transition Speed Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#EAEAE6] bg-white px-6 py-4">
        <span className="text-[12px] font-semibold tracking-[0.08em] text-[#555552] uppercase">
          Tốc độ tự động chuyển slide:
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {intervals.map((opt) => {
            const active = state.settings.bannerIntervalMs === opt.ms
            return (
              <button
                key={opt.ms}
                type="button"
                onClick={() => {
                  updateSettings({ bannerIntervalMs: opt.ms })
                  onNotify(`Đã cập nhật tốc độ chuyển Banner thành ${opt.label}`)
                }}
                className={`border px-3 py-1.5 text-[11.5px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-[#966D29] bg-[#966D29] text-white'
                    : 'border-[#E2E2DC] bg-[#FAFAFA] text-[#555552] hover:border-[#966D29]'
                }`}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Active Banner Slides Order List */}
      <div className="border border-[#EAEAE6] bg-white p-6">
        <div className="flex items-center justify-between gap-4">
          <h4 className="text-[14px] font-bold tracking-[0.06em] text-[#111111] uppercase">
            Danh sách Slide Banner đang chạy ({bannerPhotos.length})
          </h4>
          <button
            type="button"
            onClick={openCreateDrawer}
            className="text-[11.5px] font-semibold tracking-[0.1em] text-[#C48F56] uppercase hover:text-[#111111] cursor-pointer"
          >
            + Tải ảnh Banner mới
          </button>
        </div>

        {bannerPhotos.length === 0 ? (
          <div className="mt-5 border border-dashed border-[#DCDCD6] bg-[#FAFAFA] p-10 text-center text-[13.5px] text-[#777772]">
            Chưa có slide Banner nào. Bấm <strong>Thêm Banner mới</strong> hoặc chọn từ kho ảnh bên dưới.
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {bannerPhotos.map((photo, index) => {
              const cat = state.categories.find((c) => c.id === photo.category)
              return (
                <div
                  key={photo.id}
                  className="flex flex-col justify-between gap-4 border border-[#EAEAE6] bg-[#FCFCFB] p-3.5 transition-colors hover:border-[#C48F56]/60 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#C48F56] text-[12px] font-bold text-[#C48F56] tabular-nums">
                      {String(index + 1).padStart(2, '0')}
                    </div>
                    <SmartImage
                      src={photo.thumbSrc ?? photo.src}
                      blurDataUrl={photo.blurDataUrl}
                      alt={photo.title.vi}
                      className="h-16 w-28 shrink-0 object-cover bg-[#EFEFEB]"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-[14.5px] font-bold text-[#111111]">
                          {photo.title.vi}
                        </span>
                        <span className="bg-[#F0F0EC] px-2 py-0.5 text-[10px] font-semibold tracking-[0.08em] text-[#666662] uppercase">
                          {cat?.shortLabel.vi ?? photo.category}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[12px] font-light text-[#666662]">
                        EN: {photo.title.en} · {photo.location.vi}
                      </p>
                      <p className="mt-0.5 truncate text-[11.5px] font-light text-[#8E8E88]">
                        {photo.story.vi}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-end sm:self-center">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => {
                        reorderBannerPhoto(photo.id, 'up')
                        onNotify('Đã di chuyển slide lên trước')
                      }}
                      title="Đưa lên trước"
                      className="inline-flex h-8 w-8 items-center justify-center border border-[#E2E2DC] bg-white text-[#111111] transition-colors hover:border-[#C48F56] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={index === bannerPhotos.length - 1}
                      onClick={() => {
                        reorderBannerPhoto(photo.id, 'down')
                        onNotify('Đã di chuyển slide xuống sau')
                      }}
                      title="Đưa xuống sau"
                      className="inline-flex h-8 w-8 items-center justify-center border border-[#E2E2DC] bg-white text-[#111111] transition-colors hover:border-[#C48F56] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditDrawer(photo)}
                      className="inline-flex items-center gap-1.5 border border-[#966D29] bg-[#966D29] px-3 py-1.5 text-[11.5px] font-semibold text-white transition-colors hover:border-[#78551D] hover:bg-[#78551D] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Chỉnh sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        updatePhoto(photo.id, { featuredInHero: false })
                        onNotify(`Đã gỡ "${photo.title.vi}" khỏi Banner`)
                      }}
                      className="inline-flex items-center gap-1.5 border border-[#EED8D8] bg-white px-3 py-1.5 text-[11.5px] font-medium text-[#B83B3B] transition-colors hover:bg-[#FDF4F4] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Gỡ
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Quick-Pick From Existing Works */}
      <div className="border border-[#EAEAE6] bg-white p-6">
        <h4 className="text-[14px] font-bold tracking-[0.06em] text-[#111111] uppercase">
          Hoặc chọn nhanh từ kho tác phẩm có sẵn ({availablePhotos.length})
        </h4>

        {availablePhotos.length === 0 ? (
          <p className="mt-4 text-[13px] font-light text-[#777772]">
            Tất cả tác phẩm hiện đều đang xuất hiện trên Banner.
          </p>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {availablePhotos.map((photo) => (
              <div
                key={photo.id}
                className="group flex items-center justify-between gap-3 border border-[#EAEAE6] bg-[#FAFAFA] p-3 transition-colors hover:border-[#C48F56]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <SmartImage
                    src={photo.thumbSrc ?? photo.src}
                    blurDataUrl={photo.blurDataUrl}
                    alt={photo.title.vi}
                    className="h-14 w-16 shrink-0 object-cover bg-[#EAEAE6]"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-[#111111]">
                      {photo.title.vi}
                    </p>
                    <p className="truncate text-[11px] font-light text-[#777772]">
                      {photo.location.vi}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    updatePhoto(photo.id, { featuredInHero: true })
                    onNotify(`Đã đưa "${photo.title.vi}" lên Banner`)
                  }}
                  className="inline-flex shrink-0 items-center gap-1 bg-[#966D29] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#78551D] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Đưa lên
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="mt-5 flex items-center gap-2 text-[12px] font-light text-[#777772]">
          <Star className="h-3.5 w-3.5 text-[#C48F56]" />
          Mẹo: Ưu tiên ảnh ngang (16:9 hoặc 3:2) có khoảng thở ánh sáng tốt để tiêu đề và nút vòng tròn 01–06 nổi bật trên Banner.
        </div>
      </div>

      {/* Create / Edit Banner Slide-Over Drawer with Live Banner Preview */}
      {drawerMode && draft && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs">
          <form
            onSubmit={handleSubmit}
            className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#EAEAE6] px-6 py-4">
              <div>
                <span className="text-[10.5px] font-semibold tracking-[0.18em] text-[#C48F56] uppercase">
                  {drawerMode === 'create'
                    ? 'THÊM SLIDE BANNER MỚI'
                    : 'CHỈNH SỬA SLIDE BANNER'}
                </span>
                <h3 className="text-[17px] font-bold text-[#111111]">
                  {draft.title.vi || 'Thiết lập nội dung Banner'}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                className="flex h-9 w-9 items-center justify-center border border-[#E2E2DC] text-[#111111] hover:border-[#111111] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6">
              {/* Live Mini Hero Preview + Drag-Drop Image Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  setIsDragging(true)
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setIsDragging(false)
                  void handleImageFiles(e.dataTransfer.files)
                }}
                className={`relative aspect-[16/9] w-full overflow-hidden border transition-colors ${
                  isDragging
                    ? 'border-[#C48F56] bg-[#C48F56]/10'
                    : 'border-[#E2E2DC] bg-[#141413]'
                }`}
              >
                {draft.src ? (
                  <>
                    <SmartImage
                      src={draft.src}
                      blurDataUrl={draft.blurDataUrl}
                      alt={draft.title.vi || 'Banner preview'}
                      className="h-full w-full object-cover"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/25" />
                    <div className="pointer-events-none absolute inset-x-5 bottom-4">
                      <span className="text-[9.5px] font-semibold tracking-[0.2em] text-[#C48F56] uppercase">
                        {selectableCategories.find(
                          (c) => c.id === draft.category
                        )?.shortLabel.vi ?? 'BANNER'}
                      </span>
                      <p className="mt-1 truncate text-[19px] font-bold text-white">
                        {draft.title.vi || 'Tiêu đề Banner sẽ hiển thị tại đây'}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] font-light text-white/80">
                        {draft.story.vi || 'Mô tả ngắn câu chuyện của khung hình...'}
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center p-6 text-center text-white/75">
                    <Upload className="h-6 w-6 text-[#C48F56]" />
                    <p className="mt-2.5 text-[13px] font-medium">
                      Kéo thả ảnh Banner vào đây hoặc chọn từ máy tính
                    </p>
                    <p className="mt-1 text-[11px] text-white/50">
                      Khuyên dùng ảnh ngang độ phân giải cao (JPG / PNG / WebP)
                    </p>
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    void handleImageFiles(e.target.files)
                    e.target.value = ''
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute right-3 top-3 inline-flex items-center gap-1.5 bg-white/95 px-3 py-1.5 text-[11px] font-semibold text-[#111111] shadow-sm transition-colors hover:bg-[#C48F56] hover:text-white cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {isProcessing
                    ? 'Đang xử lý...'
                    : draft.src
                      ? 'Thay ảnh'
                      : 'Tải ảnh lên'}
                </button>
              </div>

              {/* Optional Direct Image URL */}
              <div>
                <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                  Hoặc đường dẫn ảnh (URL / đường dẫn thư mục public)
                </label>
                <input
                  value={
                    draft.src.startsWith('data:') || isIdbUrl(draft.src)
                      ? ''
                      : draft.src
                  }
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      src: e.target.value,
                      thumbSrc: undefined,
                      blurDataUrl: undefined,
                      imageMeta: undefined,
                    })
                  }
                  placeholder={
                    draft.src.startsWith('data:') || isIdbUrl(draft.src)
                      ? 'Ảnh đã được tối ưu WebP lưu trong Media Vault (dán URL nếu muốn thay thế)'
                      : '/photos/street-01.jpg hoặc https://...'
                  }
                  className="mt-1.5 h-[40px] w-full border border-[#E2E2DC] px-3.5 text-[13px] focus:border-[#C48F56] focus:outline-none"
                />
              </div>

              {/* Bilingual Title */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                    Tiêu đề Banner (VIE) *
                  </label>
                  <input
                    required
                    value={draft.title.vi}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        title: { ...draft.title, vi: e.target.value },
                      })
                    }
                    placeholder="Ví dụ: Nắng sớm phố cổ"
                    className="mt-1.5 h-[40px] w-full border border-[#E2E2DC] px-3.5 text-[13.5px] focus:border-[#C48F56] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                    Banner Title (ENG) *
                  </label>
                  <input
                    required
                    value={draft.title.en}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        title: { ...draft.title, en: e.target.value },
                      })
                    }
                    placeholder="e.g. Early Light in the Old Quarter"
                    className="mt-1.5 h-[40px] w-full border border-[#E2E2DC] px-3.5 text-[13.5px] focus:border-[#C48F56] focus:outline-none"
                  />
                </div>
              </div>

              {/* Category + Location */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                    Thể loại
                  </label>
                  <select
                    value={draft.category}
                    onChange={(e) =>
                      setDraft({ ...draft, category: e.target.value })
                    }
                    className="mt-1.5 h-[40px] w-full border border-[#E2E2DC] bg-white px-3 text-[13px] focus:border-[#C48F56] focus:outline-none"
                  >
                    {selectableCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.shortLabel.vi}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                    Địa điểm (VIE)
                  </label>
                  <input
                    value={draft.location.vi}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        location: { ...draft.location, vi: e.target.value },
                      })
                    }
                    className="mt-1.5 h-[40px] w-full border border-[#E2E2DC] px-3 text-[13px] focus:border-[#C48F56] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                    Location (ENG)
                  </label>
                  <input
                    value={draft.location.en}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        location: { ...draft.location, en: e.target.value },
                      })
                    }
                    className="mt-1.5 h-[40px] w-full border border-[#E2E2DC] px-3 text-[13px] focus:border-[#C48F56] focus:outline-none"
                  />
                </div>
              </div>

              {/* Bilingual Story / Subtitle */}
              <div>
                <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                  Mô tả hiển thị trên Banner (VIE)
                </label>
                <textarea
                  rows={2}
                  value={draft.story.vi}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      story: { ...draft.story, vi: e.target.value },
                    })
                  }
                  placeholder="1–2 câu ngắn gọn mô tả cảm xúc của bức ảnh..."
                  className="mt-1.5 w-full border border-[#E2E2DC] px-3.5 py-2 text-[13px] focus:border-[#C48F56] focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                  Banner Caption (ENG)
                </label>
                <textarea
                  rows={2}
                  value={draft.story.en}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      story: { ...draft.story, en: e.target.value },
                    })
                  }
                  placeholder="Short editorial caption in English..."
                  className="mt-1.5 w-full border border-[#E2E2DC] px-3.5 py-2 text-[13px] focus:border-[#C48F56] focus:outline-none"
                />
              </div>

              {/* Camera & Lens */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                    Máy ảnh
                  </label>
                  <input
                    value={draft.camera}
                    onChange={(e) =>
                      setDraft({ ...draft, camera: e.target.value })
                    }
                    className="mt-1.5 h-[40px] w-full border border-[#E2E2DC] px-3 text-[13px] focus:border-[#C48F56] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                    Ống kính
                  </label>
                  <input
                    value={draft.lens}
                    onChange={(e) =>
                      setDraft({ ...draft, lens: e.target.value })
                    }
                    className="mt-1.5 h-[40px] w-full border border-[#E2E2DC] px-3 text-[13px] focus:border-[#C48F56] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center justify-end gap-3 border-t border-[#EAEAE6] bg-white px-6 py-4">
              <button
                type="button"
                onClick={closeDrawer}
                className="border border-[#E2E2DC] bg-white px-5 py-2.5 text-[12px] font-medium text-[#555552] hover:border-[#111111] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 bg-[#966D29] px-6 py-2.5 text-[12px] font-semibold tracking-[0.12em] text-white uppercase transition-colors hover:bg-[#78551D] cursor-pointer"
              >
                <Save className="h-4 w-4" />
                {drawerMode === 'create' ? 'Thêm vào Banner' : 'Lưu thay đổi'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
