/** Resolve only after the browser has confirmed the change; never simulate fullscreen. */
export async function toggleDocumentFullscreen(target: Document = document): Promise<boolean> {
  const wasFullscreen = Boolean(target.fullscreenElement);
  if (wasFullscreen) {
    if (!target.exitFullscreen) return false;
    await target.exitFullscreen();
  } else {
    if (!target.documentElement.requestFullscreen || target.fullscreenEnabled === false) return false;
    await target.documentElement.requestFullscreen();
  }
  return Boolean(target.fullscreenElement) !== wasFullscreen;
}
