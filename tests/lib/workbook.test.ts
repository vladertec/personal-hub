import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { openBook, serialToIso, sheetRows } from "@/lib/server/workbook";

const book = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([["About this file"]]), "Notes");
XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([["month", "value"], [46_357, 1.5], [46_388, 2.25]]), "Data");
const file = XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;

describe("an Excel file of a publisher", () => {
  it("is read sheet by sheet, by name or by place", () => {
    const rows = [{ month: 46_357, value: 1.5 }, { month: 46_388, value: 2.25 }];
    expect(sheetRows(file, "Data")).toEqual(rows);
    expect(sheetRows(file, 1)).toEqual(rows);
    expect(sheetRows(file, 0, { header: 1 })).toEqual([["About this file"]]);
  });

  it("is refused when the sheet is gone", () => {
    expect(() => sheetRows(file, "Table 1")).toThrow("The sheet Table 1 is missing");
  });

  // GHSA-4r6h-8v6p-xvw6: a comment on the cell "__proto__" writes into every object of the program.
  it("cannot change the program with a comment on a made-up cell", () => {
    const bytes = readFileSync("tests/fixtures/hostile.xlsx");
    const hostile = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    for (const read of [() => openBook(hostile), () => sheetRows(hostile, "Data", { header: 1 })]) {
      try {
        read();
      } catch {
        // Refusing the file is fine too.
      }
      expect(Object.keys(Object.prototype)).toEqual([]);
    }
  });

  it("counts its days from the end of 1899", () => {
    expect([46_357, 46_388].map(serialToIso)).toEqual(["2026-12-01", "2027-01-01"]);
  });
});
