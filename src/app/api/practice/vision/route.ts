import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        success: false,
        fallback: true,
        error: "Chưa cấu hình GEMINI_API_KEY",
      });
    }

    const body = await request.json();
    const { images } = body as { images?: { base64: string; mimeType: string }[] };

    if (!Array.isArray(images) || images.length === 0) {
      return NextResponse.json({ success: false, error: "Không có ảnh nào được gửi lên" }, { status: 400 });
    }

    const parts: any[] = [
      {
        text: `Hãy đọc chính xác toàn bộ đề thi / đề cương trong các ảnh sau và chuyển thành văn bản chuẩn để hệ thống nhập liệu tự động.

QUY TẮC ĐỊNH DẠNG BẮT BUỘC (MỖI Ý 1 DÒNG RIÊNG BIỆT):
1. Bỏ qua tiêu đề chung như "PHẦN I...", "PHẦN II...", số trang.
2. Với câu trắc nghiệm nhiều lựa chọn (A, B, C, D) — BẮT BUỘC mỗi phương án A, B, C, D và dòng Đáp án phải xuống dòng riêng:
Câu <số>: <nội dung câu hỏi>
A. <nội dung A>
B. <nội dung B>
C. <nội dung C>
D. <nội dung D>
Đáp án: <chữ cái A/B/C/D nếu thấy được khoanh tròn, gạch chân hoặc tô đậm; nếu không thấy đánh dấu thì bỏ qua dòng Đáp án>

3. Với câu Đúng/Sai nhiều ý (a, b, c, d):
Câu <số>: <nội dung dẫn nếu có, hoặc "Xét tính đúng/sai của các mệnh đề sau:">
a) <nội dung ý a> [<Đúng hoặc Sai nếu thấy ghi Đ/S hoặc Đúng/Sai; nếu không thấy thì ghi [Đúng]>]
b) <nội dung ý b> [Đúng hoặc Sai]
...

4. Với câu Đúng/Sai đơn (chỉ 1 nhận định):
Câu <số>: <nội dung nhận định>
Đáp án: <Đúng hoặc Sai>

5. Với câu trả lời ngắn:
Câu <số>: <nội dung câu hỏi>
Đáp án: <đáp án ngắn>

6. Giữ nguyên công thức hóa học/sinh học/toán học rõ ràng (ví dụ: Al2O3, CuSO4, 5'-ATGC-3'). Chỉ trả về văn bản câu hỏi đã chuẩn hóa, không thêm lời bình luận.`,
      },
    ];

    for (const img of images) {
      parts.push({
        inline_data: {
          mime_type: img.mimeType || "image/jpeg",
          data: img.base64,
        },
      });
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            temperature: 0.1,
          },
        }),
      }
    );

    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json({
        success: false,
        fallback: true,
        error: data?.error?.message || "Lỗi gọi Gemini Vision API",
      });
    }

    const extractedText =
      data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || "").join("\n") || "";

    if (!extractedText.trim()) {
      return NextResponse.json({
        success: false,
        fallback: true,
        error: "AI Vision không trích xuất được văn bản",
      });
    }

    return NextResponse.json({
      success: true,
      text: extractedText.trim(),
    });
  } catch (error: any) {
    return NextResponse.json({
      success: false,
      fallback: true,
      error: error?.message || "Lỗi xử lý ảnh",
    });
  }
}
