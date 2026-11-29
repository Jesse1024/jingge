# -*- coding: utf-8 -*-
"""Build data/library.js from local and Wikisource source texts.

Scripture itself is ancient and in the public domain. Punctuation and
chaptering follow the editions noted in each book's source field.
Wikisource transcriptions are CC BY-SA; the site colophon says so.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

from opencc import OpenCC

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
SRC = ROOT / "sources"
T2S = OpenCC("t2s")
S2T = OpenCC("s2t")

CN_DIGITS = "零一二三四五六七八九"


def cn_num(n: int) -> str:
    if n <= 10:
        return "十" if n == 10 else CN_DIGITS[n]
    if n < 20:
        return "十" + CN_DIGITS[n - 10]
    tens, ones = divmod(n, 10)
    return CN_DIGITS[tens] + "十" + (CN_DIGITS[ones] if ones else "")


def bi_t(text: str) -> dict:
    text = clean(text)
    return {"t": text, "s": T2S.convert(text)}


def bi_s(text: str) -> dict:
    text = clean(text)
    return {"t": S2T.convert(text), "s": text}


def clean(text: str) -> str:
    text = text.replace("\xa0", " ")
    text = text.replace("<br/>", "").replace("<br>", "")
    text = re.sub(r"<[^>]+>", "", text)
    text = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]+)\]\]", r"\1", text)
    text = text.replace("'''", "").replace("''", "")
    # Keep phrase gaps. Vertical type needs a full-width space, not a vanished one.
    text = re.sub(r"[ \t]+", "\u3000", text)
    text = re.sub(r"\u3000{2,}", "\u3000", text)
    return text.strip()


def block(kind: str, text: str, note: str | None = None) -> dict:
    item = {"kind": kind, "text": bi_t(text)}
    if note:
        item["note"] = bi_s(note)
    return item


def section(kind: str, heading: str | None, blocks: list) -> dict:
    sec = {"kind": kind, "blocks": [b for b in blocks if b["text"]["t"]]}
    if heading:
        sec["heading"] = bi_t(heading)
    return sec


def strip_wiki_noise(raw: str) -> str:
    raw = re.sub(r"\{\{[^{}]*\}\}", "", raw)
    raw = re.sub(r"\[\[File:.*?\]\]", "", raw, flags=re.S)
    return raw


FORTY_TITLES = [
    "出家證果", "斷欲絕求", "割愛去貪", "善惡並明", "轉重令輕",
    "忍惡無瞋", "惡還本身", "塵唾自污", "返本會道", "喜施獲福",
    "施飯轉勝", "舉難勸修", "問道宿命", "請問善大", "請問力明",
    "捨愛得道", "明來暗謝", "念等本空", "假真並觀", "推我本空",
    "名聲喪本", "財色招苦", "妻子甚獄", "色欲障道", "欲火燒身",
    "天魔嬈佛", "無著得道", "意馬莫縱", "正觀敵色", "欲火遠離",
    "心寂欲除", "我空怖滅", "智明破魔", "處中得道", "垢淨明存",
    "展轉獲勝", "念戒近道", "生即有滅", "教誨無差", "行道在心",
    "直心出欲", "達世知幻",
]


def build_fortytwo() -> dict:
    raw = (SRC / "source_tongxing.txt").read_text(encoding="utf-8")
    gloss = json.loads((SRC / "gloss.json").read_text(encoding="utf-8"))
    lines = []
    for line in raw.splitlines():
        line = line.strip()
        if not line or line.startswith("{{") or line.startswith("[["):
            continue
        if line.startswith(":"):
            line = line.lstrip(":").strip()
        line = line.replace("吾經亦爾。7", "吾經亦爾。")
        lines.append(line)

    preface_lines = []
    chapters: list[tuple[str, list[str]]] = []
    current: tuple[str, list[str]] | None = None
    title_res = []
    for i, title in enumerate(FORTY_TITLES, 1):
        title_res.append((f"第{cn_num(i)}章", title))

    for line in lines:
        if line in {"佛說四十二章經", "經序"} or line.startswith("經　序") or line == "經　序":
            continue
        hit = None
        for marker, title in title_res:
            prefix = marker + "　" + title
            if line.startswith(prefix):
                hit = (title, line[len(prefix):].strip())
                break
        if hit:
            if current:
                chapters.append(current)
            current = (hit[0], [hit[1]] if hit[1] else [])
            continue
        if current is None:
            preface_lines.append(line)
        else:
            current[1].append(line)
    if current:
        chapters.append(current)

    if len(chapters) != 42:
        raise SystemExit(f"expected 42 chapters, got {len(chapters)}: {[c[0] for c in chapters]}")

    closing = None
    last_title, last_body = chapters[-1]
    if last_body and last_body[-1].startswith("諸大比丘"):
        closing = last_body.pop()
        chapters[-1] = (last_title, last_body)

    sections = []
    preface_notes = gloss.get("preface") or []
    sections.append(section(
        "preface",
        "經序",
        [block("prose", "\n".join(preface_lines), "\n".join(preface_notes) if preface_notes else None)],
    ))

    for i, (title, body) in enumerate(chapters, 1):
        notes = gloss.get(f"ch{i:02d}") or []
        blocks = []
        paras = [p for p in body if p]
        if len(notes) == len(paras):
            paired = list(zip(paras, notes))
        elif len(notes) == 1:
            paired = [(paras[0], notes[0])] + [(p, None) for p in paras[1:]]
        else:
            joined = "\n".join(notes) if notes else None
            paired = [(paras[0], joined)] + [(p, None) for p in paras[1:]] if paras else []
        for para, note in paired:
            kind = "verse" if para.startswith("「欲生於") or para.startswith("二心各") or "思想生" in para and len(para) < 40 else "prose"
            if para.startswith("「欲生於汝意") or para.startswith("二心各寂靜"):
                kind = "verse"
            blocks.append(block(kind, para, note))
        sections.append(section("chapter", f"第{cn_num(i)}章　{title}", blocks))

    if closing:
        sections.append(section("colophon", None, [block("prose", closing)]))

    return book(
        "fortytwo",
        "佛說四十二章經",
        "四十二章經",
        "後漢西域沙門迦葉摩騰、竺法蘭譯",
        "東漢",
        "四十二",
        "ink",
        "漢地流傳最廣的入門經。四十二則短章，從出家、持戒說到心本空寂。",
        "正文用漢地通行本（四十二章分題）。經文轉錄自中文維基文庫，該頁註明依 CBETA 大正藏底本校錄；章題與靈隱寺流通本逐條核對。白話眉批取自同經簡體讀本的逐章釋義，只作旁助，不是經文。維基文庫錄文依 CC BY-SA 署名使用。",
        sections,
    )


def build_heart() -> dict:
    # Characters and punctuation follow the reading printed in CBETA's
    # punctuated Taishō T08n0251 (Xuanzang). The mantra keeps CBETA's lemma
    # (揭帝 / 莎婆訶). A one-line note records the form people usually chant.
    prose = [
        "觀自在菩薩行深般若波羅蜜多時，照見五蘊皆空，度一切苦厄。",
        "舍利子！色不異空，空不異色，色即是空，空即是色；受、想、行、識，亦復如是。",
        "舍利子！是諸法空相，不生不滅，不垢不淨，不增不減。是故，空中無色，無受、想、行、識；無眼、耳、鼻、舌、身、意；無色、聲、香、味、觸、法；無眼界，乃至無意識界；無無明亦無無明盡，乃至無老死亦無老死盡；無苦、集、滅、道；無智，亦無得。",
        "以無所得故，菩提薩埵依般若波羅蜜多故，心無罣礙；無罣礙故，無有恐怖，遠離顛倒夢想，究竟涅槃。三世諸佛依般若波羅蜜多故，得阿耨多羅三藐三菩提。",
        "故知般若波羅蜜多是大神咒、是大明咒、是無上咒、是無等等咒，能除一切苦，真實不虛，故說般若波羅蜜多咒。",
    ]
    sections = [
        section("chapter", None, [block("prose", p) for p in prose]),
        section("mantra", "咒", [
            block("prose", "即說咒曰："),
            block("mantra", "揭帝　揭帝　般羅揭帝　般羅僧揭帝　菩提　莎婆訶"),
            block("note", "漢地如今持誦，多作「揭諦揭諦，波羅揭諦，波羅僧揭諦，菩提薩婆訶」。"),
        ]),
    ]
    return book(
        "heart",
        "般若波羅蜜多心經",
        "心經",
        "唐三藏法師玄奘譯",
        "唐",
        "心",
        "indigo",
        "最短，也最常被誦讀。二百餘字，把般若的空講完。",
        "經文依大正新脩大藏經第八卷 No.251 玄奘譯本的通行標點核對，咒句用該本正文（揭帝、莎婆訶）。經文本身為公有領域。",
        sections,
    )


def wiki_body(path: Path) -> list[str]:
    raw = strip_wiki_noise(path.read_text(encoding="utf-8"))
    lines = []
    for line in raw.splitlines():
        if line.strip().startswith("==外部"):
            break
        line = clean(line)
        if not line or line.startswith("{{") or line.startswith("|"):
            continue
        if line.startswith("*") or "http://" in line or "https://" in line:
            continue
        if line in {"Footer", "PD-old"} or line.startswith("Category:"):
            continue
        lines.append(line)
    return lines


def build_diamond() -> dict:
    lines = wiki_body(SRC / "金剛般若波羅蜜經_(鳩摩羅什).wiki")
    liturgy = []
    sections = []
    mode = "head"
    current_title = None
    current_blocks: list[dict] = []

    def flush():
        nonlocal current_title, current_blocks
        if current_title or current_blocks:
            sections.append(section("chapter", current_title, current_blocks))
        current_title = None
        current_blocks = []

    for line in lines:
        if line.startswith("====") and line.endswith("===="):
            flush()
            mode = "body"
            current_title = line.strip("=").replace("说", "說")
            continue
        if line == "正文":
            mode = "body"
            continue
        if mode != "body":
            if line.startswith("南無") or line in {"開經偈"} or "無上甚深微妙法" in line or "我今見聞得受持" in line:
                liturgy.append(line)
            continue
        if line.startswith("姚秦") or line.startswith("南朝梁"):
            continue
        current_blocks.append(block("verse" if line.startswith("一切有為法") else "prose", line))
    flush()

    front = []
    if liturgy:
        # The opening verse is four phrases jammed by the wiki cleaner.
        front.append(section("liturgy", "開經", [
            block("prose", "南無本師釋迦牟尼佛"),
            block("prose", "南無般若會上佛菩薩"),
            block("verse", "無上甚深微妙法"),
            block("verse", "百千萬劫難遭遇"),
            block("verse", "我今見聞得受持"),
            block("verse", "願解如來真實義"),
        ]))
    return book(
        "diamond",
        "金剛般若波羅蜜經",
        "金剛經",
        "姚秦三藏法師鳩摩羅什譯",
        "姚秦",
        "金剛",
        "cinnabar",
        "般若系裡讀得最久的一部。三十二分是昭明太子的分章，方便一頁一頁看。",
        "正文用中文維基文庫所錄鳩摩羅什譯本，分章依南朝梁昭明太子三十二分；該頁說明文字底本為民國江味農校定本，並補入魏譯「爾時慧命須菩提」一段。開經偈是後世課誦時加在經前的，不屬於經文。維基文庫錄文依 CC BY-SA 署名使用。",
        front + sections,
    )


def build_amitabha() -> dict:
    lines = wiki_body(SRC / "佛說阿彌陀經.wiki")
    main, extra = [], []
    bucket = main
    for line in lines:
        if line.startswith("佛說阿彌陀經"):
            if main:
                bucket = extra
            continue
        if line.startswith("無量壽佛") or "往生淨土呪" in line:
            bucket = extra
        if line.startswith("如是我聞") or bucket is extra or line.startswith("爾時") or line.startswith("「") or line.startswith("佛說此經") or line.startswith("一時"):
            bucket.append(line)
        elif bucket is main:
            bucket.append(line)
    # The loop above is messy for the first lines. Rebuild simply.
    main, extra = [], []
    bucket = main
    started = False
    for line in lines:
        if not started:
            if line.startswith("如是我聞"):
                started = True
            else:
                continue
        if "往生淨土呪" in line or line.startswith("誦此呪") or line.startswith("龍樹菩薩") or line.startswith("耶舍三藏"):
            bucket = extra
        if line.startswith("佛說阿彌陀經卷"):
            continue
        bucket.append(line)
    sections = [section("chapter", None, [block("prose", p) for p in main])]
    if extra:
        sections.append(section("appendix", "附　往生淨土呪", [
            block("note", "以下咒文與持誦法不是鳩摩羅什譯《阿彌陀經》正文，是後世抄本附在經後的課誦。"),
            *[block("mantra" if i == 0 else "prose", p) for i, p in enumerate(extra)],
        ]))
    return book(
        "amitabha",
        "佛說阿彌陀經",
        "阿彌陀經",
        "姚秦三藏法師鳩摩羅什譯",
        "姚秦",
        "彌陀",
        "ochre",
        "淨土課誦的日常一部。佛為舍利弗說西方極樂，以及持名往生。",
        "正文用中文維基文庫所錄鳩摩羅什譯《佛說阿彌陀經》。卷末往生淨土呪是後世附录，頁面上另行標出。維基文庫錄文依 CC BY-SA 署名使用。",
        sections,
    )


def build_pumen() -> dict:
    lines = wiki_body(SRC / "普门品.wiki")
    prose, verses, tail = [], [], []
    mode = "seek"
    for line in lines:
        if line.startswith("妙法蓮華經觀世音"):
            mode = "prose"
            continue
        if mode == "seek":
            continue
        if "以偈問曰" in line:
            prose.append(line)
            mode = "verse"
            continue
        if mode == "verse":
            if line.startswith("爾時持地菩薩"):
                mode = "tail"
                tail.append(line)
                continue
            parts = re.split(r"(?<=[，。：；？！])", line)
            verses.extend(p for p in parts if p)
            continue
        if mode == "tail":
            tail.append(line)
        else:
            prose.append(line)
    sections = [
        section("chapter", "觀世音菩薩普門品第二十五", [block("prose", p) for p in prose]),
        section("verse", "偈", [block("verse", p) for p in verses]),
    ]
    if tail:
        sections.append(section("colophon", None, [block("prose", p) for p in tail]))
    return book(
        "pumen",
        "觀世音菩薩普門品",
        "普門品",
        "姚秦三藏法師鳩摩羅什譯",
        "姚秦",
        "普門",
        "azurite",
        "出《妙法蓮華經》第二十五品。稱念觀世音、救苦，以及後面那首偈，都在這裡。",
        "全文為中文維基文庫《妙法蓮華經》觀世音菩薩普門品第二十五，鳩摩羅什譯。維基文庫錄文依 CC BY-SA 署名使用。",
        sections,
    )


def book(bid, title, label, translator, era, seal, cloth, blurb, source, sections) -> dict:
    n_chars = 0
    for sec in sections:
        for b in sec["blocks"]:
            n_chars += len(b["text"]["t"])
    return {
        "id": bid,
        "title": bi_t(title),
        "label": bi_t(label),
        "translator": bi_t(translator),
        "era": bi_t(era),
        "seal": bi_t(seal),
        "cloth": cloth,
        "blurb": bi_t(blurb),
        "source": bi_t(source),
        "chars": n_chars,
        "sections": sections,
    }


PLATFORM_CHAPTERS = [
    "六祖壇經_行由品.wiki",
    "六祖壇經_般若品.wiki",
    "六祖壇經_疑問品.wiki",
    "六祖壇經_定慧品.wiki",
    "六祖壇經_坐禪品.wiki",
    "六祖壇經_懺悔品.wiki",
    "六祖壇經_機緣品.wiki",
    "六祖壇經_頓漸品.wiki",
    "六祖壇經_護法品.wiki",
    "六祖壇經_付囑品.wiki",
]


def normalize_platform(text: str) -> str:
    """Keep the transcription, and only fold characters that are plainly the same word."""
    text = re.sub(r"-\{([^{}]+)\}-", r"\1", text)
    text = text.replace("[偏]", "遍")
    text = text.replace("(毛匊)", "毱")
    text = text.replace("付嘱", "付囑")
    text = text.replace("去处", "去處")
    text = text.replace("痴", "癡")
    text = text.replace("于", "於")
    text = text.replace("余日", "餘日").replace("余月", "餘月").replace("余物", "餘物")
    text = text.replace("明鏡亦非台", "明鏡亦非臺")
    text = text.replace("血脉", "血脈")
    text = text.replace("吃肉", "喫肉")
    text = text.replace("恒沙", "恆沙")
    text = text.replace("藴", "蘊")
    text = text.replace("征詰", "徵詰")
    return text


def build_platform() -> dict:
    sections = []
    for name in PLATFORM_CHAPTERS:
        path = SRC / name
        if not path.exists():
            raise SystemExit(f"missing {name}")
        raw = strip_wiki_noise(normalize_platform(path.read_text(encoding="utf-8")))
        heading = None
        blocks = []
        verse = False
        for line in raw.splitlines():
            raw_line = line.strip()
            if not raw_line or raw_line.startswith("|") or raw_line.startswith("{") or raw_line.startswith("}"):
                continue
            if raw_line.startswith("Category:") or raw_line in {"Footer", "PD-old"}:
                continue
            is_colon = raw_line.startswith(":")
            text = clean(raw_line.lstrip(":"))
            if not text or "http://" in text or "https://" in text:
                continue
            if re.fullmatch(r".{1,8}品第[一二三四五六七八九十]+", text):
                heading = text
                continue
            if is_colon:
                verse = True
                blocks.append(block("verse", text))
                continue
            if "偈曰" in text or "頌曰" in text or "聽吾偈" in text or "聽吾讖" in text:
                verse = True
                blocks.append(block("prose", text))
                continue
            if verse and len(text) <= 28 and "曰" not in text[:6]:
                blocks.append(block("verse", text))
                continue
            verse = False
            blocks.append(block("prose", text))
        if not heading or not blocks:
            raise SystemExit(f"unparsed {name}: heading={heading} blocks={len(blocks)}")
        sections.append(section("chapter", heading, blocks))
    if len(sections) != 10:
        raise SystemExit(f"platform chapters {len(sections)}")
    return book(
        "platform",
        "六祖大師法寶壇經",
        "壇經",
        "惠能說，門人法海集記",
        "唐",
        "壇",
        "pine",
        "惠能在韶州說的頓教。十品，從賣柴、得法，講到臨終付囑。",
        "正文用中文維基文庫《六祖壇經》十品：行由、般若、疑問、定慧、坐禪、懺悔、機緣、頓漸、護法、付囑。這是後世所稱的宗寶本，十品通行本；唐惠能說，法海集記。契嵩的贊、德異序、附錄和跋沒有收進正文。維基文庫錄文依 CC BY-SA 署名使用。",
        sections,
    )


def main() -> None:
    books = [
        build_heart(),
        build_diamond(),
        build_amitabha(),
        build_pumen(),
        build_fortytwo(),
        build_platform(),
    ]
    library = {
        "name": bi_t("經閣"),
        "books": books,
    }
    out = DATA / "library.js"
    payload = json.dumps(library, ensure_ascii=False, separators=(",", ":"))
    out.write_text("window.LIBRARY = " + payload + ";\n", encoding="utf-8")
    # pretty sibling for inspection, not required at runtime
    (DATA / "library.json").write_text(
        json.dumps(library, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    for b in books:
        secs = len(b["sections"])
        print(f"{b['id']:10} {b['title']['t']}  chars={b['chars']}  sections={secs}")


if __name__ == "__main__":
    main()
