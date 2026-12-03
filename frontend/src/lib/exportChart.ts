/**
 * One-Click PNG Chart Snapshot Export Utility.
 * Exports an ECharts instance canvas (or SVG/HTML summary card) as a crisp 2x dark-mode PNG.
 */

export function triggerPngDownload(dataUrl: string, fileName: string) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = fileName.endsWith(".png") ? fileName : `${fileName}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportEChartContainerAsPng(
  container: HTMLElement | null,
  fileName: string,
  headerTitle?: string
): boolean {
  if (!container) return false;
  const sourceCanvas = container.querySelector("canvas");
  if (!sourceCanvas) return false;

  const pad = 28;
  const headerH = headerTitle ? 48 : 0;
  const out = document.createElement("canvas");
  out.width = sourceCanvas.width + pad * 2;
  out.height = sourceCanvas.height + pad * 2 + headerH;

  const ctx = out.getContext("2d");
  if (!ctx) return false;

  ctx.fillStyle = "#0B0E14";
  ctx.fillRect(0, 0, out.width, out.height);

  if (headerTitle) {
    ctx.fillStyle = "#F8FAFC";
    ctx.font = "600 22px system-ui, -apple-system, sans-serif";
    ctx.fillText(headerTitle, pad, pad + 24);
    ctx.fillStyle = "#64748B";
    ctx.font = "400 16px system-ui, -apple-system, sans-serif";
    const stamp = `Forecaster Terminal · ${new Date().toISOString().slice(0, 10)}`;
    const tw = ctx.measureText(stamp).width;
    ctx.fillText(stamp, out.width - pad - tw, pad + 24);
  }

  ctx.drawImage(sourceCanvas, pad, pad + headerH);
  triggerPngDownload(out.toDataURL("image/png"), fileName);
  return true;
}
