import express from "express";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.static(path.join(__dirname, "public")));
app.use(express.json({ limit: "25mb" }));

function emptyResult(extra = {}) {
  return {
    subject: "",
    chapter: "",
    exam: "",
    problemSummary: "",
    solvingSummary: "",
    wrongPoint: "",
    errorType: "",
    patternTag: "",
    reviewPoint: "",
    ...extra,
  };
}

function safeJsonParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function extractTextFromGeminiResponse(data) {
  const parts = data?.candidates?.[0]?.content?.parts || [];
  return parts.map((p) => p.text || "").join("").trim();
}

function normalizeBase64(input) {
  if (!input || typeof input !== "string") return "";
  return input.includes(",") ? input.split(",")[1] : input;
}

function getImagePayload(body = {}) {
  const direct =
    body.imageBase64 ||
    body.image ||
    body.imageData ||
    body.base64 ||
    body.fileBase64 ||
    "";

  if (direct) {
    return {
      imageBase64: normalizeBase64(direct),
      mimeType: body.mimeType || body.type || "image/jpeg",
    };
  }

  if (Array.isArray(body.images) && body.images.length > 0) {
    const first = body.images[0];
    if (typeof first === "string") {
      return {
        imageBase64: normalizeBase64(first),
        mimeType: body.mimeType || "image/jpeg",
      };
    }
    if (first && typeof first === "object") {
      return {
        imageBase64: normalizeBase64(
          first.imageBase64 || first.src || first.data || first.base64 || ""
        ),
        mimeType: first.mimeType || first.type || body.mimeType || "image/jpeg",
      };
    }
  }

  return { imageBase64: "", mimeType: body.mimeType || "image/jpeg" };
}

app.get("/health", (req, res) => {
  res.json({
    ok: true,
    provider: "gemini",
    model: MODEL,
    hasKey: Boolean(GEMINI_API_KEY),
  });
});

async function handleAnalyze(req, res) {
  try {
    const body = req.body || {};
    console.log("ANALYZE BODY KEYS:", Object.keys(body));
    const { imageBase64, mimeType } = getImagePayload(body);
    const hint = body.hint || body.problemHint || body.noteHint || "";

    if (!imageBase64) {
      return res.json(
        emptyResult({
          error: "imageBase64 is required",
          message: "사진을 먼저 선택한 뒤 다시 분석해 주세요.",
          receivedKeys: Object.keys(body),
        })
      );
    }

    if (!GEMINI_API_KEY) {
      return res.json(
        emptyResult({
          error: "GEMINI_API_KEY is missing",
          message: ".env에 GEMINI_API_KEY를 넣어 주세요.",
        })
      );
    }

    const prompt = `
너는 수능 대비 오답노트 분석기다.
문제 사진과 사용자의 풀이 흔적을 보고 아래 필드를 JSON으로만 반환해.
설명 문장, 코드블록, 마크다운 없이 JSON 객체만 출력해.

필드:
- subject: "국어" | "수학" | "영어" | "물리" | "화학" | "생명과학" | "기타"
- chapter: 단원명
- exam: 시험/태그
- problemSummary: 문제를 한두 문장으로 요약
- solvingSummary: 사용자의 풀이 흔적/접근을 한두 문장으로 요약
- wrongPoint: 어디서 틀렸는지 핵심 한 문장
- errorType: "개념 혼동" | "조건 해석 실수" | "식 세우기 오류" | "계산 실수" | "단위/부호 실수" | "그래프/자료 해석 오류" | "검토 부족"
- patternTag: 반복 실수 패턴을 짧게
- reviewPoint: 다음에 안 틀리기 위한 복습 포인트 한 문장

추가 힌트:
${hint || "없음"}

반드시 유효한 JSON만 반환해.
    `.trim();

    const payload = {
      contents: [
        {
          role: "user",
          parts: [
            {
              inline_data: {
                mime_type: mimeType,
                data: imageBase64,
              },
            },
            {
              text: prompt,
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "object",
          properties: {
            subject: { type: "string" },
            chapter: { type: "string" },
            exam: { type: "string" },
            problemSummary: { type: "string" },
            solvingSummary: { type: "string" },
            wrongPoint: { type: "string" },
            errorType: { type: "string" },
            patternTag: { type: "string" },
            reviewPoint: { type: "string" },
          },
          required: [
            "subject",
            "chapter",
            "exam",
            "problemSummary",
            "solvingSummary",
            "wrongPoint",
            "errorType",
            "patternTag",
            "reviewPoint",
          ],
        },
      },
    };

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": GEMINI_API_KEY,
        },
        body: JSON.stringify(payload),
      }
    );

    const data = await response.json();
    console.log("GEMINI RAW RESPONSE:", JSON.stringify(data).slice(0,1500));

    if (!response.ok) {
      return res.json(
        emptyResult({
          error: data?.error?.message || "Gemini API error",
          message: "Gemini 호출 중 오류가 발생했습니다.",
          raw: data,
        })
      );
    }

    const text = extractTextFromGeminiResponse(data);
    const parsed = safeJsonParse(text);

    if (!parsed) {
      return res.json(
        emptyResult({
          error: "Gemini returned non-JSON text",
          message: text || "응답을 JSON으로 해석할 수 없습니다.",
        })
      );
    }

    return res.json(
      emptyResult({
        ...parsed,
      })
    );
  } catch (err) {
    return res.json(
      emptyResult({
        error: "server_error",
        message: err?.message || String(err),
      })
    );
  }
}

app.post("/analyze", handleAnalyze);
app.post("/api/analyze", handleAnalyze);
app.post("/api/analyze-image", handleAnalyze);
app.post("/api/vision/analyze", handleAnalyze);

app.use("/api", (req, res) => {
  res.json(
    emptyResult({
      error: "api_not_found",
      message: `Unknown API path: ${req.originalUrl}`,
    })
  );
});

app.get("*", (req, res) => {
  const indexPath = path.join(__dirname, "public", "index.html");
  res.sendFile(indexPath, (err) => {
    if (err) {
      res.status(404).send("index.html not found in /public");
    }
  });
});

app.listen(PORT, () => {
  console.log(`Gemini server running on http://localhost:${PORT}`);
});
