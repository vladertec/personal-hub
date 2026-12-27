import type en from "./en.json";

/** Shape of the English file. The tests make sure uk.json and ru.json match it. */
export type Dict = typeof en;
export type DictKey = keyof Dict;
