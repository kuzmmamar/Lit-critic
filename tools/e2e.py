#!/usr/bin/env python3
"""Сквозная проверка в браузере на тестовом ответе модели (без настоящего ключа и сети).

Запуск из корня проекта:  python3 tools/e2e.py [папка_для_снимков]
Нужны: Python-пакет playwright и Chrome/Chromium (путь — в переменной CHROME, иначе ищется сам).
Сценарий: открыть приложение → увидеть просьбу о ключе → ввести ключ Gemini → разобрать «Пастернак Доктор Живаго»
→ получить 8 блоков → свернуть/раскрыть блок → найти разбор в истории → удалить его.
"""
import functools, http.server, json, os, shutil, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parent.parent
SHOTS = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "test" / "screens"
SHOTS.mkdir(parents=True, exist_ok=True)
FULL = (ROOT / "test" / "fixture-answer.md").read_text(encoding="utf-8")
ANSWER = FULL.split("### 8.")[0]                     # основной ответ: резюме и блоки 1–7
CRITICS = "### 8." + FULL.split("### 8.")[1]         # отдельный ответ: блоки 8–10
GEMINI = "https://generativelanguage.googleapis.com/**"


def sse_body(text: str) -> str:
    """Потоковый ответ в формате chat/completions (так отвечают Gemini, ChatGPT и Grok)."""
    chunks = [{"choices": [{"index": 0, "delta": {"content": text[i:i + 60]}, "finish_reason": None}]}
              for i in range(0, len(text), 60)]
    chunks.append({"choices": [{"index": 0, "delta": {}, "finish_reason": "stop"}]})
    return "".join(f"data: {json.dumps(c, ensure_ascii=False)}\n\n" for c in chunks) + "data: [DONE]\n\n"


def serve() -> str:
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    handler.log_message = lambda *a: None
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{httpd.server_port}/"


def chrome() -> str | None:
    return os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium") or None


def main() -> None:
    url = serve()
    seen = {}
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=chrome())
        page = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2, color_scheme="dark")
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: m.type == "error" and "status of 40" not in m.text and errors.append(m.text))  # 401 вызываем сами

        def fake_model(route):
            if route.request.method == "GET" and route.request.url.endswith("/models"):
                seen["models_auth"] = route.request.headers.get("authorization")
                route.fulfill(status=200, content_type="application/json", body=json.dumps({"object": "list", "data": [
                    {"id": f"models/{m}"} for m in ["gemini-3.8-flash", "gemini-4-neon", "gemini-4-argon", "gemini-4-hydrogen", "gemini-3.1-flash-image"]]}))
                return
            body = json.loads(route.request.post_data)
            seen.setdefault("tried", []).append(body["model"])
            if body["model"] == "gemini-4-argon":                    # ключу недоступна самая сильная модель
                route.fulfill(status=404, content_type="application/json",
                              body=json.dumps([{"error": {"code": 404, "message": "models/gemini-4-argon is not found for API version v1beta", "status": "NOT_FOUND"}}]))
                return
            seen["body"] = body
            seen["headers"] = route.request.headers
            is_critics = "8. РУССКАЯ МЫСЛЬ" in body["messages"][0]["content"]
            seen["critics_calls"] = seen.get("critics_calls", 0) + (1 if is_critics else 0)
            route.fulfill(status=200, headers={"content-type": "text/event-stream"}, body=sse_body(CRITICS if is_critics else ANSWER))

        page.route(GEMINI, fake_model)
        page.goto(url)

        expect(page.get_by_text("Нужен ключ API")).to_be_visible()
        expect(page.locator(".scheme-row")).to_have_count(12)                # резюме, краткое содержание и 10 блоков
        page.screenshot(path=str(SHOTS / "1-start.png"))

        page.get_by_role("button", name="Разобрать").click()
        expect(page.get_by_text("Напишите название или автора и название")).to_be_visible()  # пустой запрос не уходит
        page.fill("#titleInput", "Доктор Живаго Пастернак")
        page.get_by_role("button", name="Разобрать").click()
        expect(page.locator("#setKey")).to_be_visible()      # без ключа ведёт в настройки
        page.fill("#setKey", "test-key-not-real")
        expect(page.locator("#modelName")).to_have_text("Gemini · авто")    # по умолчанию Gemini, модель выберется сама
        expect(page.locator(".seg-btn")).to_have_count(4)                    # Gemini, ChatGPT, Grok, Claude
        page.screenshot(path=str(SHOTS / "2-settings.png"))

        # Пока модель не ответила, гуру думает с закрытыми глазами
        held = []
        hold = {"on": True}
        page.unroute(GEMINI)
        page.route(GEMINI, lambda r: held.append(r) if hold["on"] and r.request.method == "POST" else fake_model(r))
        page.locator(".tab-item[data-tab=analyze]").click()
        page.fill("#titleInput", "Пастернак Доктор Живаго")              # другой порядок, без тире
        page.get_by_role("button", name="Разобрать").click()
        expect(page.locator("#guru .mask.is-thinking")).to_be_visible()
        expect(page.locator("#guru .mask .lid").first).to_be_visible()
        expect(page.locator("#guru .mask .iris").first).to_be_hidden()
        expect(page.locator("#guru .guru-info")).to_contain_text("думает")       # видно, что идёт и сколько прошло
        expect(page.locator("#guru .guru-info")).to_contain_text("0:0")
        page.screenshot(path=str(SHOTS / "3a-guru-thinking.png"))
        hold["on"] = False
        fake_model(held[0])
        expect(page.locator(".block-card")).to_have_count(7)                # основной разбор — блоки 1–7
        expect(page.locator("#block-0.summary-card")).to_contain_text("Онегин")   # резюме отдельной карточкой
        expect(page.locator("#block-p.plot-card")).to_contain_text("Татьяны Лариной")   # краткое содержание сразу под резюме
        expect(page.locator("#blockNav [data-n=p]")).to_have_text("Содержание")
        assert seen.get("critics_calls", 0) == 0
        expect(page.get_by_role("button", name="Критики и карта романа")).to_be_visible()
        page.get_by_role("button", name="Критики и карта романа").click()   # блоки 8–10 отдельным запросом
        expect(page.locator(".block-card")).to_have_count(10)
        assert seen["critics_calls"] == 1
        expect(page.get_by_role("button", name="Критики и карта романа")).to_have_count(0)
        expect(page.locator("#guru .mask")).to_have_count(0)               # разбор готов — гуру уходит
        expect(page.get_by_role("button", name="Скопировать")).to_be_visible()
        expect(page.locator("#block-10")).to_contain_text("Харитоньевский")
        page.screenshot(path=str(SHOTS / "3-result.png"))

        assert "temperature" not in seen["body"]
        assert seen["body"]["reasoning_effort"] == "high"
        # автовыбор: сначала самая сильная (Argon), она недоступна — сама взялась следующая (Neon)
        assert seen["tried"][:2] == ["gemini-4-argon", "gemini-4-neon"], seen["tried"]
        assert seen["body"]["model"] == "gemini-4-neon", seen["body"]["model"]
        assert seen["models_auth"] == "Bearer test-key-not-real"
        expect(page.locator("#modelName")).to_have_text("gemini-4-neon")
        assert seen["body"]["messages"][0]["content"].startswith("Ты — ведущий литературный аналитик")
        assert '"Пастернак Доктор Живаго"' in seen["body"]["messages"][1]["content"]
        assert seen["headers"]["authorization"] == "Bearer test-key-not-real"

        page.locator("#block-2 summary").click()           # свернуть блок
        expect(page.locator("#block-2")).not_to_have_attribute("open", "")
        page.locator(".block-nav .chip", has_text="2.").click()  # чип раскрывает его снова
        expect(page.locator("#block-2")).to_have_attribute("open", "")

        mine = page.locator(".hist-card:has([data-act=open])")
        samples = page.locator(".hist-card:has([data-act=open-sample])")
        n_samples = len(json.loads((ROOT / "docs" / "reports" / "index.json").read_text(encoding="utf-8")))
        page.locator(".tab-item[data-tab=history]").click()
        expect(mine).to_have_count(1)
        expect(samples).to_have_count(n_samples)                          # образцы из docs/reports
        expect(samples.filter(has_text="«Махабхарата» (и «Бхагавадгита»)")).to_have_count(1)   # заголовок из heading
        expect(samples.first.locator(".tag")).to_have_count(0)            # меток «Образец» и подписей нет
        expect(samples.first).not_to_contain_text("бразец")
        expect(samples.first).not_to_contain_text("Исправлен")           # служебных подписей в карточке нет
        page.screenshot(path=str(SHOTS / "4-history.png"))
        page.reload()                                       # история переживает перезапуск
        page.locator(".tab-item[data-tab=history]").click()
        expect(mine).to_have_count(1)
        # PDF из карточки истории, как на iPhone: файл готовится, затем отдельное нажатие «Поделиться»
        page.evaluate("""() => { window.__shared = null;
            navigator.canShare = (d) => !!(d && d.files && d.files.length);
            navigator.share = (d) => { window.__shared = { name: d.files[0].name, type: d.files[0].type, size: d.files[0].size }; return Promise.resolve(); }; }""")
        mine.locator("[data-act=pdf-hist]").click()
        expect(page.locator("#pdfReady")).to_be_visible()
        page.screenshot(path=str(SHOTS / "4c-pdf-ready.png"))
        page.get_by_role("button", name="Сохранить или отправить").click()
        shared = page.evaluate("window.__shared")
        assert shared and shared["type"] == "application/pdf" and shared["size"] > 50000, shared
        assert "Пастернак Доктор Живаго" in shared["name"], shared
        expect(page.locator("#pdfReady")).to_be_hidden()
        page.evaluate("() => { delete navigator.canShare; delete navigator.share; }")
        page.get_by_role("button", name="Удалить").click()
        page.get_by_role("button", name="Точно?").click()
        expect(mine).to_have_count(0)
        expect(samples).to_have_count(n_samples)                          # образцы не удаляются
        samples.filter(has_text="Идиот").locator("[data-act=open-sample]").click()   # образец открывается целиком: 1–7 и 8–10
        expect(page.locator(".block-card")).to_have_count(10)
        expect(page.locator("#block-0.summary-card")).to_be_visible()
        expect(page.locator("#tail .note", has_text="Gemini")).to_have_count(0)   # пометок «кем сделан разбор» под разбором нет
        expect(page.locator("#blocks")).not_to_contain_text("Разбор сделан")
        assert page.locator("#blocks blockquote").count() >= 1             # строки с «>» — цитаты на своём месте
        expect(page.locator("#blocks")).not_to_contain_text("> ")
        page.screenshot(path=str(SHOTS / "4b-sample.png"))
        # PDF: на компьютере (нет «Поделиться» с файлами) файл просто скачивается
        with page.expect_download() as dl:
            page.get_by_role("button", name="PDF").click()
        pdf_path = SHOTS / "sample.pdf"
        dl.value.save_as(str(pdf_path))
        data = pdf_path.read_bytes()
        assert data.startswith(b"%PDF-1.4") and data.rstrip().endswith(b"%%EOF"), "получился настоящий PDF"
        assert dl.value.suggested_filename.startswith("Lit Critic — "), dl.value.suggested_filename
        assert data.count(b"/Type /Page ") >= 5, "разбор занял несколько страниц"
        page.get_by_role("button", name="Новый разбор").click()

        # Ошибка ключа показывается понятным текстом
        page.unroute(GEMINI)
        page.route(GEMINI, lambda r: r.fulfill(status=400, content_type="application/json",
                   body=json.dumps([{"error": {"code": 400, "message": "Please pass a valid API key", "status": "INVALID_ARGUMENT"}}])))
        page.locator(".tab-item[data-tab=analyze]").click()
        page.fill("#titleInput", "Тихий Дон")
        page.get_by_role("button", name="Разобрать").click()
        expect(page.get_by_text("Ключ не принят")).to_be_visible()
        page.screenshot(path=str(SHOTS / "5-error.png"))
        browser.close()

    if errors:
        raise SystemExit("Ошибки в консоли браузера:\n" + "\n".join(errors))
    print(f"Сценарий в браузере пройден. Снимки: {SHOTS}")


if __name__ == "__main__":
    main()
