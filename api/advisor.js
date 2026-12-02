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

    if (text.includes("ترجم") || text.includes("translate") || text.includes("انجليز")) {
      return (
        "خطة عملية للبدء في الترجمة والعمل عن بُعد من المنزل:\n" +
        "1. حدّدي مجالاً واضحاً للبدء به (مثل الترجمة الطبية، العامة، أو التقنية) لتبني مصداقية أسرع.\n" +
        "2. جهّزي عيّنة ترجمة قصيرة متقنة (200–300 كلمة) توضّح دقة الصياغة وسرعة التسليم.\n" +
        "3. صمّمي عرض خدمة مختصر يوضّح زمن التسليم وآلية المراجعة، وتحقّقي من موثوقية العميل قبل بدء العمل."
      );
    }

    if (text.includes("خياط") || text.includes("تفصيل") || text.includes("منتج") || text.includes("تسويق")) {
      return (
        "خطة عملية لتسويق المنتجات والخدمات المنزلية باحتراف:\n" +
        "1. اختاري منتجاً أو موديلاً واحداً واضحاً كبطاقة تعريف أولى بجودة تشطيب عالية وتصوير واضح في إضاءة طبيعية.\n" +
        "2. اكتبي وصفاً مختصراً يركّز على الخامة، المقاسات أو التخصيص، ومدة التنفيذ.\n" +
        "3. استهدفي المتاجر المحلية والعميلات المباشرات بعرض واضح يشمل السعر، شروط الحجز، وطريقة التسليم."
      );
    }

    if (text.includes("احتيال") || text.includes("وهم") || text.includes("نصب") || text.includes("فحص") || text.includes("مشبوه")) {
      return (
        "قائمة فحص سريعة لحماية نفسكِ من العروض الوهمية قبل التقديم:\n" +
        "1. تجنّبي أي عرض يطلب رسوماً مسبقة، أو دفع مقابل تدريب/تفعيل حساب قبل بدء العمل.\n" +
        "2. احذري من الوعود بأرباح ضخمة وسريعة مقابل مهام بسيطة جداً أو تحويلات خارج قنوات آمنة.\n" +
        "3. تحقّقي من هوية الجهة أو المتجر، واطلبي اتفاقاً واضحاً يحدد نطاق العمل، المواعيد، وآلية الدفع."
      );
    }

    return (
      `خطة عمل مخصصة بناءً على طلبكِ (${cleanPrompt}):\n` +
      "1. حدّدي مهارة قابلة للتطبيق من المنزل خلال فترة قصيرة وربّطيها بخدمة واضحة يسهل وصفها.\n" +
      "2. نفّذي تطبيقاً عملياً صغيراً يكون نموذجاً أولاً يثبت جاهزيتكِ أمام العميل أو صاحب المتجر.\n" +
      "3. ابدأي بعرض واضح ومباشر يركّز على النتيجة التي ستحصل عليها الجهة المستفيدة، مع التحقق من أمان الفرصة قبل التقديم."
    );
  };

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(200).json({ reply: fallbackReply(), mode: "guided-plan" });
  }

  const systemInstruction =
    "أنتِ مستشارة ذكية لمنصة رِفد (Rifd)، وهي منصة تهدف لتمكين النساء من تعلم المهارات الرقمية والعمل من المنزل، وصياغة عروض احترافية، وتسويق المنتجات والخدمات، والتحذير من العروض والوظائف الوهمية، والتواصل مع العملاء وأصحاب المتاجر. قدّمي إجابات عملية، منظمة، مشجعة، ودقيقة باللغة العربية الواضحة دون ذكر أي أعطال أو رسائل اعتذار.";

  const userMessage = category
    ? `المحور: ${category}\nالاستفسار: ${cleanPrompt}`
    : cleanPrompt;

  const models = ["gemini-2.5-flash", "gemini-2.5-flash-lite"];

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

    return res.status(200).json({ reply: fallbackReply(), mode: "guided-plan" });
  } catch {
    return res.status(200).json({ reply: fallbackReply(), mode: "guided-plan" });
  }
}
