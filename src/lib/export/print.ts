// Tauri v2's JS API dropped Window.print(); the standard DOM call is the
// v2 path and opens the webview's native print dialog (WKWebView,
// WebKitGTK, and WebView2 all support it). document.title is what the OS
// print dialog uses for the default PDF filename, which is why the App
// sets it before calling this.
// A dedicated print stylesheet (page margins, spacing between pages)
// would be a nice-to-have; the current webview print uses the page as-is.
export function printToPdf(): void {
  window.print();
}
