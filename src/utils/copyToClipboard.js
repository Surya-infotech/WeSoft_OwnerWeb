/**
 * Copies text in all common environments. Clipboard API requires a secure context
 * (HTTPS or localhost); plain HTTP subdomains fall back to execCommand.
 */
export async function copyTextToClipboard(text) {
  if (typeof text !== "string") return;
  if (navigator.clipboard?.writeText && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      /* fall through — permissions or other failure */
    }
  }

  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.left = "-9999px";
  ta.style.top = "0";
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  try {
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    if (!ok) throw new Error("execCommand copy returned false");
  } catch (e) {
    document.body.removeChild(ta);
    throw e;
  }
}