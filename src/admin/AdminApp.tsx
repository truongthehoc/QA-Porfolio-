import { useState, useEffect, useCallback } from 'react'
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Eraser,
  FolderOpen,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Sparkles,
  UserCircle2,
  Users,
  X,
} from 'lucide-react'
import { usePortfolio } from '../context/PortfolioContext'
import type { AdminTabId } from '../types/cms'
import { AdminLogin } from './AdminLogin'
import { DashboardSection } from './sections/DashboardSection'
import { BannerSection } from './sections/BannerSection'
import { WorksSection } from './sections/WorksSection'
import { CategoriesSection } from './sections/CategoriesSection'
import { EquipmentSection } from './sections/EquipmentSection'
import { AboutBrandSection } from './sections/AboutBrandSection'
import { UsersSection } from './sections/UsersSection'
import { SystemBackupSection } from './sections/SystemBackupSection'
import { ClearMockDataSection } from './sections/ClearMockDataSection'

interface AdminAppProps {
  onBackToSite: () => void
}

interface NavGroup {
  group: string
  items: {
    id: AdminTabId
    label: string
    subtitle: string
    icon: typeof LayoutDashboard
  }[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    group: 'Tổng quan',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        subtitle: 'Thống kê lưu lượng truy cập, lượt xem tác phẩm và nhật ký hệ thống.',
        icon: LayoutDashboard,
      },
    ],
  },
  {
    group: 'Nội dung trưng bày',
    items: [
      {
        id: 'banner',
        label: 'Quản lý Banner',
        subtitle: 'Chọn lọc, sắp xếp thứ tự và tốc độ chuyển động slide đầu trang.',
        icon: Sparkles,
      },
      {
        id: 'works',
        label: 'Quản lý Tác phẩm',
        subtitle: 'Tải ảnh kéo-thả, biên tập song ngữ VIE/ENG, EXIF và sắp xếp thứ tự.',
        icon: ImageIcon,
      },
      {
        id: 'about',
        label: 'About & Thương hiệu',
        subtitle: 'Chỉnh sửa ảnh chân dung, tiểu sử, 3 chỉ số thống kê và kênh liên hệ.',
        icon: UserCircle2,
      },
      {
        id: 'categories',
        label: 'Thể loại ảnh',
        subtitle: 'Thêm mới, chỉnh sửa tên song ngữ hoặc ẩn/hiện các danh mục ảnh.',
        icon: FolderOpen,
      },
      {
        id: 'equipment',
        label: 'Danh mục Thiết bị',
        subtitle: 'Quản lý danh sách Máy ảnh và Ống kính (Lens) để chọn nhanh khi thêm tác phẩm.',
        icon: Camera,
      },
    ],
  },
  {
    group: 'Quản trị hệ thống',
    items: [
      {
        id: 'users',
        label: 'Người dùng',
        subtitle: 'Quản lý tài khoản quản trị viên, phân quyền và đổi mật khẩu.',
        icon: Users,
      },
      {
        id: 'system',
        label: 'Cấu hình hệ thống',
        subtitle: 'Cập nhật thương hiệu hiển thị trên Header, thiết lập vận hành website, tối ưu ảnh và sao lưu dữ liệu.',
        icon: Settings,
      },
      {
        id: 'mockdata',
        label: 'Xóa mockdata',
        subtitle: 'Dọn sạch ảnh mẫu, thống kê giả lập và tài khoản demo trong MySQL để sẵn sàng triển khai thực tế.',
        icon: Eraser,
      },
    ],
  },
]

function getUserInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'AD'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function AdminApp({ onBackToSite }: AdminAppProps) {
  const {
    state,
    currentUser,
    isLoading,
    hasLoadedFromServer,
    serverHealth,
    refreshHealth,
    logout,
    storageError,
    clearStorageError,
  } = usePortfolio()
  const [activeTab, setActiveTab] = useState<AdminTabId>('dashboard')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (!hasLoadedFromServer && !state.brand.name) return
    document.title = state.brand.name
      ? `${state.brand.name} — Studio Admin CMS`
      : 'Studio Admin CMS'
  }, [hasLoadedFromServer, state.brand.name])

  useEffect(() => {
    if (!serverHealth) {
      void refreshHealth()
    }
  }, [serverHealth, refreshHealth])

  const notify = useCallback((message: string) => {
    setToast(message)
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3200)
    return () => window.clearTimeout(timer)
  }, [toast])

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#212428] text-white">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/15 border-t-[#DFB76C]" />
        <p className="mt-4 text-[11.5px] font-medium tracking-[0.2em] text-[#DFB76C] uppercase">
          Đang tải Studio CMS...
        </p>
      </div>
    )
  }

  if (!currentUser) {
    return <AdminLogin onBackToSite={onBackToSite} />
  }

  const allItems = NAV_GROUPS.flatMap((g) => g.items)
  const currentMeta =
    allItems.find((i) => i.id === activeTab) ?? allItems[0]

  const renderSidebarContent = (showCloseButton = false) => (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#2E3137] via-[#26292E] to-[#1E2025] text-white">
      {/* Studio Brand Header */}
      <div className="flex h-[72px] items-center justify-between gap-2 border-b border-white/10 px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            title={state.brand.name}
            className="truncate text-[17px] font-bold tracking-[0.18em] text-[#E09B54] uppercase"
          >
            {state.brand.name}
          </span>
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#DFB76C]" />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="border border-[#DFB76C]/45 bg-[#DFB76C]/12 px-2 py-0.5 text-[9.5px] font-semibold tracking-[0.16em] text-[#EED199] uppercase">
            CMS
          </span>
          {showCloseButton && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Đóng menu quản trị"
              className="flex h-8 w-8 items-center justify-center border border-white/20 text-[#D0D3D9] transition-colors hover:border-[#DFB76C] hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 space-y-6 overflow-y-auto px-4 py-6">
        {NAV_GROUPS.map((group) => (
          <div key={group.group}>
            <p className="px-3 text-[10px] font-semibold tracking-[0.2em] text-[#9EA3AC] uppercase">
              {group.group}
            </p>
            <div className="mt-2.5 space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon
                const active = activeTab === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id)
                      setMobileMenuOpen(false)
                      window.scrollTo({ top: 0 })
                    }}
                    className={`relative flex w-full items-center gap-3 px-3 py-2.5 text-left text-[13px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#C89B4F]/18 text-white'
                        : 'text-[#D0D3D9] hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    {active && (
                      <span className="absolute inset-y-1.5 left-0 w-[3px] bg-[#DFB76C]" />
                    )}
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-[#E5C17A]' : 'text-[#9EA3AC]'
                      }`}
                      strokeWidth={1.8}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom: Curved Metallic User Avatar Footer */}
      <div className="relative px-4 pt-3 pb-5">
        {/* Subtle Curved Gold-Silver Divider Arc */}
        <svg
          aria-hidden="true"
          viewBox="0 0 264 18"
          preserveAspectRatio="none"
          className="pointer-events-none mb-3 h-3.5 w-full overflow-visible"
        >
          <path
            d="M 4 14 Q 132 1 260 14"
            fill="none"
            stroke="rgba(223,183,108,0.32)"
            strokeWidth="1"
          />
        </svg>

        <div className="flex items-center justify-between gap-2.5 rounded-full border border-white/12 bg-gradient-to-r from-white/[0.09] via-white/[0.05] to-white/[0.03] py-2 pr-2.5 pl-2 shadow-[0_10px_26px_rgba(0,0,0,0.24),inset_0_1px_0_rgba(255,255,255,0.09)]">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative shrink-0">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#F2D79A] via-[#DFB76C] to-[#966D29] text-[12px] font-bold tracking-[0.04em] text-[#1E2025] ring-2 ring-[#DFB76C]/35 ring-offset-2 ring-offset-[#23262B] shadow-md uppercase">
                {getUserInitials(currentUser.name)}
              </div>
              <span
                aria-hidden="true"
                className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full bg-[#34D399] ring-2 ring-[#23262B]"
              />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-white">
                {currentUser.name}
              </p>
              <p className="truncate text-[11px] text-[#B8BCC4]">
                {currentUser.role === 'owner'
                  ? 'Chủ sở hữu'
                  : currentUser.role === 'editor'
                    ? 'Biên tập viên'
                    : 'Xem báo cáo'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            title="Đăng xuất"
            aria-label="Đăng xuất"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.07] text-[#D0D3D9] transition-all duration-200 hover:bg-[#966D29] hover:text-white cursor-pointer"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-[#F4F3EF] text-[#1F2124]">
      {/* Desktop & Split-Pane Obsidian Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[244px] md:block xl:w-[264px]">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="h-full w-[264px]">
            {renderSidebarContent(true)}
          </div>
          <div className="flex-1 bg-black/50 backdrop-blur-xs" />
        </div>
      )}

      {/* Main Studio Workspace */}
      <div className="flex min-w-0 flex-1 flex-col md:pl-[244px] xl:pl-[264px]">
        {/* Sticky Architectural Top Bar */}
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-[#EAEAE6] bg-white/95 px-5 backdrop-blur-md sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở menu quản trị"
              className="flex h-9 w-9 items-center justify-center border border-[#E5E5E0] text-[#111111] md:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-[18px] font-bold tracking-[-0.01em] text-[#111111] sm:text-[20px]">
                  {currentMeta.label}
                </h1>
                <span className="inline-flex max-w-[140px] items-center gap-1.5 border border-[#EAEAE6] bg-[#F8F8F6] px-2 py-0.5 text-[10px] font-semibold tracking-[0.12em] text-[#555552] uppercase md:hidden">
                  <span className="truncate">{state.brand.name}</span>
                  <span className="h-1 w-1 shrink-0 rounded-full bg-[#C48F56]" />
                </span>
              </div>
              <p className="hidden text-[12px] font-light text-[#666662] md:block">
                {currentMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`hidden items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium sm:inline-flex ${
                serverHealth?.dbConnected
                  ? 'border-[#DCECE5] bg-[#F3FAF7] text-[#1F7A5A]'
                  : 'border-[#EED8D8] bg-[#FDF4F4] text-[#9E2B2B]'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  serverHealth?.dbConnected ? 'bg-[#1F7A5A]' : 'bg-[#B83B3B]'
                }`}
              />
              {serverHealth?.dbConnected ? 'MySQL đã kết nối' : 'Chưa kết nối MySQL'}
            </span>

            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-1.5 border border-[#C89B4F]/55 bg-white px-3.5 py-2 text-[11px] font-semibold tracking-[0.1em] text-[#78551D] uppercase transition-colors hover:border-[#966D29] hover:bg-[#966D29] hover:text-white cursor-pointer"
            >
              Về trang chủ
            </button>
          </div>
        </header>

        {/* Storage Warning Banner (if browser quota reached) */}
        {storageError && (
          <div className="mx-5 mt-5 flex items-center justify-between gap-3 border border-[#EED8D8] bg-[#FDF4F4] px-4 py-3 text-[12.5px] text-[#9E2B2B] sm:mx-8">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{storageError}</span>
            </div>
            <button
              type="button"
              onClick={clearStorageError}
              className="p-1 hover:opacity-70 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Active Module Content */}
        <main className="mx-auto w-full max-w-[1380px] flex-1 p-5 sm:p-8">
          {activeTab === 'dashboard' && (
            <DashboardSection onNavigateTab={setActiveTab} />
          )}
          {activeTab === 'banner' && <BannerSection onNotify={notify} />}
          {activeTab === 'works' && (
            <WorksSection onNotify={notify} onNavigateTab={setActiveTab} />
          )}
          {activeTab === 'categories' && <CategoriesSection onNotify={notify} />}
          {activeTab === 'equipment' && <EquipmentSection onNotify={notify} />}
          {activeTab === 'about' && <AboutBrandSection onNotify={notify} />}
          {activeTab === 'users' && <UsersSection onNotify={notify} />}
          {activeTab === 'system' && <SystemBackupSection onNotify={notify} />}
          {activeTab === 'mockdata' && (
            <ClearMockDataSection onNotify={notify} />
          )}
        </main>
      </div>

      {/* Floating Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 border border-[#DFB76C]/45 bg-[#26292E] px-5 py-3.5 text-[12.5px] font-medium text-white shadow-2xl">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#E5C17A]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  )
}
