/* Lit Critic — разбор литературного произведения: резюме и блоки 1–7 сразу, блоки 8–10 (критики и карта) по кнопке. */
(function () {
  "use strict";

  /* ================= Схема: промпты ================= */

  /* Схема владельца (docs/scheme.md, 4.12.2026): шаг 1 — резюме и блоки 1–7,
     шаг 2 — блоки 8–10 по кнопке в отчёте. Тексты совпадают с документом слово в слово (проверяет тест). */
  const SYSTEM_PROMPT = `Ты — ведущий литературный аналитик, специалист по глубинной психологии (юнгианство, архетипический анализ), экзистенциализму, типологии сюжетов и культурной топографии.

Твоя задача — формировать концентрированный, интеллектуально насыщенный и психологически выверенный разбор произведений.

ПРАВИЛА И СТИЛЬ:
1. НИКАКОГО пересказа сюжета и школьных ярлыков. Пиши только выводы, смыслы, психологические механизмы и причинно-следственные связи.
2. Без вводной «воды» и шаблонных приветствий. Начинай прямо с заголовка «### EXECUTIVE SUMMARY».
3. В Executive Summary пиши строго по существу, избегая оборотов «это не X, а Y». Обязательно сформулируй главный конфликт, способ его разрешения, социальную неуспешность протагониста и метатекстовую мысль автора.
4. Тон: плотный, аналитический, точный, без морализаторства и сентиментальности. Раскрывай каждую мысль полностью, связными абзацами.
5. В блоках 3 и 4 (персонажи) не расписывай длинные пояснения роли: после имени персонажа указывай строго по шаблону:
   * **Архетип:** [Название архетипа]
   * **Роль в романе:** [Названия и номера ролей из реестра персонажей]
6. В блоке 5 (Авторский метатекст) выдели фактические каналы передачи авторской мысли (их количество определяется реальной поэтикой текста, без искусственного ограничения числом), и ПОД КАЖДЫМ подпунктом подкрепи его текстом: дословной цитатой с источником или, если дословно не помнишь, пересказом места без кавычек (по правилу 8).
7. В блоке 7 (Типология) используй матрицу инвариантных сюжетов (номер, название, семейство), присваивая роли: «основной», «сквозной», «эпизод», «мотив», и выводи упорядоченный список plot_ids.
8. ЦИТАТЫ: правило касается всего ответа — реплик и монологов героев, текстовых маркеров в блоках 3 и 4, ремарок, авторских слов и слов критиков. В кавычках приводи только дословный текст с указанием источника (часть, глава или действие произведения). Если не уверен, что помнишь слова дословно, перескажи мысль своими словами без кавычек. Не склеивай фразы из разных мест в одну цитату и не дописывай их.

ОБЯЗАТЕЛЬНАЯ СТРУКТУРА ОТВЕТА:

### EXECUTIVE SUMMARY
1–2 емких параграфа: главный конфликт, его разрешение, фиксация социального поражения героя и метатекстовый смысл книги.

1. СМЫСЛОВОЙ ИСТОК И ЭТИМОЛОГИЯ (ФУНДАМЕНТ)
- Анализ названия романа или имени/фамилии протагониста (этимология, сакральный подтекст).
- Формулировка глубинного экзистенциального конфликта.
- Философский фундамент героя и фигура наставника.

2. ПСИХОЛОГИЧЕСКИЙ ПРОФИЛЬ ПРОТАГОНИСТА
- Психотип, ключевой внутренний раскол и механизм реагирования на исторический слом.
- Отношение к навязанной эпохой роли.
- Личный финал: внешнее социальное поражение vs метафизическая победа.

3. МУЖСКИЕ АРХЕТИПЫ И СЮЖЕТНЫЕ РОЛИ
- Для каждого персонажа (3–5 ключевых фигур):
  * **Архетип:** [Архетипическая функция]
  * **Роль в романе:** [Сюжетные роли по классификатору]

4. ЖЕНСКИЕ АРХЕТИПЫ И СЮЖЕТНЫЕ РОЛИ
- Для каждого персонажа (полюса Анимы и наследие):
  * **Архетип:** [Архетипическая функция]
  * **Роль в романе:** [Сюжетные роли по классификатору]

5. АВТОРСКИЙ МЕТАТЕКСТ (КАНАЛЫ АВТОРСКОЙ РЕФЛЕКСИИ)
- Фактические каналы/русла, через которые автор транслирует философские или этические законы поверх фабулы.
- Под каждым каналом — подтверждение из текста: дословная цитата с источником или пересказ места без кавычек (по правилу 8).

6. СТРУКТУРНЫЙ ДВОЙНИК И РАЗРЕШЕНИЕ КОНФЛИКТА
- 1–2 более ранних произведения или мифа (параллели персонажей, ключевые сцены).
- Модель разрешения конфликта: сопоставление уровней финала (судебное обнуление порядка мечом; падение на биологическое дно земли; трансцендентная победа слова над распадом).
- Прямые маркеры текста (стихотворение-манифест, эпиграф, аллюзия).

7. ТИПОЛОГИЯ СЮЖЕТОВ (ИНВАРИАНТНАЯ МАТРИЦА)
- Реестр сюжетов произведения по классификатору с ролями («основной», «сквозной», «эпизод», «мотив»).
- Упорядоченная сюжетная траектория произведения в виде массива plot_ids.`;

  const CRITICS_PROMPT = `Ты — ведущий литературный аналитик, специалист по глубинной психологии, культурологии и культурной топографии.

Твоя задача — предоставить критический контекст и точную географическую привязку романа.

ПРАВИЛА И СТИЛЬ:
1. НИКАКОГО пересказа фабулы и общих фраз. Начинай прямо с заголовка «8. РУССКАЯ МЫСЛЬ (МНЕНИЕ КРИТИКА)».
2. В блоках критики излагай только подлинные идеи исследователей, действительно писавших о романе. Не сравнивай критиков между собой. Не выдумывай работы.
3. В блоке 10 давай предельно точные документальные адреса, здания и природные локусы. Обязательно подробно раскрой место, физические обстоятельства и символизм гибели главного героя.
4. ЦИТАТЫ: в кавычках приводи только дословные слова критика с указанием работы и года. Если не уверен в дословности, излагай его мысль своими словами без кавычек.

ОБЯЗАТЕЛЬНАЯ СТРУКТУРА ОТВЕТА:

8. РУССКАЯ МЫСЛЬ (МНЕНИЕ КРИТИКА)
- 2 ключевых прочтения отечественной философско-филологической традиции.
- Имя, работа, год и развернутая мысль критика.

9. ЗАРУБЕЖНАЯ КРИТИКА
- 1–2 зарубежных мыслителя или критика.
- Имя, статья/выступление, год и ключевой тезис.

10. ГЕОГРАФИЯ И ТОПОГРАФИЯ (ПРИВЯЗКА К ЗЕМЛЕ И ФИНАЛ ГЕРОЯ)
- Конкретные города, улицы, дома и природные ландшафты с их психологической функцией.
- Отдельный акцент: точный локус, бытовые детали и метафизический смысл смерти протагониста.`;

  function userPrompt(title) {
    return `Сделай глубокий психологический, архетипический, типологический и метатекстовый разбор романа:
"${title}"

Строка выше введена как есть. Сам определи произведение.

Строго следуй структуре из системной инструкции: начни с Executive Summary, далее раскрой блоки 1–7. В блоках 3 и 4 используй краткий формат («Архетип: ...», «Роль в романе: ...»). В блоке 5 выдели фактические каналы авторской рефлексии и под каждым подпунктом дай дословную цитату с источником или пересказ без кавычек. Цитаты в кавычках — только дословные и с источником.`;
  }

  function criticsUserPrompt(title) {
    return `Дай критический контекст и топографию романа:
"${title}"

Строго следуй блокам 8, 9 и 10 из системной инструкции. Начни сразу с заголовка «8. РУССКАЯ МЫСЛЬ (МНЕНИЕ КРИТИКА)». В блоке 10 обязательно подробно опиши реальный адрес, обстоятельства и символику смерти главного героя.`;
  }

  const BLOCKS = [
    { n: 1, name: "Философия и исток", short: "Исток", tag: "Смысловой исток и этимология",
      sub: "Название и имя героя, главный экзистенциальный конфликт, философский фундамент и наставник.",
      key: /исток|этимолог|фундамент|философ/i },
    { n: 2, name: "Психотип героя", short: "Герой", tag: "Психологический профиль",
      sub: "Психотип, внутренний раскол, отношение к навязанной роли, личный финал.",
      key: /психологическ|профиль|протагонист|психотип/i },
    { n: 3, name: "Система мужских сил", short: "Мужские", tag: "Мужские архетипы и сюжетные роли",
      sub: "3–5 ключевых фигур: архетип и роль в романе по реестру ролей.",
      key: /мужск/i },
    { n: 4, name: "Женские архетипы", short: "Женские", tag: "Женские архетипы и сюжетные роли",
      sub: "Полюса Анимы и наследие: архетип и роль в романе по реестру ролей.",
      key: /женск|аним/i },
    { n: 5, name: "Авторский метатекст", short: "Метатекст", tag: "Каналы авторской рефлексии",
      sub: "Через какие каналы говорит автор — с подтверждением из текста под каждым.",
      key: /метатекст|рефлекси|авторск/i },
    { n: 6, name: "Структурный двойник", short: "Двойник", tag: "Скрытый каркас и разрешение конфликта",
      sub: "Произведение или миф, чью структуру повторяет роман, и модель разрешения конфликта.",
      key: /двойник|каркас|структур|параллел/i },
    { n: 7, name: "Типология сюжетов", short: "Сюжеты", tag: "Инвариантная матрица",
      sub: "Инвариантные сюжеты с ролями «основной», «сквозной», «эпизод», «мотив» и цепочка plot_ids.",
      key: /типолог|инвариант|матриц/i },
    { n: 8, name: "Русская мысль", short: "Русские", tag: "Мнение критика",
      sub: "Два ключевых прочтения отечественной философско-филологической традиции.",
      key: /русск|отечествен/i },
    { n: 9, name: "Зарубежная критика", short: "Зарубежные", tag: "Мнение критика",
      sub: "Один-два зарубежных мыслителя или критика и их ключевой тезис.",
      key: /зарубежн|западн|иностран/i },
    { n: 10, name: "Карта романа (адреса)", short: "Карта", tag: "География, топография и локус гибели героя",
      sub: "Города, улицы, дома и ландшафты; точное место и обстоятельства гибели героя.",
      key: /географ|топограф|карта/i },
  ];
  const STEP2_FROM = 8;   // блоки 8–10 — второй запрос, по кнопке в отчёте

  const EXAMPLES = [
    "Пастернак Живаго",
    "Тихий Дон",
    "Идиот",
    "Пруст",
  ];


  /* ================= Маска (рисунок из проекта voice→txt без изменений) ================= */

  const MASK_SVG = `<svg class="mask-art" viewBox="0 0 240 340" aria-hidden="true">
    <g>
      <circle class="ln" cx="120" cy="12" r="9" />
      <path class="ln" d="M110 22 h20 M108 26 h24" />
      <path class="ln" d="M56 120 C 56 80, 84 40, 108 26 L132 26 C 156 40, 184 80, 184 120" />
      <path class="ln" d="M120 100 C 112 90, 96 84, 90 72 C 84 60, 96 50, 104 56 C 110 60, 114 62, 120 62 C 126 62, 130 60, 136 56 C 144 50, 156 60, 150 72 C 144 84, 128 90, 120 100 Z" />
      <path class="ln thin" d="M120 92 C 114 85, 102 80, 98 72 C 96 66, 100 62, 104 64 C 110 68, 114 69, 120 69 C 126 69, 130 68, 136 64 C 140 62, 144 66, 142 72 C 138 80, 126 85, 120 92 Z" />
      <path class="ln thin" d="M120 72 V86 M112 72 L114 82 M128 72 L126 82" />
      <circle class="dot" cx="120" cy="44" r="1.6" />
      <circle class="dot" cx="166" cy="66" r="1.6" />
    </g>
    <g>
      <path class="ln" d="M4 128 C 40 112, 200 112, 236 128 C 239 136, 240 144, 238 152 C 196 174, 44 174, 2 152 C 0 144, 1 136, 4 128 Z" />
      <path class="ln thin" d="M3 135 C 42 120, 198 120, 237 135" />
      <path class="ln thin" d="M2 146 C 44 166, 196 166, 238 146" />
    </g>
    <g>
      <path class="ln" d="M47 168 C 42 214, 46 260, 70 296 C 88 320, 106 330, 120 330 C 134 330, 152 320, 170 296 C 194 260, 198 214, 193 168" />
      <path class="ln thin" d="M46 164 L42 178 M52 164 L50 172 M194 164 L198 178 M188 164 L190 172" />
      <path class="ln" d="M46 186 C 34 172, 14 176, 14 200 C 14 226, 26 244, 34 260 C 38 268, 44 272, 50 268" />
      <path class="ln thin" d="M40 196 C 30 194, 26 208, 32 222 C 36 230, 40 236, 42 244" />
      <path class="ln" d="M194 186 C 206 172, 226 176, 226 200 C 226 226, 214 244, 206 260 C 202 268, 196 272, 190 268" />
      <path class="ln thin" d="M200 196 C 210 194, 214 208, 208 222 C 204 230, 200 236, 198 244" />
      <path class="ln thin" d="M32 266 L28 287 M208 266 L212 287" />
      <circle class="ln gold" cx="26" cy="304" r="17" />
      <circle class="ln gold" cx="26" cy="304" r="12" />
      <circle class="ln gold" cx="26" cy="327" r="5" />
      <circle class="ln gold" cx="214" cy="304" r="17" />
      <circle class="ln gold" cx="214" cy="304" r="12" />
      <circle class="ln gold" cx="214" cy="327" r="5" />
      <path class="ln" d="M60 175 C 72 161, 100 160, 116 172 L112 178 C 98 171, 78 171, 60 175 Z" />
      <path class="ln" d="M180 175 C 168 161, 140 160, 124 172 L128 178 C 142 171, 162 171, 180 175 Z" />
      <path class="ln thin eye" d="M54 202 C 64 180, 104 178, 116 200 C 104 222, 68 224, 54 202 Z" />
      <path class="ln eye" d="M58 202 C 68 186, 100 184, 112 200 C 102 216, 72 218, 58 202 Z" />
      <path class="ln thin eye" d="M186 202 C 176 180, 136 178, 124 200 C 136 222, 172 224, 186 202 Z" />
      <path class="ln eye" d="M182 202 C 172 186, 140 184, 128 200 C 138 216, 168 218, 182 202 Z" />
      <circle class="ln iris" cx="86" cy="201" r="11" />
      <circle class="ln iris" cx="154" cy="201" r="11" />
      <circle class="pupil" cx="86" cy="201" r="5.5" />
      <circle class="pupil" cx="154" cy="201" r="5.5" />
      <path class="ln lid" d="M58 202 C 72 212, 98 212, 112 202 M66 207 L62 213 M85 210 L85 216 M104 207 L108 213" />
      <path class="ln lid" d="M182 202 C 168 212, 142 212, 128 202 M174 207 L178 213 M155 210 L155 216 M136 207 L132 213" />
      <path class="ln" d="M112 200 C 112 220, 108 230, 102 236 C 92 240, 92 254, 104 254 C 110 256, 114 252, 120 254 C 126 252, 130 256, 136 254 C 148 254, 148 240, 138 236 C 132 230, 128 220, 128 200" />
      <path class="ln thin" d="M110 244 C 114 236, 126 236, 130 244" />
      <path class="ln thin" d="M96 248 C 88 256, 82 266, 84 278 M144 248 C 152 256, 158 266, 156 278" />
      <path class="ln" d="M120 258 C 106 252, 88 256, 74 264 C 68 267, 62 266, 56 260 C 60 272, 76 272, 90 268 C 102 265, 112 264, 120 266 C 128 264, 138 265, 150 268 C 164 272, 180 272, 184 260 C 178 266, 172 267, 166 264 C 152 256, 134 252, 120 258 Z" />
      <path class="ln" d="M88 272 C 96 298, 144 298, 152 272 M90 272 C 104 276, 136 276, 150 272" />
      <path class="ln mouth" d="M98 277 C 106 289, 134 289, 142 277 C 128 281, 112 281, 98 277 Z" />
      <path class="ln" d="M104 300 C 110 302, 130 302, 136 300 C 130 310, 124 320, 120 334 C 116 320, 110 310, 104 300 Z" />
    </g>
  </svg>`;

  function maskHtml(extra) {
    return `<div class="mask ${extra || ""}">${MASK_SVG.replace(/class="ln/g, 'pathLength="1" class="ln')}</div>`;
  }

  /* ================= Разбор ответа модели на блоки ================= */

  function headerOf(line, expectFrom) {
    const s = line.replace(/^[\s>#*_]+/, "").replace(/[\s*_#:]+$/, "");
    if (!s || s.length > 110) return null;
    const m = s.match(/^(?:блок\s+)?(\d{1,2})\s*[.):—–-]\s*(.+)$/i);
    if (m) {
      const n = Number(m[1]);
      if (n >= expectFrom && n <= BLOCKS.length && BLOCKS[n - 1].key.test(m[2])) return n;
      return null;
    }
    // Заголовок без номера: короткая строка прописными с ключевым словом блока
    const letters = s.replace(/[^A-Za-zА-Яа-яЁё]/g, "");
    if (letters.length >= 6 && s.length <= 80 && letters === letters.toUpperCase()) {
      for (let n = expectFrom; n <= BLOCKS.length; n++) if (BLOCKS[n - 1].key.test(s)) return n;
    }
    return null;
  }

  function parseAnalysis(text, startFrom) {
    const lines = String(text || "").split("\n");
    const out = { intro: "", blocks: [] };
    let cur = null;
    const intro = [];
    let expect = startFrom || 1;
    for (const line of lines) {
      const n = headerOf(line, expect);
      if (n) {
        cur = { n, body: [] };
        out.blocks.push(cur);
        expect = n + 1;
      } else if (cur) cur.body.push(line);
      else intro.push(line);
    }
    out.intro = intro.filter((l) => !/^[#*\s]*executive summary[*\s:]*$/i.test(l) && !/^[#*\s]*резюме[*\s:]*$/i.test(l)).join("\n").trim();
    out.blocks = out.blocks.map((b) => ({ n: b.n, body: b.body.join("\n").trim() }));
    return out;
  }

  /* ================= Мини-разметка: текст модели → HTML ================= */

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function inline(s) {
    let h = esc(s);
    h = h.replace(/`([^`]+)`/g, "<code>$1</code>");
    h = h.replace(/\*\*([^*]+?)\*\*/g, "<strong>$1</strong>");
    h = h.replace(/__([^_]+?)__/g, "<strong>$1</strong>");
    h = h.replace(/(^|[\s(«"])\*([^*\s][^*]*?)\*(?=[\s).,;:!?»"]|$)/g, "$1<em>$2</em>");
    h = h.replace(/\*\*/g, ""); // незакрытое выделение, пока текст ещё идёт
    return h;
  }

  function splitRow(line) {
    return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
  }

  function renderBody(text) {
    const lines = String(text || "").split("\n");
    const html = [];
    let para = [];
    let list = [];
    let table = [];
    const flushPara = () => { if (para.length) { html.push("<p>" + inline(para.join(" ")) + "</p>"); para = []; } };
    const flushList = () => {
      if (list.length) {
        html.push("<ul>" + list.map((i) => `<li${i.sub ? ' class="sub"' : ""}>${inline(i.t)}</li>`).join("") + "</ul>");
        list = [];
      }
    };
    const flushTable = () => {
      if (!table.length) return;
      const rows = table.filter((r) => !/^\s*\|?[\s:|-]+\|?\s*$/.test(r)).map(splitRow);
      table = [];
      if (!rows.length) return;
      const head = rows[0];
      const body = rows.slice(1);
      html.push('<div class="table-wrap"><table><thead><tr>' + head.map((c) => "<th>" + inline(c) + "</th>").join("") +
        "</tr></thead><tbody>" + body.map((r) => "<tr>" + r.map((c) => "<td>" + inline(c) + "</td>").join("") + "</tr>").join("") +
        "</tbody></table></div>");
    };
    const flushAll = () => { flushPara(); flushList(); flushTable(); };

    for (const raw of lines) {
      const line = raw.replace(/\s+$/, "");
      if (!line.trim()) { flushAll(); continue; }
      if (/^\s*\|.*\|/.test(line)) { flushPara(); flushList(); table.push(line); continue; }
      flushTable();
      if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { flushAll(); continue; }
      let m = line.match(/^\s*#{1,6}\s+(.*)$/);
      if (m) { flushAll(); html.push("<h4>" + inline(m[1].replace(/[#\s]+$/, "")) + "</h4>"); continue; }
      m = line.match(/^(\s*)(?:[-*•–—]|\d+[.)])\s+(.*)$/);
      if (m) { flushPara(); list.push({ sub: m[1].replace(/\t/g, "  ").length >= 2, t: m[2] }); continue; }
      if (list.length && /^\s{2,}\S/.test(line)) { list[list.length - 1].t += " " + line.trim(); continue; }
      flushList();
      para.push(line.trim());
    }
    flushAll();
    return html.join("");
  }

  /* ================= Обращение к модели ================= */

  /* Четыре сервиса. Модель выбирается сама: приложение спрашивает у сервиса список моделей
     по ключу и берёт самую сильную по правилам ниже. Уровень рассуждения у всех — high.
     model — запасная модель, если список получить не удалось. Сверено с документацией 3.12.2026. */
  const PROVIDERS = {
    gemini: {
      label: "Gemini", vendor: "Google", model: "gemini-4-argon",
      url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      modelsUrl: "https://generativelanguage.googleapis.com/v1beta/openai/models",
      keyHint: "AIza…", keyUrl: "https://aistudio.google.com/apikey",
      family: /^gemini-\d/,
      skip: /image|tts|live|lite|transcribe|embed|aqa|robotics|omni|audio|nano|banana|gemma|computer|research|antigravity|decision|customtools|-exp/,
      tiers: ["argon", "carbon", "neon", "pro", "hydrogen", "flash"],
    },
    openai: {
      label: "ChatGPT", vendor: "OpenAI", model: "gpt-6.2-astra",
      url: "https://api.openai.com/v1/chat/completions",
      modelsUrl: "https://api.openai.com/v1/models",
      keyHint: "sk-…", keyUrl: "https://platform.openai.com/api-keys",
      family: /^gpt-\d/,
      skip: /mini|nano|audio|realtime|search|codex|image|tts|transcribe|embed|instruct|chat-latest|-pro|oss|\d{4}-\d{2}-\d{2}/,
      tiers: ["astra", "sol", "terra", "luna"],
    },
    xai: {
      label: "Grok", vendor: "xAI", model: "grok-4.7",
      url: "https://api.x.ai/v1/chat/completions",
      modelsUrl: "https://api.x.ai/v1/models",
      keyHint: "xai-…", keyUrl: "https://console.x.ai",
      family: /^grok-\d/,
      skip: /fast|mini|code|image|imagine|vision|video|voice|multi-agent|beta|-\d{4}$/,
      tiers: [],
    },
    anthropic: {
      label: "Claude", vendor: "Anthropic", model: "claude-opus-5-5",
      url: "https://api.anthropic.com/v1/messages",
      modelsUrl: "https://api.anthropic.com/v1/models?limit=1000",
      keyHint: "sk-ant-…", keyUrl: "https://platform.claude.com",
      family: /^claude-/,
      skip: /^$/,
      tiers: ["mythos", "fable", "opus", "sonnet", "haiku"],
    },
  };
  const PROVIDER_ORDER = ["gemini", "openai", "xai", "anthropic"];
  // Модели, которые раньше стояли по умолчанию: в сохранённых настройках их заменяет автовыбор
  const OLD_DEFAULT_MODELS = ["gemini-4-argon", "gemini-4-neon", "gpt-6.2-astra", "grok-4.7", "claude-opus-5-5", "claude-sonnet-5-5"];
  const EFFORT = "high";

  const DEFAULTS = {
    provider: "gemini",
    keys: { gemini: "", openai: "", xai: "", anthropic: "" },
    models: { gemini: "", openai: "", xai: "", anthropic: "" },   // пусто = автовыбор лучшей
    systemPrompt: "",                         // пусто = исходная схема
  };

  /* Самая сильная модель из списка сервиса.
     Сравнение: старшая версия → ступень линейки (tiers, слева сильнее) → не preview → младшая версия. */
  function modelScore(p, id) {
    const meta = PROVIDERS[p];
    const rest = id.replace(meta.family, "");
    const v = (id.match(/(\d+)(?:[.-](\d+))?/) || [0, 0, 0]);
    const tierIdx = meta.tiers.findIndex((t) => id.includes(t));
    return [Number(v[1]) || 0, tierIdx < 0 ? -1 : meta.tiers.length - tierIdx, /preview/.test(id) ? 0 : 1, Number(v[2]) || 0, -id.length, rest];
  }
  // Все подходящие модели сервиса, от самой сильной к слабой
  function rankModels(p, ids) {
    const meta = PROVIDERS[p];
    const cands = [...new Set((ids || []).map((x) => String(x).replace(/^models\//, "")))]
      .filter((id) => meta.family.test(id) && !meta.skip.test(id));
    cands.sort((a, b) => {
      const x = modelScore(p, a), y = modelScore(p, b);
      for (let i = 0; i < 5; i++) if (x[i] !== y[i]) return y[i] - x[i];
      return 0;
    });
    return cands;
  }
  function pickBest(p, ids) { return rankModels(p, ids)[0] || ""; }

  /* Ответ означает «этой модели вам не дают» (а не ошибку ключа или сети):
     тогда пробуем следующую по силе. */
  function modelUnavailable(status, msg) {
    msg = String(msg || "");
    if (/api.?key/i.test(msg) && !/tier|plan|billing/i.test(msg)) return false;      // неверный ключ — не про модель
    if (/location|country|region/i.test(msg)) return false;                            // страна — не поможет другая модель
    if (status === 404) return true;
    if (status === 403) return true;
    if (status === 400 && /model|not (found|supported|available)|unsupported|permission|access/i.test(msg)) return true;
    if (status === 429 && /limit:\s*0|free.?tier|billing|not available|paid|quota exceeded for metric/i.test(msg)) return true;
    return false;
  }

  function friendlyError(status, apiMessage) {
    const tail = apiMessage ? " Ответ сервиса: " + apiMessage : "";
    if (/location is not supported|not available in your (country|region)|unsupported_country|region is not supported/i.test(apiMessage || "")) return "Сервис не работает в вашей стране. Включите VPN или выберите другой сервис в настройках." + tail;
    // Gemini и Grok на неверный ключ отвечают 400, поэтому смотрим и на текст ответа
    if (status === 401 || status === 403 || /api.?key/i.test(apiMessage || "")) return "Ключ не принят. Проверьте ключ в настройках." + tail;
    if (status === 404) return "Модель не найдена. Проверьте название модели в настройках." + tail;
    if (status === 429) return "Сервис ограничил запросы или на счёте закончились средства. Подождите минуту и повторите." + tail;
    if (status >= 500) return "Сервис модели сейчас недоступен. Повторите через минуту." + tail;
    return "Запрос не прошёл (код " + status + ")." + tail;
  }

  async function readError(resp) {
    let msg = "";
    try {
      const t = await resp.text();
      try {
        let j = JSON.parse(t);
        if (Array.isArray(j)) j = j[0] || {};          // Gemini присылает ошибку внутри массива
        msg = (j.error && (j.error.message || j.error)) || j.message || "";
        if (typeof msg !== "string") msg = JSON.stringify(msg);
      } catch (e) { msg = t.slice(0, 300); }
    } catch (e) { /* тело ответа недоступно */ }
    return msg;
  }

  function buildRequest(cfg, title, opts) {
    const p = PROVIDERS[cfg.provider] ? cfg.provider : DEFAULTS.provider;
    const meta = PROVIDERS[p];
    const model = (cfg.model || "").trim() || (cfg.models[p] || "").trim() || meta.model;
    const key = cfg.keys[p] || "";
    const critics = opts.kind === "critics";
    const system = critics ? CRITICS_PROMPT : ((cfg.systemPrompt || "").trim() || SYSTEM_PROMPT);
    const user = opts.probe ? "Ответь одним словом: готово" : critics ? criticsUserPrompt(title) : userPrompt(title);
    const stream = !opts.probe;
    if (p === "anthropic") {
      const body = {
        model,
        max_tokens: opts.probe ? 2048 : 64000,   // с запасом: размышление тоже входит в лимит
        messages: [{ role: "user", content: user }],
        stream,
        output_config: { effort: EFFORT },
      };
      if (!opts.probe) body.system = system;
      return {
        url: meta.url,
        headers: {
          "content-type": "application/json",
          "x-api-key": key,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body,
      };
    }
    // Gemini, ChatGPT и Grok — через совместимый с OpenAI метод chat/completions.
    // Температуру не передаём: у моделей с рассуждением она не поддерживается или игнорируется.
    const body = {
      model,
      messages: opts.probe ? [{ role: "user", content: user }] : [{ role: "system", content: system }, { role: "user", content: user }],
      stream,
      reasoning_effort: EFFORT,
    };
    return { url: meta.url, headers: { "content-type": "application/json", authorization: "Bearer " + key }, body };
  }

  async function send(cfg, title, opts, signal) {
    const req = buildRequest(cfg, title, opts);
    let resp;
    try {
      resp = await fetch(req.url, { method: "POST", headers: req.headers, body: JSON.stringify(req.body), signal });
    } catch (e) {
      if (e && e.name === "AbortError") throw e;
      throw new Error("Нет связи с " + PROVIDERS[cfg.provider].label + ". Проверьте интернет и VPN или выберите другой сервис в настройках. Если приложение сворачивали, запрос мог прерваться — нажмите «Повторить».");
    }
    if (resp.ok) return resp;
    const apiMessage = await readError(resp);
    const err = new Error(friendlyError(resp.status, apiMessage));
    err.status = resp.status;
    err.apiMessage = apiMessage;
    throw err;
  }

  async function* sseData(resp) {
    const reader = resp.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    for (;;) {
      let chunk;
      try { chunk = await reader.read(); }
      catch (e) {
        if (e && e.name === "AbortError") throw e;
        throw new Error("Соединение прервалось посреди ответа. Если приложение сворачивали или пропал интернет, нажмите «Повторить».");
      }
      const { done, value } = chunk;
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).replace(/\r$/, "");
        buf = buf.slice(i + 1);
        if (line.startsWith("data:")) yield line.slice(5).trim();
      }
    }
    if (buf.startsWith("data:")) yield buf.slice(5).trim();
  }

  /* Возвращает { truncated }. onText получает весь накопленный текст. */
  async function analyze(cfg, title, onText, signal, kind, onBeat) {
    const resp = await send(cfg, title, { probe: false, kind }, signal);
    if (onBeat) onBeat("sent");
    let text = "";
    let truncated = false;
    for await (const data of sseData(resp)) {
      if (onBeat) onBeat("data");                       // любой знак жизни от сервиса, в том числе «размышления»
      if (!data || data === "[DONE]") continue;
      let ev;
      try { ev = JSON.parse(data); } catch (e) { continue; }
      if (cfg.provider === "anthropic") {
        if (ev.type === "content_block_delta" && ev.delta && ev.delta.type === "text_delta") {
          text += ev.delta.text; onText(text);
        } else if (ev.type === "message_delta" && ev.delta && ev.delta.stop_reason === "max_tokens") {
          truncated = true;
        } else if (ev.type === "error") {
          throw new Error("Сервис прервал ответ: " + ((ev.error && ev.error.message) || "неизвестная ошибка"));
        }
      } else {
        if (ev.error) throw new Error("Сервис прервал ответ: " + (ev.error.message || "неизвестная ошибка"));
        const ch = ev.choices && ev.choices[0];
        if (!ch) continue;
        const piece = ch.delta && ch.delta.content;
        if (typeof piece === "string" && piece) { text += piece; onText(text); }
        if (ch.finish_reason === "length") truncated = true;
      }
    }
    if (!text.trim()) throw new Error("Модель вернула пустой ответ. Повторите запрос или выберите другую модель.");
    return { truncated };
  }

  /* Сохранённые настройки → текущий формат (чистая функция, проверяется тестом) */
  function settingsFrom(s) {
    s = s || {};
    const keys = Object.assign({}, DEFAULTS.keys);
    const models = Object.assign({}, DEFAULTS.models);
    for (const p of PROVIDER_ORDER) {
      if (s.keys && typeof s.keys[p] === "string") keys[p] = s.keys[p];
      // Свою модель переносим; прежние значения по умолчанию заменяем новыми
      const saved = s.models && typeof s.models[p] === "string" ? s.models[p].trim() : "";
      if (saved && s.v >= 2 && !OLD_DEFAULT_MODELS.includes(saved)) models[p] = saved;   // своя модель остаётся
    }
    return {
      v: 4,
      provider: PROVIDERS[s.provider] ? s.provider : DEFAULTS.provider,
      keys, models,
      systemPrompt: typeof s.systemPrompt === "string" ? s.systemPrompt : "",
    };
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { STEP2_FROM, mmss, CRITICS_PROMPT, criticsUserPrompt, rankModels, modelUnavailable, pickBest, settingsFrom, MASK_SVG, parseAnalysis, renderBody, buildRequest, friendlyError, readError, headerOf, BLOCKS, DEFAULTS, PROVIDERS, PROVIDER_ORDER, SYSTEM_PROMPT, userPrompt };
  }
  if (typeof document === "undefined") return;

  /* ================= Хранилище ================= */

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  };

  function loadSettings() {
    return settingsFrom(store.get("lc.settings", {}) || {});
  }

  const state = {
    tab: "analyze",
    settings: loadSettings(),
    history: store.get("lc.history", []) || [],
    draft: "",
    current: null,       // { id, title, text, model, date, status, error, truncated }
    controller: null,
    showKey: false,
  };

  const $ = (id) => document.getElementById(id);
  const main = $("mainView");

  function activeKey() { return state.settings.keys[state.settings.provider] || ""; }
  function customModel(p) { return (state.settings.models[p || state.settings.provider] || "").trim(); }
  function cachedModel(p) {
    const c = (store.get("lc.models", {}) || {})[p];
    if (!c || (c.keyTail !== (state.settings.keys[p] || "").slice(-6))) return null;
    if (c.model) return c;
    const b = c.blocked || {};
    const first = (c.ranked || []).find((m) => !(b[m] && Date.now() - b[m] < MODELS_TTL));
    return first ? { model: first, guess: true } : null;
  }
  // Что показать пользователю: своя модель, иначе выбранная автоматически, иначе «авто»
  function activeModel() {
    const p = state.settings.provider;
    return customModel(p) || (cachedModel(p) && cachedModel(p).model) || "";
  }
  function ready() { return Boolean(activeKey().trim()); }

  const MODELS_TTL = 24 * 60 * 60 * 1000;   // список моделей перепроверяем раз в сутки

  async function fetchModelIds(p, key) {
    const meta = PROVIDERS[p];
    const headers = p === "anthropic"
      ? { "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" }
      : { authorization: "Bearer " + key };
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 10000);
    try {
      const r = await fetch(meta.modelsUrl, { headers, signal: ctl.signal });
      if (!r.ok) throw new Error(friendlyError(r.status, await readError(r)));
      const j = await r.json();
      return (j.data || j.models || []).map((m) => m.id || m.name).filter(Boolean);
    } finally { clearTimeout(timer); }
  }

  /* Модели для запроса по порядку попыток: своя из настроек → последняя сработавшая →
     остальные из списка сервиса от сильной к слабой (кроме недавно отказавших) → запасная. */
  async function resolveModel(p, opts) {
    const custom = customModel(p);
    if (custom) return { models: [custom], how: "своя" };
    const key = state.settings.keys[p] || "";
    const tail = key.slice(-6);
    const all = store.get("lc.models", {}) || {};
    let c = all[p] && all[p].keyTail === tail ? all[p] : { keyTail: tail, ranked: [], blocked: {} };
    const fresh = c.at && Date.now() - c.at < MODELS_TTL;
    if (!fresh || (opts && opts.force) || !(c.ranked || []).length) {
      try {
        c.ranked = rankModels(p, await fetchModelIds(p, key));
        c.at = Date.now();
        if (opts && opts.force) c.blocked = {};
      } catch (e) {
        if (opts && opts.strict) throw e;
      }
    }
    const blocked = c.blocked || {};
    const usable = (c.ranked || []).filter((m) => !(blocked[m] && Date.now() - blocked[m] < MODELS_TTL));
    const order = [...new Set([c.model, ...usable].filter(Boolean))].filter((m) => !(blocked[m] && Date.now() - blocked[m] < MODELS_TTL));
    all[p] = c;
    store.set("lc.models", all);
    return { models: order.length ? order.slice(0, 6) : [PROVIDERS[p].model], how: order.length ? "авто" : "запасная" };
  }

  // Запомнить сработавшую модель или отказ модели
  function noteModel(p, model, ok) {
    if (customModel(p)) return;
    const all = store.get("lc.models", {}) || {};
    const c = all[p] || { keyTail: (state.settings.keys[p] || "").slice(-6), ranked: [], blocked: {} };
    c.blocked = c.blocked || {};
    if (ok) { c.model = model; delete c.blocked[model]; }
    else { c.blocked[model] = Date.now(); if (c.model === model) delete c.model; }
    all[p] = c;
    store.set("lc.models", all);
  }

  /* Пробует модели по очереди, пока одна не согласится. run(model) выполняет запрос. */
  async function withBestModel(p, opts, run, onTry) {
    const { models } = await resolveModel(p, opts);
    let last;
    for (const model of models) {
      if (onTry) onTry(model);
      try {
        const out = await run(model);
        noteModel(p, model, true);
        return { model, out };
      } catch (e) {
        if (e && e.name === "AbortError") throw e;
        last = e;
        if (!customModel(p) && e && e.status && modelUnavailable(e.status, e.apiMessage) && !e.started) { noteModel(p, model, false); continue; }
        throw e;
      }
    }
    throw last || new Error("Ни одна модель не ответила.");
  }

  function busy() {
    const c = state.current;
    if (!c) return false;
    const crit = c.critics && (c.critics.status === "thinking" || c.critics.status === "streaming");
    return c.status === "thinking" || c.status === "streaming" || Boolean(crit);
  }

  function saveSettings() { store.set("lc.settings", state.settings); renderPill(); }
  function saveHistory() {
    state.history = state.history.slice(0, 60);
    if (!store.set("lc.history", state.history)) toast("Не удалось сохранить историю на этом устройстве");
    renderBadge();
  }

  let toastTimer = 0;
  function toast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add("hidden"), 2600);
  }

  function fmtDate(ts) {
    try { return new Date(ts).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" }); }
    catch (e) { return ""; }
  }

  /* ================= Отрисовка ================= */

  function renderPill() {
    const dot = $("modelDot");
    dot.className = "dot-live" + (busy() ? " spinning" : ready() ? "" : " off");
    $("modelName").textContent = ready() ? (activeModel() || PROVIDERS[state.settings.provider].label + " · авто") : "Нет ключа";
  }

  function renderBadge() {
    const b = $("historyBadge");
    b.textContent = String(state.history.length);
    b.classList.toggle("hidden", state.history.length === 0);
  }

  function renderTabs() {
    document.querySelectorAll(".tab-item").forEach((el) => {
      const on = el.dataset.tab === state.tab;
      el.classList.toggle("active", on);
      if (on) el.setAttribute("aria-current", "page"); else el.removeAttribute("aria-current");
    });
  }

  function schemeCard() {
    return '<div class="card">' + '<div class="scheme-row"><span class="num">—</span><div><div class="scheme-name">Резюме</div><div class="scheme-sub">Главный конфликт, его разрешение, поражение героя и мысль автора — в одном-двух абзацах.</div></div></div>' + BLOCKS.map((b) =>
      `<div class="scheme-row"><span class="num">${b.n}</span><div><div class="scheme-name">${esc(b.name)}${b.n >= STEP2_FROM ? ' <span class="tag">по кнопке в отчёте</span>' : ""}</div><div class="scheme-sub">${esc(b.sub)}</div></div></div>`
    ).join("") + "</div>";
  }

  function viewAsk() {
    const banner = ready() ? "" :
      `<button type="button" class="banner" data-act="go-settings"><div><div class="banner-title">Нужен ключ API</div><div class="banner-sub">Разбор пишет языковая модель. Добавьте ключ в настройках.</div></div><span class="tag">Открыть</span></button>`;
    return banner +
      `<form id="askForm" class="stage" autocomplete="off">
        <h1 class="stage-title">Назовите произведение гуру</h1>
        <div class="mask-wrap" data-act="focus-title">
          ${maskHtml(state.draft.trim() ? "is-speaking" : "")}
        </div>
        <label class="sr-only" for="titleInput">Название и автор в любом порядке</label>
        <textarea id="titleInput" class="input-field title-field" rows="1" enterkeyhint="go" autocapitalize="sentences" spellcheck="false" placeholder="Название и автор в любом порядке">${esc(state.draft)}</textarea>
        <button type="submit" class="btn-primary stage-go">Разобрать</button>
      </form>
      <div class="examples" aria-label="Примеры">
        <div class="chips-row one-line">${EXAMPLES.map((e) => `<button type="button" class="chip" data-act="example" data-title="${esc(e)}">${esc(e)}</button>`).join("")}</div>
      </div>
      <div class="section-head"><h2>Что будет в разборе</h2><span>резюме и ${BLOCKS.length} блоков</span></div>` +
      schemeCard() +
      `<p class="note">Без пересказа сюжета: только смыслы, психологические механизмы и места действия с адресами и прототипами.</p>`;
  }

  function blocksHtml(cur) {
    const p = parseAnalysis(cur.text);
    const cr = cur.critics && cur.critics.text ? parseAnalysis(cur.critics.text, STEP2_FROM) : { intro: "", blocks: [] };
    const liveMain = cur.status === "streaming";
    const liveCrit = Boolean(cur.critics && cur.critics.status === "streaming");
    const caret = '<span class="caret" aria-hidden="true"></span>';
    const parts = [];
    if (p.intro) {
      const last = liveMain && !p.blocks.length;
      parts.push(`<section class="card summary-card" id="block-0"><div class="tag">Executive summary</div><div class="block-name">Резюме</div><div class="prose">${renderBody(p.intro)}${last ? caret : ""}</div></section>`);
    }
    const all = p.blocks.map((b, i) => ({ b, last: liveMain && i === p.blocks.length - 1 }))
      .concat(cr.blocks.map((b, i) => ({ b, last: liveCrit && i === cr.blocks.length - 1 })));
    if (cr.intro && !cr.blocks.length) parts.push(`<div class="card"><div class="prose">${renderBody(cr.intro)}${liveCrit ? caret : ""}</div></div>`);
    all.forEach(({ b, last }) => {
      const meta = BLOCKS[b.n - 1];
      if (!cur.open) cur.open = {};
      // Свежий разбор раскрыт целиком, из истории — только первый блок
      if (cur.open[b.n] === undefined) cur.open[b.n] = Boolean(cur.fresh) || b.n === 1;
      parts.push(
        `<details class="card block-card" id="block-${b.n}" data-n="${b.n}"${cur.open[b.n] ? " open" : ""}>
          <summary class="block-head"><span class="num">${b.n}</span><div class="block-titles"><span class="tag">${esc(meta.tag)}</span><div class="block-name">${esc(meta.name)}</div></div><span class="chev" aria-hidden="true"></span></summary>
          <div class="prose">${renderBody(b.body)}${last ? caret : ""}</div>
        </details>`);
    });
    return { html: parts.join(""), present: (p.intro ? [0] : []).concat(all.map((x) => x.b.n)) };
  }

  /* Кнопка «Мнение критиков» в конце отчёта и состояние этого отдельного запроса */
  function criticsHtml(cur) {
    if (cur.status !== "done" && cur.status !== "stopped") return "";
    if (!cur.text || !cur.text.trim()) return "";
    const c = cur.critics;
    if (c && (c.status === "thinking" || c.status === "streaming")) return guruCard("critics", c.status, "stop-critics");
    if (c && c.status === "done") return "";
    const err = c && c.status === "error" ? `<div class="banner error" role="alert"><div><div class="banner-title">Критики и карта романа не получены</div><div class="banner-sub">${esc(c.error || "")}</div></div></div>` : "";
    const again = c && (c.status === "error" || c.status === "stopped");
    return err + `<div class="card critics-card">
        <div class="tag">Блоки 8–10</div>
        <div class="card-title">Критики и карта романа</div>
        <div class="meta-line">Русская мысль, зарубежная критика и карта романа с местом гибели героя — отдельным запросом.</div>
        <div class="actions-row"><button type="button" class="btn-primary" data-act="critics">${again ? "Повторить" : "Критики и карта романа"}</button></div>
      </div>`;
  }

  /* Ход запроса: что сейчас происходит и сколько прошло. Обновляется раз в секунду,
     чтобы долгое молчаливое «размышление» модели не выглядело как зависание. */
  const live = { main: null, critics: null };
  const WATCHDOG_MS = 6 * 60 * 1000;        // нет ни одного знака от сервиса 6 минут — считаем, что запрос завис

  function startLive(kind, controller) {
    live[kind] = { startedAt: Date.now(), lastBeat: Date.now(), phase: "model", model: "", chars: 0, controller, timedOut: false };
    return live[kind];
  }
  function mmss(ms) {
    const sec = Math.max(0, Math.round(ms / 1000));
    return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
  }
  function liveText(kind) {
    const l = live[kind];
    if (!l) return "";
    const t = mmss(Date.now() - l.startedAt);
    if (l.phase === "model") return "Выбираю модель · " + t;
    if (l.phase === "write") return esc(l.model) + " пишет · " + l.chars.toLocaleString("ru-RU") + " знаков · " + t;
    const long = Date.now() - l.startedAt > 40000
      ? "<br>На уровне high модель сначала долго думает молча — обычно 1–3 минуты. Это не зависание." : "";
    return esc(l.model) + " думает · " + t + long;
  }
  function tickLive() {
    document.querySelectorAll(".guru-info").forEach((el) => { el.innerHTML = liveText(el.dataset.kind); });
    for (const kind of ["main", "critics"]) {
      const l = live[kind];
      if (l && l.controller && !l.timedOut && Date.now() - l.lastBeat > WATCHDOG_MS) {
        l.timedOut = true;
        l.controller.abort();
      }
    }
  }
  setInterval(tickLive, 1000);

  // Гуру над разбором: думает — глаза закрыты; пишет разбор — говорит
  function guruCard(kind, state, stopAct) {
    const voice = state === "streaming";
    return '<div class="card guru-card">' + maskHtml("guru " + (voice ? "is-voice" : "is-thinking")) +
      '<div class="thinking">' + (voice ? "Гуру говорит…" : "Гуру думает…") + '</div>' +
      `<div class="guru-info" data-kind="${kind}" aria-live="off">${liveText(kind)}</div>` +
      (stopAct ? `<button type="button" class="btn-ghost danger" data-act="${stopAct}">Остановить</button>` : "") + '</div>';
  }
  function guruHtml(cur) {
    if (cur.status === "thinking" || cur.status === "streaming") return guruCard("main", cur.status, "");
    return "";
  }

  function navHtml(present) {
    const summary = `<button type="button" class="chip${present.includes(0) ? " active" : ""}" data-act="jump" data-n="0"${present.includes(0) ? "" : " disabled"}>Резюме</button>`;
    return summary + BLOCKS.map((b) =>
      `<button type="button" class="chip${present.includes(b.n) ? " active" : ""}" data-act="jump" data-n="${b.n}"${present.includes(b.n) ? "" : " disabled"}>${b.n}. ${esc(b.short)}</button>`
    ).join("");
  }

  function resultActions(cur) {
    if (cur.status === "thinking" || cur.status === "streaming") {
      return '<button type="button" class="btn-ghost danger" data-act="stop">Остановить</button>';
    }
    const hasText = Boolean(cur.text && cur.text.trim());
    return (hasText ? '<button type="button" class="btn-primary" data-act="copy">Скопировать</button>' : "") +
      (hasText && navigator.share ? '<button type="button" class="btn-ghost" data-act="share">Поделиться</button>' : "") +
      (cur.status === "error" || cur.status === "stopped" ? '<button type="button" class="btn-ghost" data-act="retry">Повторить</button>' : "") +
      '<button type="button" class="btn-ghost" data-act="new">Новый разбор</button>';
  }

  function statusLine(cur) {
    const base = [cur.model, fmtDate(cur.date)].filter(Boolean).join(" · ");
    if (cur.status === "thinking") return "Запрос отправлен · " + esc(cur.model);
    if (cur.status === "streaming") return "Пишет разбор · " + esc(cur.model);
    if (cur.status === "stopped") return "Остановлено · " + esc(base);
    return esc(base);
  }

  function viewResult() {
    const cur = state.current;
    const b = blocksHtml(cur);
    const err = cur.status === "error"
      ? `<div class="banner error" role="alert"><div><div class="banner-title">Разбор не получен</div><div class="banner-sub">${esc(cur.error || "")}</div></div></div>` : "";
    const cut = cur.truncated
      ? '<div class="banner error"><div><div class="banner-title">Ответ оборван</div><div class="banner-sub">Модель упёрлась в предел длины. Повторите запрос или выберите модель с большим ответом.</div></div></div>' : "";
    return `<div class="card accent">
        <div class="tag">Разбор</div>
        <h1 class="card-title">${esc(cur.title)}</h1>
        <div class="meta-line" id="statusLine">${statusLine(cur)}</div>
        <div class="actions-row" id="resultActions">${resultActions(cur)}</div>
      </div>
      ${err}
      <div id="guru">${guruHtml(cur)}</div>
      <div class="block-nav${b.present.length ? "" : " hidden"}" id="blockNav" aria-label="Блоки разбора">${navHtml(b.present)}</div>
      <div id="blocks">${b.html}</div>
      <div id="critics">${criticsHtml(cur)}</div>
      <div id="tail">${cut}${cur.sampleNote ? `<p class="note">${esc(cur.sampleNote).replace(/\n/g, "<br>")}</p>` : ""}${cur.status === "done" ? '<p class="note">Адреса и прототипы модель называет по памяти и может ошибаться. Перед поездкой или цитированием сверяйте их с источниками.</p>' : ""}</div>`;
  }

  /* Образцы: разборы Gemini из docs/reports, только для чтения */
  const REPORTS_URL = "docs/reports/index.json";
  let samples = null; // null — не загружены, [] — нет или ошибка
  function loadSamples() {
    if (samples !== null) return;
    samples = [];
    fetch(REPORTS_URL, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : [])).then((list) => {
      samples = Array.isArray(list) ? list.filter((x) => x && x.file && x.title) : [];
      if (state.tab === "history") render();
    }).catch(() => {});
  }
  function splitSample(md) {
    const lines = md.replace(/\r/g, "").split("\n");
    const note = lines.filter((l) => /^>\s?/.test(l)).map((l) => l.replace(/^>\s?/, "")).join("\n").trim();
    const start = lines.findIndex((l) => /EXECUTIVE SUMMARY/i.test(l));
    const body = lines.slice(start < 0 ? 0 : start).join("\n");
    const cut = body.search(new RegExp("^#{0,4}\\s*" + STEP2_FROM + "\\.", "m"));
    return { note, text: cut > 0 ? body.slice(0, cut).trim() : body.trim(), critics: cut > 0 ? body.slice(cut).trim() : "" };
  }
  function samplesHtml() {
    if (!samples || !samples.length) return "";
    return `<div class="section-head"><h2>Образцы</h2><span>Gemini · ${samples.length}</span></div>` +
      samples.map((x) =>
        `<div class="card hist-card">
          <button type="button" class="hist-open" data-act="open-sample" data-file="${esc(x.file)}">
            <span class="tag">Gemini · образец</span>
            <div class="card-title">${esc(x.author ? x.author + " — «" + x.title + "»" : x.title)}</div>
            <div class="meta-line">Цитаты не проверены</div>
          </button>
        </div>`).join("");
  }

  function viewHistory() {
    loadSamples();
    if (!state.history.length) {
      return `<div class="section-head"><h2>История</h2><span>пусто</span></div>
        <div class="card empty"><div class="tag">Пока ничего</div><div class="card-title">Здесь появятся готовые разборы</div>
        <div class="meta-line">Они хранятся только на этом устройстве.</div>
        <div class="actions-row" style="justify-content:center"><button type="button" class="btn-primary" data-act="go-analyze">К разбору</button></div></div>` + samplesHtml();
    }
    return `<div class="section-head"><h2>История</h2><span>${state.history.length} на этом устройстве</span></div>` +
      state.history.map((h) =>
        `<div class="card hist-card">
          <button type="button" class="hist-open" data-act="open" data-id="${esc(h.id)}">
            <span class="tag">${esc(fmtDate(h.date))}</span>
            <div class="card-title">${esc(h.title)}</div>
            <div class="meta-line">${esc(h.model || "")}${h.truncated ? " · оборван" : ""}</div>
          </button>
          <button type="button" class="btn-ghost" data-act="del" data-id="${esc(h.id)}">Удалить</button>
        </div>`).join("") + samplesHtml();
  }

  function modelNowText(p) {
    if (customModel(p)) return `Своя модель. <button type="button" class="link-btn" data-act="reset-model">Вернуть автовыбор</button>`;
    const c = cachedModel(p);
    if (!c) return "Автовыбор: самая сильная модель определится при проверке или первом разборе.";
    return c.guess
      ? `Автовыбор: первой будет <b>${esc(c.model)}</b>; если она недоступна по вашему ключу, приложение возьмёт следующую.`
      : `Автовыбор: сейчас <b>${esc(c.model)}</b> — самая сильная из моделей, которые работают по вашему ключу.`;
  }

  function viewSettings() {
    const s = state.settings;
    const p = s.provider;
    const meta = PROVIDERS[p];
    return `<div class="section-head"><h2>Кто пишет разбор</h2><span>уровень рассуждения: high</span></div>
      <div class="card">
        <div class="form-group">
          <span class="form-label">Сервис</span>
          <div class="status-seg four" role="group" aria-label="Сервис">
            ${PROVIDER_ORDER.map((id) => `<button type="button" class="seg-btn${id === p ? " active" : ""}" data-act="provider" data-p="${id}" aria-pressed="${id === p}">${PROVIDERS[id].label}${s.keys[id] ? '<span class="seg-dot" aria-label="ключ есть"></span>' : ""}</button>`).join("")}
          </div>
        </div>
        <div class="form-group">
          <label class="form-label" for="setKey">Ключ API ${esc(meta.vendor)}</label>
          <div class="key-row">
            <input id="setKey" class="input-field" type="${state.showKey ? "text" : "password"}" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="off" placeholder="${esc(meta.keyHint)}" value="${esc(s.keys[p])}" />
            <button type="button" class="btn-ghost" data-act="toggle-key">${state.showKey ? "Скрыть" : "Показать"}</button>
          </div>
          <span class="form-label key-where">Где взять: <a href="${meta.keyUrl}" target="_blank" rel="noopener">${esc(meta.keyUrl.replace(/^https:\/\//, ""))}</a></span>
        </div>
        <div class="form-group">
          <label class="form-label" for="setModel">Модель</label>
          <input id="setModel" class="input-field" type="text" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Авто — лучшая доступная" value="${esc(s.models[p])}" />
          <span class="form-label key-where" id="modelNow">${modelNowText(p)}</span>
        </div>
        <button type="button" class="btn-primary btn-wide" data-act="probe" id="probeBtn">Проверить подключение</button>
        <p class="note">Ключ каждого сервиса хранится только в этом браузере и уходит только этому сервису. В репозиторий на GitHub он не попадает. Глубокое рассуждение (high) делает разбор точнее, но ответ начинается не сразу: модель сначала думает.</p>
      </div>
      <details class="card prompt-card">
        <summary>Схема разбора</summary>
        <div class="form-group" style="margin-top:12px">
          <label class="form-label" for="setPrompt">Инструкция для модели. Изменения применяются к следующим разборам.</label>
          <textarea id="setPrompt" class="input-field" spellcheck="false">${esc(s.systemPrompt || SYSTEM_PROMPT)}</textarea>
        </div>
        <button type="button" class="btn-ghost" data-act="reset-prompt">Вернуть исходную схему</button>
      </details>
      <p class="note">Lit Critic · версия 24. Разборы и настройки лежат на этом устройстве; при удалении значка с экрана «Домой» они пропадут.</p>`;
  }

  function render() {
    renderTabs();
    renderPill();
    renderBadge();
    if (state.tab === "history") main.innerHTML = viewHistory();
    else if (state.tab === "settings") main.innerHTML = viewSettings();
    else main.innerHTML = state.current ? viewResult() : viewAsk();
    fitTitle($("titleInput"));
    measureTopbar();
  }

  // Поле под маской ровно по высоте текста: одна строка, растёт при переносе
  function fitTitle(el) {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = el.scrollHeight + 2 + "px";
  }

  function measureTopbar() {
    document.documentElement.style.setProperty("--topbar-h", $("topbar").offsetHeight + "px");
  }

  /* Частичное обновление во время ответа, чтобы не сбивать прокрутку */
  // Текст перерисовываем не чаще раза в 150 мс: длинный ответ иначе подтормаживает телефон
  let frame = 0;
  let lastGuru = "";
  let lastCrit = "";
  const STREAM_EVERY = 150;
  function scheduleStream() {
    if (frame) return;
    frame = setTimeout(() => requestAnimationFrame(() => {
      frame = 0;
      if (state.tab !== "analyze" || !state.current) return;
      const blocks = $("blocks");
      if (!blocks) { render(); return; }
      const b = blocksHtml(state.current);
      if (lastGuru !== state.current.status) {
        lastGuru = state.current.status;
        const g = $("guru");
        if (g) g.innerHTML = guruHtml(state.current);
      }
      const cs = state.current.critics ? state.current.critics.status : "";
      if (lastCrit !== cs) {
        lastCrit = cs;
        const c = $("critics");
        if (c) c.innerHTML = criticsHtml(state.current);
      }
      blocks.innerHTML = b.html;
      $("blockNav").innerHTML = navHtml(b.present);
      $("blockNav").classList.toggle("hidden", !b.present.length);
      $("statusLine").innerHTML = statusLine(state.current);
    }), STREAM_EVERY);
  }

  /* ================= Действия ================= */

  async function startAnalysis(title) {
    title = String(title || "").trim().replace(/\s+/g, " ");
    if (!title) { toast("Напишите название или автора и название"); return; }
    if (title.length > 200) { toast("Слишком длинно: оставьте название и автора"); return; }
    if (!ready()) { state.tab = "settings"; render(); toast(activeKey().trim() ? "Укажите модель" : "Сначала добавьте ключ API"); return; }
    if (busy()) return;
    const cfg = JSON.parse(JSON.stringify(state.settings));
    const cur = { id: String(Date.now()), title, text: "", model: activeModel() || PROVIDERS[cfg.provider].label, date: Date.now(), status: "thinking", error: "", truncated: false, fresh: true };
    state.current = cur;
    state.draft = "";
    state.tab = "analyze";
    state.controller = new AbortController();
    lastGuru = "thinking";
    render();
    window.scrollTo(0, 0);
    try {
      const signal = state.controller.signal;
      const L = startLive("main", state.controller);
      const { out: res } = await withBestModel(cfg.provider, null, (model) => {
        cfg.model = model;
        return analyze(cfg, title, (text) => {
          cur.text = text;
          L.phase = "write"; L.chars = text.length;
          if (cur.status !== "streaming") { cur.status = "streaming"; renderPill(); }
          scheduleStream();
        }, signal, "main", () => { L.lastBeat = Date.now(); });
      }, (model) => {
        L.model = model; L.phase = "wait"; L.lastBeat = Date.now();
        cur.model = model;
        renderPill();
        const st = $("statusLine");
        if (st) st.innerHTML = statusLine(cur);
      });
      cur.status = "done";
      cur.truncated = res.truncated;
    } catch (e) {
      if (e && e.name === "AbortError" && live.main && live.main.timedOut) { cur.status = "error"; cur.error = timeoutText(); }
      else if (e && e.name === "AbortError") cur.status = "stopped";
      else { cur.status = "error"; cur.error = (e && e.message) || "Неизвестная ошибка"; }
    }
    live.main = null;
    state.controller = null;
    if (cur.text.trim().length > 200) rememberInHistory(cur);
    if (state.current === cur && state.tab === "analyze") {
      const y = window.scrollY;
      render();
      window.scrollTo(0, y);
    } else renderPill();
  }

  function timeoutText() {
    return "Модель не прислала ни одного знака за 6 минут — похоже, запрос завис у сервиса. Нажмите «Повторить» или выберите в настройках другой сервис.";
  }

  function rememberInHistory(cur) {
    state.history = state.history.filter((h) => h.id !== cur.id);
    state.history.unshift({
      id: cur.id, title: cur.title, text: cur.text, model: cur.model, date: cur.date,
      truncated: cur.truncated || cur.status !== "done",
      critics: cur.critics && cur.critics.status === "done" ? cur.critics.text : "",
    });
    saveHistory();
  }

  /* Блоки 8–10 отдельным запросом: кнопка «Критики и карта романа» в отчёте */
  let critController = null;
  async function startCritics() {
    const cur = state.current;
    if (!cur || busy()) return;
    if (!ready()) { state.tab = "settings"; render(); toast("Сначала добавьте ключ API"); return; }
    const cfg = JSON.parse(JSON.stringify(state.settings));
    cur.critics = { text: "", status: "thinking", error: "" };
    lastCrit = "";
    critController = new AbortController();
    const signal = critController.signal;
    const c = $("critics");
    if (c) { c.innerHTML = criticsHtml(cur); c.scrollIntoView({ block: "center" }); }
    renderPill();
    const L = startLive("critics", critController);
    try {
      await withBestModel(cfg.provider, null, (model) => {
        cfg.model = model;
        return analyze(cfg, cur.title, (text) => {
          cur.critics.text = text;
          L.phase = "write"; L.chars = text.length;
          if (cur.critics.status !== "streaming") { cur.critics.status = "streaming"; renderPill(); }
          scheduleStream();
        }, signal, "critics", () => { L.lastBeat = Date.now(); });
      }, (model) => { L.model = model; L.phase = "wait"; L.lastBeat = Date.now(); });
      cur.critics.status = "done";
    } catch (e) {
      if (e && e.name === "AbortError" && L.timedOut) { cur.critics.status = "error"; cur.critics.error = timeoutText(); }
      else if (e && e.name === "AbortError") cur.critics.status = "stopped";
      else { cur.critics.status = "error"; cur.critics.error = (e && e.message) || "Неизвестная ошибка"; }
    }
    live.critics = null;
    critController = null;
    if (cur.critics.status === "done") rememberInHistory(cur);
    if (state.current === cur && state.tab === "analyze") {
      const y = window.scrollY;
      render();
      window.scrollTo(0, y);
    } else renderPill();
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* запасной способ ниже */ }
    try {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  function shareText(cur) {
    const crit = cur.critics && cur.critics.status === "done" && cur.critics.text.trim() ? "\n\n" + cur.critics.text.trim() : "";
    return cur.title + "\n\n" + cur.text.trim() + crit;
  }

  async function probe() {
    if (!ready()) { toast("Введите ключ API"); return; }
    const btn = $("probeBtn");
    if (btn) { btn.disabled = true; btn.textContent = "Проверяю…"; }
    try {
      const p = state.settings.provider;
      const cfg = JSON.parse(JSON.stringify(state.settings));
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 120000);
      let model;
      try {
        ({ model } = await withBestModel(p, { force: true, strict: !customModel(p) }, (m) => {
          cfg.model = m;
          if (btn) btn.textContent = "Проверяю " + m + "…";
          return send(cfg, "", { probe: true }, ctl.signal);
        }));
      } catch (e) {
        if (e && e.name === "AbortError") throw new Error("Сервис не ответил за 2 минуты. Проверьте интернет и VPN или выберите другой сервис.");
        throw e;
      } finally { clearTimeout(timer); }
      toast("Подключение работает · " + model);
      renderPill();
      const now = $("modelNow");
      if (now) now.innerHTML = modelNowText(p);
    } catch (e) {
      toast((e && e.message) || "Не удалось подключиться");
    }
    const again = $("probeBtn");
    if (again) { again.disabled = false; again.textContent = "Проверить подключение"; }
  }

  const delArmed = { id: "", timer: 0 };
  let talkTimer = 0;

  main.addEventListener("click", (ev) => {
    const el = ev.target.closest("[data-act]");
    if (!el) return;
    const act = el.dataset.act;
    const cur = state.current;
    if (act === "go-settings") { state.tab = "settings"; render(); window.scrollTo(0, 0); }
    else if (act === "go-analyze") { state.tab = "analyze"; render(); }
    else if (act === "example") { startAnalysis(el.dataset.title); }
    else if (act === "jump") {
      const target = $("block-" + el.dataset.n);
      if (target && cur) { target.open = true; (cur.open = cur.open || {})[el.dataset.n] = true; }
      const calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (target) target.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    }
    else if (act === "stop") { if (state.controller) state.controller.abort(); }
    else if (act === "critics") { startCritics(); }
    else if (act === "stop-critics") { if (critController) critController.abort(); }
    else if (act === "new") { state.current = null; render(); window.scrollTo(0, 0); const i = $("titleInput"); if (i) i.focus(); }
    else if (act === "retry") { if (cur) startAnalysis(cur.title); }
    else if (act === "copy") { if (cur) copyText(shareText(cur)).then((ok) => toast(ok ? "Разбор скопирован" : "Не удалось скопировать")); }
    else if (act === "share") { if (cur && navigator.share) navigator.share({ title: cur.title, text: shareText(cur) }).catch(() => {}); }
    else if (act === "open") {
      const h = state.history.find((x) => x.id === el.dataset.id);
      if (!h) return;
      if (busy()) { toast("Дождитесь конца текущего разбора"); return; }
      state.current = { id: h.id, title: h.title, text: h.text, model: h.model, date: h.date, status: "done", error: "", truncated: Boolean(h.truncated),
        critics: h.critics ? { text: h.critics, status: "done", error: "" } : null };
      state.tab = "analyze"; render(); window.scrollTo(0, 0);
    }
    else if (act === "open-sample") {
      const x = (samples || []).find((y) => y.file === el.dataset.file);
      if (!x) return;
      if (busy()) { toast("Дождитесь конца текущего разбора"); return; }
      fetch("docs/reports/" + encodeURIComponent(x.file), { cache: "no-cache" }).then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.text();
      }).then((md) => {
        const sp = splitSample(md);
        state.current = { id: "sample:" + x.file, title: (x.author ? x.author + " — " : "") + "«" + x.title + "»", text: sp.text, model: "Gemini · образец",
          date: Date.parse(x.date) || Date.now(), status: "done", error: "", truncated: false, sample: true, sampleNote: sp.note,
          critics: sp.critics ? { text: sp.critics, status: "done", error: "" } : null };
        state.tab = "analyze"; render(); window.scrollTo(0, 0);
      }).catch(() => toast("Не удалось открыть образец"));
    }
    else if (act === "del") {
      const id = el.dataset.id;
      if (delArmed.id !== id) {
        delArmed.id = id; el.textContent = "Точно?"; el.classList.add("danger");
        clearTimeout(delArmed.timer);
        delArmed.timer = setTimeout(() => { delArmed.id = ""; if (state.tab === "history") render(); }, 3000);
        return;
      }
      clearTimeout(delArmed.timer); delArmed.id = "";
      state.history = state.history.filter((x) => x.id !== id);
      if (state.current && state.current.id === id && !busy()) state.current = null;
      saveHistory(); render(); toast("Разбор удалён");
    }
    else if (act === "provider") { state.settings.provider = el.dataset.p; saveSettings(); render(); }
    else if (act === "reset-model") { state.settings.models[state.settings.provider] = ""; saveSettings(); render(); }
    else if (act === "toggle-key") { state.showKey = !state.showKey; render(); }
    else if (act === "probe") { probe(); }
    else if (act === "reset-prompt") { state.settings.systemPrompt = ""; saveSettings(); const t = $("setPrompt"); if (t) t.value = SYSTEM_PROMPT; toast("Исходная схема возвращена"); }
  });

  // Раскрытие и сворачивание блоков сохраняем, чтобы поток текста их не сбрасывал
  main.addEventListener("toggle", (ev) => {
    const d = ev.target;
    if (!d.classList || !d.classList.contains("block-card") || !state.current) return;
    (state.current.open = state.current.open || {})[d.dataset.n] = d.open;
  }, true);

  main.addEventListener("keydown", (ev) => {
    if (ev.target.id === "titleInput" && ev.key === "Enter" && !ev.shiftKey) {
      ev.preventDefault();
      startAnalysis(ev.target.value);
    }
  });

  main.addEventListener("click", (ev) => {
    if (ev.target.closest(".mask-wrap")) { const i = $("titleInput"); if (i) i.focus(); }
  });

  main.addEventListener("submit", (ev) => {
    if (ev.target.id !== "askForm") return;
    ev.preventDefault();
    startAnalysis($("titleInput").value);
  });

  main.addEventListener("input", (ev) => {
    const t = ev.target;
    const s = state.settings;
    if (t.id === "titleInput") {
      state.draft = t.value.replace(/\n/g, " ");
      fitTitle(t);
      const m = main.querySelector(".mask-wrap .mask");
      if (m) {
        m.classList.toggle("is-speaking", Boolean(state.draft.trim()));
        m.classList.add("is-talking");
        clearTimeout(talkTimer);
        talkTimer = setTimeout(() => m.classList.remove("is-talking"), 600);
      }
    }
    else if (t.id === "setKey") { s.keys[s.provider] = t.value.trim(); saveSettings(); }
    else if (t.id === "setModel") { s.models[s.provider] = t.value.trim(); saveSettings(); const now = $("modelNow"); if (now) now.innerHTML = modelNowText(s.provider); }
    else if (t.id === "setPrompt") { s.systemPrompt = t.value.trim() === SYSTEM_PROMPT.trim() ? "" : t.value; saveSettings(); }
  });

  document.querySelector(".tabbar").addEventListener("click", (ev) => {
    const el = ev.target.closest(".tab-item");
    if (!el || el.dataset.tab === state.tab) return;
    state.tab = el.dataset.tab;
    render();
    window.scrollTo(0, 0);
  });

  $("modelPill").addEventListener("click", () => { state.tab = "settings"; render(); window.scrollTo(0, 0); });
  window.addEventListener("resize", measureTopbar);

  render();

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
