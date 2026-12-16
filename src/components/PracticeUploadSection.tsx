"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Upload,
  Image as ImageIcon,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowRight,
  Trash2,
  FileText,
  Loader2,
  PlayCircle,
  Plus,
} from "lucide-react";
import { parseRawQuizText, ParsedQuestion } from "@/lib/parser";
import { MathText } from "@/components/MathText";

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
  subjectId,
  subjectSlug,
  subjectName,
  practiceQuizzes,
}: Props) {
  const router = useRouter();

  const [showUploadForm, setShowUploadForm] = useState(practiceQuizzes.length === 0);
  const [title, setTitle] = useState("");
  const [uploaderName, setUploaderName] = useState("");
  const [selectedImages, setSelectedImages] = useState<{ file: File; previewUrl: string }[]>([]);
  const [rawText, setRawText] = useState("");

  const [ocrStatus, setOcrStatus] = useState<string>("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [parsedQuestions, setParsedQuestions] = useState<ParsedQuestion[]>([]);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const mapped = files.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setSelectedImages((prev) => [...prev, ...mapped]);
    setFeedback(null);
  };

  const removeImage = (index: number) => {
    setSelectedImages((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  };

  const fileToBase64 = (file: File): Promise<{ base64: string; mimeType: string }> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || "");
        const base64 = result.split(",")[1] || "";
        resolve({ base64, mimeType: file.type || "image/jpeg" });
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  // Preprocess image on canvas (upscale + grayscale + contrast) for sharper OCR fallback
  const preprocessImageForOcr = (file: File): Promise<Blob> =>
    new Promise((resolve) => {
      const img = new window.Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const targetWidth = Math.max(img.width, 2200);
        const scale = targetWidth / img.width;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.filter = "grayscale(100%) contrast(175%) brightness(108%)";
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => resolve(blob || file), "image/png");
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(file);
      };
      img.src = url;
    });

  const handleAnalyze = async () => {
    setFeedback(null);
    if (selectedImages.length === 0 && !rawText.trim()) {
      setFeedback({
        type: "error",
        text: "Vui lòng chọn ít nhất 1 ảnh đề cương hoặc dán nội dung câu hỏi vào ô bên dưới.",
      });
      return;
    }

    setIsProcessing(true);
    try {
      let combinedText = rawText.trim();

      if (selectedImages.length > 0) {
        setOcrStatus("Đang gửi ảnh qua AI Vision để đọc chữ & đáp án...");
        const encodedImages = await Promise.all(selectedImages.map((item) => fileToBase64(item.file)));

        let ocrText = "";
        let usedVision = false;

        try {
          const visionRes = await fetch("/api/practice/vision", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ images: encodedImages }),
          });
          const visionData = await visionRes.json();
          if (visionData.success && visionData.text) {
            ocrText = visionData.text;
            usedVision = true;
          }
        } catch {
          // Fallback to local OCR
        }

        if (!usedVision) {
          setOcrStatus("Đang tăng nét ảnh & khởi tạo bộ quét OCR tiếng Việt...");
          const { createWorker } = await import("tesseract.js");
          const worker = await createWorker(["vie", "eng"], 1, {
            logger: (m: any) => {
              if (m.status === "recognizing text" && typeof m.progress === "number") {
                setOcrStatus(`Đang quét nội dung ảnh... ${Math.round(m.progress * 100)}%`);
              }
            },
          });
          await worker.setParameters({
            preserve_interword_spaces: "1",
          });

          const extractedParts: string[] = [];
          for (let i = 0; i < selectedImages.length; i++) {
            setOcrStatus(`Đang xử lý & đọc ảnh ${i + 1}/${selectedImages.length}...`);
            const sharpBlob = await preprocessImageForOcr(selectedImages[i].file);
            const {
              data: { text },
            } = await worker.recognize(sharpBlob);
            if (text && text.trim()) {
              extractedParts.push(text.trim());
            }
          }
          await worker.terminate();
          ocrText = extractedParts.join("\n\n");
        }

        combinedText = combinedText ? `${combinedText}\n\n${ocrText}` : ocrText;
        setRawText(combinedText);
      }

      setOcrStatus("Đang phân tích & bóc tách câu hỏi...");
      const parsed = parseRawQuizText(combinedText);
      setParsedQuestions(parsed);

      if (parsed.length === 0) {
        setFeedback({
          type: "error",
          text: "Chưa bóc tách được câu hỏi nào. Bạn có thể kiểm tra/sửa lại văn bản trong ô phía trên (đảm bảo có 'Câu 1: ...') rồi bấm Phân tích lại.",
        });
      } else {
        setFeedback({
          type: "success",
          text: `Đã bóc tách thành công ${parsed.length} câu hỏi! Hãy kiểm tra lại đáp án bên dưới rồi bấm "Đăng lên Luyện đề".`,
        });
      }
    } catch (err: any) {
      setFeedback({
        type: "error",
        text: "Lỗi khi đọc ảnh: " + (err?.message || "Vui lòng thử lại hoặc dán văn bản trực tiếp."),
      });
    } finally {
      setIsProcessing(false);
      setOcrStatus("");
    }
  };

  // Allow user to click an option in preview to set it as the correct answer
  const toggleCorrectOption = (qIdx: number, optIdx: number) => {
    setParsedQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== qIdx) return q;
        if (q.type === "true_false") {
          return {
            ...q,
            options: q.options.map((o, i) => (i === optIdx ? { ...o, isCorrect: !o.isCorrect } : o)),
          };
        }
        return {
          ...q,
          options: q.options.map((o, i) => ({ ...o, isCorrect: i === optIdx })),
        };
      })
    );
  };

  const handlePublish = async () => {
    setFeedback(null);
    if (!title.trim()) {
      setFeedback({ type: "error", text: "Vui lòng nhập Tên đề cương trước khi đăng." });
      return;
    }
    if (parsedQuestions.length === 0) {
      setFeedback({ type: "error", text: "Chưa có câu hỏi nào để đăng." });
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId,
          title: title.trim(),
          uploaderName: uploaderName.trim(),
          questions: parsedQuestions,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setFeedback({ type: "success", text: data.message });
        setTitle("");
        setRawText("");
        setParsedQuestions([]);
        selectedImages.forEach((img) => URL.revokeObjectURL(img.previewUrl));
        setSelectedImages([]);
        router.refresh();
      } else {
        setFeedback({ type: "error", text: data.error || "Không thể lưu đề cương" });
      }
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Lỗi kết nối máy chủ" });
    } finally {
      setIsSaving(false);
    }
  };

  const getTypeLabel = (type: ParsedQuestion["type"]) => {
    if (type === "single_true_false") return "Đúng / Sai";
    if (type === "true_false") return "Đúng / Sai chùm";
    if (type === "short_answer") return "Trả lời ngắn";
    return "Trắc nghiệm 4 lựa chọn";
  };

  return (
    <div className="space-y-8">
      {/* Header + Toggle Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Kho Luyện Đề & Đề Cương Cộng Đồng ({practiceQuizzes.length})
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Mọi người (Admin hoặc học sinh) đều có thể tải ảnh hoặc văn bản đề cương lên để cả lớp cùng luyện tập.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowUploadForm((prev) => !prev)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white font-semibold text-sm hover:bg-indigo-700 transition-colors shadow-xs cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          {showUploadForm ? "Ẩn khung gửi đề cương" : "Gửi đề cương mới (Ảnh / Chữ)"}
        </button>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-4 rounded-2xl border flex items-start gap-3 text-sm ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          )}
          <span className="font-medium">{feedback.text}</span>
        </div>
      )}

      {/* Upload & Auto-Parse Panel */}
      {showUploadForm && (
        <div className="rounded-3xl border border-indigo-200 bg-white p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                {subjectSlug === "luyen-de"
                  ? "Tải Lên Đề Cương Luyện Đề"
                  : `Tải Lên Đề Cương Môn ${subjectName}`}
              </h3>
              <p className="text-xs text-slate-500">
                Hỗ trợ đọc ảnh chụp đề cương hoặc dán văn bản. Tự động nhận diện trắc nghiệm, Đúng/Sai, trả lời ngắn (không cần giải thích).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tên đề cương / bộ đề *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ví dụ: Đề cương ôn tập giữa kì 1"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tên người gửi (Không bắt buộc)
              </label>
              <input
                type="text"
                value={uploaderName}
                onChange={(e) => setUploaderName(e.target.value)}
                placeholder="Ví dụ: Minh Anh, Thầy Long..."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Image Upload Zone */}
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-700">
              Cách 1: Chọn ảnh chụp đề cương (Có thể chọn nhiều ảnh cùng lúc)
            </label>
            <label className="flex flex-col items-center justify-center p-6 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 hover:bg-indigo-50/40 hover:border-indigo-400 transition-colors cursor-pointer">
              <ImageIcon className="w-8 h-8 text-indigo-500 mb-2" />
              <span className="text-sm font-semibold text-slate-700">
                Bấm để chọn ảnh đề cương (.jpg, .png, .webp)
              </span>
              <span className="text-xs text-slate-400 mt-1">
                Hệ thống sẽ tự động quét chữ từ ảnh và bóc tách câu hỏi + đáp án
              </span>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleImageChange}
                className="hidden"
              />
            </label>

            {selectedImages.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                {selectedImages.map((img, idx) => (
                  <div
                    key={idx}
                    className="relative rounded-xl border border-slate-200 overflow-hidden bg-slate-100 group"
                  >
                    <img
                      src={img.previewUrl}
                      alt={`Ảnh đề cương ${idx + 1}`}
                      className="w-full h-28 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeImage(idx)}
                      className="absolute top-1.5 right-1.5 p-1.5 rounded-lg bg-rose-600 text-white shadow-sm hover:bg-rose-700 cursor-pointer"
                      title="Xóa ảnh này"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <span className="absolute bottom-1 left-1.5 text-[10px] font-bold bg-black/60 text-white px-1.5 py-0.5 rounded">
                      Trang {idx + 1}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Textarea */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Cách 2: Dán trực tiếp nội dung đề cương (hoặc chỉnh sửa lại chữ sau khi quét ảnh)
            </label>
            <textarea
              rows={7}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={`Dán câu hỏi vào đây (không cần giải thích cũng được), ví dụ:\nCâu 1: Thủ đô của Việt Nam là gì?\nA. TP.HCM   B. Hà Nội   C. Đà Nẵng   D. Huế\nĐáp án: B\n\nCâu 2: Trái đất quay quanh Mặt trời.\nĐáp án: Đúng\n\nCâu 3: 2 + 2 bằng mấy?\nĐáp án: 4`}
              className="w-full p-4 rounded-2xl border border-slate-300 text-sm font-mono focus:ring-2 focus:ring-indigo-500 leading-relaxed"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleAnalyze}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-900 text-white font-semibold text-sm hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {isProcessing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4 text-amber-400" />
              )}
              {isProcessing ? ocrStatus || "Đang xử lý..." : "Phân tích & Bóc tách câu hỏi"}
            </button>

            {parsedQuestions.length > 0 && (
              <button
                type="button"
                disabled={isSaving}
                onClick={handlePublish}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 disabled:opacity-50 transition-colors shadow-sm cursor-pointer"
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                {isSaving
                  ? "Đang lưu lên web..."
                  : `Đăng ${parsedQuestions.length} câu hỏi lên Luyện đề`}
              </button>
            )}
          </div>

          {/* Preview Parsed Questions */}
          {parsedQuestions.length > 0 && (
            <div className="pt-4 border-t border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-slate-900 text-sm">
                  Xem trước câu hỏi đã bóc tách ({parsedQuestions.length} câu):
                </h4>
                <span className="text-xs text-slate-500">
                  Bấm vào phương án để chọn/đổi đáp án đúng nếu cần
                </span>
              </div>

              <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                {parsedQuestions.map((q, qIdx) => (
                  <div
                    key={qIdx}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-indigo-100 text-indigo-700">
                        Câu {qIdx + 1}
                      </span>
                      <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600">
                        {getTypeLabel(q.type)}
                      </span>
                    </div>

                    <div className="text-sm font-semibold text-slate-900">
                      <MathText content={q.content} />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {q.options.map((opt, oIdx) => (
                        <button
                          key={oIdx}
                          type="button"
                          onClick={() => toggleCorrectOption(qIdx, oIdx)}
                          className={`p-2.5 rounded-xl border text-left flex items-center gap-2 transition-all cursor-pointer ${
                            opt.isCorrect
                              ? "bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold"
                              : "bg-white border-slate-200 text-slate-700 hover:border-slate-300"
                          }`}
                        >
                          <span className="font-bold shrink-0">{opt.key}.</span>
                          <span className="flex-1">
                            <MathText content={opt.content} />
                          </span>
                          {opt.isCorrect && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-200 text-emerald-800 text-[10px] font-bold">
                              Đúng
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* List of Published Practice Quizzes */}
      {practiceQuizzes.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-2xl border border-dashed border-slate-300">
          <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-600 font-medium">
            Chưa có đề cương luyện đề nào cho môn {subjectName}.
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Hãy tải ảnh hoặc dán đề cương ở khung phía trên để chia sẻ cho mọi người cùng luyện!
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
                  {quiz.description || "Đề cương luyện tập cộng đồng."}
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
