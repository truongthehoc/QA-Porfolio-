import { useState } from 'react'
import { ArrowLeft, Eye, EyeOff, Lock, Sparkles } from 'lucide-react'
import { usePortfolio } from '../context/PortfolioContext'
import { SmartImage } from '../components/SmartImage'

interface AdminLoginProps {
  onBackToSite: () => void
}

export function AdminLogin({ onBackToSite }: AdminLoginProps) {
  const { state, login } = usePortfolio()
  const [email, setEmail] = useState('admin@quanganh.photo')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const coverPhoto =
    state.photos.find((p) => p.featuredInHero) ?? state.photos[0]

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const result = await login(email, password)
      if (!result.ok) {
        setError(result.message ?? 'Đăng nhập thất bại.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#212428] lg:grid-cols-12">
      {/* Left: Editorial Photography Atmosphere Panel */}
      <div className="relative hidden overflow-hidden lg:col-span-6 lg:flex lg:flex-col lg:justify-between xl:col-span-7">
        {coverPhoto && (
          <SmartImage
            src={coverPhoto.src}
            blurDataUrl={coverPhoto.blurDataUrl}
            priority
            alt={coverPhoto.title.vi}
            className="animate-slow-breathe absolute inset-0 h-full w-full object-cover opacity-75"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#212428] via-[#26292E]/50 to-[#26292E]/30" />

        <div className="relative z-10 p-12">
          <div className="inline-flex items-center gap-2.5 text-white">
            <span className="text-[20px] font-bold tracking-[0.2em] uppercase">
              {state.brand.name}
            </span>
            <span className="h-1.5 w-1.5 rounded-full bg-[#C48F56]" />
            <span className="ml-2 border-l border-white/25 pl-3 text-[11px] font-medium tracking-[0.2em] text-[#C48F56] uppercase">
              Studio CMS
            </span>
          </div>
        </div>

        <div className="relative z-10 max-w-lg p-12">
          <div className="h-[2px] w-10 bg-[#C48F56]" />
          <h1 className="mt-5 text-[34px] leading-[1.2] font-bold tracking-[-0.015em] text-white">
            Không gian giám tuyển & quản trị triển lãm cá nhân.
          </h1>
          <p className="mt-4 text-[14px] leading-[1.8] font-light text-white/75">
            Quản lý bộ sưu tập tác phẩm song ngữ, sắp xếp Banner đầu trang, theo dõi thống kê truy cập và sao lưu dữ liệu thời gian thực.
          </p>
        </div>
      </div>

      {/* Right: Luxury Minimal White Login Panel */}
      <div className="flex flex-col justify-between bg-white px-6 py-10 sm:px-12 lg:col-span-6 lg:px-16 xl:col-span-5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-2 text-[12px] font-medium tracking-[0.1em] text-[#666662] uppercase transition-colors hover:text-[#111111] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.8} />
            Về trang Portfolio
          </button>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F6F6F4] px-3 py-1 text-[10.5px] font-semibold tracking-[0.14em] text-[#C48F56] uppercase">
            <Lock className="h-3 w-3" />
            Admin Portal
          </span>
        </div>

        <div className="mx-auto my-auto w-full max-w-[400px] py-12">
          <span className="text-[11px] font-semibold tracking-[0.22em] text-[#C48F56] uppercase">
            XÁC THỰC QUẢN TRỊ
          </span>
          <h2 className="mt-2.5 text-[30px] font-bold tracking-[-0.015em] text-[#111111]">
            Đăng nhập Studio
          </h2>
          <p className="mt-2 text-[13.5px] font-light text-[#666662]">
            Nhập tài khoản quản trị viên để truy cập bảng điều khiển.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-[11px] font-semibold tracking-[0.12em] text-[#444440] uppercase"
              >
                Email quản trị
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@quanganh.photo"
                className="mt-2 w-full border border-[#E2E2DC] bg-[#FAFAFA] px-4 py-3 text-[14px] text-[#111111] transition-colors focus:border-[#C48F56] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-[11px] font-semibold tracking-[0.12em] text-[#444440] uppercase"
              >
                Mật khẩu
              </label>
              <div className="relative mt-2">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full border border-[#E2E2DC] bg-[#FAFAFA] px-4 py-3 pr-11 text-[14px] text-[#111111] transition-colors focus:border-[#C48F56] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#888882] hover:text-[#111111] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="border-l-2 border-[#B83B3B] bg-[#FDF4F4] px-4 py-2.5 text-[12.5px] text-[#9E2B2B]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[#966D29] py-3.5 text-[12px] font-semibold tracking-[0.18em] text-white uppercase transition-colors duration-300 hover:bg-[#78551D] disabled:opacity-55 cursor-pointer"
            >
              {submitting ? 'Đang xác thực...' : 'Đăng nhập hệ thống'}
            </button>
          </form>

          {/* Discreet Quick-Fill Demo Credential Card */}
          <div className="mt-8 border border-[#EAEAE6] bg-[#F8F8F6] p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.1em] text-[#111111] uppercase">
                <Sparkles className="h-3.5 w-3.5 text-[#C48F56]" />
                Tài khoản mặc định
              </div>
              <button
                type="button"
                onClick={() => {
                  setEmail('admin@quanganh.photo')
                  setPassword('admin123')
                  setError(null)
                }}
                className="text-[11px] font-semibold text-[#C48F56] hover:underline cursor-pointer"
              >
                Điền nhanh
              </button>
            </div>
            <p className="mt-1.5 text-[12px] font-light text-[#666662]">
              Email: <strong className="font-medium text-[#111111]">admin@quanganh.photo</strong> · Mật khẩu:{' '}
              <strong className="font-medium text-[#111111]">admin123</strong>
            </p>
          </div>
        </div>

        <p className="text-[11.5px] font-light text-[#999993]">
          © {state.brand.copyrightYear} {state.brand.name} Studio CMS
        </p>
      </div>
    </div>
  )
}
