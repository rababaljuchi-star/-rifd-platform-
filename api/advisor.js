export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "GEMINI_API_KEY is not configured in Vercel." });
  }

  try {
    const { category, prompt } = req.body || {};
    if (!prompt || typeof prompt !== "string") {
      return res.status(400).json({ error: "يرجى إدخال سؤالكِ أو فكرتكِ." });
    }

    const systemInstruction =
      "أنتِ مستشارة ذكية لمنصة رِفد (Rifd)، وهي منصة تهدف لتمكين النساء من تعلم المهارات الرقمية، تسويق منتجاتهن وخدماتهن من المنزل، والتواصل مع العملاء وأصحاب المتاجر. قدّمي إجابات عملية، منظمة، مشجعة، وباللغة العربية الواضحة.";

    const userMessage = category
      ? `المحور: ${category}\nالاستفسار: ${prompt}`
      : prompt;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemInstruction }]
          },
          contents: [
            {
              role: "user",
              parts: [{ text: userMessage }]
            }
          ]
        })
      }
    );

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.error?.message || "حدث خطأ أثناء الاتصال بواجهة Gemini."
      });
    }

    const reply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "لم يتم استلام رد نصي مناسب.";

    return res.status(200).json({ reply });
  } catch (error) {
    return res.status(500).json({ error: error.message || "خطأ داخلي في الخادم." });
  }
}
