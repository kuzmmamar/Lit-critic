// Сверка цитат в docs/reports с полным текстом на ilibrary.ru.
// Как запустить: открыть любую страницу https://ilibrary.ru в браузере, вставить этот файл
// в консоль разработчика и выполнить `await checkAll()`. Тексты грузятся страница за страницей
// (у «Войны и мира» их 361, это пара минут). Сравниваются только буквы: регистр, «ё»/«е»,
// пробелы и знаки не важны; цитата делится по многоточиям, ремарки в скобках пропускаются.
// Результат — список цитат, которых нет в тексте (MISS), с номером строки в .md файле.
// «Доктор Живаго» не проверяется: его текста в открытом доступе нет.

const WORKS = {
  "chekhov-vishnevyi-sad.md": 472, "pushkin-evgenii-onegin.md": 436, "tolstoy-anna-karenina.md": 1099,
  "tolstoy-voina-i-mir.md": 11, "tolstoy-voskresenie.md": 1462, "dostoevsky-besy.md": 1544,
  "dostoevsky-idiot.md": 94, "dostoevsky-bratya-karamazovy.md": 1199,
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

function quotes(md) {
  const out = [];
  md.split("\n").forEach((l, i) => {
    if (l.startsWith(">") || l.startsWith("- «")) return;
    const re = /«((?:[^«»]|«[^«»]*»)+)»/g;
    let m;
    while ((m = re.exec(l))) if ((m[1].match(/[А-Яа-яЁё]+/g) || []).length >= 2) out.push({ line: i + 1, q: m[1] });
  });
  return out;
}

async function checkAll() {
  const report = {};
  for (const [file, id] of Object.entries(WORKS)) {
    const md = await fetch(REPORTS + file + "?t=" + Date.now()).then((r) => r.text());
    const pages = await loadText(id);
    report[file] = quotes(md).map(({ line, q }) => {
      const segs = q.split(/\.\.\.|…/).map((s) => norm(s.replace(/\([^)]*\)/g, ""))).filter((s) => s.length >= 12);
      if (!segs.length) return null;
      const hits = segs.map((s) => pages.find((p) => p.norm.includes(s)));
      return hits.every(Boolean) ? null : { line, q, missing: segs.filter((s, j) => !hits[j]) };
    }).filter(Boolean);
    console.log(file, report[file].length ? report[file] : "всё совпало");
  }
  return report;
}
