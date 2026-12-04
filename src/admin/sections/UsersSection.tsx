import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Pencil,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  Unlock,
  UserPlus,
  X,
} from 'lucide-react'
import { usePortfolio } from '../../context/PortfolioContext'
import type { AdminRole, AdminUser } from '../../types/cms'

interface UsersSectionProps {
  onNotify: (msg: string) => void
}

type RoleFilter = 'all' | AdminRole | 'inactive'

interface RoleDefinition {
  id: AdminRole
  label: string
  shortDesc: string
  badgeClass: string
  avatarClass: string
  permissions: string[]
}

const ROLE_DEFINITIONS: Record<AdminRole, RoleDefinition> = {
  owner: {
    id: 'owner',
    label: 'Chủ sở hữu',
    shortDesc: 'Toàn quyền quản trị nội dung, thương hiệu, cấu hình và tài khoản.',
    badgeClass: 'bg-[#966D29] text-white',
    avatarClass: 'bg-[#966D29] text-white',
    permissions: [
      'Quản lý Banner, Tác phẩm & Thể loại',
      'Cấu hình thương hiệu, hệ thống & sao lưu',
      'Tạo, phân quyền và khóa tài khoản quản trị',
    ],
  },
  editor: {
    id: 'editor',
    label: 'Biên tập viên',
    shortDesc: 'Biên tập bộ ảnh, bài viết song ngữ và sắp xếp triển lãm.',
    badgeClass: 'bg-[#F5EFE6] text-[#8E5E2A]',
    avatarClass: 'bg-[#F5EFE6] text-[#8E5E2A]',
    permissions: [
      'Tải ảnh, biên tập tiêu đề & câu chuyện VIE/ENG',
      'Quản lý slide Banner và danh mục thể loại',
      'Cập nhật tiểu sử About & ảnh chân dung',
    ],
  },
  viewer: {
    id: 'viewer',
    label: 'Xem báo cáo',
    shortDesc: 'Theo dõi số liệu truy cập và lượt xem tác phẩm trên Dashboard.',
    badgeClass: 'bg-[#EFEFEB] text-[#555552]',
    avatarClass: 'bg-[#EFEFEB] text-[#444440]',
    permissions: [
      'Xem thống kê lưu lượng truy cập 14 ngày',
      'Theo dõi xếp hạng tác phẩm xem nhiều nhất',
      'Không có quyền chỉnh sửa hay xóa dữ liệu',
    ],
  },
}

const ROLE_ORDER: AdminRole[] = ['owner', 'editor', 'viewer']

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'AD'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function formatLoginTimestamp(iso: string): { primary: string; secondary: string } {
  if (!iso) {
    return { primary: 'Chưa đăng nhập', secondary: 'Tài khoản mới tạo' }
  }
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return { primary: 'Chưa xác định', secondary: '' }
  }
  const diffMs = Date.now() - date.getTime()
  const mins = Math.floor(diffMs / 60000)
  let relative = ''
  if (mins < 1) relative = 'Vừa xong'
  else if (mins < 60) relative = `${mins} phút trước`
  else if (mins < 1440) relative = `${Math.floor(mins / 60)} giờ trước`
  else {
    const days = Math.floor(mins / 1440)
    relative = days <= 30 ? `${days} ngày trước` : date.toLocaleDateString('vi-VN')
  }

  const exact = date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  return { primary: relative, secondary: exact }
}

interface MemberFormState {
  mode: 'create' | 'edit'
  userId?: string
  name: string
  email: string
  password: string
  role: AdminRole
  status: 'active' | 'inactive'
}

export function UsersSection({ onNotify }: UsersSectionProps) {
  const { state, currentUser, addUser, updateUser, deleteUser } = usePortfolio()

  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')

  // Member Create / Edit Drawer
  const [memberDrawer, setMemberDrawer] = useState<MemberFormState | null>(null)
  const [showDrawerPassword, setShowDrawerPassword] = useState(false)
  const [drawerError, setDrawerError] = useState<string | null>(null)

  // Password Reset Dialog
  const [passwordTarget, setPasswordTarget] = useState<AdminUser | null>(null)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showResetPassword, setShowResetPassword] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)

  // Delete Confirmation Dialog
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null)

  const counts = useMemo(() => {
    const active = state.users.filter((u) => u.status === 'active').length
    const inactive = state.users.length - active
    const owner = state.users.filter((u) => u.role === 'owner').length
    const editor = state.users.filter((u) => u.role === 'editor').length
    const viewer = state.users.filter((u) => u.role === 'viewer').length
    return { total: state.users.length, active, inactive, owner, editor, viewer }
  }, [state.users])

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return state.users.filter((user) => {
      if (roleFilter === 'inactive' && user.status !== 'inactive') return false
      if (
        roleFilter !== 'all' &&
        roleFilter !== 'inactive' &&
        user.role !== roleFilter
      ) {
        return false
      }
      if (!q) return true
      return (
        user.name.toLowerCase().includes(q) ||
        user.email.toLowerCase().includes(q) ||
        ROLE_DEFINITIONS[user.role].label.toLowerCase().includes(q)
      )
    })
  }, [state.users, roleFilter, searchQuery])

  const openCreateDrawer = () => {
    setDrawerError(null)
    setShowDrawerPassword(false)
    setMemberDrawer({
      mode: 'create',
      name: '',
      email: '',
      password: '',
      role: 'editor',
      status: 'active',
    })
  }

  const openEditDrawer = (user: AdminUser) => {
    setDrawerError(null)
    setShowDrawerPassword(false)
    setMemberDrawer({
      mode: 'edit',
      userId: user.id,
      name: user.name,
      email: user.email,
      password: '',
      role: user.role,
      status: user.status,
    })
  }

  const handleSaveMember = (e: React.FormEvent) => {
    e.preventDefault()
    if (!memberDrawer) return

    const cleanName = memberDrawer.name.trim()
    const cleanEmail = memberDrawer.email.trim().toLowerCase()
    const cleanPass = memberDrawer.password.trim()

    if (!cleanName) {
      setDrawerError('Vui lòng nhập họ và tên thành viên.')
      return
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setDrawerError('Vui lòng nhập địa chỉ email hợp lệ.')
      return
    }

    const duplicate = state.users.some(
      (u) =>
        u.email.toLowerCase() === cleanEmail && u.id !== memberDrawer.userId
    )
    if (duplicate) {
      setDrawerError('Email này đã được gán cho một tài khoản khác.')
      return
    }

    if (memberDrawer.mode === 'create') {
      if (cleanPass.length < 4) {
        setDrawerError('Mật khẩu cần tối thiểu 4 ký tự.')
        return
      }
      addUser({
        name: cleanName,
        email: cleanEmail,
        password: cleanPass,
        role: memberDrawer.role,
        status: memberDrawer.status,
      })
      onNotify(`Đã thêm tài khoản quản trị cho ${cleanName}`)
      setMemberDrawer(null)
      return
    }

    if (memberDrawer.userId) {
      const isEditingSelf = currentUser?.id === memberDrawer.userId
      const patch: Partial<AdminUser> = {
        name: cleanName,
        email: cleanEmail,
      }
      if (!isEditingSelf) {
        patch.role = memberDrawer.role
        patch.status = memberDrawer.status
      }
      if (cleanPass) {
        if (cleanPass.length < 4) {
          setDrawerError('Mật khẩu mới cần tối thiểu 4 ký tự.')
          return
        }
        patch.password = cleanPass
      }
      updateUser(memberDrawer.userId, patch)
      onNotify(`Đã lưu thay đổi cho tài khoản ${cleanName}`)
      setMemberDrawer(null)
    }
  }

  const openPasswordModal = (user: AdminUser) => {
    setPasswordTarget(user)
    setNewPassword('')
    setConfirmPassword('')
    setShowResetPassword(false)
    setPasswordError(null)
  }

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault()
    if (!passwordTarget) return
    const pass = newPassword.trim()
    if (pass.length < 4) {
      setPasswordError('Mật khẩu mới cần tối thiểu 4 ký tự.')
      return
    }
    if (pass !== confirmPassword.trim()) {
      setPasswordError('Mật khẩu xác nhận chưa trùng khớp.')
      return
    }
    updateUser(passwordTarget.id, { password: pass })
    onNotify(`Đã cập nhật mật khẩu cho ${passwordTarget.name}`)
    setPasswordTarget(null)
  }

  const handleConfirmDelete = () => {
    if (!deleteTarget) return
    const targetName = deleteTarget.name
    deleteUser(deleteTarget.id)
    setDeleteTarget(null)
    onNotify(`Đã xóa tài khoản ${targetName}`)
  }

  const filterTabs: { id: RoleFilter; label: string; count: number }[] = [
    { id: 'all', label: 'Tất cả', count: counts.total },
    { id: 'owner', label: 'Chủ sở hữu', count: counts.owner },
    { id: 'editor', label: 'Biên tập viên', count: counts.editor },
    { id: 'viewer', label: 'Xem báo cáo', count: counts.viewer },
    ...(counts.inactive > 0
      ? [{ id: 'inactive' as RoleFilter, label: 'Đang khóa', count: counts.inactive }]
      : []),
  ]

  const isEditingSelf = Boolean(
    memberDrawer?.mode === 'edit' && memberDrawer.userId === currentUser?.id
  )

  return (
    <div className="space-y-6">
      {/* Top Studio Roster Header Strip */}
      <div className="flex flex-col justify-between gap-5 border border-[#EAEAE6] bg-white px-6 py-5 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
          <div>
            <p className="text-[12px] font-medium text-[#777772]">
              Tổng tài khoản
            </p>
            <p className="mt-0.5 text-[24px] leading-tight font-bold text-[#111111] tabular-nums">
              {counts.total}
            </p>
          </div>

          <div className="hidden h-9 w-[1px] bg-[#EAEAE6] sm:block" />

          <div>
            <p className="text-[12px] font-medium text-[#777772]">
              Đang hoạt động
            </p>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-[24px] leading-tight font-bold text-[#1F7A5A] tabular-nums">
                {counts.active}
              </span>
              {counts.inactive > 0 && (
                <span className="text-[12px] text-[#9E2B2B] tabular-nums">
                  ({counts.inactive} tạm khóa)
                </span>
              )}
            </div>
          </div>

          <div className="hidden h-9 w-[1px] bg-[#EAEAE6] sm:block" />

          <div>
            <p className="text-[12px] font-medium text-[#777772]">
              Phân bổ vai trò
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[12.5px] text-[#444440] tabular-nums">
              <span>
                <strong className="font-semibold text-[#111111]">
                  {counts.owner}
                </strong>{' '}
                Chủ sở hữu
              </span>
              <span className="text-[#D4D4CE]">/</span>
              <span>
                <strong className="font-semibold text-[#111111]">
                  {counts.editor}
                </strong>{' '}
                Biên tập viên
              </span>
              <span className="text-[#D4D4CE]">/</span>
              <span>
                <strong className="font-semibold text-[#111111]">
                  {counts.viewer}
                </strong>{' '}
                Xem báo cáo
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateDrawer}
          className="inline-flex shrink-0 items-center justify-center gap-2 bg-[#966D29] px-5 py-3 text-[12px] font-semibold tracking-[0.08em] text-white transition-colors hover:bg-[#78551D] cursor-pointer"
        >
          <UserPlus className="h-4 w-4" strokeWidth={1.9} />
          Thêm thành viên
        </button>
      </div>

      {/* Main Full-Width Roster Directory */}
      <div className="border border-[#EAEAE6] bg-white">
        {/* Filter & Search Toolbar */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#EAEAE6] px-6 py-4 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-1.5">
            {filterTabs.map((tab) => {
              const active = roleFilter === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRoleFilter(tab.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#966D29] text-white'
                      : 'bg-[#F6F6F4] text-[#555552] hover:bg-[#ECECE7] hover:text-[#111111]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      active ? 'text-[#F6E3BC]' : 'text-[#8E8E88]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="relative w-full lg:w-[280px]">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E8E88]"
              strokeWidth={1.8}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tên hoặc email..."
              className="w-full border border-[#E2E2DC] bg-[#FAFAFA] py-2 pr-8 pl-9 text-[13px] text-[#111111] transition-colors focus:border-[#C48F56] focus:bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E8E88] hover:text-[#111111] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Desktop Table Column Header */}
        <div className="hidden grid-cols-12 items-center gap-4 border-b border-[#F0F0EC] bg-[#FAF9F7] px-6 py-3 text-[11.5px] font-semibold text-[#777772] lg:grid">
          <div className="col-span-4">Thành viên</div>
          <div className="col-span-2">Vai trò</div>
          <div className="col-span-2">Trạng thái</div>
          <div className="col-span-2">Đăng nhập gần nhất</div>
          <div className="col-span-2 text-right">Thao tác</div>
        </div>

        {/* User Rows */}
        {filteredUsers.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Shield className="mx-auto h-7 w-7 text-[#C48F56]/70" strokeWidth={1.6} />
            <p className="mt-3 text-[14.5px] font-semibold text-[#111111]">
              Không tìm thấy tài khoản phù hợp
            </p>
            <p className="mt-1 text-[13px] font-light text-[#666662]">
              Thử đổi bộ lọc hoặc tạo mới tài khoản quản trị cho cộng tác viên.
            </p>
            {(searchQuery || roleFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('')
                  setRoleFilter('all')
                }}
                className="mt-4 border border-[#E2E2DC] bg-white px-4 py-2 text-[12px] font-medium text-[#111111] transition-colors hover:border-[#C48F56] cursor-pointer"
              >
                Xóa bộ lọc
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#F0F0EC]">
            {filteredUsers.map((user) => {
              const isSelf = currentUser?.id === user.id
              const roleDef = ROLE_DEFINITIONS[user.role]
              const loginInfo = formatLoginTimestamp(user.lastLogin)

              return (
                <div
                  key={user.id}
                  className={`grid grid-cols-1 items-center gap-4 px-6 py-4.5 transition-colors hover:bg-[#FCFCFA] lg:grid-cols-12 ${
                    user.status === 'inactive' ? 'opacity-75' : ''
                  }`}
                >
                  {/* Col 1: Identity */}
                  <div className="flex min-w-0 items-center gap-3.5 lg:col-span-4">
                    <div className="relative shrink-0">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-full text-[12.5px] font-bold tracking-[0.04em] ${roleDef.avatarClass}`}
                      >
                        {getInitials(user.name)}
                      </div>
                      <span
                        title={
                          user.status === 'active'
                            ? 'Đang hoạt động'
                            : 'Đang tạm khóa'
                        }
                        className={`absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-white ${
                          user.status === 'active'
                            ? 'bg-[#1F7A5A]'
                            : 'bg-[#B83B3B]'
                        }`}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[14px] font-semibold text-[#111111]">
                          {user.name}
                        </span>
                        {isSelf && (
                          <span className="shrink-0 border border-[#C48F56]/40 bg-[#FCF9F4] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#9A6A35]">
                            Bạn
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[12.5px] font-light text-[#666662]">
                        {user.email}
                      </p>
                    </div>
                  </div>

                  {/* Col 2: Role */}
                  <div className="flex items-center justify-between gap-2 lg:col-span-2 lg:block">
                    <span className="text-[11.5px] font-medium text-[#8E8E88] lg:hidden">
                      Vai trò
                    </span>
                    {isSelf ? (
                      <span
                        className={`inline-flex items-center px-2.5 py-1 text-[11.5px] font-semibold ${roleDef.badgeClass}`}
                      >
                        {roleDef.label}
                      </span>
                    ) : (
                      <select
                        aria-label={`Vai trò của ${user.name}`}
                        value={user.role}
                        onChange={(e) => {
                          const nextRole = e.target.value as AdminRole
                          updateUser(user.id, { role: nextRole })
                          onNotify(
                            `Đã chuyển ${user.name} sang vai trò ${ROLE_DEFINITIONS[nextRole].label}`
                          )
                        }}
                        className="border border-[#E2E2DC] bg-white px-2.5 py-1.5 text-[12.5px] font-medium text-[#111111] transition-colors hover:border-[#C48F56] focus:border-[#C48F56] focus:outline-none cursor-pointer"
                      >
                        {ROLE_ORDER.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_DEFINITIONS[r].label}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {/* Col 3: Status */}
                  <div className="flex items-center justify-between gap-2 lg:col-span-2 lg:block">
                    <span className="text-[11.5px] font-medium text-[#8E8E88] lg:hidden">
                      Trạng thái
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 text-[12.5px] font-medium ${
                        user.status === 'active'
                          ? 'text-[#1F7A5A]'
                          : 'text-[#9E2B2B]'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          user.status === 'active'
                            ? 'bg-[#1F7A5A]'
                            : 'bg-[#B83B3B]'
                        }`}
                      />
                      {user.status === 'active' ? 'Đang hoạt động' : 'Tạm khóa'}
                    </span>
                  </div>

                  {/* Col 4: Last Login */}
                  <div className="flex items-center justify-between gap-2 lg:col-span-2 lg:block">
                    <span className="text-[11.5px] font-medium text-[#8E8E88] lg:hidden">
                      Đăng nhập
                    </span>
                    <div className="text-right lg:text-left">
                      <p className="text-[13px] font-medium text-[#111111] tabular-nums">
                        {loginInfo.primary}
                      </p>
                      {loginInfo.secondary && (
                        <p className="mt-0.5 text-[11.5px] font-light text-[#8E8E88] tabular-nums">
                          {loginInfo.secondary}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Col 5: Clean Single-Row Actions */}
                  <div className="flex items-center justify-end gap-1.5 border-t border-[#F0F0EC] pt-3 lg:col-span-2 lg:border-t-0 lg:pt-0">
                    <button
                      type="button"
                      onClick={() => openEditDrawer(user)}
                      title="Chỉnh sửa thông tin"
                      aria-label={`Chỉnh sửa ${user.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center border border-[#E2E2DC] bg-white text-[#444440] transition-colors hover:border-[#111111] hover:text-[#111111] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={1.8} />
                    </button>

                    <button
                      type="button"
                      onClick={() => openPasswordModal(user)}
                      title="Đặt lại mật khẩu"
                      aria-label={`Đặt lại mật khẩu cho ${user.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center border border-[#E2E2DC] bg-white text-[#444440] transition-colors hover:border-[#C48F56] hover:text-[#C48F56] cursor-pointer"
                    >
                      <KeyRound className="h-3.5 w-3.5" strokeWidth={1.8} />
                    </button>

                    {!isSelf && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const nextStatus =
                              user.status === 'active' ? 'inactive' : 'active'
                            updateUser(user.id, { status: nextStatus })
                            onNotify(
                              nextStatus === 'active'
                                ? `Đã mở khóa tài khoản ${user.name}`
                                : `Đã tạm khóa tài khoản ${user.name}`
                            )
                          }}
                          title={
                            user.status === 'active'
                              ? 'Tạm khóa tài khoản'
                              : 'Mở khóa tài khoản'
                          }
                          aria-label={
                            user.status === 'active'
                              ? `Tạm khóa ${user.name}`
                              : `Mở khóa ${user.name}`
                          }
                          className={`inline-flex h-8 w-8 items-center justify-center border bg-white transition-colors cursor-pointer ${
                            user.status === 'active'
                              ? 'border-[#E2E2DC] text-[#444440] hover:border-[#9A6A35] hover:text-[#9A6A35]'
                              : 'border-[#DCECE5] bg-[#F3FAF7] text-[#1F7A5A] hover:border-[#1F7A5A]'
                          }`}
                        >
                          {user.status === 'active' ? (
                            <Lock className="h-3.5 w-3.5" strokeWidth={1.8} />
                          ) : (
                            <Unlock className="h-3.5 w-3.5" strokeWidth={1.8} />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteTarget(user)}
                          title="Xóa tài khoản"
                          aria-label={`Xóa ${user.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center border border-[#EED8D8] bg-white text-[#B83B3B] transition-colors hover:bg-[#FDF4F4] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Role & Permissions Reference Matrix */}
      <div className="border border-[#EAEAE6] bg-white p-6">
        <div className="flex items-center justify-between gap-4 border-b border-[#F0F0EC] pb-4">
          <div>
            <h3 className="text-[15px] font-bold text-[#111111]">
              Ma trận phân quyền Studio
            </h3>
            <p className="mt-0.5 text-[12.5px] font-light text-[#666662]">
              Phạm vi truy cập tương ứng với từng vai trò trong hệ thống quản trị.
            </p>
          </div>
          <ShieldCheck className="h-5 w-5 shrink-0 text-[#C48F56]" strokeWidth={1.8} />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
          {ROLE_ORDER.map((roleId) => {
            const roleDef = ROLE_DEFINITIONS[roleId]
            return (
              <div
                key={roleId}
                className="flex flex-col justify-between border border-[#EFEFEB] bg-[#FAF9F7] p-4.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex px-2.5 py-0.5 text-[11px] font-semibold ${roleDef.badgeClass}`}
                    >
                      {roleDef.label}
                    </span>
                    <span className="text-[11.5px] text-[#8E8E88] tabular-nums">
                      {counts[roleId]} thành viên
                    </span>
                  </div>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed font-light text-[#555552]">
                    {roleDef.shortDesc}
                  </p>
                </div>

                <ul className="mt-4 space-y-2 border-t border-[#EAEAE6] pt-3.5">
                  {roleDef.permissions.map((perm) => (
                    <li
                      key={perm}
                      className="flex items-start gap-2 text-[12px] text-[#333330]"
                    >
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C48F56]"
                        strokeWidth={2.2}
                      />
                      <span>{perm}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      </div>

      {/* Create / Edit Member Slide-Over Drawer (no backdrop close) */}
      {memberDrawer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs">
          <form
            onSubmit={handleSaveMember}
            className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#EAEAE6] px-6 py-4.5">
              <div>
                <h3 className="text-[17px] font-bold text-[#111111]">
                  {memberDrawer.mode === 'create'
                    ? 'Thêm thành viên mới'
                    : 'Chỉnh sửa tài khoản'}
                </h3>
                <p className="mt-0.5 text-[12.5px] font-light text-[#666662]">
                  {memberDrawer.mode === 'create'
                    ? 'Cấp tài khoản đăng nhập cho biên tập viên hoặc cộng tác viên.'
                    : 'Cập nhật thông tin hiển thị, vai trò hoặc trạng thái truy cập.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMemberDrawer(null)}
                aria-label="Đóng bảng"
                className="flex h-9 w-9 items-center justify-center border border-[#E2E2DC] text-[#111111] transition-colors hover:border-[#111111] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6">
              {drawerError && (
                <div className="border-l-2 border-[#B83B3B] bg-[#FDF4F4] px-4 py-3 text-[12.5px] text-[#9E2B2B]">
                  {drawerError}
                </div>
              )}

              <div>
                <label
                  htmlFor="member-name"
                  className="block text-[12px] font-semibold text-[#333330]"
                >
                  Họ và tên <span className="text-[#B83B3B]">*</span>
                </label>
                <input
                  id="member-name"
                  required
                  value={memberDrawer.name}
                  onChange={(e) => {
                    setDrawerError(null)
                    setMemberDrawer({ ...memberDrawer, name: e.target.value })
                  }}
                  placeholder="Nguyễn Hoàng Nam"
                  className="mt-1.5 w-full border border-[#E2E2DC] bg-[#FAFAFA] px-3.5 py-2.5 text-[13.5px] text-[#111111] transition-colors focus:border-[#C48F56] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="member-email"
                  className="block text-[12px] font-semibold text-[#333330]"
                >
                  Email đăng nhập <span className="text-[#B83B3B]">*</span>
                </label>
                <input
                  id="member-email"
                  required
                  type="email"
                  value={memberDrawer.email}
                  onChange={(e) => {
                    setDrawerError(null)
                    setMemberDrawer({ ...memberDrawer, email: e.target.value })
                  }}
                  placeholder="curator@studio.photo"
                  className="mt-1.5 w-full border border-[#E2E2DC] bg-[#FAFAFA] px-3.5 py-2.5 text-[13.5px] text-[#111111] transition-colors focus:border-[#C48F56] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="member-password"
                  className="block text-[12px] font-semibold text-[#333330]"
                >
                  {memberDrawer.mode === 'create'
                    ? 'Mật khẩu đăng nhập'
                    : 'Đặt lại mật khẩu (tùy chọn)'}
                  {memberDrawer.mode === 'create' && (
                    <span className="text-[#B83B3B]"> *</span>
                  )}
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="member-password"
                    type={showDrawerPassword ? 'text' : 'password'}
                    required={memberDrawer.mode === 'create'}
                    value={memberDrawer.password}
                    onChange={(e) => {
                      setDrawerError(null)
                      setMemberDrawer({
                        ...memberDrawer,
                        password: e.target.value,
                      })
                    }}
                    placeholder={
                      memberDrawer.mode === 'create'
                        ? 'Tối thiểu 4 ký tự'
                        : 'Để trống nếu giữ nguyên mật khẩu cũ'
                    }
                    className="w-full border border-[#E2E2DC] bg-[#FAFAFA] px-3.5 py-2.5 pr-10 text-[13.5px] text-[#111111] transition-colors focus:border-[#C48F56] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowDrawerPassword((v) => !v)}
                    aria-label={
                      showDrawerPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8E8E88] hover:text-[#111111] cursor-pointer"
                  >
                    {showDrawerPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Interactive Role Selector Cards */}
              <div>
                <span className="block text-[12px] font-semibold text-[#333330]">
                  Vai trò truy cập
                </span>
                {isEditingSelf && (
                  <p className="mt-1 text-[12px] font-light text-[#8E8E88]">
                    Bạn không thể tự thay đổi vai trò của tài khoản đang đăng nhập.
                  </p>
                )}
                <div className="mt-2 space-y-2.5">
                  {ROLE_ORDER.map((roleId) => {
                    const def = ROLE_DEFINITIONS[roleId]
                    const selected = memberDrawer.role === roleId
                    return (
                      <button
                        key={roleId}
                        type="button"
                        disabled={isEditingSelf}
                        onClick={() =>
                          setMemberDrawer({ ...memberDrawer, role: roleId })
                        }
                        className={`flex w-full items-start justify-between gap-3 border p-3.5 text-left transition-colors ${
                          selected
                            ? 'border-[#C48F56] bg-[#FCF9F4]'
                            : 'border-[#E5E5E0] bg-white hover:border-[#C48F56]/55'
                        } ${isEditingSelf ? 'cursor-not-allowed opacity-65' : 'cursor-pointer'}`}
                      >
                        <div>
                          <span className="block text-[13px] font-semibold text-[#111111]">
                            {def.label}
                          </span>
                          <span className="mt-0.5 block text-[12px] font-light text-[#666662]">
                            {def.shortDesc}
                          </span>
                        </div>
                        <span
                          className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border ${
                            selected
                              ? 'border-[#C48F56] bg-[#C48F56] text-white'
                              : 'border-[#D4D4CE] bg-white'
                          }`}
                        >
                          {selected && <Check className="h-3 w-3" strokeWidth={2.5} />}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Status Toggle (Edit mode, non-self) */}
              {memberDrawer.mode === 'edit' && !isEditingSelf && (
                <div className="flex items-center justify-between border border-[#EAEAE6] bg-[#FAF9F7] px-4 py-3.5">
                  <div>
                    <p className="text-[13px] font-semibold text-[#111111]">
                      Trạng thái tài khoản
                    </p>
                    <p className="text-[12px] font-light text-[#666662]">
                      Tài khoản tạm khóa sẽ không thể đăng nhập vào CMS.
                    </p>
                  </div>
                  <div className="inline-flex border border-[#E2E2DC] bg-white">
                    <button
                      type="button"
                      onClick={() =>
                        setMemberDrawer({ ...memberDrawer, status: 'active' })
                      }
                      className={`px-3 py-1.5 text-[11.5px] font-semibold cursor-pointer ${
                        memberDrawer.status === 'active'
                          ? 'bg-[#1F7A5A] text-white'
                          : 'text-[#666662]'
                      }`}
                    >
                      Hoạt động
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setMemberDrawer({ ...memberDrawer, status: 'inactive' })
                      }
                      className={`px-3 py-1.5 text-[11.5px] font-semibold cursor-pointer ${
                        memberDrawer.status === 'inactive'
                          ? 'bg-[#B83B3B] text-white'
                          : 'text-[#666662]'
                      }`}
                    >
                      Tạm khóa
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex shrink-0 items-center justify-end gap-3 border-t border-[#EAEAE6] bg-[#FAF9F7] px-6 py-4">
              <button
                type="button"
                onClick={() => setMemberDrawer(null)}
                className="border border-[#E2E2DC] bg-white px-5 py-2.5 text-[12px] font-semibold text-[#555552] transition-colors hover:border-[#111111] hover:text-[#111111] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="bg-[#966D29] px-6 py-2.5 text-[12px] font-semibold tracking-[0.06em] text-white transition-colors hover:bg-[#78551D] cursor-pointer"
              >
                {memberDrawer.mode === 'create'
                  ? 'Tạo tài khoản'
                  : 'Lưu thay đổi'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Password Reset Dialog (no backdrop close) */}
      {passwordTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleResetPassword}
            className="flex max-h-[90vh] w-full max-w-md flex-col border border-[#EAEAE6] bg-white shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[#EAEAE6] px-6 py-4">
              <div>
                <h3 className="text-[16px] font-bold text-[#111111]">
                  Đặt lại mật khẩu
                </h3>
                <p className="mt-0.5 text-[12px] font-light text-[#666662]">
                  {passwordTarget.name} ({passwordTarget.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPasswordTarget(null)}
                aria-label="Đóng hộp thoại"
                className="flex h-8 w-8 items-center justify-center border border-[#E2E2DC] text-[#111111] hover:border-[#111111] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              {passwordError && (
                <div className="border-l-2 border-[#B83B3B] bg-[#FDF4F4] px-3.5 py-2.5 text-[12.5px] text-[#9E2B2B]">
                  {passwordError}
                </div>
              )}

              <div>
                <label
                  htmlFor="reset-new-password"
                  className="block text-[12px] font-semibold text-[#333330]"
                >
                  Mật khẩu mới
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="reset-new-password"
                    type={showResetPassword ? 'text' : 'password'}
                    required
                    value={newPassword}
                    onChange={(e) => {
                      setPasswordError(null)
                      setNewPassword(e.target.value)
                    }}
                    placeholder="Tối thiểu 4 ký tự"
                    className="w-full border border-[#E2E2DC] bg-[#FAFAFA] px-3.5 py-2.5 pr-10 text-[13.5px] focus:border-[#C48F56] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword((v) => !v)}
                    aria-label={
                      showResetPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8E8E88] hover:text-[#111111] cursor-pointer"
                  >
                    {showResetPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="reset-confirm-password"
                  className="block text-[12px] font-semibold text-[#333330]"
                >
                  Xác nhận mật khẩu mới
                </label>
                <input
                  id="reset-confirm-password"
                  type={showResetPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => {
                    setPasswordError(null)
                    setConfirmPassword(e.target.value)
                  }}
                  placeholder="Nhập lại mật khẩu mới"
                  className="mt-1.5 w-full border border-[#E2E2DC] bg-[#FAFAFA] px-3.5 py-2.5 text-[13.5px] focus:border-[#C48F56] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[#EAEAE6] bg-[#FAF9F7] px-6 py-3.5">
              <button
                type="button"
                onClick={() => setPasswordTarget(null)}
                className="border border-[#E2E2DC] bg-white px-4 py-2 text-[12px] font-semibold text-[#555552] hover:border-[#111111] hover:text-[#111111] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="bg-[#966D29] px-5 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#78551D] cursor-pointer"
              >
                Cập nhật mật khẩu
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Dialog (no backdrop close) */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md border border-[#EAEAE6] bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#EAEAE6] px-6 py-4.5">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-[#FDF4F4] text-[#B83B3B]">
                  <AlertTriangle className="h-4.5 w-4.5" strokeWidth={1.9} />
                </div>
                <div>
                  <h3 className="text-[16px] font-bold text-[#111111]">
                    Xóa tài khoản quản trị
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

            <div className="px-6 py-5 text-[13.5px] leading-relaxed text-[#444440]">
              Bạn chắc chắn muốn xóa tài khoản{' '}
              <strong className="font-semibold text-[#111111]">
                {deleteTarget.name}
              </strong>{' '}
              (<span className="text-[#666662]">{deleteTarget.email}</span>)? Người dùng này sẽ mất quyền truy cập Studio CMS ngay lập tức.
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[#EAEAE6] bg-[#FAF9F7] px-6 py-3.5">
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
                Xóa tài khoản
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
