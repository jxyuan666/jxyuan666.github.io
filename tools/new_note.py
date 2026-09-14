#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""交互式新建一篇笔记（Windows 下由「新建笔记.bat」调用）。"""

from __future__ import annotations

import re
import sys
from datetime import datetime
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stdin.reconfigure(encoding="utf-8")
    except Exception:
        pass

ROOT = Path(__file__).resolve().parent.parent
NOTES = ROOT / "notes"
ILLEGAL = re.compile(r'[\\/:*?"<>|]')


def ask(prompt: str, default: str = "") -> str:
    tip = f"{prompt}" + (f"（回车＝{default}）" if default else "") + "："
    try:
        value = input(tip).strip()
    except (EOFError, KeyboardInterrupt):
        print("\n已取消")
        sys.exit(0)
    return value or default


def main() -> int:
    print("\n=== 新建笔记 ===\n")

    folders = sorted(
        str(p.relative_to(NOTES)).replace("\\", "/")
        for p in NOTES.rglob("*")
        if p.is_dir() and not p.name.startswith((".", "_"))
    )
    print("可选的文件夹：")
    for f in folders:
        print("   " + f)
    print("   （也可以输入一个新名字，会自动创建）\n")

    folder = ask("放到哪个文件夹", folders[-1] if folders else "90-日常杂记")
    title = ask("笔记标题")
    if not title:
        print("× 标题不能为空")
        return 1

    safe = ILLEGAL.sub("-", title).strip().strip(".")
    if not safe:
        print("× 标题不合法")
        return 1

    target_dir = NOTES / folder
    target_dir.mkdir(parents=True, exist_ok=True)
    target = target_dir / f"{safe}.md"
    if target.exists():
        print(f"× 文件已存在：{target.relative_to(ROOT)}")
        return 1

    tags = ask("标签（用逗号分隔，可留空）")
    tag_list = [t.strip() for t in re.split(r"[,，;；]", tags) if t.strip()]
    tag_text = "[" + ", ".join(tag_list) + "]" if tag_list else "[]"

    body = (
        "---\n"
        f"title: {title}\n"
        f"date: {datetime.now().strftime('%Y-%m-%d')}\n"
        f"tags: {tag_text}\n"
        "---\n\n"
        f"# {title}\n\n"
        "在这里开始写正文 ……\n"
    )
    target.write_text(body, encoding="utf-8")

    print(f"\n√ 已创建：{target.relative_to(ROOT)}")
    print("  写完记得双击「发布到GitHub.bat」推送到线上。\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
