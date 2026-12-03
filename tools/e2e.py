#!/usr/bin/env python3
"""Сквозная проверка в браузере на тестовом ответе модели (без настоящего ключа и сети).

Запуск из корня проекта:  python3 tools/e2e.py [папка_для_снимков]
Нужны: Python-пакет playwright и Chrome/Chromium (путь — в переменной CHROME, иначе ищется сам).
Сценарий: открыть приложение → увидеть просьбу о ключе → ввести ключ → разобрать «Доктор Живаго»
→ получить 5 блоков → свернуть/раскрыть блок → найти разбор в истории → удалить его.
"""
import functools, http.server, json, os, shutil, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parent.parent
SHOTS = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "test" / "screens"
SHOTS.mkdir(parents=True, exist_ok=True)
ANSWER = (ROOT / "test" / "fixture-answer.md").read_text(encoding="utf-8")


def sse_body(text: str) -> str:
    events = [{"type": "message_start", "message": {"id": "msg_test", "role": "assistant", "content": []}},
              {"type": "content_block_start", "index": 0, "content_block": {"type": "text", "text": ""}}]
    for i in range(0, len(text), 60):
        events.append({"type": "content_block_delta", "index": 0, "delta": {"type": "text_delta", "text": text[i:i + 60]}})
    events += [{"type": "content_block_stop", "index": 0},
               {"type": "message_delta", "delta": {"stop_reason": "end_turn"}},
               {"type": "message_stop"}]
    return "".join(f"event: {e['type']}\ndata: {json.dumps(e, ensure_ascii=False)}\n\n" for e in events)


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
        page.on("console", lambda m: m.type == "error" and "status of 401" not in m.text and errors.append(m.text))  # 401 вызываем сами

        def fake_claude(route):
            seen["body"] = json.loads(route.request.post_data)
            seen["headers"] = route.request.headers
            route.fulfill(status=200, headers={"content-type": "text/event-stream"}, body=sse_body(ANSWER))

        page.route("https://api.anthropic.com/**", fake_claude)
        page.goto(url)

        expect(page.get_by_text("Нужен ключ API")).to_be_visible()
        expect(page.locator(".scheme-row")).to_have_count(5)
        page.screenshot(path=str(SHOTS / "1-start.png"))

        page.get_by_role("button", name="Разобрать").click()
        expect(page.get_by_text("Введите автора и название")).to_be_visible()  # пустой запрос не уходит
        page.fill("#titleInput", "Борис Пастернак — Доктор Живаго")
        page.get_by_role("button", name="Разобрать").click()
        expect(page.locator("#setKey")).to_be_visible()      # без ключа ведёт в настройки
        page.fill("#setKey", "test-key-not-real")
        expect(page.locator("#modelName")).to_have_text("claude-sonnet-5-5")
        page.screenshot(path=str(SHOTS / "2-settings.png"))

        page.locator(".tab-item[data-tab=analyze]").click()
        page.fill("#titleInput", "Борис Пастернак — Доктор Живаго")
        page.get_by_role("button", name="Разобрать").click()
        expect(page.locator(".block-card")).to_have_count(5)
        expect(page.get_by_role("button", name="Скопировать")).to_be_visible()
        expect(page.locator("#block-5 table")).to_be_visible()
        page.screenshot(path=str(SHOTS / "3-result.png"))

        assert seen["body"]["temperature"] == 0.4, seen["body"].get("temperature")
        assert seen["body"]["model"] == "claude-sonnet-5-5"
        assert "Доктор Живаго" in seen["body"]["messages"][0]["content"]
        assert seen["body"]["system"].startswith("Ты — ведущий литературный аналитик")
        assert seen["headers"]["x-api-key"] == "test-key-not-real"

        page.locator("#block-2 summary").click()           # свернуть блок
        expect(page.locator("#block-2")).not_to_have_attribute("open", "")
        page.locator(".block-nav .chip", has_text="2.").click()  # чип раскрывает его снова
        expect(page.locator("#block-2")).to_have_attribute("open", "")

        page.locator(".tab-item[data-tab=history]").click()
        expect(page.locator(".hist-card")).to_have_count(1)
        page.screenshot(path=str(SHOTS / "4-history.png"))
        page.reload()                                       # история переживает перезапуск
        page.locator(".tab-item[data-tab=history]").click()
        expect(page.locator(".hist-card")).to_have_count(1)
        page.get_by_role("button", name="Удалить").click()
        page.get_by_role("button", name="Точно?").click()
        expect(page.locator(".hist-card")).to_have_count(0)

        # Ошибка ключа показывается понятным текстом
        page.unroute("https://api.anthropic.com/**")
        page.route("https://api.anthropic.com/**", lambda r: r.fulfill(status=401, content_type="application/json",
                   body=json.dumps({"type": "error", "error": {"type": "authentication_error", "message": "invalid x-api-key"}})))
        page.locator(".tab-item[data-tab=analyze]").click()
        page.fill("#titleInput", "Михаил Шолохов — Тихий Дон")
        page.get_by_role("button", name="Разобрать").click()
        expect(page.get_by_text("Ключ не принят")).to_be_visible()
        page.screenshot(path=str(SHOTS / "5-error.png"))
        browser.close()

    if errors:
        raise SystemExit("Ошибки в консоли браузера:\n" + "\n".join(errors))
    print(f"Сценарий в браузере пройден. Снимки: {SHOTS}")


if __name__ == "__main__":
    main()
