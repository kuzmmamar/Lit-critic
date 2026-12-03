// Автопроверки логики разбора: node --test test/
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const app = require("../app.js");

const fixture = fs.readFileSync(path.join(__dirname, "fixture-answer.md"), "utf8");

test("ответ модели делится ровно на пять блоков по порядку", () => {
  const p = app.parseAnalysis(fixture);
  assert.deepStrictEqual(p.blocks.map((b) => b.n), [1, 2, 3, 4, 5]);
  assert.strictEqual(p.intro, "");
  assert.match(p.blocks[0].body, /Живаго/);
  assert.match(p.blocks[4].body, /Юрятин/);
});

test("заголовки распознаются в разных оформлениях", () => {
  for (const h of ["## 2. ПСИХОЛОГИЧЕСКИЙ ПРОФИЛЬ ПРОТАГОНИСТА", "**2) Психологический профиль**", "2 — Психотип героя", "ПСИХОЛОГИЧЕСКИЙ ПРОФИЛЬ ПРОТАГОНИСТА"]) {
    assert.strictEqual(app.headerOf(h, 2), 2, h);
  }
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

test("запрос к Claude собран по схеме: системная инструкция, шаблон, температура", () => {
  const cfg = JSON.parse(JSON.stringify(app.DEFAULTS));
  cfg.keys.anthropic = "test-key";
  const r = app.buildRequest(cfg, "Борис Пастернак — Доктор Живаго", { withTemp: true });
  assert.strictEqual(r.url, "https://api.anthropic.com/v1/messages");
  assert.strictEqual(r.body.system, app.SYSTEM_PROMPT);
  assert.strictEqual(r.body.temperature, 0.4);
  assert.strictEqual(r.body.stream, true);
  assert.match(r.body.messages[0].content, /"Борис Пастернак — Доктор Живаго"/);
  assert.match(r.body.messages[0].content, /Строго следуй пяти обязательным блокам/);
  assert.strictEqual(r.headers["x-api-key"], "test-key");
});

test("OpenAI-совместимый сервис получает системную инструкцию первым сообщением", () => {
  const cfg = JSON.parse(JSON.stringify(app.DEFAULTS));
  cfg.provider = "compat"; cfg.keys.compat = "k"; cfg.models.compat = "m"; cfg.baseUrl = "https://example.test/v1/";
  const r = app.buildRequest(cfg, "X — Y", { withTemp: false });
  assert.strictEqual(r.url, "https://example.test/v1/chat/completions");
  assert.strictEqual(r.body.messages[0].role, "system");
  assert.ok(!("temperature" in r.body));
});

test("схема в коде совпадает с документом docs/scheme.md", () => {
  const doc = fs.readFileSync(path.join(__dirname, "..", "docs", "scheme.md"), "utf8");
  const block = doc.split("<!-- system-prompt:start -->")[1].split("<!-- system-prompt:end -->")[0];
  const fromDoc = block.replace(/^\s*```text\n/, "").replace(/\n```\s*$/, "").trim();
  assert.strictEqual(fromDoc, app.SYSTEM_PROMPT.trim(),
    "Системная инструкция в app.js и docs/scheme.md разошлась. Правьте обе вместе.");
});
