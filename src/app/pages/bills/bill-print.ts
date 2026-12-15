/**
 * Prints plain receipt lines from a hidden frame, so the dashboard itself is never
 * on the paper. Text only: nothing from the bill is treated as HTML.
 */
export function printReceipt(title: string, lines: readonly string[]): void {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  const view = frame.contentWindow;
  if (!doc || !view) {
    frame.remove();
    return;
  }
  doc.title = title;
  const body = doc.createElement('pre');
  body.style.cssText =
    'font:13px/1.5 ui-monospace,Menlo,Consolas,monospace;white-space:pre-wrap;margin:0';
  body.textContent = lines.join('\n');
  doc.body.appendChild(body);
  view.addEventListener('afterprint', () => frame.remove());
  view.focus();
  view.print();
}
