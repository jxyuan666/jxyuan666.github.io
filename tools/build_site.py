#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_site.py —— 把 notes/ 里的 Markdown 笔记构建成一个「云端文件夹」风格的静态网站。

用法：
    python tools/build_site.py                # 构建到 dist/
    python tools/build_site.py --serve        # 构建并启动本地预览 http://127.0.0.1:8000
    python tools/build_site.py --serve --watch  # 预览 + 自动重建

做的事情：
    1. 递归扫描 notes/ 下的 Markdown 笔记，读取 YAML front-matter
    2. 生成 dist/manifest.json       （文件夹树 + 每个笔记的元信息）
    3. 生成 dist/search-index.json   （全文检索用的纯文本索引）
    4. 把 site/ 的外壳和 notes/ 的原始文件复制进 dist/

不依赖任何第三方 Python 包。
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
import unicodedata
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass

# --------------------------------------------------------------------------- #
# 基本常量
# --------------------------------------------------------------------------- #

NOTE_SUFFIXES = {".md", ".markdown"}
# 以这些字符开头的文件/文件夹会被忽略（可以放草稿、模板、附件）
IGNORED_PREFIXES = (".", "_", "~")
IGNORED_NAMES = {"node_modules", "dist", "__pycache__", ".git", ".obsidian", ".trash"}
INDEX_NOTE_NAMES = {"_index.md", "index.md", "README.md", "readme.md"}

# 文件夹名前缀排序： "10-论文阅读" -> 排序键 10，显示名 "论文阅读"
ORDER_PREFIX_RE = re.compile(r"^(\d+)\s*[-_.、 ]\s*(.+)$")


# --------------------------------------------------------------------------- #
# front-matter 解析（YAML 的一个很小的子集）
# --------------------------------------------------------------------------- #

def _unquote(value: str) -> str:
    value = value.strip()
    if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
        return value[1:-1]
    return value


def _parse_scalar(raw: str):
    raw = raw.strip()
    if raw == "":
        return ""
    if raw.startswith("[") and raw.endswith("]"):
        inner = raw[1:-1].strip()
        if not inner:
            return []
        return [_unquote(p) for p in inner.split(",") if p.strip()]
    if raw.lower() in ("true", "yes", "on"):
        return True
    if raw.lower() in ("false", "no", "off"):
        return False
    return _unquote(raw)


def parse_front_matter(text: str) -> tuple[dict, str]:
    """解析开头的 --- ... --- 元信息块，返回 (meta, 正文)。"""
    if not text.startswith("\ufeff"):
        pass
    else:
        text = text.lstrip("\ufeff")
    if not text.startswith("---"):
        return {}, text

    lines = text.split("\n")
    # 第一行必须只有 ---
    if lines[0].strip() not in ("---", "---\r"):
        return {}, text

    meta: dict = {}
    end = None
    current_list_key = None
    for i in range(1, len(lines)):
        line = lines[i].rstrip("\r")
        if line.strip() in ("---", "..."):
            end = i
            break
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        # 列表项  "  - xxx"
        stripped = line.strip()
        if stripped.startswith("- ") and current_list_key:
            meta.setdefault(current_list_key, [])
            if isinstance(meta[current_list_key], list):
                meta[current_list_key].append(_unquote(stripped[2:]))
            continue
        if ":" in line:
            key, _, value = line.partition(":")
            key = key.strip()
            value = value.strip()
            if value == "":
                current_list_key = key
                meta[key] = []
            else:
                current_list_key = None
                meta[key] = _parse_scalar(value)

    if end is None:
        return {}, text
    body = "\n".join(lines[end + 1:])
    return meta, body.lstrip("\n")


# --------------------------------------------------------------------------- #
# 文本处理
# --------------------------------------------------------------------------- #

FENCE_RE = re.compile(r"^\s*(```+|~~~+)")
HTML_TAG_RE = re.compile(r"<[^>]+>")
MD_LINK_RE = re.compile(r"!?\[([^\]]*)\]\([^)]*\)")
MD_MARKS_RE = re.compile(r"[*_`>#|~\-=]+")
MATH_RE = re.compile(r"\$\$?[^$]*\$\$?")
CJK_RE = re.compile(r"[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]")
LATIN_WORD_RE = re.compile(r"[A-Za-z0-9_']+")


def to_plain_text(body: str) -> str:
    """把 Markdown 正文压成纯文本，用于全文检索和字数统计。"""
    out: list[str] = []
    in_fence = False
    for line in body.split("\n"):
        if FENCE_RE.match(line):
            in_fence = not in_fence
            continue
        if in_fence:
            # 代码块内容也参与检索，但去掉缩进
            out.append(line)
            continue
        line = re.sub(r"^\s{0,3}#{1,6}\s*", "", line)
        out.append(line)
    text = "\n".join(out)
    text = HTML_TAG_RE.sub(" ", text)
    text = MATH_RE.sub(" ", text)
    text = MD_LINK_RE.sub(r"\1", text)
    text = MD_MARKS_RE.sub(" ", text)
    text = text.replace("\\", " ")
    return re.sub(r"[ \t]+", " ", text).strip()


def count_words(plain: str) -> int:
    """中文字符按字计，西文按词计。"""
    cjk = len(CJK_RE.findall(plain))
    latin = len(LATIN_WORD_RE.findall(CJK_RE.sub(" ", plain)))
    return cjk + latin


def make_summary(meta: dict, plain: str, limit: int = 140) -> str:
    if meta.get("summary"):
        return str(meta["summary"]).strip()
    if meta.get("description"):
        return str(meta["description"]).strip()
    # 取正文第一段像样的文字
    for para in re.split(r"\n\s*\n", plain):
        para = para.strip()
        if len(para) >= 10:
            return para[:limit] + ("…" if len(para) > limit else "")
    return plain[:limit]


def extract_title(meta: dict, body: str, fallback: str) -> str:
    if meta.get("title"):
        return str(meta["title"]).strip()
    for line in body.split("\n")[:60]:
        m = re.match(r"^\s{0,3}#\s+(.+?)\s*#*\s*$", line)
        if m:
            return re.sub(r"[*_`]", "", m.group(1)).strip()
    return fallback


def first_heading_outside_fence(body: str) -> str | None:
    in_fence = False
    for line in body.split("\n")[:60]:
        if FENCE_RE.match(line):
            in_fence = not in_fence
            continue
        if in_fence:
            continue
        m = re.match(r"^\s{0,3}#\s+(.+?)\s*#*\s*$", line)
        if m:
            return re.sub(r"[*_`]", "", m.group(1)).strip()
    return None


def strip_duplicate_title(body: str, title: str) -> str:
    """如果正文第一行标题和元信息里的 title 重复，就把那一行去掉，避免页面出现两个大标题。"""
    in_fence = False
    lines = body.split("\n")
    for i, line in enumerate(lines[:60]):
        if FENCE_RE.match(line):
            in_fence = not in_fence
            continue
        if in_fence:
            continue
        m = re.match(r"^\s{0,3}#\s+(.+?)\s*#*\s*$", line)
        if m:
            if re.sub(r"[*_`]", "", m.group(1)).strip() == title:
                del lines[i]
                while i < len(lines) and not lines[i].strip():
                    del lines[i]
                return "\n".join(lines)
            return body
        if line.strip():
            return body
    return body


# --------------------------------------------------------------------------- #
# 时间处理
# --------------------------------------------------------------------------- #

def git_last_dates(repo_root: Path) -> dict[str, str]:
    """用一次 git log 拿到每个文件最后一次提交时间： {相对路径: ISO 时间}。"""
    dates: dict[str, str] = {}
    if not (repo_root / ".git").exists():
        return dates
    try:
        proc = subprocess.run(
            ["git", "log", "--pretty=format:\x01%cI", "--name-only", "--no-renames"],
            cwd=str(repo_root),
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=60,
        )
    except Exception:
        return dates
    if proc.returncode != 0:
        return dates
    stamp = ""
    for raw in proc.stdout.split("\n"):
        line = raw.strip()
        if not line:
            continue
        if line.startswith("\x01"):
            stamp = line[1:].strip()
            continue
        # git 输出的路径用的是 / 分隔符
        dates.setdefault(line.replace("\\", "/"), stamp)
    return dates


def iso_from_timestamp(ts: float) -> str:
    return datetime.fromtimestamp(ts, tz=timezone.utc).astimezone().isoformat(timespec="seconds")


def normalize_date(value: str) -> str:
    """把 front-matter 里的日期补全成 ISO 格式，方便跨浏览器解析。"""
    value = str(value).strip()
    if not value:
        return ""
    for fmt in ("%Y-%m-%dT%H:%M:%S", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%Y-%m-%d",
                "%Y/%m/%d %H:%M:%S", "%Y/%m/%d", "%Y.%m.%d"):
        try:
            return datetime.strptime(value, fmt).astimezone().isoformat(timespec="seconds")
        except ValueError:
            continue
    return value


# --------------------------------------------------------------------------- #
# 目录扫描
# --------------------------------------------------------------------------- #

def is_ignored(name: str) -> bool:
    # _index.md / index.md 是文件夹说明页，要保留
    if name in INDEX_NOTE_NAMES:
        return False
    return name in IGNORED_NAMES or name.startswith(IGNORED_PREFIXES)


def dir_sort_key(name: str):
    m = ORDER_PREFIX_RE.match(name)
    if m:
        return (0, int(m.group(1)), m.group(2))
    return (1, 0, name)


def display_dir_name(name: str) -> str:
    m = ORDER_PREFIX_RE.match(name)
    return m.group(2) if m else name


class Builder:
    def __init__(self, root: Path, notes_dir: Path, site_dir: Path, out_dir: Path):
        self.root = root
        self.notes_dir = notes_dir
        self.site_dir = site_dir
        self.out_dir = out_dir
        self.files: dict[str, dict] = {}
        self.search: dict[str, str] = {}
        self.asset_count = 0
        self.git_dates = git_last_dates(root)

    # ---------------- 扫描 ----------------

    def scan(self) -> dict:
        return self._scan_dir(self.notes_dir, "")

    def _scan_dir(self, abs_dir: Path, rel: str) -> dict:
        node = {
            "type": "dir",
            "name": os.path.basename(rel) if rel else "",
            "display": display_dir_name(os.path.basename(rel)) if rel else "我的知识库",
            "path": rel,
            "children": [],
            "files": 0,
            "words": 0,
            "mtime": "",
        }
        try:
            entries = sorted(os.scandir(abs_dir), key=lambda e: (not e.is_dir(), dir_sort_key(e.name)))
        except OSError:
            return node

        for entry in entries:
            if is_ignored(entry.name):
                continue
            child_rel = f"{rel}/{entry.name}" if rel else entry.name
            if entry.is_dir():
                child = self._scan_dir(Path(entry.path), child_rel)
                if child["children"] or child["files"]:
                    node["children"].append(child)
                    node["files"] += child["files"]
                    node["words"] += child["words"]
                    node["mtime"] = max(node["mtime"], child["mtime"])
            else:
                suffix = Path(entry.name).suffix.lower()
                if suffix in NOTE_SUFFIXES:
                    info = self._read_note(Path(entry.path), child_rel)
                    if info:
                        node["children"].append({"type": "file", "name": entry.name, "path": child_rel})
                        node["files"] += 1
                        node["words"] += info["words"]
                        node["mtime"] = max(node["mtime"], info["mtime"])
        # 文件夹里优先显示 _index.md / index.md
        node["children"].sort(key=lambda c: (0 if (c["type"] == "file" and c["name"] in INDEX_NOTE_NAMES) else 1,))
        return node

    def _read_note(self, abs_path: Path, rel: str) -> dict | None:
        try:
            raw = abs_path.read_text(encoding="utf-8", errors="replace")
        except OSError:
            return None
        meta, body = parse_front_matter(raw)
        if meta.get("draft") is True or str(meta.get("draft", "")).lower() == "true":
            return None
        if meta.get("hidden") is True:
            return None

        fallback = Path(rel).stem
        title = extract_title(meta, body, fallback)
        body_for_site = strip_duplicate_title(body, title)

        plain = to_plain_text(body)
        date = normalize_date(meta.get("date") or meta.get("updated") or "")
        mtime = date or self.git_dates.get(rel) or iso_from_timestamp(abs_path.stat().st_mtime)

        tags = meta.get("tags") or meta.get("tag") or []
        if isinstance(tags, str):
            tags = [t.strip() for t in re.split(r"[,，;；/]", tags) if t.strip()]
        tags = [str(t) for t in tags]

        info = {
            "path": rel,
            "name": abs_path.name,
            "title": title,
            "tags": tags,
            "date": date,
            "mtime": mtime,
            "size": abs_path.stat().st_size,
            "words": count_words(plain),
            "summary": make_summary(meta, plain),
            "body": body_for_site,
        }
        self.files[rel] = info
        # 保留原始大小写，大小写折叠交给浏览器在加载索引时一次性完成
        self.search[rel] = title + "\n" + " ".join(tags) + "\n" + plain
        return info

    # ---------------- 复制静态资源 ----------------

    def copy_site_shell(self):
        if not self.site_dir.exists():
            raise SystemExit(f"找不到站点外壳目录：{self.site_dir}")
        shutil.copytree(self.site_dir, self.out_dir, dirs_exist_ok=True)

    def copy_notes_assets(self):
        """把笔记目录整体复制过去（含图片等非 Markdown 附件），保证相对路径可用。"""
        target = self.out_dir / "notes"
        target.mkdir(parents=True, exist_ok=True)
        for dirpath, dirnames, filenames in os.walk(self.notes_dir):
            dirnames[:] = [d for d in dirnames if not is_ignored(d)]
            rel_dir = os.path.relpath(dirpath, self.notes_dir)
            dest_dir = target if rel_dir == "." else target / rel_dir
            dest_dir.mkdir(parents=True, exist_ok=True)
            for fn in filenames:
                if is_ignored(fn) or Path(fn).suffix.lower() in NOTE_SUFFIXES:
                    continue
                shutil.copy2(os.path.join(dirpath, fn), dest_dir / fn)
                self.asset_count += 1
        # 笔记文件本身也复制一份（浏览器按需 fetch）
        for rel, info in self.files.items():
            dest = target / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(info["body"], encoding="utf-8")

    # ---------------- 输出 ----------------

    def write_json(self):
        tree = self.scan_tree_cached
        manifest = {
            "generated": iso_from_timestamp(time.time()),
            "site": self.site_config,
            "tree": tree,
            "files": {p: {k: v for k, v in info.items() if k != "body"} for p, info in self.files.items()},
            "stats": {
                "files": len(self.files),
                "dirs": self.count_dirs(tree),
                "words": sum(i["words"] for i in self.files.values()),
                "tags": sorted({t for i in self.files.values() for t in i["tags"]}),
            },
        }
        (self.out_dir / "manifest.json").write_text(
            json.dumps(manifest, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
        )
        (self.out_dir / "search-index.json").write_text(
            json.dumps(self.search, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
        )
        (self.out_dir / ".nojekyll").write_text("", encoding="utf-8")

    @staticmethod
    def count_dirs(node: dict) -> int:
        return sum(1 for c in node["children"] if c["type"] == "dir") + sum(
            Builder.count_dirs(c) for c in node["children"] if c["type"] == "dir"
        )

    def build(self) -> dict:
        self.site_config = self.load_site_config()
        self.scan_tree_cached = self.scan()
        self.copy_site_shell()
        self.copy_notes_assets()
        self.write_json()
        return self.scan_tree_cached

    def load_site_config(self) -> dict:
        cfg_path = self.root / "site.config.json"
        default = {
            "title": "我的知识库",
            "subtitle": "云端笔记 · 随手记录",
            "author": "",
            "footer": "",
        }
        if cfg_path.exists():
            try:
                default.update(json.loads(cfg_path.read_text(encoding="utf-8")))
            except Exception as exc:
                print(f"  ! site.config.json 解析失败，使用默认配置：{exc}")
        return default


# --------------------------------------------------------------------------- #
# 本地预览服务器
# --------------------------------------------------------------------------- #

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):  # noqa: A003
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def serve(directory: Path, port: int, watch: bool, rebuild):
    handler = lambda *a, **kw: QuietHandler(*a, directory=str(directory), **kw)  # noqa: E731
    httpd = ThreadingHTTPServer(("127.0.0.1", port), handler)
    url = f"http://127.0.0.1:{port}/"
    print(f"\n  本地预览已启动： {url}")
    print("  按 Ctrl+C 停止\n")

    if watch:
        def loop():
            snapshot = snapshot_mtimes(directory.parent / "notes", directory.parent / "site")
            while True:
                time.sleep(1.5)
                current = snapshot_mtimes(directory.parent / "notes", directory.parent / "site")
                if current != snapshot:
                    snapshot = current
                    print("  · 检测到改动，正在重新构建 …")
                    try:
                        rebuild()
                        print("  · 重建完成，刷新浏览器即可看到效果")
                    except Exception as exc:  # noqa: BLE001
                        print(f"  ! 重建失败：{exc}")

        threading.Thread(target=loop, daemon=True).start()

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n  预览已停止")


def snapshot_mtimes(*dirs: Path) -> dict:
    snap = {}
    for d in dirs:
        if not d.exists():
            continue
        for dirpath, dirnames, filenames in os.walk(d):
            dirnames[:] = [x for x in dirnames if not is_ignored(x)]
            for fn in filenames:
                p = os.path.join(dirpath, fn)
                try:
                    snap[p] = os.stat(p).st_mtime
                except OSError:
                    pass
    return snap


# --------------------------------------------------------------------------- #
# 入口
# --------------------------------------------------------------------------- #

def main() -> int:
    parser = argparse.ArgumentParser(description="构建「云端文件夹」风格的知识库网站")
    parser.add_argument("--notes", default="notes", help="笔记目录（默认 notes）")
    parser.add_argument("--site", default="site", help="站点外壳目录（默认 site）")
    parser.add_argument("--out", default="dist", help="输出目录（默认 dist）")
    parser.add_argument("--serve", action="store_true", help="构建后启动本地预览服务器")
    parser.add_argument("--watch", action="store_true", help="预览时监听改动并自动重建")
    parser.add_argument("--port", type=int, default=8000, help="预览端口（默认 8000）")
    parser.add_argument("--clean", action="store_true", help="构建前清空输出目录")
    args = parser.parse_args()

    root = Path(__file__).resolve().parent.parent
    notes_dir = (root / args.notes).resolve()
    site_dir = (root / args.site).resolve()
    out_dir = (root / args.out).resolve()

    if not notes_dir.exists():
        print(f"× 找不到笔记目录：{notes_dir}")
        return 1

    def rebuild():
        if args.clean and out_dir.exists():
            shutil.rmtree(out_dir, ignore_errors=True)
        builder = Builder(root=root, notes_dir=notes_dir, site_dir=site_dir, out_dir=out_dir)
        tree = builder.build()
        print(
            f"  √ 构建完成 → {out_dir}\n"
            f"    笔记 {len(builder.files)} 篇 · 文件夹 {Builder.count_dirs(tree)} 个 · "
            f"附件 {builder.asset_count} 个 · 总字数约 {sum(i['words'] for i in builder.files.values()):,}"
        )
        return builder

    started = time.time()
    print("正在构建知识库站点 …")
    builder = rebuild()
    print(f"  用时 {time.time() - started:.2f}s")

    if args.serve:
        serve(out_dir, args.port, args.watch, rebuild)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
