# -*- coding: utf-8 -*-
"""
sync_excel.py —— 把 cards_design.xlsx 转换成游戏运行时读取的 JSON 配置。

用法（在项目根目录）：
    python scripts/sync_excel.py                # 默认读取 ./cards_design.xlsx
    python scripts/sync_excel.py path/to/x.xlsx # 指定表格

产出（全部覆盖写入）：
    src/data/jokers.json        核心泡面牌（含 svgContent 插画）
    src/data/consumables.json   候面牌 / 219牌 / 社死牌
    src/data/gameConfig.json    术语、牌型基础数值、Ante/Boss、经济规则
    src/data/art.json           花色图标、J/Q/K 人头牌立绘

设计原则：UI 组件里不写死任何卡名/描述/数值，全部从这里生成。
"""
import json
import os
import re
import sys
from datetime import datetime

from openpyxl import load_workbook

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)

import art as ART  # noqa: E402

# ------------------------------------------------------------------ 可调开关
# 需求文档里把倍率命名为「嘴硬倍率」，表格里写的是「嘴硬值」。
# 这里统一成「嘴硬倍率」；若你想完全按表格，把下面两项删掉即可。
TERM_OVERRIDES = {"mult": {"name": "嘴硬倍率", "short": "倍率"}}
REPLACE_IN_TEXT = {
    "嘴硬值": "嘴硬倍率",
    "塔罗牌": "候面牌",   # JK_32 描述里残留的原版术语
}

HAND_KEYS = {
    "high card": "high_card", "pair": "pair", "two pair": "two_pair",
    "three of a kind": "three_kind", "straight": "straight", "flush": "flush",
    "full house": "full_house", "four of a kind": "four_kind",
    "straight flush": "straight_flush", "royal flush": "straight_flush",
}
SUIT_KEYS = {"♥": "hearts", "♠": "spades", "♦": "diamonds", "♣": "clubs"}
SUIT_COLORS = {"hearts": "#e5484d", "diamonds": "#e5484d", "spades": "#1d2433", "clubs": "#1d2433"}
BOSS_KEYS = {"the hook": "hook", "the club": "club", "the tooth": "tooth",
             "the water": "water", "the needle": "needle", "the wall": "wall"}
UNIT_KEYS = {"筹码": "chips", "倍率": "mult", "金钱": "money"}
CATEGORY_KEYS = {"小丑牌": "joker", "塔罗牌": "tarot", "星球牌": "planet", "社死牌": "spectral"}
RARITY_KEYS = {"普通": "common", "罕见": "uncommon", "稀有": "rare", "传奇": "legendary"}
KIND_KEYS = {"候面牌": "tarot", "219牌": "planet", "社死牌": "spectral"}
DESIGN_MARK = "【你的设计】"


def cell(ws, r, c):
    v = ws.cell(row=r, column=c).value
    if v is None:
        return ""
    return str(v).strip()


def fix_text(s):
    for a, b in REPLACE_IN_TEXT.items():
        s = s.replace(a, b)
    return s


def english_of(s):
    m = re.search(r"\(([^()]+)\)\s*$", s)
    return m.group(1).strip().lower() if m else ""


def find_sheet(wb, prefix):
    for name in wb.sheetnames:
        if name.startswith(prefix):
            return wb[name]
    return None


def header_map(ws):
    """返回 {列号: 表头原文}，并记录哪些列是【你的设计】列。"""
    heads, design = {}, []
    for c in range(1, ws.max_column + 1):
        h = cell(ws, 1, c)
        if h:
            heads[c] = h
            if DESIGN_MARK in h:
                design.append(c)
    return heads, design


# ------------------------------------------------------------------ Sheet1 术语
def parse_terms(ws, warnings):
    terms = {"units": {}, "categories": {}, "suits": {}, "hands": {}, "bosses": []}
    heads, _ = header_map(ws)
    for r in range(2, ws.max_row + 1):
        cat = cell(ws, r, 1)
        origin = cell(ws, r, 2)
        rule = cell(ws, r, 3)
        design = fix_text(cell(ws, r, 4))
        if not cat and not origin:
            continue
        if not design:
            warnings.append(f"[术语表] 第 {r} 行「{origin}」未填写【你的设计】，已跳过")
            continue
        if cat == "核心计分单位":
            key = next((v for k, v in UNIT_KEYS.items() if k in origin), None)
            if key:
                terms["units"][key] = {"name": design.split("(")[0].strip(), "raw": design,
                                       "origin": origin, "desc": rule}
        elif cat == "卡牌类别":
            key = next((v for k, v in CATEGORY_KEYS.items() if k in origin), None)
            if key:
                terms["categories"][key] = {"name": design, "origin": origin}
        elif cat == "四大花色":
            sym = next((s for s in SUIT_KEYS if s in origin or s in design), None)
            if sym:
                key = SUIT_KEYS[sym]
                name = design.replace(sym, "").strip()
                terms["suits"][key] = {"name": name, "symbol": sym, "color": SUIT_COLORS[key],
                                       "origin": origin}
        elif cat == "牌型名称":
            key = HAND_KEYS.get(english_of(origin))
            if key:
                terms["hands"][key] = {"name": design, "origin": origin, "desc": rule}
            else:
                warnings.append(f"[术语表] 第 {r} 行牌型「{origin}」无法识别，已跳过")
        elif cat == "Boss关卡词条":
            key = BOSS_KEYS.get(english_of(origin))
            if key:
                terms["bosses"].append({"key": key, "name": design, "origin": origin,
                                        "desc": rule, "svgContent": ART.art_for("boss", key)})
            else:
                warnings.append(f"[术语表] 第 {r} 行 Boss「{origin}」无法识别，已跳过")
    for k, v in TERM_OVERRIDES.items():
        if k in terms["units"]:
            terms["units"][k].update(v)
    return terms


# ------------------------------------------------------------------ Sheet2 泡面牌
def parse_jokers(ws, defs, warnings):
    out = []
    for r in range(2, ws.max_row + 1):
        cid = cell(ws, r, 1)
        if not cid:
            continue
        name = fix_text(cell(ws, r, 6))
        desc = fix_text(cell(ws, r, 7))
        if not name:
            warnings.append(f"[泡面牌] {cid} 未填写【你的设计】卡名，已标记为禁用")
            out.append({"id": cid, "enabled": False, "name": cid, "desc": desc})
            continue
        try:
            price = int(float(cell(ws, r, 4)))
        except ValueError:
            price = 0
            warnings.append(f"[泡面牌] {cid} 价格「{cell(ws, r, 4)}」不是数字，按 0 处理")
        d = defs["jokers"].get(cid)
        if not d:
            warnings.append(f"[泡面牌] {cid} 在 scripts/effect_defs.json 里没有效果定义，"
                            f"将只显示卡面、不参与结算")
            d = {"effects": []}
        svg = ART.art_for("joker", cid)
        if not svg:
            warnings.append(f"[泡面牌] {cid} 没有专属插画，使用占位图")
            svg = ART.frame(ART.bowl(50, 60, 1.2), "#eef2f7")
        out.append({
            "id": cid,
            "enabled": True,
            "name": name,
            "desc": desc,
            "archetype": cell(ws, r, 2),
            "rarity": RARITY_KEYS.get(cell(ws, r, 3), "common"),
            "rarityLabel": cell(ws, r, 3),
            "price": price,
            "timing": cell(ws, r, 5),
            "effects": d.get("effects", []),
            "state": d.get("state", {}),
            "unlock": d.get("unlock"),
            "svgContent": svg,
        })
    return out


# ------------------------------------------------------------------ Sheet3 消耗品
def parse_consumables(ws, defs, warnings):
    out = []
    planet_map = defs.get("planetHandMap", {})
    planet_names = defs.get("planetNames", {})
    for r in range(2, ws.max_row + 1):
        cid = cell(ws, r, 1)
        if not cid:
            continue
        kind_label = cell(ws, r, 2)
        name = fix_text(cell(ws, r, 3))
        desc = fix_text(cell(ws, r, 4))
        kind = KIND_KEYS.get(kind_label, "tarot")
        if not name:
            warnings.append(f"[消耗品] {cid} 未填写【你的设计】卡名，已标记为禁用")
            out.append({"id": cid, "enabled": False, "kind": kind, "name": cid, "desc": desc})
            continue
        if cid in planet_map:  # 219牌 聚合行 → 展开成 9 张
            hands = planet_map[cid]
            for i, hk in enumerate(hands, start=1):
                pname = planet_names.get(hk, f"{name}·{i}")
                color, mark = ART.PLANET_ART[hk]
                out.append({
                    "id": f"{cid}_{i:02d}",
                    "enabled": True,
                    "kind": "planet",
                    "kindLabel": kind_label,
                    "name": pname,
                    "desc": desc,
                    "effect": {"op": "level_up", "hand": hk},
                    "hand": hk,
                    "groupSource": cid,
                    "svgContent": ART.planet_art(hk, color, mark),
                })
            warnings.append(f"[消耗品] {cid} 是聚合行，已按牌型展开为 {len(hands)} 张 219牌"
                            f"（卡名为脚本占位命名，可在 effect_defs.json 的 planetNames 里改）")
            continue
        d = defs["consumables"].get(cid)
        if not d:
            warnings.append(f"[消耗品] {cid} 在 scripts/effect_defs.json 里没有效果定义")
            d = {"op": "noop"}
        svg = ART.art_for("consumable", cid)
        if not svg:
            warnings.append(f"[消耗品] {cid} 没有专属插画，使用占位图")
            svg = ART.frame(ART.bowl(50, 60, 1.2), "#eef2f7")
        out.append({
            "id": cid,
            "enabled": True,
            "kind": kind,
            "kindLabel": kind_label,
            "name": name,
            "desc": desc,
            "effect": d,
            "svgContent": svg,
        })
    return out


# ------------------------------------------------------------------ main
def main():
    src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "cards_design.xlsx")
    if not os.path.exists(src):
        print(f"✗ 找不到表格：{src}")
        sys.exit(1)

    warnings = []
    wb = load_workbook(src, data_only=True)
    print(f"· 读取 {os.path.basename(src)}，工作表：{wb.sheetnames}")

    ws_terms = find_sheet(wb, "基础体系")
    ws_jokers = find_sheet(wb, "核心泡面牌")
    ws_cons = find_sheet(wb, "消耗品")
    for label, ws in (("基础体系术语", ws_terms), ("核心泡面牌", ws_jokers), ("消耗品与改造卡", ws_cons)):
        if ws is None:
            print(f"✗ 找不到工作表：{label}")
            sys.exit(1)

    with open(os.path.join(HERE, "effect_defs.json"), encoding="utf-8") as f:
        defs = json.load(f)
    with open(os.path.join(HERE, "base_rules.json"), encoding="utf-8") as f:
        base = json.load(f)

    terms = parse_terms(ws_terms, warnings)
    # 社死牌只出现在消耗品表里，补进术语
    for r in range(2, ws_cons.max_row + 1):
        label = cell(ws_cons, r, 2)
        key = KIND_KEYS.get(label)
        if key and key not in terms["categories"]:
            terms["categories"][key] = {"name": label, "origin": ""}

    jokers = parse_jokers(ws_jokers, defs, warnings)
    consumables = parse_consumables(ws_cons, defs, warnings)

    # 牌型：术语名 + 原版基础数值
    hands = []
    for key, rule in base["hands"].items():
        t = terms["hands"].get(key, {"name": key, "desc": ""})
        hands.append({"key": key, "name": t["name"], "desc": t.get("desc", ""), **rule})
    hands.sort(key=lambda h: h["order"])
    missing = [k for k in base["hands"] if k not in terms["hands"]]
    if missing:
        warnings.append(f"[术语表] 以下牌型在表格里没有命名，已用 key 兜底：{missing}")

    meta = {
        "source": os.path.basename(src),
        "generatedAt": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "jokerCount": len([j for j in jokers if j["enabled"]]),
        "consumableCount": len([c for c in consumables if c["enabled"]]),
        "warnings": warnings,
    }

    game_config = {
        "meta": meta,
        "terms": {
            "units": terms["units"],
            "categories": terms["categories"],
            "suits": terms["suits"],
            "bosses": terms["bosses"],
        },
        "hands": hands,
        "rankChips": base["rankChips"],
        "rules": base["rules"],
        "enhancements": base["enhancements"],
        "editions": base["editions"],
    }

    out_dir = os.path.join(ROOT, "src", "data")
    os.makedirs(out_dir, exist_ok=True)

    def dump(fn, obj):
        p = os.path.join(out_dir, fn)
        with open(p, "w", encoding="utf-8") as f:
            json.dump(obj, f, ensure_ascii=False, indent=2)
        print(f"  ✓ {fn}  ({os.path.getsize(p) // 1024} KB)")

    print("· 写入 JSON：")
    dump("jokers.json", jokers)
    dump("consumables.json", consumables)
    dump("gameConfig.json", game_config)
    dump("art.json", {"suits": ART.SUITS, "faces": ART.FACES})

    print(f"· 泡面牌 {meta['jokerCount']} 张 / 消耗品 {meta['consumableCount']} 张 / "
          f"牌型 {len(hands)} 种 / Boss {len(terms['bosses'])} 个")
    if warnings:
        print("· 提示：")
        for w in warnings:
            print("   -", w)
    else:
        print("· 无提示")


if __name__ == "__main__":
    main()
