import json, random
ns = {}
import pathlib
REPO = pathlib.Path(__file__).resolve().parent.parent
ns["__file__"] = str(REPO / "tools" / "make.py")
exec(open(REPO / "tools" / "make.py").read(), ns)
PUZ, tile = ns["PUZ"], ns["tile"]

OPTS = {
    "jabal-nur": ["Jabal Nur", "Jabal Rahmah", "Jabal Uhud", "Jabal Tsur"],
    "rukun-islam": ["Rukun Islam", "Rukun Iman", "Rukun Haji", "Rukun Shalat"],
    "jabal-rahmah": ["Jabal Rahmah", "Jabal Nur", "Jabal Magnet", "Jabal Uhud"],
    "bir-ali": ["Bir Ali", "Sumur Zamzam", "Masjid Ali", "Bir Hasan"],
    "zamzam": ["Air Zamzam", "Air Wudhu", "Air Kautsar", "Air Mawar"],
    "hajar-aswad": ["Hajar Aswad", "Hijir Ismail", "Maqam Ibrahim", "Rukun Yamani"],
    "jumrah": ["Lempar Jumrah", "Sa’i", "Tawaf", "Tahallul"],
    "miqat": ["Miqat", "Mina", "Mabit", "Muzdalifah"],
    "mina": ["Mina", "Arafah", "Muzdalifah", "Madinah"],
    "tawaf": ["Tawaf", "Sa’i", "Wukuf", "Tahallul"],
    "gua-tsur": ["Gua Tsur", "Gua Hira", "Jabal Uhud", "Masjid Quba"],
    "wukuf": ["Wukuf di Arafah", "Mabit di Muzdalifah", "Nafar Awal", "Hari Tarwiyah"],
    "tanah-suci": ["Tanah Suci", "Tanah Air", "Tanah Abang", "Tanah Lapang"],
    "sai": ["Sa’i", "Tawaf", "Lempar Jumrah", "Ramal"],
    "tawaf-wada": ["Tawaf Wada’", "Tawaf Ifadhah", "Tawaf Qudum", "Umrah"],
    "tahallul": ["Tahallul", "Ihram", "Miqat", "Talbiyah"],
    "ihram": ["Ihram", "Kiswah", "Tahallul", "Mukena"],
    "mabit": ["Mabit di Muzdalifah", "Wukuf di Arafah", "Nafar Awal", "Hari Tarwiyah"],
    "haji-mabrur": ["Haji Mabrur", "Haji Akbar", "Haji Tamattu’", "Haji Ifrad"],
}
rng = random.Random(1444)
POS = [0,1,2,3]*5; rng.shuffle(POS)
qs = []
for pid, items, ans, notes in PUZ:
    opts = OPTS[pid][:]
    assert opts[0] == ans, pid
    others = opts[1:]; rng.shuffle(others)
    pos = POS[len(qs)]
    opts = others[:pos] + [ans] + others[pos:]
    parts = []
    pil = items[0].startswith("p:")
    for k, it in enumerate(items):
        if k and not pil:
            parts.append('<p class="plus">+</p>')
        parts.append(tile(it))
    note = notes.split(". ", 1)[1] if ". " in notes else notes
    qs.append({"id": pid, "rebus": "".join(parts), "pil": pil, "options": opts,
               "correct": opts.index(ans), "answer": ans, "note": note})
open(REPO / "src" / "questions.js", "w").write(
    "// Dibuat otomatis. Urutan soal = urutan di slide.\nexport const QUESTIONS = " + json.dumps(qs, ensure_ascii=False, indent=1) + ";\n")
print(len(qs), [q["correct"] for q in qs])
