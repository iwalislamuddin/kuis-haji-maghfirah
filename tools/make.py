import json, math, os
import pathlib
REPO = pathlib.Path(__file__).resolve().parent.parent
ROOT = str(REPO / "deck" / "project")
G = "#136A3E"; GD = "#0E5230"; Y = "#F2C414"; AU = "#C49A2C"; K = "#1E2420"; W = "#FFFDF6"
GR = "#8E9AA0"; GR2 = "#6F7B81"; ST = "#B9B2A3"; RED = "#D64545"; BLUE = "#3A8FD1"
LOGO = "/_blob/f2e883a8ebbf24e80367f147c670ddb5"
FF = "Fredoka, Arial, sans-serif"

def T(x, y, s, size, fill=G):
    return f'<text x="{x}" y="{y}" text-anchor="middle" font-family="{FF}" font-weight="600" font-size="{size}" fill="{fill}">{s}</text>'

kabah = (f'<path d="M22 30L38 18H90L78 30Z" fill="#3A403B"/><path d="M78 30L90 18V74L78 86Z" fill="#2B302C"/>'
         f'<rect x="22" y="30" width="56" height="56" fill="{K}"/><rect x="22" y="40" width="56" height="7" fill="{AU}"/>'
         f'<path d="M78 40L90 28V35L78 47Z" fill="{AU}"/><rect x="56" y="58" width="12" height="20" fill="{AU}"/>')
tawaf_combo = (f'<g transform="translate(24 26) scale(.5)">{kabah}</g>'
               f'<path d="M50 12A38 38 0 1 0 88 50" fill="none" stroke="{G}" stroke-width="7" stroke-linecap="round"/>'
               f'<path d="M79 55L88 43L97 55" fill="none" stroke="{G}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>')

def web():
    s = ""
    pts = [(50 + 40 * math.cos(a * math.pi / 4), 50 + 40 * math.sin(a * math.pi / 4)) for a in range(8)]
    for x, y in pts:
        s += f'<path d="M50 50L{x:.1f} {y:.1f}" stroke="{GR2}" stroke-width="2"/>'
    for r in (12, 24, 36):
        p = " ".join(f"{50 + r * math.cos(a * math.pi / 4):.1f},{50 + r * math.sin(a * math.pi / 4):.1f}" for a in range(8))
        s += f'<polygon points="{p}" fill="none" stroke="{GR2}" stroke-width="2"/>'
    return s + f'<circle cx="62" cy="38" r="5" fill="{K}"/>'

def tents():
    s = ""
    for x, top, w in ((6, 52, 30), (32, 34, 36), (64, 52, 30)):
        s += (f'<path d="M{x} 84L{x + w / 2} {top}L{x + w} 84Z" fill="#F2E6C4" stroke="{G}" stroke-width="3.5" stroke-linejoin="round"/>'
              f'<path d="M{x + w / 2} 84L{x + w / 2 - 5} 70H{x + w / 2 + 5}Z" fill="{G}"/>')
    return s + f'<path d="M4 86H96" stroke="{AU}" stroke-width="4" stroke-linecap="round"/>'

def hair():
    return "".join(f'<path d="M{x} 12Q{x - 12} 32 {x} 52Q{x + 12} 72 {x} 90" stroke="{K}" stroke-width="5" fill="none" stroke-linecap="round"/>' for x in (30, 50, 70))

def pillar(L):
    return (f'<rect x="20" y="8" width="60" height="10" rx="3" fill="{AU}"/><rect x="28" y="18" width="44" height="66" fill="{Y}"/>'
            f'<path d="M38 22V80M50 22V80M62 22V80" stroke="#E2B30F" stroke-width="2"/>'
            f'<rect x="16" y="84" width="68" height="10" rx="3" fill="{AU}"/>' + T(50, 66, L, 40))

def colonnade(letters):
    # lima tiang tinggi berdempetan yang menumpu satu balok panjang (viewBox 300x200)
    n = len(letters); cw = 44; gap = 11; total = n * cw + (n - 1) * gap; x0 = (300 - total) / 2
    s = (f'<rect x="{x0 - 14}" y="6" width="{total + 28}" height="10" rx="3" fill="{GD}"/>'
         f'<rect x="{x0 - 8}" y="16" width="{total + 16}" height="20" rx="2" fill="{AU}"/>')
    for i, L in enumerate(letters):
        x = x0 + i * (cw + gap); cx = x + cw / 2
        s += (f'<rect x="{x}" y="36" width="{cw}" height="140" fill="{Y}"/>'
              f'<path d="M{x + 11} 42V170M{cx} 42V170M{x + cw - 11} 42V170" stroke="#E2B30F" stroke-width="2"/>'
              f'<rect x="{x - 4}" y="36" width="{cw + 8}" height="7" rx="2" fill="{AU}"/>'
              f'<rect x="{x - 4}" y="169" width="{cw + 8}" height="7" rx="2" fill="{AU}"/>'
              + T(cx, 120, L, 40))
    s += f'<rect x="{x0 - 14}" y="176" width="{total + 28}" height="16" rx="3" fill="{AU}"/>'
    return s

babyfoot = (
    # tanah
    '<path d="M4 80Q50 74 96 80V94H4Z" fill="#8B5E34"/><path d="M4 80Q50 74 96 80" stroke="#6E4A28" stroke-width="3" fill="none"/>'
    '<path d="M44 80L48 86L44 91M56 79L53 85L57 90" stroke="#5A3B1E" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
    # kaki bayi (tampak samping), sedikit terangkat dari tanah
    '<path d="M28 14Q40 10 52 14V30Q54 40 64 42Q80 44 87 52Q92 64 80 67H34Q16 68 16 54Q16 42 28 34Z" fill="#F6CDA8" stroke="#C98F62" stroke-width="3" stroke-linejoin="round"/>'
    '<path d="M28 14Q40 18 52 14" stroke="#C98F62" stroke-width="3" fill="none"/>'
    '<circle cx="84" cy="57" r="7" fill="#F8D7B9" stroke="#C98F62" stroke-width="2.5"/>'
    '<circle cx="76" cy="49.5" r="5" fill="#F8D7B9" stroke="#C98F62" stroke-width="2.2"/>'
    '<circle cx="68.5" cy="46.5" r="4.2" fill="#F8D7B9" stroke="#C98F62" stroke-width="2"/>'
    '<circle cx="61.5" cy="45" r="3.4" fill="#F8D7B9" stroke="#C98F62" stroke-width="2"/>'
    '<path d="M30 28Q40 32 50 28M29 36Q36 39 42 36" stroke="#E0A57A" stroke-width="2.5" fill="none" stroke-linecap="round"/>'
    '<ellipse cx="34" cy="56" rx="7" ry="4" fill="#F2B48E" opacity=".7"/>'
    # garis gerak mengetuk
    f'<path d="M34 72Q40 75 46 72M58 72Q64 75 70 72" stroke="{AU}" stroke-width="3.5" fill="none" stroke-linecap="round"/>'
    f'<path d="M92 40L97 34M92 52H98M10 40L4 34M10 52H4" stroke="{AU}" stroke-width="3.5" stroke-linecap="round"/>'
)

ICON = {
    "babyfoot": (babyfoot, "Kaki bayi mengetuk-ngetuk tanah"),
    "arrows": (f'<path d="M18 50H82" stroke="{G}" stroke-width="8" stroke-linecap="round"/><path d="M32 34L16 50L32 66M68 34L84 50L68 66" fill="none" stroke="{G}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>', "Panah kiri-kanan"),
    "tanah": ('<path d="M8 72Q30 40 52 46Q74 38 92 72Z" fill="#8B5E34"/><rect x="8" y="72" width="84" height="14" rx="3" fill="#6E4A28"/><circle cx="30" cy="80" r="2" fill="#A8794A"/><circle cx="62" cy="78" r="2.5" fill="#A8794A"/><path d="M50 46V30" stroke="#2F8A4E" stroke-width="3"/><path d="M50 36Q40 26 34 30Q42 40 50 36ZM50 32Q60 22 66 26Q58 36 50 32Z" fill="#2F8A4E"/>', "Tanah"),
    "keran": (f'<rect x="14" y="34" width="52" height="14" rx="5" fill="{GR}"/><rect x="54" y="34" width="14" height="28" rx="4" fill="{GR}"/><rect x="36" y="22" width="8" height="14" fill="{GR2}"/><rect x="26" y="16" width="28" height="8" rx="4" fill="{GR2}"/><path d="M61 70Q54 80 61 86Q68 80 61 70Z" fill="{BLUE}"/>', "Keran air"),
    "kabah": (kabah, "Ka’bah"),
    "tawaf": (tawaf_combo, "Ka’bah dengan panah berputar berlawanan jarum jam"),
    "stone": ('<path d="M14 66Q16 40 42 34Q70 26 84 50Q92 72 70 78Q38 86 14 66Z" fill="#8E918A"/><path d="M30 48Q40 40 52 42" stroke="#B5B8B0" stroke-width="4" fill="none" stroke-linecap="round"/>', "Batu"),
    "brush": (f'<rect x="39" y="3" width="22" height="30" rx="7" fill="{AU}"/><circle cx="50" cy="12" r="3.5" fill="{W}"/><rect x="14" y="31" width="72" height="15" rx="2" fill="{GR}"/><path d="M14 38.5H86" stroke="{GR2}" stroke-width="2"/><path d="M16 46H84V70L78 76L72 70L66 77L60 70L54 77L48 70L42 77L36 70L30 77L24 70L16 76Z" fill="{K}"/><path d="M26 50V64M38 50V66M50 50V64M62 50V66M74 50V64" stroke="#3A403B" stroke-width="2"/><path d="M8 90Q30 82 52 89Q72 95 92 87" stroke="{K}" stroke-width="9" fill="none" stroke-linecap="round"/>', "Kuas cat tembok yang lebar dengan cat hitam"),
    "mountain": (f'<path d="M6 84L38 28L52 50L64 36L94 84Z" fill="{G}"/><path d="M38 28L44 84H6Z" fill="{GD}"/>', "Gunung"),
    "heart": (f'<path d="M50 84C20 64 10 46 20 32C30 20 46 24 50 36C54 24 70 20 80 32C90 46 80 64 50 84Z" fill="{RED}"/>', "Hati / kasih sayang"),
    "bulb": (f'<path d="M50 4V12M20 16L26 22M80 16L74 22M8 44H16M84 44H92" stroke="{AU}" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="44" r="24" fill="{Y}"/><rect x="40" y="64" width="20" height="16" rx="3" fill="{GR}"/><rect x="43" y="82" width="14" height="6" rx="3" fill="{GR2}"/>', "Lampu menyala / cahaya"),
    "drop": (f'<path d="M50 10Q20 50 26 66Q32 90 50 90Q68 90 74 66Q80 50 50 10Z" fill="{BLUE}"/><path d="M38 62Q38 74 48 78" stroke="#BFE0F7" stroke-width="5" fill="none" stroke-linecap="round"/>', "Tetes air"),
    "pillars3": (f'<rect x="6" y="34" width="26" height="52" rx="4" fill="{ST}"/><rect x="37" y="20" width="26" height="66" rx="4" fill="{ST}"/><rect x="68" y="34" width="26" height="52" rx="4" fill="{ST}"/><path d="M12 40V82M43 26V82M74 40V82" stroke="#D2CCBE" stroke-width="4" stroke-linecap="round"/><rect x="2" y="86" width="96" height="7" rx="3" fill="#8E866F"/>', "Tiga tiang gemuk"),
    "pebbles": ('<ellipse cx="34" cy="62" rx="14" ry="10" fill="#8E918A"/><ellipse cx="62" cy="58" rx="12" ry="9" fill="#A3A69E"/><ellipse cx="50" cy="76" rx="13" ry="9" fill="#7C7F78"/><ellipse cx="74" cy="78" rx="9" ry="7" fill="#8E918A"/><ellipse cx="26" cy="80" rx="8" ry="6" fill="#A3A69E"/>', "Kerikil"),
    "cal9": (f'<rect x="12" y="18" width="76" height="70" rx="8" fill="{W}" stroke="{G}" stroke-width="4"/><path d="M12 26Q12 18 20 18H80Q88 18 88 26V38H12Z" fill="{G}"/><rect x="28" y="10" width="6" height="16" rx="3" fill="{AU}"/><rect x="66" y="10" width="6" height="16" rx="3" fill="{AU}"/>' + T(50, 80, "9", 44), "Kalender tanggal 9"),
    "dua": (f'<path d="M50 4V12M34 8L38 15M66 8L62 15" stroke="{AU}" stroke-width="4" stroke-linecap="round"/>' + f'''<g transform="rotate(-9 30 70)"><rect x="13" y="26" width="8" height="34" rx="4" fill="#F6CDA8" stroke="#C98F62" stroke-width="2"/><rect x="21" y="18" width="8" height="42" rx="4" fill="#F6CDA8" stroke="#C98F62" stroke-width="2"/><rect x="29" y="16" width="8" height="44" rx="4" fill="#F6CDA8" stroke="#C98F62" stroke-width="2"/><rect x="37" y="22" width="8" height="38" rx="4" fill="#F6CDA8" stroke="#C98F62" stroke-width="2"/><path d="M44 58Q52 46 56 50Q58 54 48 72Z" fill="#F6CDA8" stroke="#C98F62" stroke-width="2" stroke-linejoin="round"/><rect x="13" y="50" width="34" height="34" rx="9" fill="#F6CDA8" stroke="#C98F62" stroke-width="2"/><path d="M20 64Q30 70 40 62" stroke="#C98F62" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="11" y="80" width="38" height="16" rx="4" fill="#FFFFFF" stroke="{ST}" stroke-width="2.5"/></g><g transform="translate(100 0) scale(-1 1)"><g transform="rotate(-9 30 70)"><rect x="13" y="26" width="8" height="34" rx="4" fill="#F6CDA8" stroke="#C98F62" stroke-width="2"/><rect x="21" y="18" width="8" height="42" rx="4" fill="#F6CDA8" stroke="#C98F62" stroke-width="2"/><rect x="29" y="16" width="8" height="44" rx="4" fill="#F6CDA8" stroke="#C98F62" stroke-width="2"/><rect x="37" y="22" width="8" height="38" rx="4" fill="#F6CDA8" stroke="#C98F62" stroke-width="2"/><path d="M44 58Q52 46 56 50Q58 54 48 72Z" fill="#F6CDA8" stroke="#C98F62" stroke-width="2" stroke-linejoin="round"/><rect x="13" y="50" width="34" height="34" rx="9" fill="#F6CDA8" stroke="#C98F62" stroke-width="2"/><path d="M20 64Q30 70 40 62" stroke="#C98F62" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="11" y="80" width="38" height="16" rx="4" fill="#FFFFFF" stroke="{ST}" stroke-width="2.5"/></g></g>''', "Dua tangan menengadah berdoa"),
    "moon": (f'<path d="M58 12A38 38 0 1 0 88 66A30 30 0 1 1 58 12Z" fill="{Y}"/><circle cx="78" cy="22" r="3" fill="{Y}"/><circle cx="88" cy="40" r="2" fill="{Y}"/><circle cx="66" cy="34" r="2" fill="{Y}"/>', "Bulan sabit dan bintang"),
    "bed": (f'<rect x="8" y="40" width="10" height="44" rx="3" fill="{G}"/><rect x="14" y="58" width="80" height="16" rx="4" fill="{G}"/><rect x="86" y="58" width="8" height="26" rx="3" fill="{G}"/><rect x="20" y="47" width="22" height="11" rx="5" fill="{Y}"/><rect x="42" y="50" width="48" height="8" rx="3" fill="#E9E1C8"/>', "Tempat tidur"),
    "cloths": (f'<path d="M24 12H80Q90 12 90 22V80H36V40Q34 14 24 12Z" fill="#FFFFFF" stroke="#9C9482" stroke-width="3" stroke-linejoin="round"/><path d="M24 12Q14 12 14 24V64H38V40Q36 16 24 12Z" fill="#F1ECDF" stroke="#9C9482" stroke-width="3" stroke-linejoin="round"/><path d="M52 22V62M64 22V62M76 22V62" stroke="#CFC8B6" stroke-width="3" stroke-linecap="round" stroke-dasharray="6 6"/><path d="M44 70H84" stroke="#CFC8B6" stroke-width="3" stroke-linecap="round"/><path d="M17 65V72M22 65V72M27 65V72M32 65V72M40 81V89M46 81V89M52 81V89M58 81V89M64 81V89M70 81V89M76 81V89M82 81V89M87 81V89" stroke="#9C9482" stroke-width="2.5" stroke-linecap="round"/>', "Kain handuk putih berumbai yang terlipat"),
    "noneedle": (f'<path d="M30 95L56 24Q60 12 67 16Q72 22 66 30Z" fill="{K}"/><ellipse cx="62.5" cy="22" rx="2.2" ry="5" fill="{W}" transform="rotate(22 62.5 22)"/><path d="M62 22Q52 3 68 4Q85 8 77 32Q67 58 79 84" stroke="{K}" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M73 40Q87 44 92 64" stroke="{K}" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M12 16L88 88M88 16L12 88" stroke="{RED}" stroke-width="7" stroke-linecap="round" opacity=".9"/>', "Jarum dan benang jahit dicoret"),
    "scissors": (f'<path d="M36 63L70 12M64 63L30 12" stroke="{GR}" stroke-width="7" stroke-linecap="round"/><circle cx="28" cy="72" r="12" fill="none" stroke="{G}" stroke-width="7"/><circle cx="72" cy="72" r="12" fill="none" stroke="{G}" stroke-width="7"/><circle cx="50" cy="42" r="4" fill="{K}"/>', "Gunting"),
    "hair": (hair(), "Tiga helai rambut"),
    "pin": (f'<path d="M50 90Q20 56 20 38A30 30 0 0 1 80 38Q80 56 50 90Z" fill="{RED}"/><circle cx="50" cy="38" r="11" fill="{W}"/>', "Penanda lokasi"),
    "clock": (f'<circle cx="50" cy="50" r="38" fill="{W}" stroke="{G}" stroke-width="6"/><path d="M50 50V26M50 50L66 60" stroke="{G}" stroke-width="6" stroke-linecap="round"/><circle cx="50" cy="50" r="4" fill="{AU}"/>', "Jam"),
    "cave": ('<path d="M6 88Q14 30 50 18Q86 30 94 88Z" fill="#8B6B4A"/><path d="M30 88Q32 54 50 50Q68 54 70 88Z" fill="#2A1E14"/>', "Gua"),
    "web": (web(), "Sarang laba-laba"),
    "dove": (f'<ellipse cx="46" cy="58" rx="28" ry="16" fill="#FFFFFF" stroke="{ST}" stroke-width="3"/><path d="M20 56L6 46L10 64Z" fill="#E9E5DA" stroke="{ST}" stroke-width="3"/><path d="M30 54Q40 26 62 50" fill="#E9E5DA" stroke="{ST}" stroke-width="3"/><circle cx="72" cy="42" r="11" fill="#FFFFFF" stroke="{ST}" stroke-width="3"/><path d="M82 40L93 44L82 48Z" fill="#E8A23A"/><circle cx="74" cy="40" r="2" fill="{K}"/>', "Burung merpati"),
    "tents": (tents(), "Deretan tenda"),
    "well": (f'<path d="M20 24H80L50 8Z" fill="{G}"/><rect x="24" y="24" width="5" height="34" fill="#8B6B4A"/><rect x="71" y="24" width="5" height="34" fill="#8B6B4A"/><path d="M50 24V44" stroke="{GR2}" stroke-width="2"/><path d="M43 44H57L55 54H45Z" fill="{GR}"/><rect x="16" y="58" width="68" height="30" rx="4" fill="{ST}"/><path d="M16 68H84M16 78H84M38 58V68M60 68V78M38 78V88" stroke="#8E866F" stroke-width="2"/>', "Sumur"),
    "home": (f'<rect x="45" y="18" width="10" height="72" rx="3" fill="#8B6B4A"/><path d="M8 24H74L94 41L74 58H8Z" fill="{G}" stroke="{GD}" stroke-width="3" stroke-linejoin="round"/>' + T(42, 49, "HOME", 20, W) + f'<path d="M26 90H74" stroke="{AU}" stroke-width="5" stroke-linecap="round"/>', "Papan petunjuk jalan bertuliskan HOME"),
    "badge": (f'<circle cx="50" cy="50" r="38" fill="{Y}" stroke="{AU}" stroke-width="5"/><path d="M32 52L45 64L70 38" fill="none" stroke="{G}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>', "Tanda centang diterima"),
    "tree": ('<rect x="46" y="50" width="8" height="38" fill="#8B6B4A"/><circle cx="50" cy="36" r="24" fill="#2F8A4E"/><circle cx="34" cy="48" r="16" fill="#136A3E"/><circle cx="66" cy="48" r="16" fill="#136A3E"/><path d="M14 88H86" stroke="#2F8A4E" stroke-width="6" stroke-linecap="round"/>', "Taman / pohon rindang"),
}

# (id, items, answer, notes); item = icon key, or "t:TEXT", or "n:icon" (night tile)
PUZ = [
    ("sai", ["arrows", "t:7"], "Sa’i", "Jawaban: SA’I. Berjalan bolak-balik antara bukit Shafa dan Marwah sebanyak 7 kali, dimulai dari Shafa dan berakhir di Marwah."),
    ("tanah-suci", ["tanah", "keran"], "Tanah Suci", "Jawaban: TANAH SUCI. Tanah + keran air (untuk mencuci) → Tanah Suci, sebutan untuk Makkah dan Madinah."),
    ("rukun-islam", ["cols:SSPZH"], "Rukun Islam", "Jawaban: RUKUN ISLAM. Lima pilar: Syahadat, Shalat, Puasa, Zakat, Haji. Haji adalah rukun yang kelima."),
    ("miqat", ["pin", "clock"], "Miqat", "Jawaban: MIQAT. Batas tempat (penanda lokasi) dan batas waktu (jam) untuk memulai ihram."),
    ("ihram", ["cloths", "noneedle"], "Ihram", "Jawaban: IHRAM. Kain putih (seperti handuk) tanpa jahitan yang dikenakan jamaah laki-laki."),
    ("tawaf", ["tawaf", "t:7"], "Tawaf", "Jawaban: TAWAF. Mengelilingi Ka’bah 7 putaran, berlawanan arah jarum jam, Ka’bah di sebelah kiri."),
    ("hajar-aswad", ["stone", "brush"], "Hajar Aswad", "Jawaban: HAJAR ASWAD. Hajar = batu, aswad = hitam. Batu hitam di sudut Ka’bah, titik awal dan akhir setiap putaran tawaf."),
    ("zamzam", ["drop", "babyfoot"], "Air Zamzam", "Jawaban: AIR ZAMZAM. Tetes air + kaki bayi yang mengetuk-ngetuk tanah: mata air Zamzam memancar di dekat kaki Nabi Ismail kecil saat ibunya, Siti Hajar, berlari mencari air."),
    ("wukuf", ["cal9", "dua"], "Wukuf di Arafah", "Jawaban: WUKUF DI ARAFAH. Tanggal 9 Dzulhijjah + tangan berdoa (wukuf = berdiam diri di Arafah sambil memperbanyak doa). Puncak ibadah haji: “Haji itu Arafah.”"),
    ("jabal-rahmah", ["mountain", "heart"], "Jabal Rahmah", "Jawaban: JABAL RAHMAH. Jabal = gunung/bukit, rahmah = kasih sayang. Bukit di Padang Arafah."),
    ("mabit", ["n:moon", "bed", "pebbles"], "Mabit di Muzdalifah", "Jawaban: MABIT DI MUZDALIFAH. Bermalam (bulan + tempat tidur) di Muzdalifah pada malam 10 Dzulhijjah, tempat banyak jamaah mengumpulkan kerikil untuk melontar."),
    ("jumrah", ["pillars3", "pebbles", "t:7"], "Lempar Jumrah", "Jawaban: LEMPAR JUMRAH. Tiga jumrah (Ula, Wustha, Aqabah), masing-masing dilempar 7 kerikil pada hari-hari tasyrik."),
    ("tahallul", ["scissors", "hair"], "Tahallul", "Jawaban: TAHALLUL. Mencukur atau memotong rambut sebagai tanda selesainya ihram (dalam mazhab Syafi’i minimal 3 helai)."),
    ("mina", ["tents", "t:KOTA"], "Mina", "Jawaban: MINA, si “Kota Tenda”. Tempat jamaah bermalam pada hari-hari tasyrik sambil melontar jumrah."),
    ("jabal-nur", ["mountain", "bulb"], "Jabal Nur", "Jawaban: JABAL NUR. Jabal = gunung, nur = cahaya. Di puncaknya ada Gua Hira, tempat turunnya wahyu pertama."),
    ("gua-tsur", ["cave", "web"], "Gua Tsur", "Jawaban: GUA TSUR. Gua tempat Rasulullah ﷺ dan Abu Bakar bersembunyi saat hijrah; dalam kisah yang masyhur, mulut gua tertutup sarang laba-laba."),
    ("tawaf-wada", ["tawaf", "home"], "Tawaf Wada’", "Jawaban: TAWAF WADA’. Tawaf perpisahan sebelum meninggalkan Makkah, lalu pulang ke tanah air."),
    ("haji-mabrur", ["kabah", "badge", "tree"], "Haji Mabrur", "Jawaban: HAJI MABRUR. Haji (Ka’bah) yang diterima (centang), dan balasannya tidak lain adalah surga (taman). Semoga kita semua termasuk di dalamnya. Aamiin."),
]
# Urutan tampil, ditentukan user: Tawaf paling awal (paling gampang), Rukun Islam paling akhir,
# Jabal Rahmah dijauhkan dari Gua Tsur dan Jabal Nur. Soal yang tidak ada di daftar ini = dicoret
# (Haji Mabrur, Tanah Suci, Miqat).
URUTAN = ["tawaf", "mina", "jabal-nur", "zamzam", "gua-tsur", "tahallul", "jumrah", "wukuf", "sai",
          "jabal-rahmah", "tawaf-wada", "hajar-aswad", "ihram", "mabit", "rukun-islam"]
_by = {p[0]: p for p in PUZ}
PUZ = [_by[i] for i in URUTAN]
N = len(PUZ)

def tile(item):
    if item.startswith("t:"):
        s = item[2:]
        size = 210 if len(s) <= 2 else (150 if len(s) <= 4 else 104)
        return f'<div class="tile"><p class="tt" style="font-size:{size}px">{s}</p></div>'
    if item.startswith("cols:"):
        L = item[5:]
        return f'<div class="tile wide"><svg viewBox="0 0 300 200" aria-label="Lima tiang berhuruf {" ".join(L)} menumpu satu balok">{colonnade(L)}</svg></div>'
    night = item.startswith("n:")
    key = item[2:] if night else item
    body, label = ICON[key]
    return f'<div class="tile{" night" if night else ""}"><svg viewBox="0 0 100 100" aria-label="{label}">{body}</svg></div>'

def puzzle(i, pid, items, ans, notes):
    parts = [tile(it) for it in items]
    pil = False
    return (f'<section id="{pid}" class="q" data-transition="fade">\n'
            f'<div class="bar"></div>\n'
            f'<img class="logo" src="{LOGO}" alt="Logo Maghfirah Travel">\n'
            
            f'<div class="rebus{" tight" if pil else ""}">\n' + "\n".join(parts) + '\n</div>\n'
            f'<p class="answer fragment">{ans}</p>\n<aside>{notes}</aside>\n</section>\n')

def ring():
    return (f'<svg class="ring" viewBox="0 0 100 100" aria-label="Motif lingkaran dan bulan sabit">'
            f'<circle cx="50" cy="50" r="48" fill="{Y}"/><circle cx="50" cy="50" r="44" fill="{GD}"/>'
            f'<circle cx="54" cy="50" r="30" fill="{Y}"/><circle cx="62" cy="50" r="24" fill="{GD}"/>'
            f'<circle cx="68" cy="50" r="14" fill="{Y}"/></svg>')

cover = (f'<section id="cover" class="cover">\n{ring()}\n'
         f'<div class="logocard"><img src="{LOGO}" alt="Logo Maghfirah Travel"></div>\n'
         f'<p class="kicker">REUNI ALUMNI HAJI 2023 · SESI 1</p>\n<h1>“Pengetahuan Umum”</h1>\n'
         f'<p class="sub">Tebak istilah haji: lihat gambarnya, tebak istilahnya!</p>\n'
         f'<aside>Pembukaan kuis. Sapa para alumni haji 2023 dan jelaskan cara main: tebak istilah haji dari simbol di layar, jawaban muncul setelah diklik.</aside>\n</section>\n')

rules = (f'<section id="cara-main" class="q">\n<div class="bar"></div>\n<img class="logo" src="{LOGO}" alt="Logo Maghfirah Travel">\n'
         f'<p class="eyebrow">CARA BERMAIN</p>\n<h2>Tiga langkah sederhana</h2>\n<div class="steps">\n'
         f'<div class="step"><p class="sn">1</p><h3>Perhatikan</h3><p>Simbol, angka, atau huruf di layar menyimpan satu istilah haji.</p></div>\n'
         f'<div class="step"><p class="sn">2</p><h3>Tebak</h3><p>Angkat tangan paling cepat dan sebutkan jawabanmu.</p></div>\n'
         f'<div class="step"><p class="sn">3</p><h3>Buka jawaban</h3><p>Jawaban muncul setelah diklik. Yang benar dapat poin!</p></div>\n'
         f'</div>\n<aside>Ada {N} soal. Klik sekali di setiap soal untuk memunculkan jawabannya. Penjelasan singkat tiap jawaban ada di catatan pembicara.</aside>\n</section>\n')

closing = (f'<section id="penutup" class="cover">\n{ring()}\n'
           f'<div class="logocard"><img src="{LOGO}" alt="Logo Maghfirah Travel"></div>\n'
           f'<p class="kicker">TERIMA KASIH</p>\n<h1>Jazakumullahu khairan</h1>\n'
           f'<p class="sub">Semoga menjadi haji mabrur, sampai jumpa di reuni berikutnya.</p>\n'
           f'<aside>Penutup. Umumkan pemenang kuis dan bagikan hadiah.</aside>\n</section>\n')

css = f""":root{{--g:{G};--gd:{GD};--y:{Y};--au:{AU};--ink:#14301F;--cream:#FBF7EA;--w:{W}}}
section{{padding:128px;background:var(--cream);font-family:'Nunito',Arial,sans-serif;color:var(--ink);display:flex;flex-direction:column}}
.q .bar{{position:absolute;left:0;top:0;width:28px;height:1080px;background:var(--g)}}
.q .logo{{position:absolute;top:88px;right:128px;width:330px;height:109px;object-fit:contain}}
.q .eyebrow{{font-family:'Fredoka',Arial,sans-serif;font-size:32px;font-weight:600;letter-spacing:6px;color:#8A6A12;margin:0}}
.q h2{{font-family:'Fredoka',Arial,sans-serif;font-size:64px;font-weight:600;color:var(--g);margin:8px 0 0;line-height:1.1}}
.q{{padding:200px 128px 112px}}
.rebus{{flex:1;display:flex;align-items:center;justify-content:center;gap:96px}}
.tile{{width:440px;height:440px;display:flex;align-items:center;justify-content:center}}
.tile svg{{width:100%;height:100%;overflow:visible}}
.tile.wide{{width:960px;height:640px}}
.tile .tt{{font-family:'Fredoka',Arial,sans-serif;font-weight:600;color:var(--g);margin:0;line-height:1}}
.rebus > *{{animation:rise .5s cubic-bezier(.2,.8,.2,1) both}}
.rebus > *:nth-child(2){{animation-delay:.12s}}
.rebus > *:nth-child(3){{animation-delay:.24s}}
.rebus > *:nth-child(4){{animation-delay:.36s}}
.rebus > *:nth-child(5){{animation-delay:.48s}}
@keyframes rise{{from{{opacity:0;transform:translateY(40px)}}}}
.answer{{align-self:center;margin:0;background:var(--g);color:var(--y);font-family:'Fredoka',Arial,sans-serif;font-size:72px;font-weight:600;padding:18px 72px;border-radius:999px;line-height:1.1}}
.answer.fragment{{opacity:0}}
.answer.fragment.visible{{opacity:1;animation:pop .5s cubic-bezier(.2,1.4,.4,1) both}}
@keyframes pop{{from{{opacity:0;transform:scale(.6)}}}}
.steps{{flex:1;display:flex;gap:40px;align-items:center}}
.step{{flex:1;background:var(--w);border:5px solid var(--g);border-radius:36px;padding:48px 44px}}
.step .sn{{font-family:'Fredoka',Arial,sans-serif;font-size:96px;font-weight:600;color:var(--au);margin:0;line-height:1}}
.step h3{{font-family:'Fredoka',Arial,sans-serif;font-size:48px;font-weight:600;color:var(--g);margin:16px 0 12px}}
.step p{{font-size:32px;line-height:1.35;color:#3E4F44;margin:0}}
.cover{{background:var(--g);justify-content:center}}
.cover .ring{{position:absolute;right:-120px;top:120px;width:840px;height:840px}}
.cover .logocard{{background:var(--cream);border-radius:32px;padding:28px 40px;width:520px;margin-bottom:56px}}
.cover .logocard img{{width:520px;height:172px;object-fit:contain}}
.cover .kicker{{font-family:'Fredoka',Arial,sans-serif;font-size:36px;font-weight:600;letter-spacing:8px;color:var(--y);margin:0}}
.cover h1{{font-family:'Fredoka',Arial,sans-serif;font-size:120px;font-weight:600;color:var(--cream);margin:12px 0 20px;line-height:1.05;width:1000px}}
.cover .sub{{font-size:40px;color:#CFE3D4;margin:0;width:900px;line-height:1.3}}
"""

order = ["cover"] + [p[0] for p in PUZ] + ["penutup"]
deck = {
    "v": 5, "createdOnFiles": {"v": 1, "at": "2026-12-05T07:13:57Z"}, "lists": "css",
    "format": {"v": 1, "shared": ["project/deck.css"]},
    "title": "Kuis Sesi 1 “Pengetahuan Umum” - Reuni Alumni Haji Maghfirah Travel 2023",
    "order": order, "cover": "cover",
    "sections": {"s1": {"description": "Pembukaan dan cara bermain", "start": "cover"},
                 "s2": {"description": f"{N} soal tebak istilah haji", "start": PUZ[0][0]},
                 "s3": {"description": "Penutup", "start": "penutup"}},
    "faces": {"fredoka": {"family": "Fredoka", "href": "https://fonts.googleapis.com/css2?family=Fredoka:wght@400..700&display=swap"},
              "nunito": {"family": "Nunito", "href": "https://fonts.googleapis.com/css2?family=Nunito:wght@400;700;800&display=swap"}},
    "designSystems": [],
}
os.makedirs(ROOT + "/slides", exist_ok=True)
open(ROOT + "/deck.json", "w", encoding="utf-8", newline="\n").write(json.dumps(deck, ensure_ascii=False, indent=1))
open(ROOT + "/deck.css", "w", encoding="utf-8", newline="\n").write(css)
open(ROOT + "/slides/cover.html", "w", encoding="utf-8", newline="\n").write(cover)
open(ROOT + "/slides/penutup.html", "w", encoding="utf-8", newline="\n").write(closing)
for i, (pid, items, ans, notes) in enumerate(PUZ, 1):
    open(f"{ROOT}/slides/{pid}.html", "w", encoding="utf-8", newline="\n").write(puzzle(i, pid, items, ans, notes))
print(order)
for f in os.listdir(ROOT + "/slides"):
    print(f, os.path.getsize(ROOT + "/slides/" + f))
