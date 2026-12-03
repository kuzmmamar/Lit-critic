// Автопроверки логики разбора: node --test test/
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const app = require("../app.js");

const fixture = fs.readFileSync(path.join(__dirname, "fixture-answer.md"), "utf8");

test("ответ модели делится ровно на восемь блоков по порядку", () => {
  const p = app.parseAnalysis(fixture);
  assert.deepStrictEqual(p.blocks.map((b) => b.n), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.match(p.blocks[5].body, /Гамлет/);
  assert.strictEqual(p.intro, "");
  assert.match(p.blocks[0].body, /Живаго/);
  assert.match(p.blocks[4].body, /Юрятин/);
});

test("заголовки распознаются в разных оформлениях", () => {
  for (const h of ["## 2. ПСИХОЛОГИЧЕСКИЙ ПРОФИЛЬ ПРОТАГОНИСТА", "**2) Психологический профиль**", "2 — Психотип героя", "ПСИХОЛОГИЧЕСКИЙ ПРОФИЛЬ ПРОТАГОНИСТА"]) {
    assert.strictEqual(app.headerOf(h, 2), 2, h);
  }
});

test("блоки 6–8 узнаются, девятого нет; русская и зарубежная критика раздельно", () => {
  assert.strictEqual(app.headerOf("## 6. СТРУКТУРНЫЙ ДВОЙНИК (СКРЫТЫЙ КАРКАС)", 6), 6);
  assert.strictEqual(app.headerOf("**6) Структурный двойник**", 6), 6);
  assert.strictEqual(app.headerOf("## 7. РУССКАЯ МЫСЛЬ (МНЕНИЕ КРИТИКА)", 7), 7);
  assert.strictEqual(app.headerOf("## 8. ЗАРУБЕЖНАЯ КРИТИКА", 8), 8);
  assert.strictEqual(app.headerOf("ЗАРУБЕЖНАЯ КРИТИКА", 7), 8, "без номера зарубежный блок не путается с русским");
  assert.strictEqual(app.headerOf("9. Что-то ещё", 9), null);
  assert.strictEqual(app.BLOCKS.length, 8);
  const seven = app.CRITICS_PROMPT.split("7. РУССКАЯ МЫСЛЬ")[1].split("8. ЗАРУБЕЖНАЯ КРИТИКА")[0];
  for (const name of ["Мамардашвили", "Бахтин", "Лотман", "Аверинцев", "Вересаев", "Шкловский", "Тынянов", "Лихачёв", "Бочаров", "Гаспаров"]) assert.ok(seven.includes(name), name);
  assert.ok(!/\(Шкловский/.test(seven), "все русские имена в основном ряду, не в скобках");
  const eight = app.CRITICS_PROMPT.split("8. ЗАРУБЕЖНАЯ КРИТИКА")[1];
  for (const part of [seven, eight]) {
    assert.match(part, /Излагай только взгляд самого критика/);
    assert.ok(!/расходится|с чем спорит/.test(part), "критиков не сравниваем");
  }
  assert.match(app.SYSTEM_PROMPT, /Не сокращай до телеграфного стиля/);
  assert.match(app.CRITICS_PROMPT, /Не сокращай до телеграфного стиля/);
});

test("пункт списка с цифрой внутри блока не становится заголовком", () => {
  assert.strictEqual(app.headerOf("3. Стрельников — фанатик идеи", 3), null);
  assert.strictEqual(app.headerOf("1. СМЫСЛОВОЙ ИСТОК", 3), null, "блоки не идут назад");
});

test("текст без заголовков остаётся вводной частью, а не теряется", () => {
  const p = app.parseAnalysis("Просто текст без схемы.");
  assert.strictEqual(p.blocks.length, 0);
  assert.strictEqual(p.intro, "Просто текст без схемы.");
});

test("разметка экранирует HTML из ответа модели", () => {
  const html = app.renderBody('<img src=x onerror="alert(1)"> **жирный**');
  assert.ok(!html.includes("<img"), html);
  assert.match(html, /&lt;img/);
  assert.match(html, /<strong>жирный<\/strong>/);
});

test("списки, вложенные пункты и таблица превращаются в HTML", () => {
  const p = app.parseAnalysis(fixture);
  const three = app.renderBody(p.blocks[2].body);
  assert.match(three, /<ul><li><strong>Стрельников/);
  assert.match(three, /<li class="sub">/);
  const five = app.renderBody(p.blocks[4].body);
  assert.match(five, /<table>/);
  assert.match(five, /<th>Место<\/th>/);
  assert.ok(!five.includes("|---"), "строка-разделитель таблицы не попадает в текст");
});

function cfgFor(provider) {
  const cfg = JSON.parse(JSON.stringify(app.DEFAULTS));
  cfg.provider = provider;
  cfg.keys[provider] = "test-key";
  return cfg;
}

test("по умолчанию разбор пишет Gemini, у всех четырёх сервисов есть модель", () => {
  assert.strictEqual(app.DEFAULTS.provider, "gemini");
  assert.deepStrictEqual(app.PROVIDER_ORDER, ["gemini", "openai", "xai", "anthropic"]);
  for (const p of app.PROVIDER_ORDER) {
    assert.strictEqual(app.DEFAULTS.models[p], "", p + ": по умолчанию автовыбор");
    assert.ok(app.PROVIDERS[p].model && app.PROVIDERS[p].modelsUrl, p + ": есть запасная модель и адрес списка");
  }
});

test("Gemini, ChatGPT и Grok: chat/completions, уровень рассуждения high, без temperature", () => {
  const urls = {
    gemini: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    openai: "https://api.openai.com/v1/chat/completions",
    xai: "https://api.x.ai/v1/chat/completions",
  };
  for (const p of ["gemini", "openai", "xai"]) {
    const r = app.buildRequest(cfgFor(p), "Доктор Живаго Пастернак", {});
    assert.strictEqual(r.url, urls[p], p);
    assert.strictEqual(r.body.reasoning_effort, "high", p);
    assert.ok(!("temperature" in r.body), p);
    assert.strictEqual(r.body.model, app.PROVIDERS[p].model, p);
    assert.strictEqual(r.body.messages[0].role, "system", p);
    assert.strictEqual(r.body.messages[0].content, app.SYSTEM_PROMPT, p);
    assert.strictEqual(r.body.stream, true, p);
    assert.strictEqual(r.headers.authorization, "Bearer test-key", p);
  }
});

test("Claude: Messages API, effort high, большой лимит под размышление", () => {
  const r = app.buildRequest(cfgFor("anthropic"), "Тихий Дон", {});
  assert.strictEqual(r.url, "https://api.anthropic.com/v1/messages");
  assert.deepStrictEqual(r.body.output_config, { effort: "high" });
  assert.ok(r.body.max_tokens >= 32000);
  assert.strictEqual(r.body.system, app.SYSTEM_PROMPT);
  assert.ok(!("temperature" in r.body));
  assert.strictEqual(r.headers["x-api-key"], "test-key");
});

test("ввод идёт в запрос как есть: любой порядок, без тире", () => {
  const p = app.userPrompt("Пастернак Доктор Живаго");
  assert.match(p, /"Пастернак Доктор Живаго"/);
  assert.match(p, /в любом порядке/);
  assert.match(p, /Строго следуй шести обязательным блокам/);
});

test("неверный ключ узнаётся у всех сервисов, даже при коде 400 и ошибке в массиве (как у Gemini)", async () => {
  const gemini = new Response(JSON.stringify([{ error: { code: 400, message: "Please pass a valid API key" } }]), { status: 400 });
  const msg = await app.readError(gemini);
  assert.strictEqual(msg, "Please pass a valid API key");
  assert.match(app.friendlyError(400, msg), /^Ключ не принят/);
  assert.match(app.friendlyError(400, "Incorrect API key provided"), /^Ключ не принят/);   // Grok
  assert.match(app.friendlyError(401, "invalid x-api-key"), /^Ключ не принят/);           // Claude
  assert.match(app.friendlyError(400, "max_tokens too large"), /^Запрос не прошёл/);
});

test("у маски гуру есть закрытые веки и открытые глаза", () => {
  assert.strictEqual((app.MASK_SVG.match(/class="ln lid"/g) || []).length, 2);
  assert.strictEqual((app.MASK_SVG.match(/class="ln[^"]*\beye\b/g) || []).length, 4);
  assert.match(app.MASK_SVG, /class="ln mouth"/);
});

test("автовыбор берёт самую сильную модель каждого сервиса", () => {
  assert.strictEqual(app.pickBest("gemini", ["models/gemini-3.8-flash", "models/gemini-4-neon", "models/gemini-4-argon",
    "models/gemini-4-hydrogen", "models/gemini-3.1-pro-preview", "models/gemini-3.1-flash-image", "models/gemini-3.8-flash-tts", "models/text-embedding-004"]), "gemini-4-argon");
  assert.strictEqual(app.pickBest("gemini", ["gemini-4-neon", "gemini-4-hydrogen", "gemini-3.8-flash"]), "gemini-4-neon");
  assert.strictEqual(app.pickBest("openai", ["gpt-6.2-sol", "gpt-6.2-astra", "gpt-6-astra", "gpt-6.1-terra", "gpt-6.2-astra-2026-11-17",
    "gpt-5.2-chat-latest", "gpt-6-mini", "gpt-4o-realtime-preview", "o3", "dall-e-3"]), "gpt-6.2-astra");
  assert.strictEqual(app.pickBest("xai", ["grok-4.6", "grok-4.7", "grok-4-1-fast", "grok-4.20-multi-agent", "grok-imagine-video", "grok-4.5"]), "grok-4.7");
  assert.strictEqual(app.pickBest("anthropic", ["claude-haiku-5-5", "claude-sonnet-5-5", "claude-opus-5-5", "claude-opus-5", "claude-fable-5-2"]), "claude-fable-5-2");
  assert.strictEqual(app.pickBest("anthropic", ["claude-sonnet-5-5", "claude-opus-5-5", "claude-opus-4-8"]), "claude-opus-5-5");
  assert.strictEqual(app.pickBest("xai", ["grok-imagine-image"]), "", "нет подходящих — пусто, сработает запасная модель");
});

test("если модель недоступна по ключу — берём следующую по силе; ключ, страна и сбой сервиса — не повод", () => {
  assert.deepStrictEqual(app.rankModels("gemini", ["gemini-3.8-flash", "gemini-4-neon", "gemini-4-argon", "gemini-4-hydrogen"]),
    ["gemini-4-argon", "gemini-4-neon", "gemini-4-hydrogen", "gemini-3.8-flash"]);
  const no = app.modelUnavailable;
  assert.ok(no(404, "models/gemini-4-argon is not found for API version v1beta"));
  assert.ok(no(403, "The caller does not have permission"));
  assert.ok(no(429, "Quota exceeded for metric: generate_content_free_tier_requests, limit: 0, model: gemini-4-argon"));
  assert.ok(no(400, "This model is not available on your plan"));
  assert.ok(!no(400, "Please pass a valid API key"), "неверный ключ");
  assert.ok(!no(400, "User location is not supported for the API use."), "страна");
  assert.ok(!no(429, "Rate limit exceeded, retry in 20s"), "обычный лимит частоты");
  assert.ok(!no(500, "Internal error"));
  assert.match(app.friendlyError(400, "User location is not supported for the API use."), /не работает в вашей стране/);
});

test("старые модели по умолчанию в настройках сменяются автовыбором, своя модель и ключ остаются", () => {
  const old = app.settingsFrom({ v: 3, provider: "gemini", keys: { gemini: "k" }, models: { gemini: "gemini-4-neon", openai: "gpt-6.2-astra", xai: "grok-4.7", anthropic: "claude-opus-5-5" } });
  for (const p of app.PROVIDER_ORDER) assert.strictEqual(old.models[p], "", p);
  assert.strictEqual(old.keys.gemini, "k");
  assert.strictEqual(app.settingsFrom({ v: 3, models: { gemini: "gemini-3.8-flash" } }).models.gemini, "gemini-3.8-flash");
  assert.strictEqual(app.settingsFrom({}).provider, "gemini");
});

test("выбранная модель уходит в запрос, уровень high", () => {
  const cfg = cfgFor("gemini");
  cfg.model = "gemini-4-argon";
  const r = app.buildRequest(cfg, "Идиот", {});
  assert.strictEqual(r.body.model, "gemini-4-argon");
  assert.strictEqual(r.body.reasoning_effort, "high");
});

test("основной разбор — блоки 1–6, критики (7–8) — отдельным запросом", () => {
  assert.ok(app.SYSTEM_PROMPT.includes("6. СТРУКТУРНЫЙ ДВОЙНИК"));
  assert.ok(!app.SYSTEM_PROMPT.includes("7. РУССКАЯ МЫСЛЬ"), "критики не в основном запросе");
  assert.ok(app.CRITICS_PROMPT.includes("7. РУССКАЯ МЫСЛЬ") && app.CRITICS_PROMPT.includes("8. ЗАРУБЕЖНАЯ КРИТИКА"));
  assert.ok(!app.CRITICS_PROMPT.includes("1. СМЫСЛОВОЙ ИСТОК"));
  for (const p of ["gemini", "anthropic"]) {
    const r = app.buildRequest(cfgFor(p), "Пруст", { kind: "critics" });
    const system = p === "anthropic" ? r.body.system : r.body.messages[0].content;
    const user = p === "anthropic" ? r.body.messages[0].content : r.body.messages[1].content;
    assert.strictEqual(system, app.CRITICS_PROMPT, p);
    assert.match(user, /"Пруст"/);
    assert.match(user, /двум обязательным блокам \(7 и 8\)/);
  }
  const crit = app.parseAnalysis("## 7. РУССКАЯ МЫСЛЬ (МНЕНИЕ КРИТИКА)\nМамардашвили.\n\n## 8. ЗАРУБЕЖНАЯ КРИТИКА\nДелёз.", 7);
  assert.deepStrictEqual(crit.blocks.map((b) => b.n), [7, 8]);
});

test("таймер хода запроса: минуты и секунды", () => {
  assert.strictEqual(app.mmss(0), "0:00");
  assert.strictEqual(app.mmss(65000), "1:05");
  assert.strictEqual(app.mmss(125400), "2:05");
});

test("своя модель из настроек уходит в запрос", () => {
  const cfg = cfgFor("openai");
  cfg.models.openai = "gpt-6.2-sol";
  assert.strictEqual(app.buildRequest(cfg, "X", {}).body.model, "gpt-6.2-sol");
});

test("схема в коде совпадает с документом docs/scheme.md", () => {
  const doc = fs.readFileSync(path.join(__dirname, "..", "docs", "scheme.md"), "utf8");
  const block = doc.split("<!-- system-prompt:start -->")[1].split("<!-- system-prompt:end -->")[0];
  const crit = doc.split("<!-- critics-prompt:start -->")[1].split("<!-- critics-prompt:end -->")[0];
  assert.strictEqual(crit.replace(/^\s*```text\n/, "").replace(/\n```\s*$/, "").trim(), app.CRITICS_PROMPT.trim(),
    "Инструкция для критиков в app.js и docs/scheme.md разошлась. Правьте обе вместе.");
  const fromDoc = block.replace(/^\s*```text\n/, "").replace(/\n```\s*$/, "").trim();
  assert.strictEqual(fromDoc, app.SYSTEM_PROMPT.trim(),
    "Системная инструкция в app.js и docs/scheme.md разошлась. Правьте обе вместе.");
});
