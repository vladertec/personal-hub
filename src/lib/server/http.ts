import "server-only";
import net from "node:net";

// Node gives each address of a host 250 ms to connect and then reports a timeout. Exchanges and
// statistics offices on another continent need longer than that for the handshake alone.
net.setDefaultAutoSelectFamilyAttemptTimeout(2_000);

export { fetchBytes, fetchJson, fetchText, HttpError, inTime, parseCsv, splitCsvLine } from "@/lib/data/http";
