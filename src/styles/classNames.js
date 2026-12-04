// Readable names remain stable DOM hooks. Module names carry feature-owned styling.
export function classNames(modules, value) {
  if (!value) return value;
  const names = String(value).split(/\s+/).filter(Boolean);
  const mapped = names.flatMap(name => modules.map(styles => Object.hasOwn(styles, name) ? styles[name] : null).filter(Boolean));
  return [...new Set([...names, ...mapped])].join(' ');
}
export function scopeMarkup(modules, html) {
  return String(html ?? '').replace(/class=(['"])(.*?)\1/g, (_, quote, names) => `class=${quote}${classNames(modules, names)}${quote}`);
}
