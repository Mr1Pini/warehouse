const isApplePlatform = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent);

export const shortcutLabel = isApplePlatform ? "⌘ K" : "Ctrl K";
