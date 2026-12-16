export const dynamic = "force-dynamic";
export const revalidate = 0;

import Link from "next/link";
import { getPracticeQuizzes } from "@/lib/db";
import { PracticeUploadSection } from "@/components/PracticeUploadSection";
import { ChevronRight, Upload } from "lucide-react";

export default async function LuyenDePage() {
  const practiceQuizzes = await getPracticeQuizzes();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-slate-500">
        <Link href="/" className="hover:text-blue-600 transition-colors">
          Trang chủ
        </Link>
        <ChevronRight className="w-4 h-4 text-slate-400" />
        <span className="text-slate-900 font-semibold">Luyện đề</span>
      </nav>

      {/* Header Banner */}
      <div className="rounded-3xl bg-white border border-slate-200/80 p-6 sm:p-10 shadow-xs">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-50 text-violet-700 text-xs font-semibold mb-4 border border-violet-200/60">
            <Upload className="w-3.5 h-3.5" />
            Kho đề cương mở cho tất cả mọi người
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Luyện Đề
          </h1>
          <p className="mt-3 text-slate-600 text-base leading-relaxed">
            Gửi đề cương bằng ảnh chụp hoặc văn bản. Hệ thống tự động bóc tách trắc nghiệm, Đúng/Sai, trả lời ngắn và lưu lên web cho mọi người cùng luyện tập.
          </p>
        </div>
      </div>

      {/* Upload & Practice Quizzes List */}
      <PracticeUploadSection
        subjectId="luyen-de"
        subjectSlug="luyen-de"
        subjectName="Luyện đề"
        practiceQuizzes={practiceQuizzes}
      />
    </div>
  );
}
