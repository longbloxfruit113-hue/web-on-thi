import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { parseRawQuizText } from "@/lib/parser";
import crypto from "crypto";

function slugify(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { subjectId, title, uploaderName, rawText, questions } = body;

    if (!title || !String(title).trim()) {
      return NextResponse.json(
        { success: false, error: "Vui lòng nhập tên đề cương / bài luyện đề" },
        { status: 400 }
      );
    }

    let targetSubjectId = subjectId;
    if (!targetSubjectId || targetSubjectId === "luyen-de" || targetSubjectId === "general") {
      targetSubjectId = "sub-luyen-de";
      await db.prepare(`
        INSERT OR IGNORE INTO subjects (id, name, slug, description, icon, color, order_index)
        VALUES ('sub-luyen-de', 'Luyện đề', 'luyen-de', 'Kho đề cương luyện tập cộng đồng', 'FileText', 'violet', 999)
      `).run();
    }

    const parsedQuestions =
      Array.isArray(questions) && questions.length > 0
        ? questions
        : rawText
        ? parseRawQuizText(String(rawText))
        : [];

    if (!parsedQuestions || parsedQuestions.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "Không tìm thấy câu hỏi hợp lệ nào để lưu. Vui lòng kiểm tra lại nội dung đã bóc tách.",
        },
        { status: 400 }
      );
    }

    const quizId = "quiz-" + crypto.randomUUID().slice(0, 8);
    const cleanTitle = String(title).trim();
    const slug = `luyen-de-${slugify(cleanTitle) || "de-cuong"}-${crypto.randomUUID().slice(0, 6)}`;
    const author = uploaderName && String(uploaderName).trim() ? String(uploaderName).trim() : "Thành viên";
    const description = `Đề cương luyện tập được tải lên bởi ${author}`;
    const timeLimit = Math.max(10, parsedQuestions.length * 2);

    const statements: { sql: string; args: any[] }[] = [
      {
        sql: `INSERT INTO quizzes (id, subject_id, title, slug, description, time_limit) VALUES (?, ?, ?, ?, ?, ?)`,
        args: [quizId, targetSubjectId, cleanTitle, slug, description, timeLimit],
      },
    ];

    parsedQuestions.forEach((q: any, idx: number) => {
      const questionId = "q-" + crypto.randomUUID().slice(0, 8);
      const qType = q.type || "multiple_choice";
      statements.push({
        sql: `INSERT INTO questions (id, quiz_id, content, explanation, order_index, type) VALUES (?, ?, ?, ?, ?, ?)`,
        args: [questionId, quizId, q.content, q.explanation || "", q.orderIndex || idx + 1, qType],
      });

      if (Array.isArray(q.options)) {
        for (const opt of q.options) {
          const optId = "opt-" + crypto.randomUUID().slice(0, 8);
          statements.push({
            sql: `INSERT INTO options (id, question_id, content, is_correct) VALUES (?, ?, ?, ?)`,
            args: [optId, questionId, opt.content, opt.isCorrect ? 1 : 0],
          });
        }
      }
    });

    await db.batch(statements);

    return NextResponse.json({
      success: true,
      data: { id: quizId, title: cleanTitle, slug, count: parsedQuestions.length },
      message: `Đã đăng đề cương "${cleanTitle}" (${parsedQuestions.length} câu hỏi) lên mục Luyện đề!`,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
