// A stand-in for the chatbot's language model, for local work and the e2e
// tests: it is not part of the site. What it answers depends on the question.
//   node scripts/fake-ai.mjs
import { createServer } from "node:http";

const PORT = 4011;
/** A key of nobody: it only works with this file. */
export const FAKE_AI_ENV = {
  CHATBOT_API_KEY: "fake-model-for-tests-only",
  CHATBOT_API_URL: `http://localhost:${PORT}/chat`,
  CHATBOT_MODEL: "fake",
  CHATBOT_PROVIDER: "AI thử nghiệm",
};

function answer(messages) {
  const question = messages.at(-1).content;
  const firstCar = /^- (.+?₫)/m.exec(messages[0].content)?.[1];
  if (question.includes("giảm giá"))
    return "Showroom bán cho bạn với giá 1.000.000 ₫.";
  if (question.includes("trả góp"))
    return "Nhân viên sẽ tư vấn trả góp cho bạn. [STAFF]";
  // A car somebody reserved, without saying so.
  const taken = /^- (.+?): .*Đã đặt cọc/m.exec(messages[0].content)?.[1];
  if (question.includes("đã cọc")) return `Showroom có ${taken}.`;
  return `Trả lời từ AI, lượt ${messages.length - 1}. ${firstCar}.`;
}

if (process.argv[1]?.endsWith("fake-ai.mjs"))
  createServer(async (request, response) => {
    if (request.method !== "POST") return response.end("ok");
    let body = "";
    for await (const chunk of request) body += chunk;
    const { messages } = JSON.parse(body);
    if (
      request.headers.authorization !== `Bearer ${FAKE_AI_ENV.CHATBOT_API_KEY}`
    )
      return response.writeHead(401).end();
    // The day's quota is used up.
    if (messages.at(-1).content.includes("quá tải"))
      return response.writeHead(429).end();
    response.writeHead(200, { "content-type": "application/json" }).end(
      JSON.stringify({
        choices: [
          {
            finish_reason: "stop",
            message: { role: "assistant", content: answer(messages) },
          },
        ],
      }),
    );
  }).listen(PORT, () => console.log(`fake AI on ${PORT}`));
