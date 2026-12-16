export const dynamic = "force-dynamic";
export const revalidate = 0;

import Link from "next/link";
import { getSubjects } from "@/lib/db";
import {
  Atom,
  BookOpen,
  ChevronRight,
  FileText,
  GraduationCap,
  PlayCircle,
  Upload,
} from "lucide-react";

export default async function KhoaHocTuNhienPage() {
  const subjects = (await getSubjects()) as any[];

  const khtnSubjects = subjects.filter(
    (s) =>
      ["vat-ly", "vat-li", "hoa-hoc", "sinh-hoc"].includes(s.slug) ||
      /^(vật l[íý]|hóa học|sinh học)$/i.test((s.name || "").trim())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-slate-500">
        <Link href="/" className="hover:text-blue-600 transition-colors">
          Trang chủ
        </Link>
        <ChevronRight className="w-4 h-4 text-slate-400" />
        <span className="text-slate-900 font-semibold">Khoa học tự nhiên</span>
      </nav>

      {/* Header Banner */}
      <div className="rounded-3xl bg-white border border-slate-200/80 p-6 sm:p-10 shadow-xs">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold mb-4 border border-emerald-200/60">
            <Atom className="w-3.5 h-3.5" />
            Tổ hợp 3 phân môn
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Khoa học tự nhiên
          </h1>
          <p className="mt-3 text-slate-600 text-base leading-relaxed">
            Chọn phân môn bên dưới để ôn tập lý thuyết hoặc làm bài kiểm tra trắc nghiệm.
          </p>
        </div>
      </div>

      {/* 3 Sub-subjects Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {khtnSubjects.map((sub) => (
          <div
            key={sub.id}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs hover:shadow-md hover:border-emerald-300 transition-all flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {sub.quiz_count || 0} đề thi
                </span>
              </div>

              <h2 className="text-xl font-bold text-slate-900">{sub.name}</h2>
              <p className="text-sm text-slate-500 mt-2 line-clamp-2">
                {sub.description || "Lý thuyết trọng tâm và bộ đề kiểm tra trắc nghiệm."}
              </p>

              <div className="mt-4 flex items-center gap-4 text-xs text-slate-500">
                <span className="flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5 text-slate-400" />
                  {sub.material_count || 0} bài lý thuyết
                </span>
                <span className="flex items-center gap-1">
                  <PlayCircle className="w-3.5 h-3.5 text-slate-400" />
                  {sub.quiz_count || 0} bài kiểm tra
                </span>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 grid grid-cols-3 gap-2">
              <Link
                href={`/mon-hoc/${sub.slug}?tab=kien-thuc`}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-2.5 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 font-semibold text-xs hover:bg-blue-100 transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Lý thuyết
              </Link>
              <Link
                href={`/mon-hoc/${sub.slug}?tab=kiem-tra`}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold text-xs hover:bg-emerald-700 transition-colors shadow-xs"
              >
                <PlayCircle className="w-3.5 h-3.5" />
                Kiểm tra
              </Link>
              <Link
                href={`/mon-hoc/${sub.slug}?tab=luyen-de`}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-2.5 rounded-xl bg-indigo-600 text-white font-semibold text-xs hover:bg-indigo-700 transition-colors shadow-xs"
              >
                <Upload className="w-3.5 h-3.5" />
                Luyện đề
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
