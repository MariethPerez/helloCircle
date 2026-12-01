// POST /api/ask — the only API endpoint of the app (like `@app.post("/api/ask")` in FastAPI).
//
// Body: { "question": "What's on Wednesday evening near Bloor?" }
// Answer: the `Answer` JSON from server/ask.ts (real clubs from data/clubs.json).
//
// Privacy (Req 6): the question is never stored or logged; only the question
// text is sent to the AI provider. The API key is read here, on the server.
import { getClubs, getStations } from "@/lib/clubs";
import { todayInToronto } from "@/lib/format";
import { getProvider, rulesProvider } from "@/server/ai/index";
import { answerQuestion } from "@/server/ask";

const MAX_QUESTION_LENGTH = 300;
const BAD_QUESTION = `Please type a question of up to ${MAX_QUESTION_LENGTH} characters.`;

/** The question from the request body, or null when the body is not valid. */
async function readQuestion(request: Request): Promise<string | null> {
  try {
    const body: unknown = await request.json();
    if (typeof body !== "object" || body === null || !("question" in body)) return null;
    const question = (body as { question: unknown }).question;
    if (typeof question !== "string") return null;
    const trimmed = question.trim();
    return trimmed.length >= 1 && trimmed.length <= MAX_QUESTION_LENGTH ? trimmed : null;
  } catch {
    return null; // not JSON
  }
}

export async function POST(request: Request) {
  const question = await readQuestion(request);
  if (question === null) return Response.json({ error: BAD_QUESTION }, { status: 400 }); // provider not called

  try {
    const answer = await answerQuestion(question, {
      provider: getProvider(),
      fallback: rulesProvider,
      clubs: getClubs(),
      stations: getStations(),
      today: todayInToronto(new Date()),
    });
    return Response.json(answer);
  } catch (error) {
    // Only the error's name, never the question (Req 6.1).
    console.error(`/api/ask failed: ${error instanceof Error ? error.name : "unknown error"}`);
    return Response.json({ error: "Something went wrong. Please try again, or use Find." }, { status: 500 });
  }
}
