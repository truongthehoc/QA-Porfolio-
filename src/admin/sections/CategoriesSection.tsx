import { useState } from 'react'
import { Eye, EyeOff, FolderPlus, Pencil, Save, Trash2, X } from 'lucide-react'
import { usePortfolio } from '../../context/PortfolioContext'
import type { CategoryItem } from '../../types/cms'

interface CategoriesSectionProps {
  onNotify: (msg: string) => void
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function CategoriesSection({ onNotify }: CategoriesSectionProps) {
  const { state, addCategory, updateCategory, deleteCategory } = usePortfolio()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState<CategoryItem | null>(null)

  const [newVi, setNewVi] = useState('')
  const [newEn, setNewEn] = useState('')
  const [newDescVi, setNewDescVi] = useState('')
  const [newDescEn, setNewDescEn] = useState('')

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newVi.trim() || !newEn.trim()) return
    const baseId = slugify(newEn || newVi) || `cat-${Date.now()}`
    const exists = state.categories.some((c) => c.id === baseId)
    const id = exists ? `${baseId}-${Date.now().toString().slice(-3)}` : baseId

    addCategory({
      id,
      shortLabel: { vi: newVi.trim(), en: newEn.trim() },
      description: {
        vi: newDescVi.trim() || `Bộ sưu tập ${newVi.trim()}.`,
        en: newDescEn.trim() || `${newEn.trim()} photography collection.`,
      },
      visible: true,
    })

    setNewVi('')
    setNewEn('')
    setNewDescVi('')
    setNewDescEn('')
    onNotify(`Đã thêm thể loại "${newVi.trim()}"`)
  }

  const startEdit = (cat: CategoryItem) => {
    setEditingId(cat.id)
    setEditDraft({
      ...cat,
      shortLabel: { ...cat.shortLabel },
      description: { ...cat.description },
    })
  }

  const saveEdit = () => {
    if (!editingId || !editDraft) return
    updateCategory(editingId, {
      shortLabel: editDraft.shortLabel,
      description: editDraft.description,
    })
    setEditingId(null)
    setEditDraft(null)
    onNotify('Đã lưu thay đổi thể loại ảnh')
  }

  return (
    <div className="space-y-6">
      {editingId && editDraft && (
        <div className="sticky top-[72px] z-10 flex flex-wrap items-center justify-between gap-4 border border-[#C48F56]/45 bg-white/95 p-4 shadow-[0_6px_20px_rgba(0,0,0,0.04)] backdrop-blur-md">
          <div>
            <p className="text-[14px] font-bold text-[#111111]">
              Đang chỉnh sửa thể loại: {editDraft.shortLabel.vi || editingId}
            </p>
            <p className="text-[12px] font-light text-[#666662]">
              Nhấn Lưu thay đổi để áp dụng ngay lên thanh lọc Works.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setEditingId(null)
                setEditDraft(null)
              }}
              className="inline-flex items-center gap-1.5 border border-[#E2E2DC] bg-white px-4 py-2 text-[11.5px] font-semibold text-[#555552] uppercase hover:border-[#111111] hover:text-[#111111] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Hủy
            </button>
            <button
              type="button"
              onClick={saveEdit}
              className="inline-flex items-center gap-2 bg-[#966D29] px-5 py-2 text-[11.5px] font-semibold tracking-[0.12em] text-white uppercase transition-colors hover:bg-[#78551D] cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              Lưu thay đổi
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-7 xl:grid-cols-12">
      {/* Left: Existing Categories List */}
      <div className="border border-[#EAEAE6] bg-white p-6 xl:col-span-8">
        <h3 className="text-[16px] font-bold text-[#111111]">
          Danh sách thể loại hiển thị trên Works
        </h3>
        <p className="mt-1 text-[12.5px] font-light text-[#666662]">
          Chỉnh sửa tên song ngữ VIE/ENG hoặc ẩn nhanh các danh mục chưa muốn trưng bày.
        </p>

        <div className="mt-6 space-y-3">
          {state.categories.map((cat) => {
            const count =
              cat.id === 'all'
                ? state.photos.length
                : state.photos.filter((p) => p.category === cat.id).length
            const isEditing = editingId === cat.id && editDraft

            return (
              <div
                key={cat.id}
                className="border border-[#EAEAE6] bg-[#FCFCFB] p-4 transition-colors hover:border-[#C48F56]/50"
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="text-[10.5px] font-semibold tracking-[0.1em] text-[#666662] uppercase">
                          Tên Tiếng Việt (VIE)
                        </label>
                        <input
                          value={editDraft.shortLabel.vi}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              shortLabel: {
                                ...editDraft.shortLabel,
                                vi: e.target.value,
                              },
                            })
                          }
                          className="mt-1 w-full border border-[#DCDCD6] bg-white px-3 py-2 text-[13.5px] focus:border-[#C48F56] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[10.5px] font-semibold tracking-[0.1em] text-[#666662] uppercase">
                          Tên Tiếng Anh (ENG)
                        </label>
                        <input
                          value={editDraft.shortLabel.en}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              shortLabel: {
                                ...editDraft.shortLabel,
                                en: e.target.value,
                              },
                            })
                          }
                          className="mt-1 w-full border border-[#DCDCD6] bg-white px-3 py-2 text-[13.5px] focus:border-[#C48F56] focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null)
                          setEditDraft(null)
                        }}
                        className="inline-flex items-center gap-1 border border-[#E2E2DC] bg-white px-3 py-1.5 text-[11.5px] text-[#555552] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                        Hủy
                      </button>
                      <button
                        type="button"
                        onClick={saveEdit}
                        className="inline-flex items-center gap-1 bg-[#966D29] px-3.5 py-1.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#78551D] cursor-pointer"
                      >
                        <Save className="h-3.5 w-3.5" />
                        Lưu
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-[14.5px] font-bold text-[#111111]">
                          {cat.shortLabel.vi}
                        </span>
                        <span className="text-[12px] font-light text-[#8E8E88]">
                          / {cat.shortLabel.en}
                        </span>
                        <span className="bg-[#EFEFEB] px-2 py-0.5 text-[10.5px] font-semibold text-[#555552] tabular-nums">
                          {count} ảnh
                        </span>
                        {!cat.visible && (
                          <span className="bg-[#FDF4F4] px-2 py-0.5 text-[10px] font-semibold text-[#B83B3B] uppercase">
                            Đang ẩn
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[12px] font-light text-[#777772]">
                        Mã: <code className="text-[#111111]">{cat.id}</code>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {!cat.isSystem && (
                        <button
                          type="button"
                          onClick={() => {
                            updateCategory(cat.id, { visible: !cat.visible })
                            onNotify(
                              cat.visible
                                ? `Đã ẩn thể loại "${cat.shortLabel.vi}"`
                                : `Đã hiển thị thể loại "${cat.shortLabel.vi}"`
                            )
                          }}
                          className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[11.5px] font-medium transition-colors cursor-pointer ${
                            cat.visible
                              ? 'border-[#DCECE5] bg-[#F3FAF7] text-[#1F7A5A]'
                              : 'border-[#E2E2DC] bg-white text-[#777772]'
                          }`}
                        >
                          {cat.visible ? (
                            <>
                              <Eye className="h-3.5 w-3.5" />
                              Hiển thị
                            </>
                          ) : (
                            <>
                              <EyeOff className="h-3.5 w-3.5" />
                              Đang ẩn
                            </>
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => startEdit(cat)}
                        className="inline-flex h-8 w-8 items-center justify-center border border-[#E2E2DC] bg-white text-[#111111] hover:border-[#C48F56] cursor-pointer"
                        title="Chỉnh sửa"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>

                      {!cat.isSystem && (
                        <button
                          type="button"
                          onClick={() => {
                            deleteCategory(cat.id)
                            onNotify(`Đã xóa thể loại "${cat.shortLabel.vi}"`)
                          }}
                          className="inline-flex h-8 w-8 items-center justify-center border border-[#EED8D8] bg-white text-[#B83B3B] hover:bg-[#FDF4F4] cursor-pointer"
                          title="Xóa thể loại"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Right: Create New Category Form */}
      <div className="border border-[#EAEAE6] bg-white p-6 xl:sticky xl:top-[88px] xl:col-span-4 xl:self-start">
        <div className="flex items-center gap-2 text-[#111111]">
          <FolderPlus className="h-4 w-4 text-[#C48F56]" strokeWidth={1.8} />
          <h3 className="text-[16px] font-bold">Thêm thể loại mới</h3>
        </div>
        <p className="mt-1 text-[12.5px] font-light text-[#666662]">
          Thể loại mới sẽ xuất hiện ngay trên thanh lọc trang Works và trong trình tải ảnh.
        </p>

        <form onSubmit={handleCreate} className="mt-6 space-y-4">
          <div>
            <label className="block text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
              Tên Tiếng Việt (VIE) *
            </label>
            <input
              required
              value={newVi}
              onChange={(e) => setNewVi(e.target.value)}
              placeholder="Ví dụ: Ảnh cưới phóng sự"
              className="mt-1.5 w-full border border-[#E2E2DC] bg-[#FAFAFA] px-3.5 py-2.5 text-[13.5px] focus:border-[#C48F56] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
              Tên Tiếng Anh (ENG) *
            </label>
            <input
              required
              value={newEn}
              onChange={(e) => setNewEn(e.target.value)}
              placeholder="e.g. Wedding Documentary"
              className="mt-1.5 w-full border border-[#E2E2DC] bg-[#FAFAFA] px-3.5 py-2.5 text-[13.5px] focus:border-[#C48F56] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
              Mô tả ngắn (VIE)
            </label>
            <textarea
              rows={2}
              value={newDescVi}
              onChange={(e) => setNewDescVi(e.target.value)}
              placeholder="Mô tả tinh thần của thể loại này..."
              className="mt-1.5 w-full border border-[#E2E2DC] bg-[#FAFAFA] px-3.5 py-2.5 text-[13px] focus:border-[#C48F56] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold tracking-[0.1em] text-[#555552] uppercase">
              Short description (ENG)
            </label>
            <textarea
              rows={2}
              value={newDescEn}
              onChange={(e) => setNewDescEn(e.target.value)}
              placeholder="Short English description..."
              className="mt-1.5 w-full border border-[#E2E2DC] bg-[#FAFAFA] px-3.5 py-2.5 text-[13px] focus:border-[#C48F56] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="w-full bg-[#966D29] py-3 text-[11.5px] font-semibold tracking-[0.16em] text-white uppercase transition-colors hover:bg-[#78551D] cursor-pointer"
          >
            Tạo thể loại mới
          </button>
        </form>
      </div>
      </div>
    </div>
  )
}
