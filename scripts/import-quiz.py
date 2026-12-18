#!/usr/bin/env python3
"""
Turn the rules-question spreadsheet into SQL that loads public.quiz_questions.

The questions are official exam material: keep the spreadsheet and the SQL OUT of this
repository (it is public). Write the SQL to a temporary folder and run it there:

    python3 -I scripts/import-quiz.py ~/Documents/tests2.xlsx /tmp/quiz.sql
    npx supabase db query --remote --yes --file /tmp/quiz.sql      # live
    docker exec -i supabase_db_competitii psql -U postgres -q -1 < /tmp/quiz.sql   # local

Expected columns (first sheet, first row is the header):
    Nr. Crt. | Speta in limba romana | Speta in limba engleza | DA | NU | ARGUMENTATIA
Rows without a clear DA / NU are skipped and listed. Running it again updates the
questions in place (by code), so answers already given in exams stay linked.
"""
import re
import sys
import xml.etree.ElementTree as ET
import zipfile

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}


def read_rows(path):
    z = zipfile.ZipFile(path)
    shared = []
    if "xl/sharedStrings.xml" in z.namelist():
        for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", NS):
            shared.append("".join(t.text or "" for t in si.iter(f"{{{NS['m']}}}t")))
    sheet = ET.fromstring(z.read("xl/worksheets/sheet1.xml"))
    rows = []
    for row in sheet.find("m:sheetData", NS).findall("m:row", NS):
        cells = {}
        for c in row.findall("m:c", NS):
            col = re.match(r"[A-Z]+", c.get("r")).group(0)
            idx = 0
            for ch in col:
                idx = idx * 26 + ord(ch) - 64
            v = c.find("m:v", NS)
            if c.get("t") == "s" and v is not None:
                val = shared[int(v.text)]
            elif c.get("t") == "inlineStr":
                val = "".join(t.text or "" for t in c.iter(f"{{{NS['m']}}}t"))
            else:
                val = v.text if v is not None else ""
            cells[idx - 1] = val
        if cells:
            rows.append([cells.get(i, "") for i in range(max(cells) + 1)])
    return rows


SUFFIX = re.compile(r"\s*\(R\d+\)\s*$")


def clean(s):
    return SUFFIX.sub("", (s or "").strip()).strip()


def sql(s):
    return "null" if s is None or s == "" else "'" + s.replace("'", "''") + "'"


def main(src, dst):
    rows = read_rows(src)[1:]
    out, skipped = [], []
    for r in rows:
        r = (r + [""] * 6)[:6]
        code, ro, en, da, nu, expl = (x.strip() for x in r)
        if not code:
            continue
        if da.upper() == "DA" and not nu:
            answer = "true"
        elif nu.upper() == "NU" and not da:
            answer = "false"
        else:
            skipped.append(code)
            continue
        arts = sorted({int(a) for a in re.findall(r"Art(?:icolul|\.)?\s*(\d+)", expl) if 1 <= int(a) <= 60})
        out.append(
            f"({sql(code)}, {sql(clean(ro))}, {sql(clean(en))}, {answer}, {sql(clean(expl))}, "
            f"'{{{','.join(map(str, arts))}}}'::smallint[])"
        )
    with open(dst, "w", encoding="utf-8") as f:
        f.write("insert into public.quiz_questions (code, text_ro, text_en, answer, explanation, articles) values\n")
        f.write(",\n".join(out))
        f.write(
            "\non conflict (code) do update set text_ro = excluded.text_ro, text_en = excluded.text_en,"
            " answer = excluded.answer, explanation = excluded.explanation, articles = excluded.articles,"
            " active = true, updated_at = now();\n"
        )
    print(f"{len(out)} questions written to {dst}")
    if skipped:
        print(f"skipped (no clear DA/NU): {', '.join(skipped)}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
