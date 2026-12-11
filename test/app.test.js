// Автопроверки логики разбора: node --test test/
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const app = require("../app.js");

const fixture = fs.readFileSync(path.join(__dirname, "fixture-answer.md"), "utf8");
const cutAt = fixture.indexOf("### 8.");
const fixtureMain = fixture.slice(0, cutAt);
const fixtureCritics = fixture.slice(cutAt);

test("основной ответ: резюме и блоки 1–7 по порядку; второй запрос — блоки 8–10", () => {
  const p = app.parseAnalysis(fixtureMain);
  assert.deepStrictEqual(p.blocks.map((b) => b.n), [1, 2, 3, 4, 5, 6, 7]);
  assert.match(p.intro, /Онегин/, "текст под EXECUTIVE SUMMARY становится резюме");
  assert.ok(!/EXECUTIVE SUMMARY/.test(p.intro), "сам заголовок резюме в текст не попадает");
  assert.match(p.blocks[5].body, /Чайльд-Гарольд/);
  const c = app.parseAnalysis(fixtureCritics, app.STEP2_FROM);
  assert.deepStrictEqual(c.blocks.map((b) => b.n), [8, 9, 10]);
  assert.match(c.blocks[0].body, /Белинский/);
  assert.match(c.blocks[2].body, /Харитоньевский/);
});

test("образцы из docs/reports: у каждого резюме, 1–7 и 8–10", () => {
  const dir = path.join(__dirname, "..", "docs", "reports");
  const list = JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8"));
  assert.ok(list.length >= 1);
  for (const x of list) {
    const md = fs.readFileSync(path.join(dir, x.file), "utf8");
    const head = md.slice(0, md.indexOf("EXECUTIVE SUMMARY"));
    assert.ok(!/^>/m.test(head), x.file + ": перед разбором нет служебной шапки");
    assert.ok(!/Разбор (сделан|написан)|\bGemini\b|\bClaude\b|не сверен/i.test(md), x.file + ": в тексте нет пометок о том, кем и как сделан разбор");
    const body = md.slice(md.indexOf("### EXECUTIVE SUMMARY"));
    const cut = body.indexOf("### 8.");
    assert.deepStrictEqual(app.parseAnalysis(body.slice(0, cut)).blocks.map((b) => b.n), [1, 2, 3, 4, 5, 6, 7], x.file);
    assert.deepStrictEqual(app.parseAnalysis(body.slice(cut), app.STEP2_FROM).blocks.map((b) => b.n), [8, 9, 10], x.file);
  }
});

test("заголовки распознаются в разных оформлениях", () => {
  for (const h of ["## 2. ПСИХОЛОГИЧЕСКИЙ ПРОФИЛЬ ПРОТАГОНИСТА", "**2) Психологический профиль**", "2 — Психотип героя", "ПСИХОЛОГИЧЕСКИЙ ПРОФИЛЬ ПРОТАГОНИСТА"]) {
    assert.strictEqual(app.headerOf(h, 2), 2, h);
  }
});

test("блоки 6–10 узнаются, одиннадцатого нет; русская и зарубежная критика раздельно", () => {
  assert.strictEqual(app.headerOf("### 6. СТРУКТУРНЫЙ ДВОЙНИК И РАЗРЕШЕНИЕ КОНФЛИКТА", 6), 6);
  assert.strictEqual(app.headerOf("**6) Структурный двойник**", 6), 6);
  assert.strictEqual(app.headerOf("### 7. ТИПОЛОГИЯ СЮЖЕТОВ (ИНВАРИАНТНАЯ МАТРИЦА)", 7), 7);
  assert.strictEqual(app.headerOf("### 8. РУССКАЯ МЫСЛЬ (МНЕНИЕ КРИТИКА)", 8), 8);
  assert.strictEqual(app.headerOf("### 9. ЗАРУБЕЖНАЯ КРИТИКА", 9), 9);
  assert.strictEqual(app.headerOf("ЗАРУБЕЖНАЯ КРИТИКА", 8), 9, "без номера зарубежный блок не путается с русским");
  assert.strictEqual(app.headerOf("### 10. ГЕОГРАФИЯ И ТОПОГРАФИЯ (ПРИВЯЗКА К ЗЕМЛЕ И ФИНАЛ ГЕРОЯ)", 10), 10);
  assert.strictEqual(app.headerOf("### 10. ХРОНОТОП: ВРЕМЯ, ГЕОГРАФИЯ И ФИНАЛ ГЕРОЯ", 10), 10);
  assert.strictEqual(app.headerOf("11. Что-то ещё", 11), null);
  assert.strictEqual(app.BLOCKS.length, 10);
  assert.strictEqual(app.STEP2_FROM, 8);
  assert.match(app.CRITICS_PROMPT, /Не сравнивай критиков между собой/);
  assert.match(app.SYSTEM_PROMPT, /связными абзацами/, "не телеграфный стиль");
});

test("правило о цитатах: только дословно и с источником, иначе пересказ без кавычек", () => {
  assert.match(app.SYSTEM_PROMPT, /10\. ЦИТАТЫ: правило касается всего ответа — реплик и монологов героев/);
  assert.match(app.SYSTEM_PROMPT, /перескажи мысль своими словами без кавычек/);
  assert.match(app.SYSTEM_PROMPT, /Не склеивай фразы из разных мест/);
  assert.match(app.CRITICS_PROMPT, /только дословные слова критика с указанием работы и года/);
  assert.ok(!/обязательно приведи точную/i.test(app.SYSTEM_PROMPT), "нет требования, толкающего к выдуманной цитате");
  assert.ok(!/ОБЯЗАТЕЛЬНА точная/i.test(app.SYSTEM_PROMPT));
  assert.match(app.userPrompt("X"), /перескажи место без кавычек/);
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

test("списки, жирные имена и таблица превращаются в HTML", () => {
  const p = app.parseAnalysis(fixtureMain);
  assert.match(app.renderBody(p.blocks[2].body), /<strong>Владимир Ленский<\/strong>/);
  assert.match(app.renderBody(p.blocks[6].body), /<ul><li>«Испытание верности себе»/);
  const table = app.renderBody("| Место | Адрес |\n|---|---|\n| Дом | Мойка, 12 |");
  assert.match(table, /<table>/);
  assert.match(table, /<th>Место<\/th>/);
  assert.ok(!table.includes("|---"), "строка-разделитель таблицы не попадает в текст");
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
  assert.match(p, /Строка выше введена как есть\. Сам определи произведение\./);
  assert.match(p, /начни с Executive Summary, сразу после него дай раздел «Краткое содержание».*далее раскрой блоки 1–7/);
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

test("основной разбор — резюме и блоки 1–7, критики и карта (8–10) — отдельным запросом", () => {
  assert.ok(app.SYSTEM_PROMPT.includes("7. ТИПОЛОГИЯ СЮЖЕТОВ"));
  assert.ok(!app.SYSTEM_PROMPT.includes("8. РУССКАЯ МЫСЛЬ"), "критики не в основном запросе");
  assert.ok(app.CRITICS_PROMPT.includes("8. РУССКАЯ МЫСЛЬ") && app.CRITICS_PROMPT.includes("9. ЗАРУБЕЖНАЯ КРИТИКА") && app.CRITICS_PROMPT.includes("10. ХРОНОТОП"));
  assert.ok(!app.CRITICS_PROMPT.includes("1. СМЫСЛОВОЙ ИСТОК"));
  for (const p of ["gemini", "anthropic"]) {
    const r = app.buildRequest(cfgFor(p), "Пруст", { kind: "critics" });
    const system = p === "anthropic" ? r.body.system : r.body.messages[0].content;
    const user = p === "anthropic" ? r.body.messages[0].content : r.body.messages[1].content;
    assert.strictEqual(system, app.CRITICS_PROMPT, p);
    assert.match(user, /"Пруст"/);
    assert.match(user, /блокам 8, 9 и 10/);
  }
  const crit = app.parseAnalysis("8. РУССКАЯ МЫСЛЬ (МНЕНИЕ КРИТИКА)\nМамардашвили.\n\n9. ЗАРУБЕЖНАЯ КРИТИКА\nДелёз.\n\n10. ГЕОГРАФИЯ И ТОПОГРАФИЯ\nКомбре.", 8);
  assert.deepStrictEqual(crit.blocks.map((b) => b.n), [8, 9, 10]);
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

test("инструкции в коде совпадают с документом docs/prompts.md", () => {
  const doc = fs.readFileSync(path.join(__dirname, "..", "docs", "prompts.md"), "utf8");
  const block = doc.split("<!-- system-prompt:start -->")[1].split("<!-- system-prompt:end -->")[0];
  const crit = doc.split("<!-- critics-prompt:start -->")[1].split("<!-- critics-prompt:end -->")[0];
  assert.strictEqual(crit.replace(/^\s*```text\n/, "").replace(/\n```\s*$/, "").trim(), app.CRITICS_PROMPT.trim(),
    "Инструкция для критиков в app.js и docs/prompts.md разошлась. Правьте обе вместе.");
  const fromDoc = block.replace(/^\s*```text\n/, "").replace(/\n```\s*$/, "").trim();
  assert.strictEqual(fromDoc, app.SYSTEM_PROMPT.trim(),
    "Системная инструкция в app.js и docs/prompts.md разошлась. Правьте обе вместе.");
});

test("реестры ролей и сюжетов из docs/registry стоят в инструкции целиком", () => {
  const reg = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "docs", "registry", f), "utf8"));
  const roles = reg("character-roles.json").roles;
  const plots = reg("literary-plots.json");
  assert.strictEqual(roles.length, 12);
  assert.strictEqual(plots.plots.length, 54);
  assert.strictEqual(plots.families.length, 8);
  for (const r of roles) assert.ok(app.SYSTEM_PROMPT.includes(`- ${r.title} — ${r.description}`), "роль " + r.id);
  for (const f of plots.families) assert.ok(app.SYSTEM_PROMPT.includes(`\n${f.title}:\n`), "семейство " + f.id);
  for (const p of plots.plots) assert.ok(app.SYSTEM_PROMPT.includes(`- ${p.title} — ${p.description}`), "сюжет " + p.id);
  assert.ok(!/^\d+\) /m.test(app.SYSTEM_PROMPT), "номеров ролей и сюжетов в инструкции нет");
  assert.ok(!/plot_ids/.test(app.SYSTEM_PROMPT));
  for (const k of Object.keys(plots.classification_roles)) assert.ok(app.SYSTEM_PROMPT.includes(`- ${k}: `), k);
  assert.match(app.SYSTEM_PROMPT, /11\. РЕЕСТРЫ: роли персонажей и сюжеты бери только из реестров ниже/);
});

// Реестр ролей и сюжетов: собираем расхождения образцов с docs/registry.
function registryIssues() {
  const reg = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "docs", "registry", f), "utf8"));
  const plots = reg("literary-plots.json");
  const titles = new Map(plots.plots.map((p) => [p.title, p]));
  const fam = new Map(plots.families.map((f) => [f.id, f.title]));
  const roles = [...new Set(reg("character-roles.json").roles.map((r) => r.title))].sort((p, q) => q.length - p.length);
  const dir = path.join(__dirname, "..", "docs", "reports");
  const out = { numbers: [], found: [], plots: [], roles: [] };
  for (const x of JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8"))) {
    const md = fs.readFileSync(path.join(dir, x.file), "utf8");
    if (/\(роль \d|Сюжет \d|plot_id/.test(md)) out.numbers.push(x.file);
    // «Название» (семейство «…») — в списке «- » или «* **…**»
    const items = [...md.matchAll(/^[-*]\s+(?:\*\*)?«([^»]+)»(?:\*\*)?\s+\(семейство «([^»]+)»\)/gm)];
    if (items.length < 3) out.found.push(x.file);
    for (const m of items) {
      const p = titles.get(m[1]);
      if (!p) out.plots.push(`${x.file}: сюжета «${m[1]}» нет в реестре`);
      else if (m[2] !== fam.get(p.family_id)) out.plots.push(`${x.file}: у «${m[1]}» семейство «${m[2]}», в реестре «${fam.get(p.family_id)}»`);
    }
    const tr = md.split(/Сюжетная траектория:?\**:?/)[1];
    if (tr) {
      const line = tr.trim().split("\n")[0];
      for (const t of line.split(" → ")) if (!titles.has(t.trim())) out.plots.push(`${x.file}: в траектории «${t.trim()}» нет в реестре`);
    }
    for (const m of md.matchAll(/^Роль в романе: (.+)$/gm)) {
      let rest = m[1];
      for (const r of roles) rest = rest.split(r).join("");
      rest = rest.replace(/ — [^,]*/g, "");
      if (!/^[,\s.]*$/.test(rest)) out.roles.push(`${x.file}: роль не из реестра — «${m[1]}»`);
    }
  }
  return out;
}

test("в образцах нет номеров ролей и сюжетов, списки сюжетов распознаются", () => {
  const r = registryIssues();
  assert.deepStrictEqual(r.numbers, [], "номеров нет");
  assert.deepStrictEqual(r.found, [], "в каждом образце не меньше трёх сюжетов");
});

test("в образцах роли и сюжеты — из реестра, семейства совпадают", () => {
  const r = registryIssues();
  assert.deepStrictEqual([...r.plots, ...r.roles], []);
});

test("PDF: разбор раскладывается на резюме и блоки, жирный текст сохраняется", () => {
  const items = app.pdfItems({ title: "Онегин", meta: "Gemini", text: fixtureMain, critics: fixtureCritics, note: "пометка" });
  const heads = items.filter((x) => x.k === "h2").map((x) => x.runs[0].t);
  assert.strictEqual(heads[0], "Резюме");
  assert.strictEqual(heads.length, 12, "резюме, краткое содержание и 10 блоков");
  assert.strictEqual(heads[1], "Краткое содержание");
  assert.ok(items.some((x) => x.k === "summary"));
  assert.ok(items.some((x) => x.k === "li"));
  assert.strictEqual(items[items.length - 1].k, "note");
  assert.deepStrictEqual(app.pdfRuns("Архетип: **Ленский** и *мысль*"), [{ t: "Архетип: ", b: false }, { t: "Ленский", b: true }, { t: " и мысль", b: false }]);
});

test("PDF: файл собран правильно — заголовок, страницы, таблица смещений", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]);
  const pdf = app.buildPdf([{ w: 10, h: 14, data: jpeg }, { w: 10, h: 14, data: jpeg }], 595, 842);
  const text = Buffer.from(pdf).toString("latin1");
  assert.ok(text.startsWith("%PDF-1.4"));
  assert.ok(text.trimEnd().endsWith("%%EOF"));
  assert.match(text, /\/Count 2/);
  const xref = Number(text.match(/startxref\n(\d+)/)[1]);
  assert.strictEqual(text.slice(xref, xref + 4), "xref");
  const offs = text.slice(xref).match(/^(\d{10}) 00000 n $/gm).map((l) => Number(l.slice(0, 10)));
  assert.strictEqual(offs.length, 8, "каталог, список страниц и по три объекта на страницу");
  offs.forEach((o, i) => assert.strictEqual(text.slice(o, o + String(i + 1).length + 6), `${i + 1} 0 obj`, "смещение объекта " + (i + 1)));
});

test("блок 5: пять каналов, три фильтра и полные цитаты — с запасным пересказом", () => {
  const p = app.SYSTEM_PROMPT;
  for (const ch of ["1) Паратекст", "2) Прямой выход нарратора или автора за пределы сцены", "3) Сдвиг регистра в прямой или внутренней речи героя или героини", "4) Сквозные символы, лейтмотивы и сны", "5) Композиционные рифмы и контрапункт"]) assert.ok(p.includes(ch), ch);
  for (const f of ["Испытание финалом", "Сквозная опора", "Смысловая завершённость фрагмента"]) assert.ok(p.includes(f), f);
  assert.match(p, /7\. ПОЛНЫЕ ЦИТАТЫ ИЗ ПЕРВОИСТОЧНИКА: .*без сокращений, купюр, многоточий/);
  assert.match(p, /Полную цитату давай только тогда, когда помнишь слова точно; если не уверен — по правилу 10 перескажи/, "полная цитата не толкает к выдумке");
  assert.ok(!/ОБЯЗАТЕЛЬНА полная прямая цитата/.test(p), "нет безусловного требования цитаты");
  assert.ok(!/plot_ids/.test(p) && !/номера ролей/i.test(p), "номера ролей и сюжетов не возвращаются");
  assert.match(app.userPrompt("X"), /по алгоритму 5 каналов и фильтров верификации/);
  assert.match(app.userPrompt("X"), /если не уверен в точных словах — перескажи место без кавычек/);
});

test("краткое содержание: отдельный абзац после резюме, пересказ только там", () => {
  const p = app.SYSTEM_PROMPT;
  assert.match(p, /4\. В разделе «### КРАТКОЕ СОДЕРЖАНИЕ» \(сразу после Executive Summary\) дай ровно 1 плотный абзац/);
  assert.match(p, /1\. НИКАКОГО пересказа сюжета в аналитических блоках 1–7/);
  assert.ok(p.indexOf("### КРАТКОЕ СОДЕРЖАНИЕ\n") > p.indexOf("### EXECUTIVE SUMMARY\n1–2"), "в структуре раздел идет после резюме");
  assert.match(app.userPrompt("X"), /сразу после него дай раздел «Краткое содержание»/);
  const a = app.parseAnalysis("### EXECUTIVE SUMMARY\nСмысл.\n\n### КРАТКОЕ СОДЕРЖАНИЕ\nОнегин, 26 лет, убивает Ленского.\n\n1. СМЫСЛОВОЙ ИСТОК\nТекст.");
  assert.strictEqual(a.intro, "Смысл.");
  assert.strictEqual(a.plot, "Онегин, 26 лет, убивает Ленского.");
  assert.deepStrictEqual(a.blocks.map((b) => b.n), [1]);
  assert.strictEqual(app.parseAnalysis("### EXECUTIVE SUMMARY\nСмысл.\n\n1. СМЫСЛОВОЙ ИСТОК\nТекст.").plot, "", "старые ответы без раздела работают");
  const items = app.pdfItems({ title: "О", text: fixtureMain });
  assert.ok(items.some((x) => x.k === "h2" && x.runs[0].t === "Краткое содержание"), "раздел попадает в PDF");
});

test("инструкция следует схеме docs/scheme.md: возраст, охват, карточки, формат сюжетов, 2+2 критика", () => {
  const p = app.SYSTEM_PROMPT, c = app.CRITICS_PROMPT;
  assert.match(p, /У каждого упомянутого героя в скобках укажи возраст на момент события/);
  assert.match(p, /возраст пиши числом без слов «около» и «лет»/);
  assert.match(p, /оценку диапазоном через тире \(17–18\)/);
  assert.match(p, /в начале и в конце периода через тире \(42–60\)/);
  assert.ok(p.includes("*Хронологический охват: [длительность основного действия, ретроспектив и эпилога].*"));
  assert.ok(p.indexOf("*Хронологический охват") < p.indexOf("### 3. МУЖСКИЕ АРХЕТИПЫ"), "строка охвата перед блоком 3");
  for (const k of ["**Имя Отчество Фамилия (возраст на начало/возраст на конец)**", "например (35/47), без слов «около» и «лет»", "вместо числа дай диапазон через тире: (30–35/42–47)", "каждый структурный двойник или параллельный сюжет, названный во вводном абзаце блока, получает отдельный развёрнутый пункт", "Архетип: [", "Роль в романе: [", "Текстовый маркер: ["]) assert.ok(p.includes(k), k);
  assert.match(p, /отдельную строку «Возраст:» не пиши/);
  assert.ok(p.includes("* **«Точное название сюжета»** (семейство «Точное название семейства») — **ОСНОВНОЙ СЮЖЕТ**, **СКВОЗНОЙ СЮЖЕТ** или **ЭПИЗОД**"));
  assert.match(p, /\(часть X, глава Y\), \(книга X, глава Y\), \(глава X, строфа Y\) или \(действие X\)/);
  assert.match(p, /блоки 1, 2 и 6 пиши связными абзацами, без маркированных списков/);
  assert.match(c, /2 значимых русских критика или философа/);
  assert.match(c, /2 значимых зарубежных/);
  assert.match(c, /если не уверен в названии или годе, выбери другого критика вместо оговорки/);
  assert.match(app.userPrompt("X"), /перед блоком 3 поставь строку «Хронологический охват»/);
  assert.match(app.criticsUserPrompt("X"), /двух русских и двух зарубежных критиков/);
  for (const h of ["### 1. СМЫСЛОВОЙ ИСТОК", "### 7. ТИПОЛОГИЯ СЮЖЕТОВ"]) assert.ok(p.includes(h), h);
  assert.ok(c.includes("### 10. ХРОНОТОП: ВРЕМЯ, ГЕОГРАФИЯ И ФИНАЛ ГЕРОЯ/ГЕРОИНИ"));
  assert.match(c, /Художественное время и композиционный ритм/);
  assert.match(p, /жанровая природа произведения и её трансформация автором/);
  assert.ok(p.includes("Оптика повествования (нарратор и фокализация):"), "оптика в блоке 5");
  assert.strictEqual(app.headerOf("### 10. ХРОНОТОП: ВРЕМЯ, ГЕОГРАФИЯ И ФИНАЛ ГЕРОЯ/ГЕРОИНИ", 10), 10);
});

test("карточки героев в блоках 3 и 4: возраст в виде (начало/конец), без «около»", () => {
  const dir = path.join(__dirname, "..", "docs", "reports");
  const ok = /\((\d+(–\d+)?\/\d+(–\d+)?|бессмертн[а-я]+|вневременн[^)]*|умерла[^)]*)\)( и [^(]+\(\d+\/\d+\))?$/;
  for (const x of JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8"))) {
    const md = fs.readFileSync(path.join(dir, x.file), "utf8");
    const sec = md.slice(md.indexOf("### 3."), md.indexOf("### 5."));
    const heads = [...sec.matchAll(/^\*\*([^*\n]+)\*\*\s*$/gm)].map((m) => m[1]);
    assert.ok(heads.length >= 4, x.file + ": карточки найдены");
    for (const h of heads) assert.match(h, ok, x.file + ": " + h);
    const plot = md.slice(md.indexOf("### КРАТКОЕ СОДЕРЖАНИЕ"), md.indexOf("### 1."));
    assert.ok(!/около/.test(plot), x.file + ": в «Кратком содержании» нет слова «около»");
  }
});

test("правило: в разборе нет служебных пометок о том, кем и как он сделан", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  assert.ok(!/Исправлен по правилам|[Оо]бразец|Образцы/.test(src), "в карточках готовых разборов нет служебных подписей и меток");
  assert.match(app.SYSTEM_PROMPT, /в том числе «не сверено», «точная работа не сверена»/);
  assert.match(app.CRITICS_PROMPT, /оговорки о проверке вроде «точная работа не сверена»/);
  assert.match(app.SYSTEM_PROMPT, /служебных пометок: не пиши, кем, где и как сделан разбор/);
  assert.match(app.CRITICS_PROMPT, /служебных пометок \(кем, где и как сделан разбор/);
});
