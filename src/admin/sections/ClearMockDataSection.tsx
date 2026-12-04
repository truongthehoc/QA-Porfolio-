import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Eraser,
  FileClock,
  Image as ImageIcon,
  ShieldCheck,
  Trash2,
  UserCircle2,
  Users,
  X,
} from 'lucide-react'
import { usePortfolio } from '../../context/PortfolioContext'
import { SmartImage } from '../../components/SmartImage'
import type { ClearMockDataOptions } from '../../types/cms'

interface ClearMockDataSectionProps {
  onNotify: (msg: string) => void
}

const SAMPLE_PHOTO_IDS = new Set([
  'p-01', 'p-02', 'p-03', 'p-04',
  's-01', 's-02', 's-03', 's-04',
  'b-01', 'b-02', 'b-03', 'b-04',
])

export function ClearMockDataSection({ onNotify }: ClearMockDataSectionProps) {
  const { state, currentUser, clearMockData } = usePortfolio()

  const samplePhotos = useMemo(
    () =>
      state.photos.filter(
        (p) => p.src.startsWith('/photos/') || SAMPLE_PHOTO_IDS.has(p.id)
      ),
    [state.photos]
  )
  const realUploadedPhotosCount = state.photos.length - samplePhotos.length

  const demoUsers = useMemo(
    () =>
      state.users.filter(
        (u) =>
          (u.id === 'u-editor' ||
            u.email.toLowerCase() === 'editor@quanganh.photo') &&
          u.id !== currentUser?.id
      ),
    [state.users, currentUser?.id]
  )

  const hasSamplePortrait = state.about.portraitSrc.startsWith('/photos/')
  const hasMockAnalytics =
    state.analytics.totalVisits > 0 || state.analytics.totalPhotoViews > 0
  const hasLogs = state.activityLogs.length > 0

  const [options, setOptions] = useState<ClearMockDataOptions>({
    removeSamplePhotos: true,
    resetAnalytics: true,
    removeDemoUsers: true,
    clearActivityLogs: true,
    clearSamplePortrait: false,
  })
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [isClearing, setIsClearing] = useState(false)

  const selectedCount = useMemo(() => {
    let count = 0
    if (options.removeSamplePhotos && samplePhotos.length > 0) count++
    if (options.resetAnalytics && hasMockAnalytics) count++
    if (options.removeDemoUsers && demoUsers.length > 0) count++
    if (options.clearActivityLogs && hasLogs) count++
    if (options.clearSamplePortrait && hasSamplePortrait) count++
    return count
  }, [
    options,
    samplePhotos.length,
    hasMockAnalytics,
    demoUsers.length,
    hasLogs,
    hasSamplePortrait,
  ])

  const totalDetectedCategories =
    (samplePhotos.length > 0 ? 1 : 0) +
    (hasMockAnalytics ? 1 : 0) +
    (demoUsers.length > 0 ? 1 : 0) +
    (hasSamplePortrait ? 1 : 0)

  const handleExecuteClear = async () => {
    setIsClearing(true)
    try {
      const res = await clearMockData(options)
      onNotify(res.message)
      setConfirmOpen(false)
    } finally {
      setIsClearing(false)
    }
  }

  const checklist: {
    key: keyof ClearMockDataOptions
    title: string
    desc: string
    statusLabel: string
    hasData: boolean
    icon: typeof ImageIcon
  }[] = [
    {
      key: 'removeSamplePhotos',
      title: 'Tác phẩm & Ảnh Banner mẫu (/photos/...)',
      desc: `Xóa toàn bộ ${samplePhotos.length} bức ảnh mẫu có sẵn. ${realUploadedPhotosCount} ảnh thật bạn đã tải lên sẽ được giữ nguyên 100%.`,
      statusLabel:
        samplePhotos.length > 0
          ? `Còn ${samplePhotos.length} ảnh mẫu`
          : 'Đã sạch',
      hasData: samplePhotos.length > 0,
      icon: ImageIcon,
    },
    {
      key: 'resetAnalytics',
      title: 'Số liệu thống kê giả lập (Dashboard)',
      desc: `Đưa lượt truy cập (${state.analytics.totalVisits.toLocaleString('vi-VN')}) và lượt xem ảnh (${state.analytics.totalPhotoViews.toLocaleString('vi-VN')}) về 0 để bắt đầu đếm khách thật.`,
      statusLabel: hasMockAnalytics ? 'Có số liệu cần đặt lại' : 'Đã về 0',
      hasData: hasMockAnalytics,
      icon: BarChart3,
    },
    {
      key: 'removeDemoUsers',
      title: 'Tài khoản demo (editor@quanganh.photo)',
      desc: 'Xóa tài khoản Biên tập viên mẫu tạo sẵn khi khởi tạo. Tài khoản bạn đang đăng nhập luôn được bảo vệ.',
      statusLabel:
        demoUsers.length > 0
          ? `Còn ${demoUsers.length} tài khoản demo`
          : 'Đã sạch',
      hasData: demoUsers.length > 0,
      icon: Users,
    },
    {
      key: 'clearSamplePortrait',
      title: 'Ảnh chân dung mẫu phần About (tùy chọn)',
      desc: hasSamplePortrait
        ? `Xóa đường dẫn ảnh chân dung mẫu (${state.about.portraitSrc}) để bạn tải ảnh chân dung thật của mình lên.`
        : 'Hiện không dùng ảnh chân dung mẫu (đã là ảnh thật hoặc đã trống).',
      statusLabel: hasSamplePortrait ? 'Đang dùng ảnh mẫu' : 'Đã sạch',
      hasData: hasSamplePortrait,
      icon: UserCircle2,
    },
    {
      key: 'clearActivityLogs',
      title: 'Nhật ký hoạt động thử nghiệm',
      desc: `Xóa ${state.activityLogs.length} dòng nhật ký cũ trong quá trình cài đặt & thử nghiệm ban đầu.`,
      statusLabel: hasLogs ? `${state.activityLogs.length} dòng nhật ký` : 'Đã sạch',
      hasData: hasLogs,
      icon: FileClock,
    },
  ]

  return (
    <div className="space-y-6">
      {/* Sticky Top Action Bar */}
      <div className="sticky top-[72px] z-10 flex flex-col justify-between gap-4 border border-[#EAEAE6] bg-white/95 p-5 shadow-[0_6px_20px_rgba(0,0,0,0.04)] backdrop-blur-md lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-[16px] font-bold text-[#1F2124]">
              Dọn dữ liệu mẫu trước khi triển khai
            </h3>
            {totalDetectedCategories === 0 ? (
              <span className="inline-flex items-center gap-1 bg-[#F3FAF7] px-2.5 py-0.5 text-[11px] font-semibold text-[#1F7A5A]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Sẵn sàng vận hành
              </span>
            ) : (
              <span className="border border-[#C48F56]/40 bg-[#FCF9F4] px-2.5 py-0.5 text-[11px] font-semibold text-[#966D29]">
                Phát hiện {totalDetectedCategories} nhóm dữ liệu mẫu
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[12.5px] font-light text-[#666662]">
            Xóa vĩnh viễn hình ảnh, thống kê và tài khoản mẫu trong MySQL — không tự tạo lại khi khởi động lại server.
          </p>
        </div>

        <button
          type="button"
          disabled={selectedCount === 0 || isClearing}
          onClick={() => setConfirmOpen(true)}
          className="inline-flex shrink-0 items-center justify-center gap-2 bg-[#B83B3B] px-5 py-2.5 text-[12px] font-semibold tracking-[0.1em] text-white uppercase transition-colors hover:bg-[#962A2A] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <Eraser className="h-4 w-4" />
          Xóa mockdata đã chọn ({selectedCount})
        </button>
      </div>

      {/* Safety Guarantee Banner */}
      <div className="flex items-start gap-3.5 border border-[#DCECE5] bg-[#F3FAF7] px-5 py-4 text-[#1F5E47]">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#1F7A5A]" strokeWidth={1.8} />
        <div className="text-[13px] leading-relaxed">
          <p className="font-semibold text-[#184B38]">
            Dữ liệu thật của bạn luôn được bảo vệ an toàn
          </p>
          <p className="mt-0.5 font-light">
            Thao tác này <strong>không xóa</strong> {realUploadedPhotosCount} ảnh thật bạn đã upload vào <code className="bg-white/70 px-1.5 py-0.5 text-[12px]">/uploads/...</code>, không xóa tên thương hiệu/liên hệ đã cấu hình và không xóa tài khoản quản trị bạn đang đăng nhập ({currentUser?.email}).
          </p>
        </div>
      </div>

      {/* Interactive Checklist */}
      <div className="border border-[#EAEAE6] bg-white">
        <div className="border-b border-[#EAEAE6] px-6 py-4">
          <h4 className="text-[15px] font-bold text-[#1F2124]">
            Chọn các mục dữ liệu mẫu cần xóa khỏi MySQL
          </h4>
        </div>

        <div className="divide-y divide-[#F0F0EC]">
          {checklist.map((item) => {
            const Icon = item.icon
            const checked = options[item.key]
            return (
              <label
                key={item.key}
                className={`flex items-start justify-between gap-4 px-6 py-4.5 transition-colors ${
                  item.hasData
                    ? 'hover:bg-[#FAF9F7] cursor-pointer'
                    : 'opacity-65 cursor-default'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <input
                    type="checkbox"
                    disabled={!item.hasData}
                    checked={item.hasData && checked}
                    onChange={(e) =>
                      setOptions((prev) => ({
                        ...prev,
                        [item.key]: e.target.checked,
                      }))
                    }
                    className="mt-1 h-4 w-4 accent-[#966D29]"
                  />
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-[#F4F3EF] text-[#966D29]">
                    <Icon className="h-4 w-4" strokeWidth={1.8} />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-semibold text-[#1F2124]">
                        {item.title}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[11px] font-medium ${
                          item.hasData
                            ? 'bg-[#FCF9F4] text-[#966D29]'
                            : 'bg-[#F3FAF7] text-[#1F7A5A]'
                        }`}
                      >
                        {item.statusLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-[12.5px] font-light text-[#666662]">
                      {item.desc}
                    </p>
                  </div>
                </div>
              </label>
            )
          })}
        </div>
      </div>

      {/* Preview of Sample Photos to be Removed */}
      {samplePhotos.length > 0 && (
        <div className="border border-[#EAEAE6] bg-white p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h4 className="text-[14.5px] font-bold text-[#1F2124]">
                Danh sách ảnh mẫu sẽ bị gỡ bỏ ({samplePhotos.length})
              </h4>
              <p className="mt-0.5 text-[12px] font-light text-[#666662]">
                Các bức ảnh dưới đây sử dụng nguồn mẫu <code className="bg-[#F4F3EF] px-1 text-[#1F2124]">/photos/...</code>.
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {samplePhotos.map((photo) => (
              <div
                key={photo.id}
                className="overflow-hidden border border-[#EAEAE6] bg-[#FAF9F7]"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#EFEFEB]">
                  <SmartImage
                    src={photo.thumbSrc ?? photo.src}
                    blurDataUrl={photo.blurDataUrl}
                    alt={photo.title.vi}
                    className="h-full w-full object-cover"
                  />
                </div>
                <p className="truncate px-2.5 py-1.5 text-[11px] font-medium text-[#444440]">
                  {photo.title.vi}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Confirmation Dialog (no backdrop close) */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-md flex-col border border-[#EAEAE6] bg-white shadow-2xl">
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#EAEAE6] px-6 py-4">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-[#FDF4F4] text-[#B83B3B]">
                  <AlertTriangle className="h-4.5 w-4.5" strokeWidth={1.9} />
                </div>
                <div>
                  <h3 className="text-[16px] font-bold text-[#1F2124]">
                    Xác nhận xóa mockdata
                  </h3>
                  <p className="mt-0.5 text-[12.5px] font-light text-[#666662]">
                    Dữ liệu mẫu sẽ bị xóa khỏi MySQL ngay lập tức.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                aria-label="Đóng xác nhận"
                className="flex h-8 w-8 items-center justify-center border border-[#E2E2DC] text-[#1F2124] hover:border-[#1F2124] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 text-[13px] leading-relaxed text-[#444440]">
              <p>Hệ thống sẽ thực hiện các thao tác sau trong cơ sở dữ liệu MySQL:</p>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[#1F2124]">
                {options.removeSamplePhotos && samplePhotos.length > 0 && (
                  <li>Xóa {samplePhotos.length} tác phẩm & ảnh Banner mẫu</li>
                )}
                {options.resetAnalytics && hasMockAnalytics && (
                  <li>Đặt lại toàn bộ số liệu thống kê truy cập về 0</li>
                )}
                {options.removeDemoUsers && demoUsers.length > 0 && (
                  <li>Xóa {demoUsers.length} tài khoản demo (editor@quanganh.photo)</li>
                )}
                {options.clearSamplePortrait && hasSamplePortrait && (
                  <li>Xóa đường dẫn ảnh chân dung mẫu phần About</li>
                )}
                {options.clearActivityLogs && hasLogs && (
                  <li>Xóa nhật ký hoạt động cũ</li>
                )}
              </ul>
              <p className="mt-4 text-[12px] text-[#1F7A5A]">
                Ảnh thật trong <code>/uploads/</code>, thương hiệu và tài khoản hiện tại của bạn vẫn giữ nguyên.
              </p>
            </div>

            <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[#EAEAE6] bg-[#FAF9F7] px-6 py-3.5">
              <button
                type="button"
                disabled={isClearing}
                onClick={() => setConfirmOpen(false)}
                className="border border-[#E2E2DC] bg-white px-4 py-2 text-[12px] font-semibold text-[#555552] hover:border-[#1F2124] hover:text-[#1F2124] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={isClearing}
                onClick={() => void handleExecuteClear()}
                className="inline-flex items-center gap-1.5 bg-[#B83B3B] px-5 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#962A2A] disabled:opacity-50 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {isClearing ? 'Đang xóa...' : 'Xác nhận xóa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
