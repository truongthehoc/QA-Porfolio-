import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CheckCircle2,
  Database,
  Download,
  FolderLock,
  Gauge,
  Globe,
  HardDrive,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react'
import { usePortfolio } from '../../context/PortfolioContext'
import {
  formatBytes,
  OPTIMIZATION_PROFILES,
  optimizeAndUploadFavicon,
  type ImageQualityPreset,
} from '../../services/imageOptimizer'
import type { BrandConfig } from '../../types/cms'

interface SystemBackupSectionProps {
  onNotify: (msg: string) => void
}

const PRESET_ORDER: ImageQualityPreset[] = ['balanced', 'exhibition', 'fast']

function replaceTitlePrefix(
  currentTitle: string,
  prevBrandName: string,
  nextBrandName: string
): string {
  const trimmedPrev = prevBrandName.trim()
  if (!trimmedPrev) return currentTitle
  if (currentTitle.startsWith(trimmedPrev)) {
    return `${nextBrandName}${currentTitle.slice(trimmedPrev.length)}`
  }
  return currentTitle
}

export function SystemBackupSection({ onNotify }: SystemBackupSectionProps) {
  const {
    state,
    serverHealth,
    refreshHealth,
    reloadFromServer,
    updateBrand,
    updateSettings,
    exportBackupJson,
    importBackupJson,
    resetToDefaults,
  } = usePortfolio()

  const [brandDraft, setBrandDraft] = useState<BrandConfig>(state.brand)
  const [headerPreviewMode, setHeaderPreviewMode] = useState<'dark' | 'light'>(
    'dark'
  )
  const [brandError, setBrandError] = useState<string | null>(null)
  const [isCheckingDb, setIsCheckingDb] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [isUploadingFavicon, setIsUploadingFavicon] = useState(false)
  const [isFaviconDragOver, setIsFaviconDragOver] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const faviconInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setBrandDraft(state.brand)
    setBrandError(null)
  }, [state.brand])

  useEffect(() => {
    void refreshHealth()
  }, [state.updatedAt, refreshHealth])

  const isBrandDirty = useMemo(() => {
    return (
      brandDraft.name !== state.brand.name ||
      brandDraft.monogram !== state.brand.monogram ||
      (brandDraft.faviconSrc ?? '') !== (state.brand.faviconSrc ?? '') ||
      brandDraft.copyrightYear !== state.brand.copyrightYear ||
      brandDraft.tagline.vi !== state.brand.tagline.vi ||
      brandDraft.tagline.en !== state.brand.tagline.en ||
      brandDraft.pageTitle.vi !== state.brand.pageTitle.vi ||
      brandDraft.pageTitle.en !== state.brand.pageTitle.en
    )
  }, [brandDraft, state.brand])

  const handleFaviconUpload = async (files: FileList | null) => {
    if (!files || !files[0]) return
    setIsUploadingFavicon(true)
    try {
      const uploaded = await optimizeAndUploadFavicon(files[0])
      setBrandDraft((prev) => ({ ...prev, faviconSrc: uploaded.src }))
      onNotify(
        `Đã tải Favicon (${uploaded.format}, ${formatBytes(uploaded.bytes)}) — nhấn "Lưu cấu hình" để áp dụng`
      )
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Không thể tải tệp Favicon. Vui lòng thử định dạng .ico, .png, .svg hoặc .webp.'
      )
    } finally {
      setIsUploadingFavicon(false)
    }
  }

  const handleBrandNameChange = (nextName: string) => {
    setBrandError(null)
    setBrandDraft((prev) => ({
      ...prev,
      name: nextName,
      pageTitle: {
        vi: replaceTitlePrefix(prev.pageTitle.vi, prev.name, nextName),
        en: replaceTitlePrefix(prev.pageTitle.en, prev.name, nextName),
      },
    }))
  }

  const handleSaveSystemConfig = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    const cleanName = brandDraft.name.trim()
    if (!cleanName) {
      setBrandError('Vui lòng nhập tên thương hiệu hiển thị trên Header.')
      return
    }

    const nextBrand: BrandConfig = {
      ...state.brand,
      ...brandDraft,
      name: cleanName,
      monogram: brandDraft.monogram.trim().toUpperCase(),
      faviconSrc: (brandDraft.faviconSrc ?? '').trim(),
      copyrightYear: brandDraft.copyrightYear.trim() || state.brand.copyrightYear,
      pageTitle: {
        vi: brandDraft.pageTitle.vi.trim() || cleanName,
        en: brandDraft.pageTitle.en.trim() || cleanName,
      },
      tagline: {
        vi: brandDraft.tagline.vi.trim(),
        en: brandDraft.tagline.en.trim(),
      },
    }

    const ok = await updateBrand(nextBrand, 'system')
    setBrandError(null)
    if (ok) {
      onNotify(`Đã lưu cấu hình thương hiệu "${cleanName}" vào MySQL và đồng bộ lên Header`)
    } else {
      onNotify('Không thể lưu cấu hình vào MySQL — vui lòng kiểm tra kết nối máy chủ')
    }
  }

  const handleCheckConnection = async () => {
    setIsCheckingDb(true)
    try {
      const health = await refreshHealth()
      if (health?.dbConnected) {
        await reloadFromServer()
        onNotify(`Kết nối MySQL thành công (${health.dbName} @ ${health.dbHost}:${health.dbPort})`)
      } else {
        onNotify(health?.error || 'Chưa kết nối được MySQL — vui lòng kiểm tra dịch vụ MySQL và file .env')
      }
    } finally {
      setIsCheckingDb(false)
    }
  }

  const handleDownloadBackup = async () => {
    setIsExporting(true)
    try {
      const json = await exportBackupJson()
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      const dateTag = new Date().toISOString().slice(0, 10)
      a.href = url
      a.download = `qa-portfolio-backup-${dateTag}.json`
      a.click()
      URL.revokeObjectURL(url)
      onNotify('Đã xuất và tải xuống file sao lưu JSON (kèm ảnh tối ưu)')
    } finally {
      setIsExporting(false)
    }
  }

  const handleImportBackup = async (files: FileList | null) => {
    if (!files || !files[0]) return
    setIsImporting(true)
    try {
      const text = await files[0].text()
      const res = await importBackupJson(text)
      onNotify(res.message)
      await refreshHealth()
    } finally {
      setIsImporting(false)
    }
  }

  const handleFactoryReset = () => {
    if (
      window.confirm(
        'Khôi phục dữ liệu Portfolio trong MySQL về trạng thái mặc định ban đầu? Mọi chỉnh sửa chưa sao lưu sẽ bị ghi đè.'
      )
    ) {
      resetToDefaults()
      onNotify('Đã khôi phục dữ liệu MySQL về mặc định ban đầu')
    }
  }

  return (
    <div className="space-y-7">
      {/* Sticky System Save Action Bar */}
      <div className="sticky top-[72px] z-10 flex flex-wrap items-center justify-between gap-4 border border-[#EAEAE6] bg-white/95 p-5 shadow-[0_6px_20px_rgba(0,0,0,0.04)] backdrop-blur-md">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-[16px] font-bold text-[#111111]">
              Cấu hình Thương hiệu & Hệ thống
            </h3>
            {isBrandDirty && (
              <span className="border border-[#C48F56]/40 bg-[#FCF9F4] px-2 py-0.5 text-[10px] font-semibold tracking-[0.08em] text-[#C48F56] uppercase">
                Chưa lưu
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[12.5px] font-light text-[#666662]">
            Cập nhật tên thương hiệu hiển thị trên Header, tiêu đề trang, thiết lập vận hành và theo dõi MySQL.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {isBrandDirty && (
            <button
              type="button"
              onClick={() => {
                setBrandDraft(state.brand)
                setBrandError(null)
              }}
              className="border border-[#E2E2DC] bg-white px-4 py-2.5 text-[11.5px] font-semibold tracking-[0.1em] text-[#555552] uppercase transition-colors hover:border-[#111111] hover:text-[#111111] cursor-pointer"
            >
              Hoàn tác
            </button>
          )}
          <button
            type="button"
            onClick={() => handleSaveSystemConfig()}
            className="inline-flex items-center gap-2 bg-[#966D29] px-6 py-2.5 text-[12px] font-semibold tracking-[0.14em] text-white uppercase transition-colors hover:bg-[#78551D] cursor-pointer"
          >
            <Save className="h-4 w-4" />
            Lưu cấu hình
          </button>
        </div>
      </div>

      {/* Brand & Header Identity Configuration */}
      <form
        onSubmit={handleSaveSystemConfig}
        className="border border-[#EAEAE6] bg-white p-6"
      >
        <div className="border-b border-[#F0F0EC] pb-5">
          <div className="flex items-center gap-2 text-[#111111]">
            <Sparkles className="h-4 w-4 text-[#C48F56]" strokeWidth={1.8} />
            <h3 className="text-[16px] font-bold">
              Cấu hình Thương hiệu & Header
            </h3>
          </div>
          <p className="mt-1 text-[12.5px] font-light text-[#666662]">
            Cập nhật tên thương hiệu hiển thị trực tiếp trên thanh Header trang chủ, Footer, tiêu đề tab trình duyệt và không gian quản trị.
          </p>
        </div>

        {/* Live Header Preview */}
        <div className="mt-5 border border-[#EAEAE6] bg-[#FAFAFA] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10.5px] font-semibold tracking-[0.14em] text-[#777772] uppercase">
              Xem trước trực tiếp trên Header website
            </span>
            <div className="inline-flex border border-[#E2E2DC] bg-white">
              <button
                type="button"
                onClick={() => setHeaderPreviewMode('dark')}
                className={`px-3 py-1 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                  headerPreviewMode === 'dark'
                    ? 'bg-[#966D29] text-white'
                    : 'text-[#666662] hover:text-[#111111]'
                }`}
              >
                Trên nền Banner
              </button>
              <button
                type="button"
                onClick={() => setHeaderPreviewMode('light')}
                className={`px-3 py-1 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                  headerPreviewMode === 'light'
                    ? 'bg-[#966D29] text-white'
                    : 'text-[#666662] hover:text-[#111111]'
                }`}
              >
                Khi cuộn trang
              </button>
            </div>
          </div>

          <div
            className={`flex h-[62px] items-center justify-between px-5 transition-colors duration-300 ${
              headerPreviewMode === 'dark'
                ? 'bg-gradient-to-r from-[#181816] via-[#22211E] to-[#161614] text-white'
                : 'border border-[#EAEAE6] bg-white text-[#111111] shadow-xs'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2.5 tracking-[0.16em]">
              <span
                className={`truncate text-[16px] font-bold uppercase sm:text-[18px] ${
                  headerPreviewMode === 'dark'
                    ? 'text-[#E8A864]'
                    : 'text-[#B56B27]'
                }`}
              >
                {brandDraft.name.trim() || 'Tên thương hiệu'}
              </span>
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C48F56]" />
            </div>

            <div className="hidden items-center gap-6 md:flex">
              <div
                className={`flex items-center gap-5 text-[10.5px] font-medium tracking-[0.14em] ${
                  headerPreviewMode === 'dark'
                    ? 'text-white/75'
                    : 'text-[#555555]'
                }`}
              >
                <span
                  className={`border-b-2 border-[#C48F56] pb-0.5 ${
                    headerPreviewMode === 'dark'
                      ? 'text-white'
                      : 'text-[#111111]'
                  }`}
                >
                  TRANG CHỦ
                </span>
                <span>VỀ TÔI</span>
                <span>TÁC PHẨM</span>
                <span>LIÊN HỆ</span>
              </div>

              <div
                className={`inline-grid h-6 w-[64px] grid-cols-2 items-center rounded-full border p-[2px] text-[9px] font-semibold ${
                  headerPreviewMode === 'dark'
                    ? 'border-white/30 bg-black/25'
                    : 'border-[#E2E2E2] bg-[#F3F3F3]'
                }`}
              >
                <span className="rounded-full bg-[#C48F56] py-0.5 text-center text-white">
                  VIE
                </span>
                <span
                  className={`text-center ${
                    headerPreviewMode === 'dark'
                      ? 'text-white/75'
                      : 'text-[#666666]'
                  }`}
                >
                  ENG
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Brand Identity Form Fields */}
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-6">
            <label
              htmlFor="system-brand-name"
              className="block text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase"
            >
              Tên thương hiệu (Hiển thị trên Header) *
            </label>
            <input
              id="system-brand-name"
              type="text"
              value={brandDraft.name}
              onChange={(e) => handleBrandNameChange(e.target.value)}
              placeholder="Ví dụ: Quang Anh Studio"
              className="mt-1.5 w-full border border-[#E2E2DC] bg-[#FAFAFA] px-3.5 py-2.5 text-[14px] font-semibold text-[#111111] transition-colors focus:border-[#C48F56] focus:bg-white focus:outline-none"
            />
            {brandError && (
              <p className="mt-1.5 text-[12px] text-[#9E2B2B]">{brandError}</p>
            )}
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="system-brand-monogram"
              className="block text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase"
            >
              Chữ lồng (Monogram)
            </label>
            <input
              id="system-brand-monogram"
              type="text"
              maxLength={6}
              value={brandDraft.monogram}
              onChange={(e) =>
                setBrandDraft({ ...brandDraft, monogram: e.target.value })
              }
              placeholder="QA"
              className="mt-1.5 w-full border border-[#E2E2DC] bg-[#FAFAFA] px-3.5 py-2.5 text-[14px] font-bold uppercase transition-colors focus:border-[#C48F56] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="system-brand-year"
              className="block text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase"
            >
              Năm bản quyền
            </label>
            <input
              id="system-brand-year"
              type="text"
              maxLength={9}
              value={brandDraft.copyrightYear}
              onChange={(e) =>
                setBrandDraft({ ...brandDraft, copyrightYear: e.target.value })
              }
              placeholder="2026"
              className="mt-1.5 w-full border border-[#E2E2DC] bg-[#FAFAFA] px-3.5 py-2.5 text-[14px] tabular-nums transition-colors focus:border-[#C48F56] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-6">
            <label
              htmlFor="system-brand-title-vi"
              className="block text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase"
            >
              Tiêu đề tab trình duyệt (VIE)
            </label>
            <input
              id="system-brand-title-vi"
              type="text"
              value={brandDraft.pageTitle.vi}
              onChange={(e) =>
                setBrandDraft({
                  ...brandDraft,
                  pageTitle: { ...brandDraft.pageTitle, vi: e.target.value },
                })
              }
              className="mt-1.5 w-full border border-[#E2E2DC] bg-[#FAFAFA] px-3.5 py-2 text-[13px] transition-colors focus:border-[#C48F56] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-6">
            <label
              htmlFor="system-brand-title-en"
              className="block text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase"
            >
              Browser Tab Title (ENG)
            </label>
            <input
              id="system-brand-title-en"
              type="text"
              value={brandDraft.pageTitle.en}
              onChange={(e) =>
                setBrandDraft({
                  ...brandDraft,
                  pageTitle: { ...brandDraft.pageTitle, en: e.target.value },
                })
              }
              className="mt-1.5 w-full border border-[#E2E2DC] bg-[#FAFAFA] px-3.5 py-2 text-[13px] transition-colors focus:border-[#C48F56] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-6">
            <label
              htmlFor="system-brand-tagline-vi"
              className="block text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase"
            >
              Khẩu hiệu thương hiệu (VIE)
            </label>
            <input
              id="system-brand-tagline-vi"
              type="text"
              value={brandDraft.tagline.vi}
              onChange={(e) =>
                setBrandDraft({
                  ...brandDraft,
                  tagline: { ...brandDraft.tagline, vi: e.target.value },
                })
              }
              className="mt-1.5 w-full border border-[#E2E2DC] bg-[#FAFAFA] px-3.5 py-2 text-[13px] transition-colors focus:border-[#C48F56] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-6">
            <label
              htmlFor="system-brand-tagline-en"
              className="block text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase"
            >
              Brand Tagline (ENG)
            </label>
            <input
              id="system-brand-tagline-en"
              type="text"
              value={brandDraft.tagline.en}
              onChange={(e) =>
                setBrandDraft({
                  ...brandDraft,
                  tagline: { ...brandDraft.tagline, en: e.target.value },
                })
              }
              className="mt-1.5 w-full border border-[#E2E2DC] bg-[#FAFAFA] px-3.5 py-2 text-[13px] transition-colors focus:border-[#C48F56] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Favicon Upload & Live Browser Tab Preview */}
          <div className="md:col-span-12">
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setIsFaviconDragOver(true)
              }}
              onDragLeave={() => setIsFaviconDragOver(false)}
              onDrop={(e) => {
                e.preventDefault()
                setIsFaviconDragOver(false)
                void handleFaviconUpload(e.dataTransfer.files)
              }}
              className={`mt-1 border p-4 transition-colors ${
                isFaviconDragOver
                  ? 'border-[#C48F56] bg-[#FCF9F4]'
                  : 'border-[#EAEAE6] bg-[#FAFAFA]'
              }`}
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start gap-4">
                  {/* 48x48 Square Icon Preview */}
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden border border-[#E2E2DC] bg-white p-1.5 shadow-2xs">
                    {brandDraft.faviconSrc ? (
                      <img
                        src={brandDraft.faviconSrc}
                        alt="Favicon preview"
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <Globe className="h-6 w-6 text-[#B5B5AE]" strokeWidth={1.6} />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[12.5px] font-semibold text-[#111111]">
                        Favicon (Biểu tượng tab trình duyệt)
                      </span>
                      {brandDraft.faviconSrc && (
                        <span className="bg-[#F3FAF7] px-2 py-0.5 text-[10px] font-semibold text-[#1F7A5A]">
                          Đã thiết lập
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[12px] font-light text-[#666662]">
                      Hỗ trợ <code className="bg-white px-1 text-[#111111]">.ico</code>,{' '}
                      <code className="bg-white px-1 text-[#111111]">.png</code>,{' '}
                      <code className="bg-white px-1 text-[#111111]">.svg</code>,{' '}
                      <code className="bg-white px-1 text-[#111111]">.webp</code> (ảnh vuông sẽ tự căn giữa & tối ưu 192×192 PNG). Có thể kéo-thả trực tiếp vào khung này.
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-2.5">
                      <input
                        ref={faviconInputRef}
                        type="file"
                        accept=".ico,.png,.svg,.webp,.jpg,.jpeg,image/x-icon,image/vnd.microsoft.icon,image/png,image/svg+xml,image/webp,image/jpeg"
                        className="hidden"
                        onChange={(e) => {
                          void handleFaviconUpload(e.target.files)
                          e.target.value = ''
                        }}
                      />
                      <button
                        type="button"
                        disabled={isUploadingFavicon}
                        onClick={() => faviconInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 bg-[#966D29] px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.08em] text-white uppercase transition-colors hover:bg-[#78551D] disabled:opacity-50 cursor-pointer"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        {isUploadingFavicon ? 'Đang tải lên...' : 'Tải Favicon'}
                      </button>

                      {brandDraft.faviconSrc && (
                        <button
                          type="button"
                          onClick={() =>
                            setBrandDraft((prev) => ({ ...prev, faviconSrc: '' }))
                          }
                          className="inline-flex items-center gap-1.5 border border-[#EED8D8] bg-white px-3 py-1.5 text-[11px] font-semibold tracking-[0.06em] text-[#9E2B2B] uppercase transition-colors hover:bg-[#FDF4F4] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Xóa
                        </button>
                      )}

                      <input
                        type="text"
                        value={brandDraft.faviconSrc ?? ''}
                        onChange={(e) =>
                          setBrandDraft((prev) => ({
                            ...prev,
                            faviconSrc: e.target.value,
                          }))
                        }
                        placeholder="/uploads/... hoặc đường dẫn URL biểu tượng"
                        className="min-w-[210px] flex-1 border border-[#E2E2DC] bg-white px-3 py-1.5 text-[12px] text-[#111111] focus:border-[#C48F56] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Live Mini Browser Tab Preview */}
                <div className="shrink-0 lg:w-[250px]">
                  <span className="block text-[10px] font-semibold tracking-[0.12em] text-[#777772] uppercase">
                    Xem trước tab trình duyệt
                  </span>
                  <div className="mt-1.5 rounded-t-md border border-[#DCDCD6] bg-[#EAEAE6] px-2 pt-2">
                    <div className="flex items-center gap-2 rounded-t-md bg-white px-3 py-1.5 shadow-2xs">
                      <div className="flex h-4 w-4 shrink-0 items-center justify-center overflow-hidden">
                        {brandDraft.faviconSrc ? (
                          <img
                            src={brandDraft.faviconSrc}
                            alt=""
                            className="h-4 w-4 object-contain"
                          />
                        ) : (
                          <Globe className="h-3.5 w-3.5 text-[#999993]" />
                        )}
                      </div>
                      <span className="truncate text-[11.5px] font-medium text-[#1F2124]">
                        {brandDraft.pageTitle.vi || brandDraft.name || 'Photography Portfolio'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </form>

      <div className="grid grid-cols-1 gap-7 xl:grid-cols-12">
      {/* Left: Image Optimization Engine + System Config + API Readiness */}
      <div className="space-y-6 xl:col-span-7">
        {/* Image Optimization Quality Presets */}
        <div className="border border-[#EAEAE6] bg-white p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[#111111]">
              <Gauge className="h-4 w-4 text-[#C48F56]" strokeWidth={1.8} />
              <h3 className="text-[16px] font-bold">
                Bộ máy tối ưu ảnh khi Upload (WebP Dual-Variant)
              </h3>
            </div>
            <span className="bg-[#F3FAF7] px-2.5 py-1 text-[10px] font-semibold tracking-[0.1em] text-[#1F7A5A] uppercase">
              Active
            </span>
          </div>
          <p className="mt-1.5 text-[12.5px] leading-relaxed font-light text-[#666662]">
            Tự động nén ảnh đa bước giữ độ sắc nét chi tiết, tạo bản hiển thị sắc nét cho Banner/Lightbox + bản Thumbnail siêu nhẹ cho dải ảnh chạy 60fps + bản mờ LQIP chống giật khung hình, lưu nhị phân trong IndexedDB.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {PRESET_ORDER.map((presetKey) => {
              const profile = OPTIMIZATION_PROFILES[presetKey]
              const active =
                (state.settings.imageQualityPreset ?? 'balanced') === presetKey
              return (
                <button
                  key={presetKey}
                  type="button"
                  onClick={() => {
                    updateSettings({ imageQualityPreset: presetKey })
                    onNotify(`Đã chọn chế độ tối ưu ảnh: ${profile.label}`)
                  }}
                  className={`flex flex-col justify-between border p-4 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-[#C48F56] bg-[#FCF9F4] shadow-xs'
                      : 'border-[#E5E5E0] bg-[#FAFAFA] hover:border-[#C48F56]/60'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-bold text-[#111111]">
                        {profile.label}
                      </span>
                      {active && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-[#C48F56]" />
                      )}
                    </div>
                    <p className="mt-2 text-[11.5px] leading-relaxed font-light text-[#666662]">
                      {profile.description}
                    </p>
                  </div>
                  <div className="mt-3 border-t border-[#ECECE7] pt-2 text-[10.5px] font-semibold text-[#C48F56] tabular-nums">
                    Full {profile.maxDisplayEdge}px · Thumb {profile.maxThumbEdge}px
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Website Operational Config */}
        <div className="border border-[#EAEAE6] bg-white p-6">
          <div className="flex items-center gap-2 text-[#111111]">
            <Database className="h-4 w-4 text-[#C48F56]" strokeWidth={1.8} />
            <h3 className="text-[16px] font-bold">Cấu hình vận hành Website</h3>
          </div>
          <p className="mt-1 text-[12.5px] font-light text-[#666662]">
            Các thiết lập chung áp dụng đồng bộ cho trang Portfolio hiển thị ngoài.
          </p>

          <div className="mt-6 space-y-5">
            <div className="flex flex-col justify-between gap-3 border-b border-[#F0F0EC] pb-5 sm:flex-row sm:items-center">
              <div>
                <p className="text-[13.5px] font-semibold text-[#111111]">
                  Ngôn ngữ mặc định cho khách truy cập mới
                </p>
                <p className="text-[12px] font-light text-[#666662]">
                  Khách vẫn có thể chuyển đổi qua lại VIE / ENG trên header.
                </p>
              </div>
              <div className="inline-flex border border-[#E2E2DC]">
                <button
                  type="button"
                  onClick={() => {
                    updateSettings({ defaultLanguage: 'vi' })
                    onNotify('Đã đặt Tiếng Việt (VIE) làm mặc định')
                  }}
                  className={`px-4 py-1.5 text-[11.5px] font-semibold cursor-pointer ${
                    state.settings.defaultLanguage === 'vi'
                      ? 'bg-[#966D29] text-white'
                      : 'bg-white text-[#666662]'
                  }`}
                >
                  VIE
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateSettings({ defaultLanguage: 'en' })
                    onNotify('Đã đặt Tiếng Anh (ENG) làm mặc định')
                  }}
                  className={`px-4 py-1.5 text-[11.5px] font-semibold cursor-pointer ${
                    state.settings.defaultLanguage === 'en'
                      ? 'bg-[#966D29] text-white'
                      : 'bg-white text-[#666662]'
                  }`}
                >
                  ENG
                </button>
              </div>
            </div>

            <label className="flex items-center justify-between gap-4 border-b border-[#F0F0EC] pb-5 cursor-pointer">
              <div>
                <span className="block text-[13.5px] font-semibold text-[#111111]">
                  Chuyển động tự động toàn trang
                </span>
                <span className="text-[12px] font-light text-[#666662]">
                  Bật/tắt mặc định hiệu ứng chạy tự động trên Banner và dòng ảnh Works.
                </span>
              </div>
              <input
                type="checkbox"
                checked={state.settings.enableAutonomousMotion}
                onChange={(e) => {
                  updateSettings({ enableAutonomousMotion: e.target.checked })
                  onNotify(
                    e.target.checked
                      ? 'Đã bật chuyển động tự động'
                      : 'Đã tắt chuyển động tự động mặc định'
                  )
                }}
                className="h-4 w-4 accent-[#C48F56]"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <span className="block text-[13.5px] font-semibold text-[#111111]">
                  Ghi nhận thống kê lượt truy cập & xem ảnh
                </span>
                <span className="text-[12px] font-light text-[#666662]">
                  Tự động đếm số lượt ghé thăm và lượt mở Lightbox để hiển thị tại Dashboard.
                </span>
              </div>
              <input
                type="checkbox"
                checked={state.settings.trackAnalytics}
                onChange={(e) => {
                  updateSettings({ trackAnalytics: e.target.checked })
                  onNotify('Đã cập nhật thiết lập thống kê truy cập')
                }}
                className="h-4 w-4 accent-[#C48F56]"
              />
            </label>
          </div>
        </div>

        {/* Live MySQL & Persistent Upload Storage Status */}
        <div className="border border-[#EAEAE6] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[#111111]">
              <Database className="h-4 w-4 text-[#C48F56]" strokeWidth={1.8} />
              <h3 className="text-[16px] font-bold">
                Cơ sở dữ liệu MySQL & Thư mục Upload
              </h3>
            </div>
            {serverHealth?.dbConnected ? (
              <span className="inline-flex items-center gap-1.5 bg-[#F3FAF7] px-2.5 py-1 text-[10.5px] font-semibold text-[#1F7A5A] uppercase">
                <CheckCircle2 className="h-3.5 w-3.5" />
                MySQL Đã kết nối
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 bg-[#FDF4F4] px-2.5 py-1 text-[10.5px] font-semibold text-[#9E2B2B] uppercase">
                <XCircle className="h-3.5 w-3.5" />
                Chưa kết nối MySQL
              </span>
            )}
          </div>

          <p className="mt-2 text-[12.5px] leading-relaxed font-light text-[#666662]">
            Dữ liệu quản trị được lưu trực tiếp trong MySQL (cấu hình trong tệp{' '}
            <code className="bg-[#F4F3EF] px-1.5 py-0.5 text-[11.5px] text-[#1F2124]">.env</code>
            ). Ảnh tải lên được lưu riêng tại thư mục{' '}
            <code className="bg-[#F4F3EF] px-1.5 py-0.5 text-[11.5px] text-[#1F2124]">UPLOAD_DIR</code>{' '}
            (đã đưa vào <code className="bg-[#F4F3EF] px-1.5 py-0.5 text-[11.5px] text-[#1F2124]">.gitignore</code> và nằm ngoài{' '}
            <code className="bg-[#F4F3EF] px-1.5 py-0.5 text-[11.5px] text-[#1F2124]">dist/</code>), nên khi deploy code mới hoàn toàn không ảnh hưởng tới hình ảnh đã upload.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="border border-[#EAEAE6] bg-[#FAF9F7] p-3.5">
              <span className="block text-[10.5px] font-semibold tracking-[0.08em] text-[#777772] uppercase">
                Máy chủ MySQL
              </span>
              <p className="mt-1 text-[13px] font-semibold text-[#1F2124] tabular-nums">
                {serverHealth
                  ? `${serverHealth.dbName} @ ${serverHealth.dbHost}:${serverHealth.dbPort}`
                  : 'Đang kiểm tra kết nối...'}
              </p>
            </div>

            <div className="border border-[#EAEAE6] bg-[#FAF9F7] p-3.5">
              <span className="block text-[10.5px] font-semibold tracking-[0.08em] text-[#777772] uppercase">
                Thư mục lưu ảnh (UPLOAD_DIR)
              </span>
              <p
                title={serverHealth?.uploadDir}
                className="mt-1 truncate text-[12.5px] font-medium text-[#1F2124]"
              >
                {serverHealth?.uploadDir || './storage/uploads'}
              </p>
            </div>
          </div>

          {serverHealth && !serverHealth.dbConnected && serverHealth.error && (
            <div className="mt-3 border-l-2 border-[#B83B3B] bg-[#FDF4F4] px-3.5 py-2.5 text-[12px] text-[#9E2B2B]">
              {serverHealth.error}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[#666662]">
              <FolderLock className="h-3.5 w-3.5 text-[#966D29]" />
              Phục vụ ảnh tĩnh qua đường dẫn <code className="text-[#1F2124]">/uploads/...</code>
            </span>
            <button
              type="button"
              disabled={isCheckingDb}
              onClick={() => void handleCheckConnection()}
              className="inline-flex items-center gap-2 border border-[#966D29] bg-white px-4 py-2 text-[11.5px] font-semibold tracking-[0.1em] text-[#78551D] uppercase transition-colors hover:bg-[#966D29] hover:text-white disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isCheckingDb ? 'animate-spin' : ''}`}
              />
              {isCheckingDb ? 'Đang kiểm tra...' : 'Kiểm tra kết nối'}
            </button>
          </div>
        </div>
      </div>

      {/* Right: Storage Health & Backup / Restore */}
      <div className="space-y-6 xl:col-span-5">
        <div className="border border-[#EAEAE6] bg-white p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[#111111]">
              <HardDrive className="h-4 w-4 text-[#C48F56]" strokeWidth={1.8} />
              <h3 className="text-[16px] font-bold">Kho ảnh Upload & Sao lưu</h3>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            {/* Persistent Server Upload Directory Stats */}
            <div className="border border-[#EAEAE6] bg-[#FAFAFA] p-4">
              <div className="flex items-center justify-between text-[12.5px]">
                <span className="font-semibold text-[#111111]">
                  Ảnh đã tải lên trên server
                </span>
                <span className="font-semibold text-[#966D29] tabular-nums">
                  {formatBytes(serverHealth?.uploadTotalBytes ?? 0)}
                </span>
              </div>
              <p className="mt-1 text-[11.5px] font-light text-[#666662]">
                Đang lưu <strong>{serverHealth?.uploadFileCount ?? 0}</strong> tệp ảnh WebP tối ưu trong thư mục upload bền vững (an toàn tuyệt đối khi build hoặc deploy code mới).
              </p>
            </div>

            {/* MySQL Records Summary */}
            <div className="grid grid-cols-2 gap-3 text-[12px]">
              <div className="border border-[#EFEFEB] bg-[#FAF9F7] px-3.5 py-2.5">
                <span className="block text-[#777772]">Tác phẩm trong MySQL</span>
                <strong className="mt-0.5 block text-[16px] font-bold text-[#1F2124] tabular-nums">
                  {state.photos.length}
                </strong>
              </div>
              <div className="border border-[#EFEFEB] bg-[#FAF9F7] px-3.5 py-2.5">
                <span className="block text-[#777772]">Tài khoản quản trị</span>
                <strong className="mt-0.5 block text-[16px] font-bold text-[#1F2124] tabular-nums">
                  {state.users.length}
                </strong>
              </div>
            </div>
          </div>

          <p className="mt-4 text-[12px] font-light text-[#666662]">
            {state.settings.lastBackupAt
              ? `Lần sao lưu gần nhất: ${new Date(state.settings.lastBackupAt).toLocaleString('vi-VN')}`
              : 'Chưa tạo bản sao lưu nào. File backup sẽ đóng gói đầy đủ cấu hình và ảnh đã tối ưu.'}
          </p>

          <div className="mt-5 space-y-3">
            <button
              type="button"
              disabled={isExporting}
              onClick={() => void handleDownloadBackup()}
              className="flex w-full items-center justify-center gap-2.5 bg-[#966D29] py-3 text-[12px] font-semibold tracking-[0.14em] text-white uppercase transition-colors hover:bg-[#78551D] disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              {isExporting ? 'Đang đóng gói sao lưu...' : 'Xuất file sao lưu (.JSON)'}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                void handleImportBackup(e.target.files)
                e.target.value = ''
              }}
            />
            <button
              type="button"
              disabled={isImporting}
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2.5 border border-[#966D29] bg-white py-3 text-[12px] font-semibold tracking-[0.14em] text-[#78551D] uppercase transition-colors hover:bg-[#966D29] hover:text-white disabled:opacity-50 cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              {isImporting ? 'Đang khôi phục...' : 'Khôi phục từ file Backup'}
            </button>
          </div>
        </div>

        {/* Danger Zone: Factory Reset */}
        <div className="border border-[#EED8D8] bg-[#FFFBFB] p-6">
          <h4 className="text-[14px] font-bold text-[#9E2B2B]">
            Khôi phục dữ liệu gốc
          </h4>
          <p className="mt-1.5 text-[12.5px] leading-relaxed font-light text-[#666662]">
            Xóa toàn bộ ảnh tải lên và đưa bộ ảnh mẫu, thể loại, thông tin thương hiệu về trạng thái mặc định ban đầu.
          </p>
          <button
            type="button"
            onClick={handleFactoryReset}
            className="mt-4 inline-flex items-center gap-2 border border-[#D8A8A8] bg-white px-4 py-2 text-[11.5px] font-semibold tracking-[0.1em] text-[#9E2B2B] uppercase transition-colors hover:bg-[#9E2B2B] hover:text-white cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset về mặc định
          </button>
        </div>
      </div>
      </div>
    </div>
  )
}
