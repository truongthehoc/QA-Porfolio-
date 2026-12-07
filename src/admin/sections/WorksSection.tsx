import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Eye,
  Image as ImageIcon,
  Layers,
  Pencil,
  Plus,
  Save,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import type { PhotoAspect, PhotoItem } from '../../data/portfolio'
import type { AdminTabId, EquipmentType } from '../../types/cms'
import { usePortfolio } from '../../context/PortfolioContext'
import {
  formatBytes,
  OPTIMIZATION_PROFILES,
  optimizeAndStoreImage,
} from '../../services/imageOptimizer'
import { isIdbUrl } from '../../services/mediaStorage'
import { SmartImage } from '../../components/SmartImage'

interface WorksSectionProps {
  onNotify: (msg: string) => void
  onNavigateTab?: (tab: AdminTabId) => void
}

const ASPECT_LABELS: Record<PhotoAspect, string> = {
  portrait: 'Dọc 3:4',
  landscape: 'Ngang 3:2',
  square: 'Vuông 1:1',
}

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const

function buildPaginationItems(
  current: number,
  total: number
): (number | 'ellipsis')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1)
  }
  const items: (number | 'ellipsis')[] = [1]
  if (current > 3) items.push('ellipsis')
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  for (let p = start; p <= end; p++) {
    items.push(p)
  }
  if (current < total - 2) items.push('ellipsis')
  items.push(total)
  return items
}

function createEmptyPhotoDraft(
  defaultCategory: string,
  defaultLocation: { vi: string; en: string },
  defaultCamera: string,
  defaultLens: string
): PhotoItem {
  return {
    id: `w-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: { vi: '', en: '' },
    category: defaultCategory,
    src: '',
    aspect: 'portrait',
    year: String(new Date().getFullYear()),
    location: {
      vi: defaultLocation.vi,
      en: defaultLocation.en,
    },
    camera: defaultCamera,
    lens: defaultLens,
    settings: '50mm, f/1.8, 1/500s, ISO 100',
    story: {
      vi: 'Khoảnh khắc ánh sáng tự nhiên được lưu giữ nguyên bản.',
      en: 'A natural light moment preserved honestly in frame.',
    },
    featuredInHero: false,
  }
}

export function WorksSection({ onNotify, onNavigateTab }: WorksSectionProps) {
  const {
    state,
    addPhoto,
    updatePhoto,
    deletePhoto,
    movePhoto,
    addEquipment,
  } = usePortfolio()

  const [filterCat, setFilterCat] = useState<string>('all')
  const [onlyBanner, setOnlyBanner] = useState(false)
  const [search, setSearch] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState<number>(10)

  // Slide-over Drawer state (create single, batch upload, or edit)
  const [drawerMode, setDrawerMode] = useState<'create' | 'edit' | null>(null)
  const [createTab, setCreateTab] = useState<'single' | 'batch'>('single')
  const [draftPhoto, setDraftPhoto] = useState<PhotoItem | null>(null)
  const [drawerError, setDrawerError] = useState<string | null>(null)

  // Batch upload state inside drawer
  const [batchCategory, setBatchCategory] = useState<string>('')
  const [batchCamera, setBatchCamera] = useState<string>('')
  const [batchLens, setBatchLens] = useState<string>('')
  const [batchLocation, setBatchLocation] = useState<{ vi: string; en: string }>(
    { vi: '', en: '' }
  )
  const [batchFeatured, setBatchFeatured] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)

  // Quick-add equipment inline inside drawer
  const [quickAddType, setQuickAddType] = useState<EquipmentType | null>(null)
  const [quickAddName, setQuickAddName] = useState('')
  const [quickAddError, setQuickAddError] = useState<string | null>(null)
  const [isSavingEquipment, setIsSavingEquipment] = useState(false)

  // Delete confirmation dialog
  const [deleteTarget, setDeleteTarget] = useState<PhotoItem | null>(null)

  const singleFileInputRef = useRef<HTMLInputElement>(null)
  const batchFileInputRef = useRef<HTMLInputElement>(null)

  const selectableCategories = useMemo(
    () => state.categories.filter((c) => !c.isSystem),
    [state.categories]
  )

  const cameraOptions = useMemo(
    () => (state.equipment ?? []).filter((e) => e.type === 'camera'),
    [state.equipment]
  )

  const lensOptions = useMemo(
    () => (state.equipment ?? []).filter((e) => e.type === 'lens'),
    [state.equipment]
  )

  const defaultBrandLocation = useMemo(
    () => ({
      vi: state.brand.location.vi.trim(),
      en: state.brand.location.en.trim(),
    }),
    [state.brand.location.vi, state.brand.location.en]
  )

  const bannerCount = useMemo(
    () => state.photos.filter((p) => p.featuredInHero).length,
    [state.photos]
  )

  const activePreset =
    OPTIMIZATION_PROFILES[state.settings.imageQualityPreset ?? 'balanced']

  const filteredPhotos = useMemo(() => {
    const q = search.trim().toLowerCase()
    return state.photos.filter((p) => {
      if (filterCat !== 'all' && p.category !== filterCat) return false
      if (onlyBanner && !p.featuredInHero) return false
      if (!q) return true
      return (
        p.title.vi.toLowerCase().includes(q) ||
        p.title.en.toLowerCase().includes(q) ||
        p.location.vi.toLowerCase().includes(q) ||
        p.location.en.toLowerCase().includes(q) ||
        p.lens.toLowerCase().includes(q) ||
        p.camera.toLowerCase().includes(q)
      )
    })
  }, [state.photos, filterCat, onlyBanner, search])

  const totalPages = Math.max(1, Math.ceil(filteredPhotos.length / pageSize))
  const safePage = Math.min(currentPage, totalPages)
  const startIndex = (safePage - 1) * pageSize
  const paginatedPhotos = useMemo(
    () => filteredPhotos.slice(startIndex, startIndex + pageSize),
    [filteredPhotos, startIndex, pageSize]
  )
  const rangeStart = filteredPhotos.length === 0 ? 0 : startIndex + 1
  const rangeEnd = Math.min(startIndex + pageSize, filteredPhotos.length)
  const pageItems = useMemo(
    () => buildPaginationItems(safePage, totalPages),
    [safePage, totalPages]
  )

  useEffect(() => {
    setCurrentPage(1)
  }, [filterCat, onlyBanner, search, pageSize])

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages)
    }
  }, [currentPage, totalPages])

  const goToPage = (page: number) => {
    const clamped = Math.max(1, Math.min(page, totalPages))
    setCurrentPage(clamped)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const defaultCatId =
    filterCat !== 'all' ? filterCat : selectableCategories[0]?.id ?? 'portrait'

  const openCreateDrawer = () => {
    const defaultCamera = cameraOptions[0]?.name ?? ''
    const defaultLens = lensOptions[0]?.name ?? ''
    setDrawerMode('create')
    setCreateTab('single')
    setDraftPhoto(
      createEmptyPhotoDraft(
        defaultCatId,
        defaultBrandLocation,
        defaultCamera,
        defaultLens
      )
    )
    setBatchCategory(defaultCatId)
    setBatchCamera(defaultCamera)
    setBatchLens(defaultLens)
    setBatchLocation({ ...defaultBrandLocation })
    setBatchFeatured(false)
    setQuickAddType(null)
    setQuickAddName('')
    setQuickAddError(null)
    setDrawerError(null)
  }

  const openEditDrawer = (photo: PhotoItem) => {
    setDrawerMode('edit')
    setDraftPhoto({
      ...photo,
      title: { ...photo.title },
      location: { ...photo.location },
      story: { ...photo.story },
    })
    setQuickAddType(null)
    setQuickAddName('')
    setQuickAddError(null)
    setDrawerError(null)
  }

  const closeDrawer = () => {
    setDrawerMode(null)
    setDraftPhoto(null)
    setDrawerError(null)
    setQuickAddType(null)
    setQuickAddName('')
    setQuickAddError(null)
    setIsDragging(false)
  }

  const handleQuickAddEquipment = async (
    type: EquipmentType,
    target: 'single' | 'batch'
  ) => {
    const trimmed = quickAddName.trim()
    if (!trimmed) {
      setQuickAddError(
        `Vui lòng nhập tên ${type === 'lens' ? 'ống kính' : 'máy ảnh'}.`
      )
      return
    }
    setIsSavingEquipment(true)
    setQuickAddError(null)
    try {
      const res = await addEquipment({ type, name: trimmed })
      if (!res.ok) {
        setQuickAddError(res.message || 'Không thể thêm thiết bị.')
        return
      }
      if (target === 'single') {
        setDraftPhoto((prev) =>
          prev
            ? {
                ...prev,
                camera: type === 'camera' ? trimmed : prev.camera,
                lens: type === 'lens' ? trimmed : prev.lens,
              }
            : prev
        )
      } else {
        if (type === 'camera') setBatchCamera(trimmed)
        else setBatchLens(trimmed)
      }
      setQuickAddType(null)
      setQuickAddName('')
      onNotify(
        `Đã thêm ${type === 'lens' ? 'ống kính' : 'máy ảnh'} "${trimmed}" vào danh mục`
      )
    } finally {
      setIsSavingEquipment(false)
    }
  }

  const handleSingleImageUpload = async (files: FileList | null) => {
    if (!draftPhoto || !files || !files[0]) return
    const file = files[0]
    if (!file.type.startsWith('image/')) {
      setDrawerError('Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WebP...).')
      return
    }
    setIsUploading(true)
    setDrawerError(null)
    try {
      const preset = state.settings.imageQualityPreset ?? 'balanced'
      const processed = await optimizeAndStoreImage(file, preset)
      const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ')
      const cleanTitle =
        baseName.charAt(0).toUpperCase() + baseName.slice(1) || 'Tác phẩm mới'

      setDraftPhoto((prev) =>
        prev
          ? {
              ...prev,
              src: processed.src,
              thumbSrc: processed.thumbSrc,
              blurDataUrl: processed.blurDataUrl,
              imageMeta: processed.meta,
              aspect: processed.aspect,
              title: {
                vi: prev.title.vi || cleanTitle,
                en: prev.title.en || cleanTitle,
              },
            }
          : prev
      )
      onNotify(
        `Đã tối ưu ảnh (${formatBytes(processed.meta.originalBytes)} → ${formatBytes(processed.meta.optimizedBytes)} ${processed.meta.format.toUpperCase()})`
      )
    } catch {
      setDrawerError('Không thể xử lý tệp ảnh này.')
    } finally {
      setIsUploading(false)
    }
  }

  const handleBatchFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setIsUploading(true)
    setDrawerError(null)
    const targetCat = batchCategory || defaultCatId
    const preset = state.settings.imageQualityPreset ?? 'balanced'

    let createdCount = 0
    let totalOrigBytes = 0
    let totalOptBytes = 0

    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) continue
      try {
        const processed = await optimizeAndStoreImage(file, preset)
        const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ')
        const cleanTitle =
          baseName.charAt(0).toUpperCase() + baseName.slice(1) || 'Tác phẩm mới'
        const newPhoto: PhotoItem = {
          id: `w-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: { vi: cleanTitle, en: cleanTitle },
          category: targetCat,
          src: processed.src,
          thumbSrc: processed.thumbSrc,
          blurDataUrl: processed.blurDataUrl,
          imageMeta: processed.meta,
          aspect: processed.aspect,
          year: String(new Date().getFullYear()),
          location: {
            vi: batchLocation.vi.trim() || defaultBrandLocation.vi,
            en: batchLocation.en.trim() || defaultBrandLocation.en,
          },
          camera: batchCamera,
          lens: batchLens,
          settings: '50mm, f/1.8, 1/500s, ISO 100',
          story: {
            vi: 'Khoảnh khắc ánh sáng tự nhiên được lưu giữ nguyên bản.',
            en: 'A natural light moment preserved honestly in frame.',
          },
          featuredInHero: batchFeatured,
        }
        addPhoto(newPhoto)
        totalOrigBytes += processed.meta.originalBytes
        totalOptBytes += processed.meta.optimizedBytes
        createdCount++
      } catch {
        // skip invalid file
      }
    }

    setIsUploading(false)
    if (createdCount > 0) {
      const savedPct =
        totalOrigBytes > 0
          ? Math.max(
              0,
              Math.round(
                ((totalOrigBytes - totalOptBytes) / totalOrigBytes) * 100
              )
            )
          : 0
      onNotify(
        `Đã tối ưu & thêm ${createdCount} tác phẩm (${formatBytes(totalOrigBytes)} → ${formatBytes(totalOptBytes)} WebP, giảm ${savedPct}%)`
      )
      closeDrawer()
    } else {
      setDrawerError('Không tìm thấy tệp ảnh hợp lệ trong lựa chọn vừa rồi.')
    }
  }

  const handleSaveDrawer = (e: React.FormEvent) => {
    e.preventDefault()
    if (!draftPhoto) return

    const cleanSrc = draftPhoto.src.trim()
    const cleanTitleVi = draftPhoto.title.vi.trim()
    const cleanTitleEn = draftPhoto.title.en.trim() || cleanTitleVi

    if (!cleanSrc) {
      setDrawerError('Vui lòng tải lên hình ảnh hoặc nhập đường dẫn ảnh tác phẩm.')
      return
    }
    if (!cleanTitleVi) {
      setDrawerError('Vui lòng nhập tiêu đề Tiếng Việt cho tác phẩm.')
      return
    }

    const normalized: PhotoItem = {
      ...draftPhoto,
      src: cleanSrc,
      title: { vi: cleanTitleVi, en: cleanTitleEn },
    }

    if (drawerMode === 'create') {
      addPhoto(normalized)
      onNotify(`Đã thêm tác phẩm "${normalized.title.vi}"`)
    } else if (drawerMode === 'edit') {
      updatePhoto(normalized.id, normalized)
      onNotify(`Đã cập nhật tác phẩm "${normalized.title.vi}"`)
    }
    closeDrawer()
  }

  const handleConfirmDelete = () => {
    if (!deleteTarget) return
    const title = deleteTarget.title.vi
    deletePhoto(deleteTarget.id)
    setDeleteTarget(null)
    onNotify(`Đã xóa tác phẩm "${title}"`)
  }

  return (
    <div className="space-y-6">
      {/* Sticky Top Action Bar with Fixed "+ Thêm tác phẩm" Button */}
      <div className="sticky top-[72px] z-10 flex flex-col justify-between gap-4 border border-[#EAEAE6] bg-white/95 p-5 shadow-[0_6px_20px_rgba(0,0,0,0.04)] backdrop-blur-md lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-x-7 gap-y-2.5">
          <div>
            <p className="text-[11.5px] font-medium text-[#777772]">
              Tổng tác phẩm
            </p>
            <p className="text-[22px] leading-tight font-bold text-[#111111] tabular-nums">
              {state.photos.length}
            </p>
          </div>

          <div className="hidden h-8 w-[1px] bg-[#EAEAE6] sm:block" />

          <div>
            <p className="text-[11.5px] font-medium text-[#777772]">
              Hiển thị Banner
            </p>
            <p className="text-[22px] leading-tight font-bold text-[#C48F56] tabular-nums">
              {bannerCount}
            </p>
          </div>

          <div className="hidden h-8 w-[1px] bg-[#EAEAE6] md:block" />

          <div className="hidden md:block">
            <p className="text-[11.5px] font-medium text-[#777772]">
              Chế độ tối ưu ảnh
            </p>
            <p className="mt-0.5 text-[12.5px] font-semibold text-[#111111]">
              WebP · {activePreset.label}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateDrawer}
          className="inline-flex shrink-0 items-center justify-center gap-2 bg-[#966D29] px-5 py-2.5 text-[12px] font-semibold tracking-[0.12em] text-white uppercase transition-colors hover:bg-[#78551D] cursor-pointer"
        >
          <Plus className="h-4 w-4" strokeWidth={2.2} />
          Thêm tác phẩm
        </button>
      </div>

      {/* Main Full-Width Works List Container */}
      <div className="border border-[#EAEAE6] bg-white">
        {/* Filter & Search Toolbar */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#EAEAE6] px-5 py-4 xl:flex-row xl:items-center">
          <div className="flex flex-wrap items-center gap-1.5">
            {state.categories.map((cat) => {
              const active = filterCat === cat.id && !onlyBanner
              const count =
                cat.id === 'all'
                  ? state.photos.length
                  : state.photos.filter((p) => p.category === cat.id).length
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setFilterCat(cat.id)
                    setOnlyBanner(false)
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#966D29] text-white'
                      : 'bg-[#F6F6F4] text-[#555552] hover:bg-[#ECECE7] hover:text-[#111111]'
                  }`}
                >
                  <span>{cat.shortLabel.vi}</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      active ? 'text-[#F6E3BC]' : 'text-[#8E8E88]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              )
            })}

            <button
              type="button"
              onClick={() => setOnlyBanner((v) => !v)}
              className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[12px] font-medium transition-colors cursor-pointer ${
                onlyBanner
                  ? 'border-[#C48F56] bg-[#FCF9F4] text-[#9A6A35]'
                  : 'border-[#E5E5E0] bg-white text-[#555552] hover:border-[#C48F56]'
              }`}
            >
              <Star
                className={`h-3.5 w-3.5 ${
                  onlyBanner ? 'fill-[#C48F56] text-[#C48F56]' : 'text-[#C48F56]'
                }`}
              />
              <span>Banner</span>
              <span className="text-[11px] tabular-nums">{bannerCount}</span>
            </button>
          </div>

          <div className="relative w-full xl:w-[290px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E8E88]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo tên, địa điểm, ống kính..."
              className="w-full border border-[#E2E2DC] bg-[#FAFAFA] py-2 pr-8 pl-9 text-[13px] text-[#111111] transition-colors focus:border-[#C48F56] focus:bg-white focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Xóa tìm kiếm"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E8E88] hover:text-[#111111] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Desktop Table Header */}
        <div className="hidden grid-cols-12 items-center gap-4 border-b border-[#F0F0EC] bg-[#FAF9F7] px-5 py-3 text-[11.5px] font-semibold text-[#777772] lg:grid">
          <div className="col-span-4">Tác phẩm</div>
          <div className="col-span-2">Thể loại & Khung</div>
          <div className="col-span-2">Thiết bị & Địa điểm</div>
          <div className="col-span-2">Lượt xem & Banner</div>
          <div className="col-span-2 text-right">Thao tác</div>
        </div>

        {/* Compact Scannable List Rows */}
        {filteredPhotos.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <ImageIcon
              className="mx-auto h-7 w-7 text-[#C48F56]/75"
              strokeWidth={1.6}
            />
            <p className="mt-3 text-[14.5px] font-semibold text-[#111111]">
              Không có tác phẩm nào khớp điều kiện lọc
            </p>
            <p className="mt-1 text-[13px] font-light text-[#666662]">
              Thử đổi bộ lọc hoặc bấm nút Thêm tác phẩm để tải ảnh mới lên.
            </p>
            {(search || filterCat !== 'all' || onlyBanner) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setFilterCat('all')
                  setOnlyBanner(false)
                }}
                className="mt-4 border border-[#E2E2DC] bg-white px-4 py-2 text-[12px] font-medium text-[#111111] hover:border-[#C48F56] cursor-pointer"
              >
                Xóa bộ lọc
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#F0F0EC]">
            {paginatedPhotos.map((photo) => {
              const globalIndex = state.photos.findIndex(
                (p) => p.id === photo.id
              )
              const catLabel =
                state.categories.find((c) => c.id === photo.category)
                  ?.shortLabel.vi ?? photo.category
              const views = state.analytics.photoViewsById[photo.id] ?? 0

              return (
                <div
                  key={photo.id}
                  className="grid grid-cols-1 items-center gap-3.5 px-5 py-3.5 transition-colors hover:bg-[#FCFCFA] lg:grid-cols-12 lg:gap-4"
                >
                  {/* Col 1: Index + Thumbnail + Bilingual Titles */}
                  <div className="flex min-w-0 items-center gap-3.5 lg:col-span-4">
                    <span className="w-6 shrink-0 text-[11.5px] font-semibold text-[#999993] tabular-nums">
                      {String(globalIndex + 1).padStart(2, '0')}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditDrawer(photo)}
                      className="h-13 w-17 shrink-0 overflow-hidden border border-[#EAEAE6] bg-[#EFEFEB] cursor-pointer"
                      title="Nhấn để biên tập tác phẩm"
                    >
                      <SmartImage
                        src={photo.thumbSrc ?? photo.src}
                        blurDataUrl={photo.blurDataUrl}
                        alt={photo.title.vi}
                        className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                      />
                    </button>
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => openEditDrawer(photo)}
                        className="block max-w-full truncate text-left text-[13.5px] font-semibold text-[#111111] transition-colors hover:text-[#C48F56] cursor-pointer"
                      >
                        {photo.title.vi}
                      </button>
                      <p className="mt-0.5 truncate text-[12px] font-light text-[#8E8E88]">
                        {photo.title.en}
                      </p>
                      {photo.imageMeta && (
                        <span className="mt-1 inline-block bg-[#F3FAF7] px-1.5 py-0.5 text-[10px] font-medium text-[#1F7A5A] tabular-nums">
                          {photo.imageMeta.format.toUpperCase()}{' '}
                          {formatBytes(photo.imageMeta.optimizedBytes)} (-
                          {photo.imageMeta.savingsPercent}%)
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Col 2: Category & Aspect */}
                  <div className="flex items-center justify-between gap-2 lg:col-span-2 lg:block">
                    <span className="text-[11.5px] font-medium text-[#8E8E88] lg:hidden">
                      Thể loại
                    </span>
                    <div className="min-w-0 text-right lg:text-left">
                      <span className="inline-block max-w-full truncate bg-[#F6F6F4] px-2 py-0.5 text-[11.5px] font-medium text-[#333330]">
                        {catLabel}
                      </span>
                      <p className="mt-1 text-[11.5px] font-light text-[#777772] tabular-nums">
                        {ASPECT_LABELS[photo.aspect]} · {photo.year}
                      </p>
                    </div>
                  </div>

                  {/* Col 3: Location & Gear */}
                  <div className="flex items-center justify-between gap-2 lg:col-span-2 lg:block">
                    <span className="text-[11.5px] font-medium text-[#8E8E88] lg:hidden">
                      Thiết bị
                    </span>
                    <div className="min-w-0 text-right lg:text-left">
                      <p className="truncate text-[12.5px] font-medium text-[#333330]">
                        {photo.location.vi || photo.location.en || '—'}
                      </p>
                      <p className="mt-0.5 truncate text-[11.5px] font-light text-[#777772]">
                        {[photo.camera, photo.lens].filter(Boolean).join(' · ') ||
                          'Chưa chọn thiết bị'}
                      </p>
                    </div>
                  </div>

                  {/* Col 4: Views & Banner Toggle */}
                  <div className="flex items-center justify-between gap-2 lg:col-span-2">
                    <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#444440] tabular-nums">
                      <Eye className="h-3.5 w-3.5 text-[#C48F56]" />
                      {views}
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        updatePhoto(photo.id, {
                          featuredInHero: !photo.featuredInHero,
                        })
                        onNotify(
                          photo.featuredInHero
                            ? `Đã gỡ "${photo.title.vi}" khỏi Banner`
                            : `Đã đưa "${photo.title.vi}" lên Banner`
                        )
                      }}
                      title={
                        photo.featuredInHero
                          ? 'Đang hiển thị trên Banner (nhấn để gỡ)'
                          : 'Đưa lên Banner đầu trang'
                      }
                      className={`inline-flex items-center gap-1 border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        photo.featuredInHero
                          ? 'border-[#C48F56] bg-[#FCF9F4] text-[#9A6A35]'
                          : 'border-[#E5E5E0] bg-white text-[#8E8E88] hover:border-[#C48F56] hover:text-[#111111]'
                      }`}
                    >
                      <Star
                        className={`h-3 w-3 ${
                          photo.featuredInHero
                            ? 'fill-[#C48F56] text-[#C48F56]'
                            : ''
                        }`}
                      />
                      Banner
                    </button>
                  </div>

                  {/* Col 5: Single-Row Actions */}
                  <div className="flex items-center justify-end gap-1.5 border-t border-[#F0F0EC] pt-3 lg:col-span-2 lg:border-t-0 lg:pt-0">
                    <button
                      type="button"
                      disabled={globalIndex <= 0}
                      onClick={() => movePhoto(photo.id, 'up')}
                      title="Đưa lên trước"
                      aria-label={`Đưa ${photo.title.vi} lên trước`}
                      className="inline-flex h-8 w-8 items-center justify-center border border-[#E5E5E0] bg-white text-[#555552] transition-colors hover:border-[#C48F56] hover:text-[#111111] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={globalIndex >= state.photos.length - 1}
                      onClick={() => movePhoto(photo.id, 'down')}
                      title="Đưa xuống sau"
                      aria-label={`Đưa ${photo.title.vi} xuống sau`}
                      className="inline-flex h-8 w-8 items-center justify-center border border-[#E5E5E0] bg-white text-[#555552] transition-colors hover:border-[#C48F56] hover:text-[#111111] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditDrawer(photo)}
                      title="Chỉnh sửa tác phẩm"
                      aria-label={`Chỉnh sửa ${photo.title.vi}`}
                      className="inline-flex h-8 w-8 items-center justify-center border border-[#E5E5E0] bg-white text-[#111111] transition-colors hover:border-[#966D29] hover:bg-[#966D29] hover:text-white cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(photo)}
                      title="Xóa tác phẩm"
                      aria-label={`Xóa ${photo.title.vi}`}
                      className="inline-flex h-8 w-8 items-center justify-center border border-[#EED8D8] bg-white text-[#B83B3B] transition-colors hover:bg-[#FDF4F4] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Pagination & Result Summary Footer */}
        <div className="flex flex-col justify-between gap-4 border-t border-[#EAEAE6] bg-[#FAF9F7] px-5 py-3.5 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-3 text-[12px] text-[#666662] tabular-nums">
            <span>
              Hiển thị{' '}
              <strong className="font-semibold text-[#111111]">
                {rangeStart}–{rangeEnd}
              </strong>{' '}
              / {filteredPhotos.length} tác phẩm
            </span>
            <span className="text-[#D4D4CE]">|</span>
            <label className="inline-flex items-center gap-2">
              <span>Mỗi trang:</span>
              <select
                aria-label="Số tác phẩm mỗi trang"
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="border border-[#E2E2DC] bg-white px-2 py-1 text-[12px] font-medium text-[#111111] focus:border-[#C48F56] focus:outline-none cursor-pointer"
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => goToPage(safePage - 1)}
              aria-label="Trang trước"
              className="inline-flex h-8 items-center gap-1 border border-[#E2E2DC] bg-white px-2.5 text-[12px] font-medium text-[#444440] transition-colors hover:border-[#C48F56] hover:text-[#111111] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Trước</span>
            </button>

            {pageItems.map((item, idx) =>
              item === 'ellipsis' ? (
                <span
                  key={`ellipsis-${idx}`}
                  className="px-1.5 text-[12px] text-[#8E8E88]"
                >
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  onClick={() => goToPage(item)}
                  aria-current={item === safePage ? 'page' : undefined}
                  className={`inline-flex h-8 min-w-8 items-center justify-center border px-2 text-[12px] font-semibold tabular-nums transition-colors cursor-pointer ${
                    item === safePage
                      ? 'border-[#966D29] bg-[#966D29] text-white'
                      : 'border-[#E2E2DC] bg-white text-[#555552] hover:border-[#966D29] hover:text-[#111111]'
                  }`}
                >
                  {item}
                </button>
              )
            )}

            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => goToPage(safePage + 1)}
              aria-label="Trang sau"
              className="inline-flex h-8 items-center gap-1 border border-[#E2E2DC] bg-white px-2.5 text-[12px] font-medium text-[#444440] transition-colors hover:border-[#C48F56] hover:text-[#111111] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <span className="hidden sm:inline">Sau</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Slide-Over Create / Edit Drawer (no backdrop close, pinned Save footer) */}
      {drawerMode && draftPhoto && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
            {/* Drawer Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-[#EAEAE6] px-6 py-4">
              <div>
                <span className="text-[10.5px] font-semibold tracking-[0.18em] text-[#C48F56] uppercase">
                  {drawerMode === 'create'
                    ? 'THÊM TÁC PHẨM MỚI'
                    : 'BIÊN TẬP TÁC PHẨM SONG NGỮ'}
                </span>
                <h3 className="text-[17px] font-bold text-[#111111]">
                  {drawerMode === 'create'
                    ? createTab === 'single'
                      ? 'Nhập thông tin & tải ảnh'
                      : 'Tải nhanh nhiều ảnh cùng lúc'
                    : draftPhoto.title.vi || 'Biên tập tác phẩm'}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Đóng bảng"
                className="flex h-9 w-9 items-center justify-center border border-[#E2E2DC] text-[#111111] hover:border-[#111111] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Mode Switcher when Creating (Single vs Batch Upload) */}
            {drawerMode === 'create' && (
              <div className="grid shrink-0 grid-cols-2 border-b border-[#EAEAE6] bg-[#FAF9F7] px-6 py-2.5 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCreateTab('single')
                    setDrawerError(null)
                    setQuickAddType(null)
                    setQuickAddName('')
                    setQuickAddError(null)
                  }}
                  className={`inline-flex items-center justify-center gap-2 py-2 text-[12px] font-semibold transition-colors cursor-pointer ${
                    createTab === 'single'
                      ? 'bg-[#966D29] text-white'
                      : 'border border-[#E2E2DC] bg-white text-[#555552] hover:text-[#111111]'
                  }`}
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  Thêm 1 tác phẩm
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCreateTab('batch')
                    setDrawerError(null)
                    setQuickAddType(null)
                    setQuickAddName('')
                    setQuickAddError(null)
                  }}
                  className={`inline-flex items-center justify-center gap-2 py-2 text-[12px] font-semibold transition-colors cursor-pointer ${
                    createTab === 'batch'
                      ? 'bg-[#966D29] text-white'
                      : 'border border-[#E2E2DC] bg-white text-[#555552] hover:text-[#111111]'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  Tải nhanh nhiều ảnh
                </button>
              </div>
            )}

            {/* Batch Multi-Upload Panel */}
            {drawerMode === 'create' && createTab === 'batch' ? (
              <div className="flex flex-1 flex-col overflow-hidden">
                <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6">
                  {drawerError && (
                    <div className="border-l-2 border-[#B83B3B] bg-[#FDF4F4] px-4 py-3 text-[12.5px] text-[#9E2B2B]">
                      {drawerError}
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                      Thể loại mặc định cho lô ảnh
                    </label>
                    <select
                      value={batchCategory}
                      onChange={(e) => setBatchCategory(e.target.value)}
                      className="mt-1.5 h-[42px] w-full border border-[#E2E2DC] bg-white px-3 text-[13px] focus:border-[#C48F56] focus:outline-none"
                    >
                      {selectableCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.shortLabel.vi}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Batch Equipment Selection */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                          Máy ảnh
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setQuickAddType(
                              quickAddType === 'camera' ? null : 'camera'
                            )
                            setQuickAddName('')
                            setQuickAddError(null)
                          }}
                          className="text-[10.5px] font-semibold text-[#966D29] hover:underline cursor-pointer"
                        >
                          + Thêm nhanh
                        </button>
                      </div>
                      <select
                        value={batchCamera}
                        onChange={(e) => setBatchCamera(e.target.value)}
                        className="mt-1.5 h-[40px] w-full border border-[#E2E2DC] bg-white px-3 text-[12.5px] focus:border-[#C48F56] focus:outline-none"
                      >
                        <option value="">-- Chọn máy ảnh --</option>
                        {cameraOptions.map((item) => (
                          <option key={item.id} value={item.name}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                          Ống kính (Lens)
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setQuickAddType(
                              quickAddType === 'lens' ? null : 'lens'
                            )
                            setQuickAddName('')
                            setQuickAddError(null)
                          }}
                          className="text-[10.5px] font-semibold text-[#966D29] hover:underline cursor-pointer"
                        >
                          + Thêm nhanh
                        </button>
                      </div>
                      <select
                        value={batchLens}
                        onChange={(e) => setBatchLens(e.target.value)}
                        className="mt-1.5 h-[40px] w-full border border-[#E2E2DC] bg-white px-3 text-[12.5px] focus:border-[#C48F56] focus:outline-none"
                      >
                        <option value="">-- Chọn ống kính --</option>
                        {lensOptions.map((item) => (
                          <option key={item.id} value={item.name}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {quickAddType && (
                    <div className="border border-[#C48F56]/40 bg-[#FCF9F4] p-3">
                      <p className="text-[11px] font-semibold text-[#78551D] uppercase">
                        Thêm nhanh{' '}
                        {quickAddType === 'lens' ? 'ống kính (Lens)' : 'máy ảnh'}{' '}
                        vào danh mục
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <input
                          value={quickAddName}
                          onChange={(e) => {
                            setQuickAddName(e.target.value)
                            if (quickAddError) setQuickAddError(null)
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              void handleQuickAddEquipment(
                                quickAddType,
                                'batch'
                              )
                            }
                          }}
                          placeholder={
                            quickAddType === 'lens'
                              ? 'Ví dụ: FE 35mm f/1.4 GM'
                              : 'Ví dụ: Sony A7R V'
                          }
                          className="min-w-0 flex-1 border border-[#E2E2DC] bg-white px-3 py-1.5 text-[12.5px] focus:border-[#C48F56] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={isSavingEquipment}
                          onClick={() =>
                            void handleQuickAddEquipment(quickAddType, 'batch')
                          }
                          className="bg-[#966D29] px-3 py-1.5 text-[11px] font-semibold text-white uppercase hover:bg-[#78551D] disabled:opacity-50 cursor-pointer"
                        >
                          Lưu
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setQuickAddType(null)
                            setQuickAddName('')
                            setQuickAddError(null)
                          }}
                          className="border border-[#E2E2DC] bg-white px-2.5 py-1.5 text-[11px] text-[#555552] hover:border-[#111111] cursor-pointer"
                        >
                          Hủy
                        </button>
                      </div>
                      {quickAddError && (
                        <p className="mt-1.5 text-[11.5px] text-[#B83B3B]">
                          {quickAddError}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Batch Location (Default from About & Brand) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                        Địa điểm mặc định (từ About & Thương hiệu)
                      </span>
                      {(batchLocation.vi !== defaultBrandLocation.vi ||
                        batchLocation.en !== defaultBrandLocation.en) &&
                        (defaultBrandLocation.vi ||
                          defaultBrandLocation.en) && (
                          <button
                            type="button"
                            onClick={() =>
                              setBatchLocation({ ...defaultBrandLocation })
                            }
                            className="text-[10.5px] font-semibold text-[#966D29] hover:underline cursor-pointer"
                          >
                            Khôi phục mặc định
                          </button>
                        )}
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input
                        value={batchLocation.vi}
                        onChange={(e) =>
                          setBatchLocation((prev) => ({
                            ...prev,
                            vi: e.target.value,
                          }))
                        }
                        placeholder="Địa điểm (VIE)"
                        className="w-full border border-[#E2E2DC] bg-white px-3 py-2 text-[12.5px] focus:border-[#C48F56] focus:outline-none"
                      />
                      <input
                        value={batchLocation.en}
                        onChange={(e) =>
                          setBatchLocation((prev) => ({
                            ...prev,
                            en: e.target.value,
                          }))
                        }
                        placeholder="Location (ENG)"
                        className="w-full border border-[#E2E2DC] bg-white px-3 py-2 text-[12.5px] focus:border-[#C48F56] focus:outline-none"
                      />
                    </div>
                  </div>

                  <label className="flex items-center justify-between border border-[#EAEAE6] bg-[#FAFAFA] px-4 py-3 cursor-pointer">
                    <div>
                      <span className="block text-[13px] font-semibold text-[#111111]">
                        Đưa toàn bộ ảnh tải lên vào Banner đầu trang
                      </span>
                      <span className="text-[11.5px] font-light text-[#666662]">
                        Có thể bật/tắt lại cho từng ảnh ngay trong danh sách.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={batchFeatured}
                      onChange={(e) => setBatchFeatured(e.target.checked)}
                      className="h-4 w-4 accent-[#C48F56]"
                    />
                  </label>

                  <div
                    onDragOver={(e) => {
                      e.preventDefault()
                      setIsDragging(true)
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault()
                      setIsDragging(false)
                      void handleBatchFiles(e.dataTransfer.files)
                    }}
                    onClick={() => batchFileInputRef.current?.click()}
                    className={`flex flex-col items-center justify-center border border-dashed px-6 py-12 text-center transition-all cursor-pointer ${
                      isDragging
                        ? 'border-[#C48F56] bg-[#C48F56]/8'
                        : 'border-[#D4D4CE] bg-[#FAFAFA] hover:border-[#C48F56] hover:bg-white'
                    }`}
                  >
                    <input
                      ref={batchFileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        void handleBatchFiles(e.target.files)
                        e.target.value = ''
                      }}
                    />
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#C48F56] shadow-xs">
                      <Upload className="h-5 w-5" strokeWidth={1.8} />
                    </div>
                    <p className="mt-4 text-[14.5px] font-bold text-[#111111]">
                      {isUploading
                        ? 'Đang tối ưu & tải ảnh lên...'
                        : 'Kéo thả nhiều ảnh vào đây hoặc bấm để chọn'}
                    </p>
                    <p className="mt-1.5 max-w-sm text-[12px] leading-relaxed font-light text-[#666662]">
                      Tự động nén WebP Dual-Variant ({activePreset.label}), nhận diện khung hình dọc/ngang/vuông và tạo tên từ tệp ảnh.
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-end gap-3 border-t border-[#EAEAE6] bg-white px-6 py-4">
                  <button
                    type="button"
                    onClick={closeDrawer}
                    className="border border-[#E2E2DC] bg-white px-5 py-2.5 text-[12px] font-medium text-[#555552] hover:border-[#111111] cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>
              </div>
            ) : (
              /* Single Create / Edit Form */
              <form
                onSubmit={handleSaveDrawer}
                className="flex flex-1 flex-col overflow-hidden"
              >
                <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6">
                  {drawerError && (
                    <div className="border-l-2 border-[#B83B3B] bg-[#FDF4F4] px-4 py-3 text-[12.5px] text-[#9E2B2B]">
                      {drawerError}
                    </div>
                  )}

                  {/* Image Preview + Upload / URL */}
                  <div className="space-y-3 border border-[#EAEAE6] bg-[#FAFAFA] p-4">
                    <div className="flex items-center gap-4">
                      <div className="flex h-20 w-24 shrink-0 items-center justify-center overflow-hidden border border-[#E5E5E0] bg-[#EFEFEB]">
                        {draftPhoto.src ? (
                          <SmartImage
                            src={draftPhoto.thumbSrc ?? draftPhoto.src}
                            blurDataUrl={draftPhoto.blurDataUrl}
                            alt={draftPhoto.title.vi || 'Xem trước'}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ImageIcon className="h-6 w-6 text-[#A8A8A2]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[12.5px] font-semibold text-[#111111]">
                          {draftPhoto.src
                            ? 'Tệp hình ảnh tác phẩm'
                            : 'Chưa chọn ảnh tác phẩm'}
                        </p>
                        <p className="mt-0.5 text-[11.5px] font-light text-[#777772]">
                          {draftPhoto.imageMeta
                            ? `${draftPhoto.imageMeta.format.toUpperCase()} ${draftPhoto.imageMeta.width}×${draftPhoto.imageMeta.height} · Chính: ${formatBytes(draftPhoto.imageMeta.optimizedBytes)} / Thumb: ${formatBytes(draftPhoto.imageMeta.thumbBytes)} (-${draftPhoto.imageMeta.savingsPercent}%)`
                            : `Tự động tối ưu WebP (${activePreset.label}) khi tải từ máy.`}
                        </p>
                        <input
                          ref={singleFileInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            void handleSingleImageUpload(e.target.files)
                            e.target.value = ''
                          }}
                        />
                        <button
                          type="button"
                          disabled={isUploading}
                          onClick={() => singleFileInputRef.current?.click()}
                          className="mt-2 inline-flex items-center gap-1.5 bg-[#966D29] px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.06em] text-white uppercase transition-colors hover:bg-[#78551D] disabled:opacity-50 cursor-pointer"
                        >
                          <Upload className="h-3 w-3" />
                          {isUploading
                            ? 'Đang tối ưu...'
                            : draftPhoto.src
                              ? 'Thay ảnh khác'
                              : 'Chọn ảnh từ máy'}
                        </button>
                      </div>
                    </div>

                    <input
                      value={isIdbUrl(draftPhoto.src) ? '' : draftPhoto.src}
                      placeholder={
                        isIdbUrl(draftPhoto.src)
                          ? 'Đã lưu ảnh WebP tối ưu trong Media Vault (dán URL nếu muốn thay)'
                          : 'Hoặc dán đường dẫn ảnh (/photos/ten-anh.jpg hoặc https://...)'
                      }
                      onChange={(e) => {
                        setDrawerError(null)
                        setDraftPhoto({
                          ...draftPhoto,
                          src: e.target.value,
                          thumbSrc: undefined,
                          imageMeta: undefined,
                        })
                      }}
                      className="w-full border border-[#E2E2DC] bg-white px-3 py-2 text-[12px] focus:border-[#C48F56] focus:outline-none"
                    />
                  </div>

                  {/* Bilingual Title */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                        Tiêu đề (VIE) *
                      </label>
                      <input
                        required
                        value={draftPhoto.title.vi}
                        onChange={(e) =>
                          setDraftPhoto({
                            ...draftPhoto,
                            title: { ...draftPhoto.title, vi: e.target.value },
                          })
                        }
                        placeholder="Ví dụ: Nắng qua vòm bê tông"
                        className="mt-1.5 w-full border border-[#E2E2DC] px-3.5 py-2 text-[13.5px] focus:border-[#C48F56] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                        Title (ENG)
                      </label>
                      <input
                        value={draftPhoto.title.en}
                        onChange={(e) =>
                          setDraftPhoto({
                            ...draftPhoto,
                            title: { ...draftPhoto.title, en: e.target.value },
                          })
                        }
                        placeholder="e.g. Sunlight Through Concrete Arch"
                        className="mt-1.5 w-full border border-[#E2E2DC] px-3.5 py-2 text-[13.5px] focus:border-[#C48F56] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Category, Aspect, Year */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                        Thể loại
                      </label>
                      <select
                        value={draftPhoto.category}
                        onChange={(e) =>
                          setDraftPhoto({
                            ...draftPhoto,
                            category: e.target.value,
                          })
                        }
                        className="mt-1.5 h-[40px] w-full truncate border border-[#E2E2DC] bg-white px-3 text-[13px] focus:border-[#C48F56] focus:outline-none"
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
                        Khung hình
                      </label>
                      <select
                        value={draftPhoto.aspect}
                        onChange={(e) =>
                          setDraftPhoto({
                            ...draftPhoto,
                            aspect: e.target.value as PhotoAspect,
                          })
                        }
                        className="mt-1.5 h-[40px] w-full border border-[#E2E2DC] bg-white px-3 text-[13px] focus:border-[#C48F56] focus:outline-none"
                      >
                        <option value="portrait">Dọc (3:4)</option>
                        <option value="landscape">Ngang (3:2)</option>
                        <option value="square">Vuông (1:1)</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                        Năm thực hiện
                      </label>
                      <input
                        value={draftPhoto.year}
                        onChange={(e) =>
                          setDraftPhoto({ ...draftPhoto, year: e.target.value })
                        }
                        className="mt-1.5 h-[40px] w-full border border-[#E2E2DC] px-3 text-[13px] focus:border-[#C48F56] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Bilingual Location */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-[#777772]">
                        Mặc định lấy theo Khu vực tại About & Thương hiệu
                      </span>
                      {(draftPhoto.location.vi !== defaultBrandLocation.vi ||
                        draftPhoto.location.en !== defaultBrandLocation.en) &&
                        (defaultBrandLocation.vi ||
                          defaultBrandLocation.en) && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraftPhoto({
                                ...draftPhoto,
                                location: { ...defaultBrandLocation },
                              })
                            }
                            className="text-[11px] font-semibold text-[#966D29] hover:underline cursor-pointer"
                          >
                            Dùng khu vực mặc định
                          </button>
                        )}
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                          Địa điểm (VIE)
                        </label>
                        <input
                          value={draftPhoto.location.vi}
                          onChange={(e) =>
                            setDraftPhoto({
                              ...draftPhoto,
                              location: {
                                ...draftPhoto.location,
                                vi: e.target.value,
                              },
                            })
                          }
                          placeholder={defaultBrandLocation.vi || 'Ví dụ: Hà Nội'}
                          className="mt-1.5 w-full border border-[#E2E2DC] px-3.5 py-2 text-[13px] focus:border-[#C48F56] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                          Location (ENG)
                        </label>
                        <input
                          value={draftPhoto.location.en}
                          onChange={(e) =>
                            setDraftPhoto({
                              ...draftPhoto,
                              location: {
                                ...draftPhoto.location,
                                en: e.target.value,
                              },
                            })
                          }
                          placeholder={defaultBrandLocation.en || 'e.g. Hanoi'}
                          className="mt-1.5 w-full border border-[#E2E2DC] px-3.5 py-2 text-[13px] focus:border-[#C48F56] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* EXIF Metadata (Equipment selected from catalog) */}
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                            Máy ảnh
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setQuickAddType(
                                quickAddType === 'camera' ? null : 'camera'
                              )
                              setQuickAddName('')
                              setQuickAddError(null)
                            }}
                            className="text-[10.5px] font-semibold text-[#966D29] hover:underline cursor-pointer"
                          >
                            + Thêm nhanh
                          </button>
                        </div>
                        <select
                          value={draftPhoto.camera}
                          onChange={(e) =>
                            setDraftPhoto({
                              ...draftPhoto,
                              camera: e.target.value,
                            })
                          }
                          className="mt-1.5 h-[40px] w-full border border-[#E2E2DC] bg-white px-3 text-[12.5px] focus:border-[#C48F56] focus:outline-none"
                        >
                          <option value="">-- Chọn máy ảnh --</option>
                          {draftPhoto.camera &&
                            !cameraOptions.some(
                              (c) => c.name === draftPhoto.camera
                            ) && (
                              <option value={draftPhoto.camera}>
                                {draftPhoto.camera} (khác)
                              </option>
                            )}
                          {cameraOptions.map((item) => (
                            <option key={item.id} value={item.name}>
                              {item.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                            Ống kính (Lens)
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setQuickAddType(
                                quickAddType === 'lens' ? null : 'lens'
                              )
                              setQuickAddName('')
                              setQuickAddError(null)
                            }}
                            className="text-[10.5px] font-semibold text-[#966D29] hover:underline cursor-pointer"
                          >
                            + Thêm nhanh
                          </button>
                        </div>
                        <select
                          value={draftPhoto.lens}
                          onChange={(e) =>
                            setDraftPhoto({
                              ...draftPhoto,
                              lens: e.target.value,
                            })
                          }
                          className="mt-1.5 h-[40px] w-full border border-[#E2E2DC] bg-white px-3 text-[12.5px] focus:border-[#C48F56] focus:outline-none"
                        >
                          <option value="">-- Chọn ống kính --</option>
                          {draftPhoto.lens &&
                            !lensOptions.some(
                              (l) => l.name === draftPhoto.lens
                            ) && (
                              <option value={draftPhoto.lens}>
                                {draftPhoto.lens} (khác)
                              </option>
                            )}
                          {lensOptions.map((item) => (
                            <option key={item.id} value={item.name}>
                              {item.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {quickAddType && (
                      <div className="border border-[#C48F56]/40 bg-[#FCF9F4] p-3">
                        <p className="text-[11px] font-semibold text-[#78551D] uppercase">
                          Thêm nhanh{' '}
                          {quickAddType === 'lens'
                            ? 'ống kính (Lens)'
                            : 'máy ảnh'}{' '}
                          vào danh mục
                        </p>
                        <div className="mt-2 flex items-center gap-2">
                          <input
                            value={quickAddName}
                            onChange={(e) => {
                              setQuickAddName(e.target.value)
                              if (quickAddError) setQuickAddError(null)
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                void handleQuickAddEquipment(
                                  quickAddType,
                                  'single'
                                )
                              }
                            }}
                            placeholder={
                              quickAddType === 'lens'
                                ? 'Ví dụ: FE 35mm f/1.4 GM'
                                : 'Ví dụ: Sony A7R V'
                            }
                            className="min-w-0 flex-1 border border-[#E2E2DC] bg-white px-3 py-1.5 text-[12.5px] focus:border-[#C48F56] focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={isSavingEquipment}
                            onClick={() =>
                              void handleQuickAddEquipment(
                                quickAddType,
                                'single'
                              )
                            }
                            className="bg-[#966D29] px-3 py-1.5 text-[11px] font-semibold text-white uppercase hover:bg-[#78551D] disabled:opacity-50 cursor-pointer"
                          >
                            Lưu
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setQuickAddType(null)
                              setQuickAddName('')
                              setQuickAddError(null)
                            }}
                            className="border border-[#E2E2DC] bg-white px-2.5 py-1.5 text-[11px] text-[#555552] hover:border-[#111111] cursor-pointer"
                          >
                            Hủy
                          </button>
                        </div>
                        {quickAddError && (
                          <p className="mt-1.5 text-[11.5px] text-[#B83B3B]">
                            {quickAddError}
                          </p>
                        )}
                      </div>
                    )}

                    {(cameraOptions.length === 0 ||
                      lensOptions.length === 0) &&
                      onNavigateTab && (
                        <p className="text-[11.5px] font-light text-[#666662]">
                          Danh mục thiết bị còn trống. Bạn có thể bấm{' '}
                          <button
                            type="button"
                            onClick={() => {
                              closeDrawer()
                              onNavigateTab('equipment')
                            }}
                            className="font-semibold text-[#966D29] hover:underline cursor-pointer"
                          >
                            Quản lý Danh mục Thiết bị
                          </button>{' '}
                          hoặc dùng nút "+ Thêm nhanh" ở trên.
                        </p>
                      )}

                    <div>
                      <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                        Thông số EXIF
                      </label>
                      <input
                        value={draftPhoto.settings}
                        onChange={(e) =>
                          setDraftPhoto({
                            ...draftPhoto,
                            settings: e.target.value,
                          })
                        }
                        placeholder="Ví dụ: 50mm, f/1.8, 1/500s, ISO 100"
                        className="mt-1.5 w-full border border-[#E2E2DC] px-3 py-2 text-[12.5px] focus:border-[#C48F56] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Bilingual Story */}
                  <div>
                    <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                      Câu chuyện bức ảnh (VIE)
                    </label>
                    <textarea
                      rows={3}
                      value={draftPhoto.story.vi}
                      onChange={(e) =>
                        setDraftPhoto({
                          ...draftPhoto,
                          story: { ...draftPhoto.story, vi: e.target.value },
                        })
                      }
                      className="mt-1.5 w-full border border-[#E2E2DC] px-3.5 py-2 text-[13px] focus:border-[#C48F56] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
                      Photo Story (ENG)
                    </label>
                    <textarea
                      rows={3}
                      value={draftPhoto.story.en}
                      onChange={(e) =>
                        setDraftPhoto({
                          ...draftPhoto,
                          story: { ...draftPhoto.story, en: e.target.value },
                        })
                      }
                      className="mt-1.5 w-full border border-[#E2E2DC] px-3.5 py-2 text-[13px] focus:border-[#C48F56] focus:outline-none"
                    />
                  </div>

                  {/* Feature in Banner Toggle */}
                  <label className="flex items-center justify-between border border-[#EAEAE6] bg-[#FAFAFA] px-4 py-3 cursor-pointer">
                    <div>
                      <span className="block text-[13px] font-semibold text-[#111111]">
                        Hiển thị trên Banner đầu trang
                      </span>
                      <span className="text-[11.5px] font-light text-[#666662]">
                        Đưa bức ảnh này vào chuỗi trình chiếu 100vh ở trang chủ.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(draftPhoto.featuredInHero)}
                      onChange={(e) =>
                        setDraftPhoto({
                          ...draftPhoto,
                          featuredInHero: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-[#C48F56]"
                    />
                  </label>
                </div>

                {/* Locked Save Footer */}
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
                    {drawerMode === 'create' ? 'Lưu tác phẩm' : 'Lưu thay đổi'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog (no backdrop close) */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-md flex-col border border-[#EAEAE6] bg-white shadow-2xl">
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#EAEAE6] px-6 py-4">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-[#FDF4F4] text-[#B83B3B]">
                  <AlertTriangle className="h-4.5 w-4.5" strokeWidth={1.9} />
                </div>
                <div>
                  <h3 className="text-[16px] font-bold text-[#111111]">
                    Xóa tác phẩm
                  </h3>
                  <p className="mt-0.5 text-[12.5px] font-light text-[#666662]">
                    Thao tác này không thể hoàn tác.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                aria-label="Đóng xác nhận"
                className="flex h-8 w-8 items-center justify-center border border-[#E2E2DC] text-[#111111] hover:border-[#111111] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              <div className="flex items-center gap-3.5 border border-[#EAEAE6] bg-[#FAFAFA] p-3">
                <SmartImage
                  src={deleteTarget.thumbSrc ?? deleteTarget.src}
                  blurDataUrl={deleteTarget.blurDataUrl}
                  alt={deleteTarget.title.vi}
                  className="h-12 w-16 shrink-0 object-cover bg-[#EFEFEB]"
                />
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-semibold text-[#111111]">
                    {deleteTarget.title.vi}
                  </p>
                  <p className="truncate text-[12px] font-light text-[#777772]">
                    {deleteTarget.location.vi} · {deleteTarget.year}
                  </p>
                </div>
              </div>
              <p className="mt-4 text-[13px] leading-relaxed text-[#555552]">
                Tác phẩm này sẽ bị gỡ khỏi danh mục Works và Banner (nếu đang bật) trên trang Portfolio.
              </p>
            </div>

            <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[#EAEAE6] bg-[#FAF9F7] px-6 py-3.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="border border-[#E2E2DC] bg-white px-4 py-2 text-[12px] font-semibold text-[#555552] hover:border-[#111111] hover:text-[#111111] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="bg-[#B83B3B] px-5 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#962A2A] cursor-pointer"
              >
                Xóa tác phẩm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
