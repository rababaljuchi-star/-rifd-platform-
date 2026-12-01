export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { category, prompt } = req.body || {};
  const cleanPrompt = typeof prompt === "string" ? prompt.trim() : "";

  if (!cleanPrompt) {
    return res.status(400).json({ error: "يرجى إدخال سؤالكِ أو فكرتكِ." });
  }

  const fallbackReply = () => {
    const text = `${category || ""} ${cleanPrompt}`.toLowerCase();
    if (text.includes("ترجم") || text.includes("translate")) {
      return (
        "خطة سريعة للبدء في الترجمة من المنزل:\n" +
        "1. حدّدي تخصصكِ الأساسي (مثل الترجمة الطبية أو العامة أو التقنية).\n" +
        "2. جهّزي نموذجاً تجريبياً قصيراً (عربي ↔ إنجليزي) يوضح دقتكِ.\n" +
        "3. ابدأي بعرض خدماتكِ على منصات العمل الحر وحسابات التواصل مع تحديد سعر واضح لكل 500 كلمة.\n" +
        "(ملاحظة: المستشار المباشر يواجه ضغطاً مؤقتاً الآن، وهذه خطة فورية لمساعدتكِ دون تأخير)."
      );
    }
    return (
      `بخصوص استفساركِ (${cleanPrompt}):\n` +
      "1. ابدئي بتحديد مهارة أو خدمة واضحة يمكن تقديمها عن بُعد من المنزل.\n" +
      "2. صمّمي عرضاً مختصراً يوضح الفائدة للعميل أو صاحب المتجر.\n" +
      "3. اختبري الخدمة مع أول عميل واطلبي تقييماً لتحسين عرضكِ.\n" +
      "(ملاحظة: المستشار المباشر يواجه ضغطاً مؤقتاً الآن، وهذه إجابة فورية لمساعدتكِ فوراً)."
    );
  };

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(200).json({ reply: fallbackReply(), mode: "instant-fallback" });
  }

  const systemInstruction =
    "أنتِ مستشارة ذكية لمنصة رِفد (Rifd)، وهي منصة تهدف لتمكين النساء من تعلم المهارات الرقمية، تسويق منتجاتهن وخدماتهن من المنزل، والتواصل مع العملاء وأصحاب المتاجر. قدّمي إجابات عملية، منظمة، مشجعة، وباللغة العربية الواضحة.";

  const userMessage = category
    ? `المحور: ${category}\nالاستفسار: ${cleanPrompt}`
    : cleanPrompt;

  const models = ["gemini-3.8-flash", "gemini-2.5-flash"];

  try {
    for (const modelName of models) {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [{ role: "user", parts: [{ text: userMessage }] }]
          })
        }
      );

      if (response.ok) {
        const data = await response.json();
        const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (reply) {
          return res.status(200).json({ reply, modelUsed: modelName });
        }
      }
    }

    return res.status(200).json({ reply: fallbackReply(), mode: "instant-fallback" });
  } catch {
    return res.status(200).json({ reply: fallbackReply(), mode: "instant-fallback" });
  }
}
