import { FormEvent, useState } from 'react';
import { CheckCircle2, Edit3, Plus, Power, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  AdminSubjectItem,
  createAdminSubjectApi,
  updateAdminSubjectApi,
} from '../../api/admin';
import { getApiErrorMessage } from '../../api/client';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import { CATEGORY_LABELS, SubjectCategoryType } from '../../utils/format';

interface AdminSubjectsTabProps {
  subjects: AdminSubjectItem[];
  onRefresh: () => Promise<void>;
}

export function AdminSubjectsTab({ subjects, onRefresh }: AdminSubjectsTabProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminSubjectItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<SubjectCategoryType>('UNIVERSITY');
  const [group, setGroup] = useState('Toán học');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('BookOpen');
  const [order, setOrder] = useState(1);
  const [questionsPerLevel, setQuestionsPerLevel] = useState(5);
  const [durationMinutes, setDurationMinutes] = useState(25);
  const [retakeCooldownMinutes, setRetakeCooldownMinutes] = useState(30);
  const [isActive, setIsActive] = useState(true);

  const openCreate = () => {
    setEditing(null);
    setCode('');
    setName('');
    setCategory('UNIVERSITY');
    setGroup('Toán học');
    setDescription('');
    setIcon('BookOpen');
    setOrder(subjects.length + 1);
    setQuestionsPerLevel(5);
    setDurationMinutes(25);
    setRetakeCooldownMinutes(30);
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (subj: AdminSubjectItem) => {
    setEditing(subj);
    setCode(subj.code);
    setName(subj.name);
    setCategory(subj.category);
    setGroup(subj.group);
    setDescription(subj.description);
    setIcon(subj.icon);
    setOrder(subj.order);
    setQuestionsPerLevel(subj.questionsPerLevel);
    setDurationMinutes(subj.durationMinutes);
    setRetakeCooldownMinutes(subj.retakeCooldownMinutes);
    setIsActive(subj.isActive);
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await updateAdminSubjectApi(editing.id, {
          name,
          category,
          group,
          description,
          icon,
          order: Number(order),
          questionsPerLevel: Number(questionsPerLevel),
          durationMinutes: Number(durationMinutes),
          retakeCooldownMinutes: Number(retakeCooldownMinutes),
          isActive,
        });
        toast.success(`Đã cập nhật môn ${name}.`);
      } else {
        await createAdminSubjectApi({
          code: code.trim().toUpperCase(),
          name,
          category,
          group,
          description,
          icon,
          order: Number(order),
          questionsPerLevel: Number(questionsPerLevel),
          durationMinutes: Number(durationMinutes),
          retakeCooldownMinutes: Number(retakeCooldownMinutes),
          isActive,
        });
        toast.success(`Đã thêm môn ${name}.`);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể lưu môn học.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (subj: AdminSubjectItem) => {
    try {
      await updateAdminSubjectApi(subj.id, { isActive: !subj.isActive });
      toast.success(subj.isActive ? `Đã tắt môn ${subj.name}.` : `Đã bật môn ${subj.name}.`);
      await onRefresh();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể cập nhật trạng thái.'));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#64748B]">
          Môn học chỉ hiển thị cho người dùng thường khi đang bật và có đủ số câu đã duyệt ở cả 4 mức độ.
        </p>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Thêm môn học mới
        </Button>
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-label="Danh sách môn học"
        className="overflow-x-auto rounded-[12px] border border-[#E2E8F0] bg-white shadow-sm"
      >
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs uppercase text-[#64748B]">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Mã</th>
              <th scope="col" className="px-4 py-3 font-semibold">Tên môn & Nhóm</th>
              <th scope="col" className="px-4 py-3 font-semibold">Câu đã duyệt (CB/TB/K/NC)</th>
              <th scope="col" className="px-4 py-3 font-semibold">Cấu hình đề</th>
              <th scope="col" className="px-4 py-3 font-semibold">Trạng thái</th>
              <th scope="col" className="px-4 py-3 font-semibold text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {subjects.map((subj) => {
              const p = subj.publishedByLevel;
              return (
                <tr key={subj.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs font-bold text-[#2563EB]">
                    {subj.code}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#0F172A]">{subj.name}</p>
                    <p className="text-xs text-[#64748B]">
                      {CATEGORY_LABELS[subj.category]} · {subj.group}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="flex flex-wrap gap-1.5">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-medium">
                        CB: {p.BASIC}
                      </span>
                      <span className="rounded bg-sky-50 px-2 py-0.5 font-medium text-[#0EA5E9]">
                        TB: {p.INTERMEDIATE}
                      </span>
                      <span className="rounded bg-blue-50 px-2 py-0.5 font-medium text-[#2563EB]">
                        Khá: {p.GOOD}
                      </span>
                      <span className="rounded bg-violet-50 px-2 py-0.5 font-medium text-[#7C3AED]">
                        NC: {p.ADVANCED}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#64748B]">
                    {subj.questionsPerLevel} câu/mức · {subj.durationMinutes}p · Chờ {subj.retakeCooldownMinutes}p
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {!subj.isActive ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-600">
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        Đang tắt
                      </span>
                    ) : subj.isReadyForTest ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-[#16A34A]">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Sẵn sàng
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 font-medium text-amber-700">
                        Thiếu câu hỏi
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => openEdit(subj)}>
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        Sửa
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleToggleActive(subj)}
                        title={subj.isActive ? 'Tắt môn học' : 'Bật môn học'}
                      >
                        <Power className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Cấu hình môn ${editing.name}` : 'Thêm môn học mới'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="subj-code" className="block text-xs font-semibold text-[#0F172A]">
                Mã môn học
              </label>
              <input
                id="subj-code"
                type="text"
                required
                disabled={Boolean(editing)}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="VD: JPN"
                className="mt-1 w-full rounded-[10px] border border-[#E2E8F0] px-3 py-2 text-sm disabled:bg-slate-100"
              />
            </div>
            <div>
              <label htmlFor="subj-name" className="block text-xs font-semibold text-[#0F172A]">
                Tên môn học
              </label>
              <input
                id="subj-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Tiếng Nhật"
                className="mt-1 w-full rounded-[10px] border border-[#E2E8F0] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="subj-cat" className="block text-xs font-semibold text-[#0F172A]">
                Danh mục
              </label>
              <select
                id="subj-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as SubjectCategoryType)}
                className="mt-1 w-full rounded-[10px] border border-[#E2E8F0] bg-white px-3 py-2 text-sm"
              >
                <option value="UNIVERSITY">Đại cương đại học</option>
                <option value="HIGH_SCHOOL">Phổ thông (lớp 12)</option>
                <option value="LANGUAGE">Ngoại ngữ</option>
              </select>
            </div>
            <div>
              <label htmlFor="subj-group" className="block text-xs font-semibold text-[#0F172A]">
                Nhóm nhỏ
              </label>
              <input
                id="subj-group"
                type="text"
                required
                value={group}
                onChange={(e) => setGroup(e.target.value)}
                className="mt-1 w-full rounded-[10px] border border-[#E2E8F0] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="subj-desc" className="block text-xs font-semibold text-[#0F172A]">
              Mô tả ngắn
            </label>
            <textarea
              id="subj-desc"
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-[10px] border border-[#E2E8F0] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label htmlFor="subj-qpl" className="block text-xs font-semibold text-[#0F172A]">
                Câu/mức
              </label>
              <input
                id="subj-qpl"
                type="number"
                min={1}
                max={30}
                value={questionsPerLevel}
                onChange={(e) => setQuestionsPerLevel(Number(e.target.value))}
                className="mt-1 w-full rounded-[10px] border border-[#E2E8F0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="subj-dur" className="block text-xs font-semibold text-[#0F172A]">
                Phút làm bài
              </label>
              <input
                id="subj-dur"
                type="number"
                min={5}
                max={180}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="mt-1 w-full rounded-[10px] border border-[#E2E8F0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="subj-cool" className="block text-xs font-semibold text-[#0F172A]">
                Chờ làm lại (p)
              </label>
              <input
                id="subj-cool"
                type="number"
                min={0}
                max={1440}
                value={retakeCooldownMinutes}
                onChange={(e) => setRetakeCooldownMinutes(Number(e.target.value))}
                className="mt-1 w-full rounded-[10px] border border-[#E2E8F0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="subj-order" className="block text-xs font-semibold text-[#0F172A]">
                Thứ tự
              </label>
              <input
                id="subj-order"
                type="number"
                min={0}
                value={order}
                onChange={(e) => setOrder(Number(e.target.value))}
                className="mt-1 w-full rounded-[10px] border border-[#E2E8F0] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              id="subj-active"
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[#2563EB]"
            />
            <label htmlFor="subj-active" className="text-sm text-[#0F172A]">
              Kích hoạt môn học
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Lưu thay đổi' : 'Tạo môn học'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
