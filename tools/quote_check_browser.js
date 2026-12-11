// Сверка цитат в docs/reports с полным текстом на ilibrary.ru.
// Как запустить: открыть любую страницу https://ilibrary.ru в браузере, вставить этот файл
// в консоль разработчика и выполнить `await checkAll()`. Тексты грузятся страница за страницей
// (у «Войны и мира» их 361, это пара минут). Сравниваются только буквы: регистр, «ё»/«е»,
// пробелы и знаки не важны; цитата делится по многоточиям, ремарки в скобках пропускаются.
// Результат — список цитат, которых нет в тексте, с номером строки в .md файле. Цитаты из писем и
// статей критиков (например, Белинского) в тексте романа быть и не должны — их проверяют по изданиям.
// «Доктор Живаго» не проверяется: его текста в открытом доступе нет.

const WORKS = {
  "Anton_Chekhov_Vishnevyy_sad.md": 472, "Aleksandr_Pushkin_Evgeniy_Onegin.md": 436, "Lev_Tolstoy_Anna_Karenina.md": 1099,
  "Lev_Tolstoy_Voyna_i_mir.md": 11, "Lev_Tolstoy_Voskresenie.md": 1462, "Fedor_Dostoevskiy_Besy.md": 1544,
  "Fedor_Dostoevskiy_Idiot.md": 94, "Fedor_Dostoevskiy_Bratya_Karamazovy.md": 1199, "Aleksandr_Pushkin_Kapitanskaya_dochka.md": 107,
  "Gomer_Iliada.md": 5354, "Gomer_Odisseya.md": 5355, "Aleksandr_Ostrovskiy_Bespridannitsa.md": 1202, "Mikhail_Lermontov_Maskarad.md": 1247,
};
const REPORTS = "https://kuzmmamar.github.io/Lit-critic/docs/reports/";

const dec = (b) => new TextDecoder("windows-1251").decode(b);
const norm = (s) => s.toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я]/g, "");

async function getDoc(url) {
  for (let a = 0; a < 4; a++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(r.status);
      return new DOMParser().parseFromString(dec(await r.arrayBuffer()), "text/html");
    } catch (e) { await new Promise((r) => setTimeout(r, 800)); }
  }
  return null;
}

// Страницы идут по ссылке «дальше»: несуществующая страница на ilibrary.ru не отдаёт 404.
async function loadText(id) {
  const pages = [];
  for (let n = 1; ; n++) {
    const d = await getDoc(`/text/${id}/p.${n}/index.html`);
    if (!d) break;
    const t = d.querySelector("#text") || d.body;
    pages.push({ n, head: t.textContent.replace(/\s+/g, " ").trim().slice(0, 80), norm: norm(t.textContent) });
    if (![...d.querySelectorAll("a")].some((a) => a.getAttribute("href") === `/text/${id}/p.${n + 1}/index.html`)) break;
  }
  return pages;
}

// Цитаты-врезки («>») из нескольких строк склеиваются в одну; врезка без «ёлочек» проверяется целиком.
function quotes(md) {
  const units = [];
  let cur = null;
  md.split("\n").forEach((l, i) => {
    if (/^>/.test(l)) {
      const t = l.replace(/^>\s?/, "");
      if (cur) cur.text += " " + t; else units.push((cur = { line: i + 1, text: t, bq: true }));
    } else { cur = null; units.push({ line: i + 1, text: l, bq: false }); }
  });
  const out = [];
  for (const u of units) {
    if (u.text.startsWith("- «") || u.text.startsWith("* **«")) continue;   // строки блока 7 — названия сюжетов
    const re = /«((?:[^«»]|«[^«»]*»)+)»/g;
    let m, any = false;
    while ((m = re.exec(u.text))) if ((m[1].match(/[А-Яа-яЁё]+/g) || []).length >= 2) { any = true; out.push({ line: u.line, q: m[1] }); }
    if (u.bq && !any) out.push({ line: u.line, q: u.text.replace(/\(([^)]{3,60})\)\s*\*?\s*$/, "") });
  }
  return out;
}

async function checkAll() {
  const report = {};
  for (const [file, id] of Object.entries(WORKS)) {
    const md = await fetch(REPORTS + file + "?t=" + Date.now()).then((r) => r.text());
    const pages = await loadText(id);
    report[file] = quotes(md).map(({ line, q }) => {
      // Скобки бывают и ремаркой, которую цитата опускает, и частью текста — пробуем оба варианта.
      const parts = q.split(/\.\.\.|…/).filter((s) => norm(s).length >= 12);
      if (!parts.length) return null;
      const found = (s) => pages.some((p) => p.norm.includes(s));
      const missing = parts.filter((s) => !found(norm(s)) && !found(norm(s.replace(/\([^)]*\)/g, ""))));
      return missing.length ? { line, q, missing } : null;
    }).filter(Boolean);
    console.log(file, report[file].length ? report[file] : "всё совпало");
  }
  return report;
}
