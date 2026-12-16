"use client";

import Link from "next/link";
import { Clock, ArrowRight, FileText, PlayCircle } from "lucide-react";

interface PracticeQuiz {
  id: string;
  title: string;
  slug: string;
  description: string;
  time_limit: number;
  question_count: number;
}

interface Props {
  subjectId: string;
  subjectSlug: string;
  subjectName: string;
  practiceQuizzes: PracticeQuiz[];
}

export function PracticeUploadSection({
  subjectSlug,
  subjectName,
  practiceQuizzes,
}: Props) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Danh Sách Đề Luyện Tập ({practiceQuizzes.length})
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Tổng hợp các bộ đề luyện tập được biên soạn và đăng tải bởi Quản trị viên.
          </p>
        </div>
      </div>

      {practiceQuizzes.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-2xl border border-dashed border-slate-300">
          <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-600 font-medium">
            Chưa có đề luyện tập nào{" "}
            {subjectSlug === "luyen-de" ? "trong mục Luyện đề." : `cho môn ${subjectName}.`}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Quản trị viên có thể thêm đề luyện tập mới trong trang Quản trị Admin.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {practiceQuizzes.map((quiz, index) => (
            <div
              key={quiz.id}
              className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs hover:shadow-md hover:border-indigo-300 transition-all flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/60">
                    Đề luyện tập #{index + 1}
                  </span>
                  <div className="flex items-center gap-1 text-xs text-slate-500">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>{quiz.time_limit || 15} phút</span>
                  </div>
                </div>

                <h3 className="text-lg font-bold text-slate-900 group-hover:text-indigo-700 transition-colors">
                  {quiz.title}
                </h3>

                <p className="mt-2 text-sm text-slate-500 line-clamp-2 leading-relaxed">
                  {quiz.description || "Bộ đề luyện tập tổng hợp."}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  {quiz.question_count} câu hỏi
                </span>
                <Link
                  href={
                    subjectSlug === "luyen-de"
                      ? `/luyen-de/${quiz.slug}`
                      : `/mon-hoc/${subjectSlug}/lam-bai/${quiz.slug}`
                  }
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold text-sm hover:bg-indigo-700 transition-colors shadow-xs"
                >
                  <PlayCircle className="w-4 h-4" />
                  Bắt đầu luyện đề
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
