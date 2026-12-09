"""Собирает текст реестров (без номеров — номера остаются только в JSON как идентификаторы) для инструкции модели из docs/registry/*.json.
Запуск: python3 tools/registry_text.py  — печатает блок, который стоит в SYSTEM_PROMPT и docs/prompts.md."""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent


def build():
    roles = json.loads((ROOT / "docs/registry/character-roles.json").read_text(encoding="utf-8"))
    plots = json.loads((ROOT / "docs/registry/literary-plots.json").read_text(encoding="utf-8"))
    out = ["РЕЕСТР СЮЖЕТНЫХ РОЛЕЙ ПЕРСОНАЖЕЙ:"]
    for r in roles["roles"]:
        out.append(f"- {r['title']} — {r['description']}")
    out.append("")
    fams = {f["id"]: f["title"] for f in plots["families"]}
    out.append("МАТРИЦА СЮЖЕТОВ ПО СЕМЕЙСТВАМ:")
    for fid, ftitle in fams.items():
        out.append(f"{ftitle}:")
        for p in plots["plots"]:
            if p["family_id"] == fid:
                out.append(f"- {p['title']} — {p['description']}")
    out.append("")
    out.append("КЛАССЫ СЮЖЕТОВ В ПРОИЗВЕДЕНИИ:")
    for k, v in plots["classification_roles"].items():
        out.append(f"- {k}: {v}")
    return "\n".join(out)


if __name__ == "__main__":
    print(build())
