import { useMemo, useState } from 'react'
import {
  Activity,
  Eye,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Layers,
  TrendingUp,
  Users,
} from 'lucide-react'
import { usePortfolio } from '../../context/PortfolioContext'
import { SmartImage } from '../../components/SmartImage'
import type { AdminTabId } from '../../types/cms'

interface DashboardSectionProps {
  onNavigateTab: (tab: AdminTabId) => void
}

function formatTimeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return 'Vừa xong'
  if (mins < 60) return `${mins} phút trước`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} giờ trước`
  const days = Math.floor(hours / 24)
  return `${days} ngày trước`
}

export function DashboardSection({ onNavigateTab }: DashboardSectionProps) {
  const { state } = usePortfolio()
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)

  const featuredCount = state.photos.filter((p) => p.featuredInHero).length
  const visibleCategoriesCount = state.categories.filter(
    (c) => !c.isSystem && c.visible
  ).length
  const activeUsersCount = state.users.filter((u) => u.status === 'active').length

  const daily = state.analytics.daily
  const maxVisits = Math.max(...daily.map((d) => d.visits), 1)
  const last7Visits = daily.slice(-7).reduce((sum, d) => sum + d.visits, 0)
  const prev7Visits = daily.slice(0, 7).reduce((sum, d) => sum + d.visits, 0)
  const growthPct =
    prev7Visits > 0
      ? Math.round(((last7Visits - prev7Visits) / prev7Visits) * 100)
      : 12

  const topPhotos = useMemo(() => {
    return [...state.photos]
      .map((p) => ({
        ...p,
        views: state.analytics.photoViewsById[p.id] ?? 0,
      }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 5)
  }, [state.photos, state.analytics.photoViewsById])

  const categoryBreakdown = useMemo(() => {
    const customCats = state.categories.filter((c) => !c.isSystem)
    const total = Math.max(state.photos.length, 1)
    return customCats.map((cat) => {
      const count = state.photos.filter((p) => p.category === cat.id).length
      const views = state.photos
        .filter((p) => p.category === cat.id)
        .reduce(
          (sum, p) => sum + (state.analytics.photoViewsById[p.id] ?? 0),
          0
        )
      return {
        ...cat,
        count,
        views,
        pct: Math.round((count / total) * 100),
      }
    })
  }, [state.categories, state.photos, state.analytics.photoViewsById])

  const totalLangHits = Math.max(
    state.analytics.langBreakdown.vi + state.analytics.langBreakdown.en,
    1
  )
  const viPct = Math.round(
    (state.analytics.langBreakdown.vi / totalLangHits) * 100
  )
  const enPct = 100 - viPct

  // SVG Smooth Area Chart coordinates
  const chartW = 640
  const chartH = 210
  const padX = 24
  const padY = 20

  const points = daily.map((d, idx) => {
    const x =
      padX + (idx / Math.max(daily.length - 1, 1)) * (chartW - padX * 2)
    const y =
      chartH - padY - (d.visits / (maxVisits * 1.15)) * (chartH - padY * 2)
    return { x, y, ...d }
  })

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ')

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${chartH - padY} L ${points[0].x.toFixed(1)} ${chartH - padY} Z`
      : ''

  const activePoint =
    hoveredIdx !== null ? points[hoveredIdx] : points[points.length - 1]

  const kpis = [
    {
      label: 'Tổng lượt truy cập',
      value: state.analytics.totalVisits.toLocaleString('vi-VN'),
      sub: `${growthPct >= 0 ? '+' : ''}${growthPct}% so với 7 ngày trước`,
      icon: TrendingUp,
      accent: 'text-[#1F7A5A]',
      tab: 'dashboard' as AdminTabId,
    },
    {
      label: 'Lượt xem tác phẩm',
      value: state.analytics.totalPhotoViews.toLocaleString('vi-VN'),
      sub: 'Ghi nhận tự động khi mở Lightbox',
      icon: Eye,
      accent: 'text-[#C48F56]',
      tab: 'works' as AdminTabId,
    },
    {
      label: 'Tác phẩm / Banner',
      value: `${state.photos.length} / ${featuredCount}`,
      sub: `${visibleCategoriesCount} thể loại đang hiển thị`,
      icon: ImageIcon,
      accent: 'text-[#111111]',
      tab: 'banner' as AdminTabId,
    },
    {
      label: 'Tài khoản quản trị',
      value: String(activeUsersCount),
      sub: `${state.users.length} tài khoản trong hệ thống`,
      icon: Users,
      accent: 'text-[#111111]',
      tab: 'users' as AdminTabId,
    },
  ]

  return (
    <div className="space-y-7">
      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={() => onNavigateTab(kpi.tab)}
              className="group relative flex flex-col justify-between border border-[#EAEAE6] bg-white p-6 text-left transition-all duration-300 hover:border-[#C48F56]/55 hover:shadow-[0_12px_32px_rgba(0,0,0,0.04)] cursor-pointer"
            >
              <span className="absolute left-0 top-6 h-7 w-[2px] bg-[#C48F56] opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold tracking-[0.14em] text-[#777772] uppercase">
                  {kpi.label}
                </span>
                <div className="flex h-8 w-8 items-center justify-center bg-[#F6F6F4] text-[#C48F56]">
                  <Icon className="h-4 w-4" strokeWidth={1.8} />
                </div>
              </div>
              <div className="mt-4 text-[30px] leading-none font-bold tracking-tight text-[#111111] tabular-nums">
                {kpi.value}
              </div>
              <p className={`mt-2.5 text-[12px] font-normal ${kpi.accent}`}>
                {kpi.sub}
              </p>
            </button>
          )
        })}
      </div>

      {/* Main Analytics Grid: 14-Day Traffic Chart + Category & Language Mix */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* 14-Day Traffic Chart */}
        <div className="border border-[#EAEAE6] bg-white p-6 xl:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h3 className="text-[16px] font-bold text-[#111111]">
                Lưu lượng truy cập 14 ngày gần nhất
              </h3>
              <p className="mt-1 text-[12.5px] font-light text-[#666662]">
                Theo dõi lượt truy cập trang Portfolio và tương tác xem ảnh theo ngày.
              </p>
            </div>
            {activePoint && (
              <div className="border border-[#EAEAE6] bg-[#FAFAFA] px-3.5 py-2 text-right tabular-nums">
                <span className="block text-[10.5px] font-semibold tracking-[0.12em] text-[#C48F56] uppercase">
                  Ngày {activePoint.label}
                </span>
                <span className="text-[13px] font-semibold text-[#111111]">
                  {activePoint.visits} truy cập · {activePoint.photoViews} xem ảnh
                </span>
              </div>
            )}
          </div>

          <div className="mt-6 w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH + 22}`}
              className="h-[235px] w-full min-w-[520px]"
            >
              <defs>
                <linearGradient id="goldAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#C48F56" stopOpacity="0.26" />
                  <stop offset="100%" stopColor="#C48F56" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Horizontal Guidelines */}
              {[0, 0.33, 0.66, 1].map((step) => {
                const y = padY + step * (chartH - padY * 2)
                return (
                  <line
                    key={step}
                    x1={padX}
                    x2={chartW - padX}
                    y1={y}
                    y2={y}
                    stroke="#EFEFEB"
                    strokeDasharray="3 4"
                  />
                )
              })}

              {/* Area Fill + Gold Line */}
              <path d={areaPath} fill="url(#goldAreaGrad)" />
              <path
                d={linePath}
                fill="none"
                stroke="#C48F56"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Interactive Data Points */}
              {points.map((pt, idx) => {
                const isActive =
                  hoveredIdx === idx ||
                  (hoveredIdx === null && idx === points.length - 1)
                return (
                  <g
                    key={pt.date}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={pt.x - 18}
                      y={0}
                      width={36}
                      height={chartH}
                      fill="transparent"
                    />
                    {isActive && (
                      <line
                        x1={pt.x}
                        x2={pt.x}
                        y1={pt.y}
                        y2={chartH - padY}
                        stroke="#C48F56"
                        strokeOpacity="0.4"
                        strokeDasharray="2 3"
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isActive ? 5 : 3}
                      fill={isActive ? '#292C31' : '#FFFFFF'}
                      stroke="#C48F56"
                      strokeWidth="2"
                    />
                    {(idx % 2 === 0 || idx === points.length - 1) && (
                      <text
                        x={pt.x}
                        y={chartH + 10}
                        textAnchor="middle"
                        className="fill-[#8E8E88] text-[10px]"
                      >
                        {pt.label}
                      </text>
                    )}
                  </g>
                )
              })}
            </svg>
          </div>
        </div>

        {/* Right Side: Category Distribution & Language Split */}
        <div className="flex flex-col gap-6 xl:col-span-4">
          <div className="border border-[#EAEAE6] bg-white p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-bold text-[#111111]">
                Phân bổ theo thể loại
              </h3>
              <FolderOpen className="h-4 w-4 text-[#C48F56]" strokeWidth={1.8} />
            </div>

            <div className="mt-5 space-y-4">
              {categoryBreakdown.map((cat) => (
                <div key={cat.id}>
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="font-medium text-[#111111]">
                      {cat.shortLabel.vi}
                    </span>
                    <span className="text-[#666662] tabular-nums">
                      {cat.count} ảnh · {cat.views} xem
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden bg-[#F0F0EC]">
                    <div
                      className="h-full bg-[#C48F56] transition-all duration-500"
                      style={{ width: `${Math.max(cat.pct, 6)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-[#EAEAE6] bg-white p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-bold text-[#111111]">
                Tỷ lệ ngôn ngữ truy cập
              </h3>
              <Globe className="h-4 w-4 text-[#C48F56]" strokeWidth={1.8} />
            </div>
            <div className="mt-4 flex h-2.5 w-full overflow-hidden bg-[#EFEFEB]">
              <div
                className="bg-[#292C31] transition-all duration-500"
                style={{ width: `${viPct}%` }}
              />
              <div
                className="bg-[#C48F56] transition-all duration-500"
                style={{ width: `${enPct}%` }}
              />
            </div>
            <div className="mt-3 flex items-center justify-between text-[12px] tabular-nums">
              <span className="flex items-center gap-2 text-[#111111]">
                <span className="h-2 w-2 rounded-full bg-[#292C31]" />
                Tiếng Việt (VIE): <strong>{viPct}%</strong>
              </span>
              <span className="flex items-center gap-2 text-[#666662]">
                <span className="h-2 w-2 rounded-full bg-[#C48F56]" />
                English (ENG): <strong>{enPct}%</strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Top Viewed Works & Activity Log */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Top Viewed Works */}
        <div className="border border-[#EAEAE6] bg-white p-6 xl:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[16px] font-bold text-[#111111]">
                Tác phẩm được xem nhiều nhất
              </h3>
              <p className="mt-0.5 text-[12px] font-light text-[#666662]">
                Xếp hạng theo số lượt mở xem chi tiết trên Portfolio.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('works')}
              className="text-[11px] font-semibold tracking-[0.12em] text-[#C48F56] uppercase hover:text-[#111111] cursor-pointer"
            >
              Quản lý tất cả →
            </button>
          </div>

          <div className="mt-5 divide-y divide-[#F0F0EC]">
            {topPhotos.map((photo, idx) => {
              const catLabel =
                state.categories.find((c) => c.id === photo.category)
                  ?.shortLabel.vi ?? photo.category
              return (
                <div
                  key={photo.id}
                  className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="w-5 text-[12px] font-semibold text-[#999993] tabular-nums">
                      0{idx + 1}
                    </span>
                    <SmartImage
                      src={photo.thumbSrc ?? photo.src}
                      blurDataUrl={photo.blurDataUrl}
                      alt={photo.title.vi}
                      className="h-11 w-14 shrink-0 object-cover bg-[#F0F0EC]"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold text-[#111111]">
                        {photo.title.vi}
                      </p>
                      <p className="truncate text-[11.5px] font-light text-[#777772]">
                        {catLabel} · {photo.location.vi}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-[#111111] tabular-nums">
                    <Eye className="h-3.5 w-3.5 text-[#C48F56]" />
                    {photo.views}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Recent Activity Audit Log */}
        <div className="border border-[#EAEAE6] bg-white p-6 xl:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[16px] font-bold text-[#111111]">
                Nhật ký hoạt động
              </h3>
              <p className="mt-0.5 text-[12px] font-light text-[#666662]">
                Các thao tác cập nhật mới nhất trong Studio CMS.
              </p>
            </div>
            <Activity className="h-4 w-4 text-[#C48F56]" strokeWidth={1.8} />
          </div>

          <div className="mt-5 space-y-4">
            {state.activityLogs.slice(0, 6).map((log) => (
              <div
                key={log.id}
                className="flex items-start gap-3 border-l-2 border-[#EAEAE6] pl-3.5 transition-colors hover:border-[#C48F56]"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] leading-snug text-[#111111]">
                    {log.action}
                  </p>
                  <p className="mt-1 flex items-center gap-2 text-[11px] font-light text-[#8E8E88]">
                    <span className="font-medium text-[#666662]">
                      {log.actor}
                    </span>
                    <span>·</span>
                    <span>{formatTimeAgo(log.timestamp)}</span>
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-[#F0F0EC] pt-4 text-[11.5px] text-[#777772]">
            <span className="flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 text-[#C48F56]" />
              Đồng bộ thời gian thực đang bật
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('system')}
              className="font-semibold text-[#111111] hover:text-[#C48F56] cursor-pointer"
            >
              Cấu hình
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
