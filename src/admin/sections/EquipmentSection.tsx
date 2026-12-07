import { useMemo, useState } from 'react'
import {
  Aperture,
  Camera,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react'
import { usePortfolio } from '../../context/PortfolioContext'
import type { EquipmentItem, EquipmentType } from '../../types/cms'

interface EquipmentSectionProps {
  onNotify: (msg: string) => void
}

interface EquipmentColumnProps {
  type: EquipmentType
  title: string
  subtitle: string
  placeholder: string
  emptyText: string
  icon: typeof Camera
  items: EquipmentItem[]
  usageByName: Record<string, number>
  onAdd: (name: string) => Promise<{ ok: boolean; message?: string }>
  onUpdate: (
    id: string,
    name: string
  ) => Promise<{ ok: boolean; message?: string }>
  onDelete: (item: EquipmentItem) => Promise<void>
}

function EquipmentColumn({
  type,
  title,
  subtitle,
  placeholder,
  emptyText,
  icon: Icon,
  items,
  usageByName,
  onAdd,
  onUpdate,
  onDelete,
}: EquipmentColumnProps) {
  const [newName, setNewName] = useState('')
  const [addError, setAddError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')
  const [editError, setEditError] = useState<string | null>(null)

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = newName.trim()
    if (!trimmed) {
      setAddError(`Vui lòng nhập tên ${type === 'lens' ? 'ống kính' : 'máy ảnh'}.`)
      return
    }
    setIsSubmitting(true)
    setAddError(null)
    try {
      const res = await onAdd(trimmed)
      if (res.ok) {
        setNewName('')
      } else {
        setAddError(res.message || 'Không thể thêm thiết bị.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const startEdit = (item: EquipmentItem) => {
    setEditingId(item.id)
    setEditValue(item.name)
    setEditError(null)
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditValue('')
    setEditError(null)
  }

  const handleSaveEdit = async (id: string) => {
    const trimmed = editValue.trim()
    if (!trimmed) {
      setEditError('Tên thiết bị không được để trống.')
      return
    }
    setIsSubmitting(true)
    setEditError(null)
    try {
      const res = await onUpdate(id, trimmed)
      if (res.ok) {
        cancelEdit()
      } else {
        setEditError(res.message || 'Không thể cập nhật thiết bị.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col border border-[#EAEAE6] bg-white">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-[#EAEAE6] px-6 py-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-[#FAF6EE] text-[#966D29]">
            <Icon className="h-5 w-5" strokeWidth={1.8} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-[16px] font-bold text-[#111111]">{title}</h3>
              <span className="bg-[#EFEFEB] px-2 py-0.5 text-[11px] font-semibold text-[#555552] tabular-nums">
                {items.length}
              </span>
            </div>
            <p className="mt-0.5 text-[12.5px] font-light text-[#666662]">
              {subtitle}
            </p>
          </div>
        </div>
      </div>

      {/* Quick Add Form */}
      <form
        onSubmit={(e) => void handleCreate(e)}
        className="border-b border-[#F0F0EC] bg-[#FAF9F7] px-6 py-4"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <input
            value={newName}
            onChange={(e) => {
              setNewName(e.target.value)
              if (addError) setAddError(null)
            }}
            placeholder={placeholder}
            className="min-w-0 flex-1 border border-[#E2E2DC] bg-white px-3.5 py-2 text-[13.5px] text-[#111111] focus:border-[#C48F56] focus:outline-none"
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 bg-[#966D29] px-4 py-2 text-[11.5px] font-semibold tracking-[0.12em] text-white uppercase transition-colors hover:bg-[#78551D] disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
            Thêm mới
          </button>
        </div>
        {addError && (
          <p className="mt-2 text-[12px] text-[#B83B3B]">{addError}</p>
        )}
      </form>

      {/* Equipment List */}
      <div className="flex-1 p-6">
        {items.length === 0 ? (
          <div className="border border-dashed border-[#DCDCD6] bg-[#FAFAFA] px-5 py-10 text-center">
            <Icon
              className="mx-auto h-6 w-6 text-[#C48F56]/70"
              strokeWidth={1.6}
            />
            <p className="mt-2.5 text-[13.5px] font-semibold text-[#111111]">
              {emptyText}
            </p>
            <p className="mt-1 text-[12px] font-light text-[#666662]">
              Nhập tên ở ô phía trên để thêm vào danh mục chọn nhanh khi đăng ảnh.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {items.map((item) => {
              const isEditing = editingId === item.id
              const usageCount = usageByName[item.name.toLowerCase()] ?? 0

              return (
                <div
                  key={item.id}
                  className="border border-[#EAEAE6] bg-[#FCFCFB] px-4 py-3 transition-colors hover:border-[#C48F56]/50"
                >
                  {isEditing ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <input
                          value={editValue}
                          onChange={(e) => {
                            setEditValue(e.target.value)
                            if (editError) setEditError(null)
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              void handleSaveEdit(item.id)
                            } else if (e.key === 'Escape') {
                              cancelEdit()
                            }
                          }}
                          autoFocus
                          className="min-w-0 flex-1 border border-[#DCDCD6] bg-white px-3 py-1.5 text-[13.5px] focus:border-[#C48F56] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => void handleSaveEdit(item.id)}
                          className="inline-flex items-center gap-1 bg-[#966D29] px-3 py-1.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#78551D] disabled:opacity-50 cursor-pointer"
                        >
                          <Save className="h-3.5 w-3.5" />
                          Lưu
                        </button>
                        <button
                          type="button"
                          onClick={cancelEdit}
                          className="inline-flex h-8 w-8 items-center justify-center border border-[#E2E2DC] bg-white text-[#555552] hover:border-[#111111] cursor-pointer"
                          title="Hủy"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {editError && (
                        <p className="text-[12px] text-[#B83B3B]">{editError}</p>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-semibold text-[#111111]">
                          {item.name}
                        </p>
                        <p className="mt-0.5 text-[11.5px] font-light text-[#777772] tabular-nums">
                          Đang gắn trên {usageCount} tác phẩm
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          className="inline-flex h-8 w-8 items-center justify-center border border-[#E2E2DC] bg-white text-[#111111] transition-colors hover:border-[#C48F56] cursor-pointer"
                          title="Đổi tên thiết bị"
                          aria-label={`Đổi tên ${item.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDelete(item)}
                          className="inline-flex h-8 w-8 items-center justify-center border border-[#EED8D8] bg-white text-[#B83B3B] transition-colors hover:bg-[#FDF4F4] cursor-pointer"
                          title="Xóa khỏi danh mục"
                          aria-label={`Xóa ${item.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export function EquipmentSection({ onNotify }: EquipmentSectionProps) {
  const { state, addEquipment, updateEquipment, deleteEquipment } =
    usePortfolio()

  const cameras = useMemo(
    () => (state.equipment ?? []).filter((e) => e.type === 'camera'),
    [state.equipment]
  )
  const lenses = useMemo(
    () => (state.equipment ?? []).filter((e) => e.type === 'lens'),
    [state.equipment]
  )

  const cameraUsage = useMemo(() => {
    const map: Record<string, number> = {}
    for (const p of state.photos) {
      const key = p.camera.trim().toLowerCase()
      if (key) map[key] = (map[key] ?? 0) + 1
    }
    return map
  }, [state.photos])

  const lensUsage = useMemo(() => {
    const map: Record<string, number> = {}
    for (const p of state.photos) {
      const key = p.lens.trim().toLowerCase()
      if (key) map[key] = (map[key] ?? 0) + 1
    }
    return map
  }, [state.photos])

  return (
    <div className="space-y-6">
      {/* Summary Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border border-[#EAEAE6] bg-white p-5">
        <div className="flex flex-wrap items-center gap-x-7 gap-y-2.5">
          <div>
            <p className="text-[11.5px] font-medium text-[#777772]">
              Thân máy (Máy ảnh)
            </p>
            <p className="text-[22px] leading-tight font-bold text-[#111111] tabular-nums">
              {cameras.length}
            </p>
          </div>
          <div className="hidden h-8 w-[1px] bg-[#EAEAE6] sm:block" />
          <div>
            <p className="text-[11.5px] font-medium text-[#777772]">
              Ống kính (Lens)
            </p>
            <p className="text-[22px] leading-tight font-bold text-[#C48F56] tabular-nums">
              {lenses.length}
            </p>
          </div>
        </div>
        <p className="max-w-md text-[12.5px] font-light text-[#666662]">
          Thiết bị trong danh mục sẽ hiển thị dưới dạng danh sách chọn nhanh khi thêm mới hoặc biên tập tác phẩm.
        </p>
      </div>

      {/* Two-column Equipment Catalogs */}
      <div className="grid grid-cols-1 gap-7 xl:grid-cols-2">
        <EquipmentColumn
          type="camera"
          title="Máy ảnh (Camera)"
          subtitle="Danh sách thân máy ảnh sử dụng khi chụp tác phẩm."
          placeholder="Ví dụ: Sony A7R V, Leica Q3, Fujifilm X100VI..."
          emptyText="Chưa có máy ảnh nào trong danh mục"
          icon={Camera}
          items={cameras}
          usageByName={cameraUsage}
          onAdd={async (name) => {
            const res = await addEquipment({ type: 'camera', name })
            if (res.ok) onNotify(`Đã thêm máy ảnh "${name}"`)
            return res
          }}
          onUpdate={async (id, name) => {
            const res = await updateEquipment(id, { name })
            if (res.ok) onNotify(`Đã cập nhật tên máy ảnh thành "${name}"`)
            return res
          }}
          onDelete={async (item) => {
            const res = await deleteEquipment(item.id)
            if (res.ok) onNotify(`Đã xóa máy ảnh "${item.name}"`)
          }}
        />

        <EquipmentColumn
          type="lens"
          title="Ống kính (Lens)"
          subtitle="Danh sách ống kính dùng để chọn nhanh trong phần EXIF."
          placeholder="Ví dụ: FE 50mm f/1.2 GM, Summilux 28mm f/1.7..."
          emptyText="Chưa có ống kính nào trong danh mục"
          icon={Aperture}
          items={lenses}
          usageByName={lensUsage}
          onAdd={async (name) => {
            const res = await addEquipment({ type: 'lens', name })
            if (res.ok) onNotify(`Đã thêm ống kính "${name}"`)
            return res
          }}
          onUpdate={async (id, name) => {
            const res = await updateEquipment(id, { name })
            if (res.ok) onNotify(`Đã cập nhật tên ống kính thành "${name}"`)
            return res
          }}
          onDelete={async (item) => {
            const res = await deleteEquipment(item.id)
            if (res.ok) onNotify(`Đã xóa ống kính "${item.name}"`)
          }}
        />
      </div>
    </div>
  )
}
