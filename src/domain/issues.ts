export type Severity = "error" | "warning";
export interface Issue {
  code: string;
  severity: Severity;
  message: string;
  path?: string;
}
export const err = (code: string, message: string, path?: string): Issue => ({ code, severity: "error", message, path });
export const warn = (code: string, message: string, path?: string): Issue => ({ code, severity: "warning", message, path });
