#!/usr/bin/env node
// Структурные проверки проекта: node tools/check.js
// Каждая ошибка говорит, что исправить.
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const exists = (f) => fs.existsSync(path.join(root, f));
const errors = [];

// 1. Обязательные документы
for (const f of ["README.md", "AGENTS.md", "docs/product.md", "docs/roadmap.md", "docs/scheme.md", "docs/prompts.md", "docs/tech.md"]) {
  if (!exists(f)) errors.push(`Нет файла ${f}. Создайте его: это обязательный документ проекта (см. AGENTS.md).`);
}

// 2. AGENTS.md — короткая карта, не энциклопедия
if (exists("AGENTS.md")) {
  const n = read("AGENTS.md").split("\n").length;
  if (n > 100) errors.push(`AGENTS.md: ${n} строк, предел 100. Перенесите подробности в docs/ и оставьте в AGENTS.md ссылку.`);
}

// 3. Цвета только из брендбука
const css = read("styles.css").replace(/\/\*[\s\S]*?\*\//g, "");
const hex = css.match(/#[0-9A-Fa-f]{3,8}\b/g);
if (hex) errors.push(`styles.css: цвета ${[...new Set(hex)].join(", ")} заданы напрямую. Возьмите переменную из tokens.css или добавьте туда новую с комментарием.`);

// 4. Всё, что кэширует sw.js, существует
const shell = (read("sw.js").match(/const SHELL = \[([^\]]*)\]/) || [])[1] || "";
for (const f of shell.match(/"([^"]+)"/g) || []) {
  const name = f.slice(1, -1);
  if (name !== "./" && !exists(name)) errors.push(`sw.js кэширует ${name}, но файла нет. Уберите его из SHELL или добавьте файл.`);
}

// 5. Иконки из манифеста существуют
for (const icon of JSON.parse(read("manifest.webmanifest")).icons || []) {
  if (!exists(icon.src.split("?")[0])) errors.push(`manifest.webmanifest ссылается на ${icon.src}, а файла нет. Сгенерируйте его из icon.svg (docs/tech.md).`);
}

// 6. Никаких ключей API в репозитории
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.name === ".git" || e.name === "node_modules" ? [] : e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
for (const file of walk(root)) {
  if (!/\.(js|html|css|md|json|webmanifest|txt|yml)$/.test(file)) continue;
  const text = fs.readFileSync(file, "utf8");
  if (/sk-(ant-)?[A-Za-z0-9_-]{24,}/.test(text)) errors.push(`${path.relative(root, file)}: похоже на ключ API. Удалите его: ключи вводятся только в настройках приложения на устройстве.`);
}

if (errors.length) {
  console.error("Проверка не пройдена:\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log("Структурные проверки пройдены.");
