const REQUEST_TIMEOUT_MS = 12000;
const MODELS = ["gemini-2.5-flash", "gemini-2.5-flash-lite"];
const VALID_ACTIONS = new Set(["lesson", "grade", "marketing", "safety"]);

function normalizeProgress(prevProgress, shouldIncrementSession) {
  const prev = prevProgress && typeof prevProgress === "object" ? prevProgress : {};
  const completedSteps = Array.isArray(prev.completedSteps)
    ? prev.completedSteps.filter((s) => typeof s === "string" && s.trim())
    : [];
  const currentSessions = typeof prev.sessionsCount === "number" && prev.sessionsCount >= 0 ? prev.sessionsCount : 0;
  const sessionsCount = shouldIncrementSession ? currentSessions + 1 : currentSessions;

  let stage = typeof prev.stage === "string" && prev.stage.trim() ? prev.stage : "اكتشاف المهارة والبدء";
  let nextMilestone =
    typeof prev.nextMilestone === "string" && prev.nextMilestone.trim()
      ? prev.nextMilestone
      : "إتمام التمرين اليومي وتقديم إجابتكِ للتصحيح";

  if (shouldIncrementSession && currentSessions === 0) {
    stage = "البدء بالتعلم والتمرين الأول";
    nextMilestone = "إرسال إجابة التمرين الأول لتقييمها";
  }

  return {
    stage,
    sessionsCount,
    completedSteps,
    nextMilestone,
    storageMode: "local-browser",
    updatedAt: new Date().toISOString()
  };
}

function applyVerifiedExerciseCompletion(progress) {
  const completedSteps = Array.isArray(progress.completedSteps) ? [...progress.completedSteps] : [];
  if (!completedSteps.includes("تسليم وتقييم تمرين عملي")) {
    completedSteps.push("تسليم وتقييم تمرين عملي");
  }
  return {
    ...progress,
    stage: "إنتاج نموذج الخدمة وتطويره",
    completedSteps,
    nextMilestone: "مراجعة نموذج الخدمة وتجهيز ملف مقدمة الخدمة (يخضع لمراجعة حقيقية قبل التوثيق)",
    updatedAt: new Date().toISOString()
  };
}

function buildFallbackReply(action, context) {
  const { category, prompt, level, field, previousLesson, exerciseAnswer } = context;

  if (action === "grade") {
    return (
      "تقييم إرشادي بديل (غير صادر عن Gemini — تعذر الاتصال المباشر بالنموذج حالياً):\n" +
      "• درجة التقييم الأولية: 70 / 100 (إرشادية بناءً على اكتمال المحاولة التطبيقية).\n" +
      "• نقاط القوة: وجود صياغة تطبيقية تعبّر عن محاولة إنجاز التمرين.\n" +
      "• ملاحظات التحسين: اربطي إجابتكِ بوضوح بنطاق الخدمة أو المخرج، والمدة المتوقعة، وخلو العرض من أي وعود بدخل مضمون أو رسوم مسبقة أو بيانات حساسة.\n" +
      `• سياق التمرين: ${previousLesson ? "تمت مراجعة الإجابة مقابل الدرس السابق." : "تم استلام إجابة التمرين."}`
    );
  }

  if (action === "marketing") {
    return (
      "وصف تسويقي إرشادي بديل (غير صادر عن Gemini):\n" +
      `${prompt}\n` +
      "• آلية التنفيذ: وضوح نطاق الخدمة أو المنتج، المدة المتوقعة للتسليم، والاتفاق الصريح قبل البدء دون وعود بدخل مضمون."
    );
  }

  if (action === "safety") {
    return (
      "تحليل أمان إرشادي بديل (غير صادر عن Gemini — مؤشرات تحذيرية فقط وليست ضماناً للأمان):\n" +
      "1. راجعي وجود أي طلب لرسوم مسبقة أو شراء مستلزمات أو دفع مقابل تفعيل الحساب.\n" +
      "2. احذري من وعود الأرباح السريعة أو الدخل المضمون مقابل مهام غامضة.\n" +
      "3. لا تشاركي بيانات حساسة (كلمات مرور، أرقام حسابات/بطاقات، أو رموز تحقق) وتحقق من هوية الجهة قبل أي التزام."
    );
  }

  return (
    `درس إرشادي بديل (غير صادر عن Gemini) — المستوى: ${level || "غير محدد"} | المجال: ${field || category || "عام"}:\n` +
    `1. الفكرة الأساسية: ابدئي بخطوة عملية خفيفة تناسب الهاتف والإنترنت في اليمن واحفظي مسودتكِ محلياً على جهازكِ (${prompt}).\n` +
    "2. التمرين اليومي: اكتبي في خانة التمرين مسودة أولى مختصرة (3–5 أسطر) توضح الخدمة أو المنتج، لمن هي موجهة، وما المخرج العملي المتوقع دون وعود بدخل مضمون.\n" +
    "3. الأمان: تجنّبي أي عروض تطلب رسوماً مسبقة أو بيانات حساسة."
  );
}

function buildSystemInstruction(action) {
  const baseRules =
    "أنتِ مساعدة تعليمية وعملية لمنصة رِفد (Rifd) لتمكين النساء من العمل من المنزل. " +
    "التزمي دائماً بما يلي: لا تقدمي وعوداً بدخل مضمون أو ربح سريع؛ راعي واقع الإنترنت والأدوات المتاحة في اليمن (أدوات خفيفة على الهاتف وحفظ المسودات محلياً)؛ ونبّهي لمخاطر الاحتيال (الرسوم المسبقة، الوعود الوهمية، وطلب البيانات الحساسة مثل كلمات المرور أو الحسابات أو رموز التحقق).";

  if (action === "grade") {
    return (
      baseRules +
      " مهمتكِ الحالية هي (تصحيح إجابة التمرين): قيّمي إجابة المتعلمة مقابل الدرس السابق، واذكري نقاط القوة، ونقاط التحسين العملية، ودرجة واضحة من 100 مع تبرير موضوعي للدرجة، ثم خطوة تحسين واحدة لنموذج العمل."
    );
  }

  if (action === "marketing") {
    return (
      baseRules +
      " مهمتكِ الحالية هي (صياغة وصف تسويقي): أنتجِ وصفاً تسويقياً مخصصاً وواضحاً ومهنياً للخدمة أو المنتج والجمهور المستهدف دون مبالغة أو وعود بدخل مضمون."
    );
  }

  if (action === "safety") {
    return (
      baseRules +
      " مهمتكِ الحالية هي (فحص أمان نص عرض): حلّلي النص لرصد المؤشرات التحذيرية (الرسوم المسبقة، الأرباح الوهمية/المضمونة، وطلب البيانات الحساسة)، مع التأكيد الصريح أن هذه مؤشرات تحذيرية فقط وليست ضماناً بأن العرض آمن."
    );
  }

  return (
    baseRules +
    " مهمتكِ الحالية هي (تقديم درس وتمرين): قدّمي درساً مختصراً مناسباً لمستوى المتعلمة ومجالها، يليه تمرين عملي واضح ينتج مخرجاً أو نموذج خدمة قابلاً للعرض."
  );
}

function buildUserMessage(action, context) {
  const { category, prompt, level, field, previousLesson, exerciseAnswer, progress } = context;

  if (action === "grade") {
    return [
      `العملية: تصحيح تمرين`,
      level ? `المستوى: ${level}` : null,
      field ? `المجال: ${field}` : null,
      previousLesson ? `الدرس السابق:\n${previousLesson}` : null,
      `إجابة المتعلمة:\n${exerciseAnswer || prompt}`
    ]
      .filter(Boolean)
      .join("\n\n");
  }

  return [
    `العملية: ${action}`,
    level ? `المستوى: ${level}` : null,
    field ? `المجال: ${field}` : null,
    category ? `المحور: ${category}` : null,
    `الجلسات المسجلة: ${progress.sessionsCount}`,
    `النص:\n${prompt}`
  ]
    .filter(Boolean)
    .join("\n");
}

async function fetchGeminiWithTimeout(modelName, apiKey, systemInstruction, userMessage) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: "user", parts: [{ text: userMessage }] }]
        })
      }
    );

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      const apiMsg = data?.error?.message || `HTTP ${response.status}`;
      return { ok: false, error: `Gemini (${modelName}): ${apiMsg}` };
    }

    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!reply) {
      return { ok: false, error: `Gemini (${modelName}): استجابة فارغة من النموذج.` };
    }

    return { ok: true, reply };
  } catch (err) {
    if (err?.name === "AbortError") {
      return { ok: false, error: `Gemini (${modelName}): تجاوز المهلة الزمنية للاتصال.` };
    }
    return { ok: false, error: `Gemini (${modelName}): خطأ في الشبكة أو الاتصال.` };
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = req.body && typeof req.body === "object" ? req.body : {};
  const rawAction = typeof body.action === "string" ? body.action.trim().toLowerCase() : "lesson";
  const action = VALID_ACTIONS.has(rawAction) ? rawAction : "lesson";

  const category = typeof body.category === "string" ? body.category.trim().slice(0, 140) : "";
  const level = typeof body.level === "string" ? body.level.trim().slice(0, 120) : "";
  const field = typeof body.field === "string" ? body.field.trim().slice(0, 140) : "";
  const previousLesson = typeof body.previousLesson === "string" ? body.previousLesson.trim().slice(0, 2500) : "";
  const exerciseAnswer = typeof body.exerciseAnswer === "string" ? body.exerciseAnswer.trim() : "";
  const cleanPrompt =
    action === "grade"
      ? exerciseAnswer || (typeof body.prompt === "string" ? body.prompt.trim() : "")
      : typeof body.prompt === "string"
        ? body.prompt.trim()
        : "";

  if (!cleanPrompt) {
    return res.status(400).json({ error: "يرجى إدخال النص المطلوب قبل الإرسال." });
  }

  if (cleanPrompt.length > 2500) {
    return res.status(400).json({ error: "النص المدخل طويل جداً، يرجى اختصاره إلى أقل من 2500 حرف." });
  }

  const shouldIncrementSession = action === "lesson";
  let progress = normalizeProgress(body.progress, shouldIncrementSession);

  const context = {
    category,
    prompt: cleanPrompt,
    level,
    field,
    previousLesson,
    exerciseAnswer,
    progress
  };

  const systemInstruction = buildSystemInstruction(action);
  const userMessage = buildUserMessage(action, context);

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    if (action === "grade") {
      progress = applyVerifiedExerciseCompletion(progress);
    }
    return res.status(200).json({
      action,
      reply: buildFallbackReply(action, context),
      source: "fallback",
      aiGenerated: false,
      connectionStatus: "وضع بديل (مفتاح GEMINI_API_KEY غير مضبوط على الخادم)",
      progress
    });
  }

  const errors = [];
  for (const modelName of MODELS) {
    const attempt = await fetchGeminiWithTimeout(modelName, apiKey, systemInstruction, userMessage);
    if (attempt.ok) {
      if (action === "grade") {
        progress = applyVerifiedExerciseCompletion(progress);
      }
      return res.status(200).json({
        action,
        reply: attempt.reply,
        source: "gemini",
        aiGenerated: true,
        modelUsed: modelName,
        connectionStatus: `متصل بـ Gemini (${modelName})`,
        progress
      });
    }
    errors.push(attempt.error);
  }

  console.error("Advisor Gemini errors:", errors.join(" | "));

  if (action === "grade") {
    progress = applyVerifiedExerciseCompletion(progress);
  }

  return res.status(200).json({
    action,
    reply: buildFallbackReply(action, context),
    source: "fallback",
    aiGenerated: false,
    connectionStatus: "وضع بديل (تعذر الاتصال بـ Gemini حالياً)",
    progress
  });
}
