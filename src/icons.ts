const drawings: Record<string, string> = {
  basketball:
    '<circle cx="12" cy="12" r="9.5"/><path d="M5.3 5.3l13.4 13.4m0-13.4L5.3 18.7M3 10q8 1 11 11m-4-18q1 8 11 11"/>',
  tennis: '<circle cx="12" cy="12" r="9.5"/><path d="M3 9q11 3 11-6M10 21q0-10 11-6"/>',
  football:
    '<g transform="rotate(-42 12 12)"><ellipse cx="12" cy="12" rx="11" ry="6.8"/><path d="M4.5 7.1v9.8m15 0V7.1M9 12h6m-5-1.6v3.2m2-3.2v3.2m2-3.2v3.2"/></g>',
  baseball:
    '<circle cx="12" cy="12" r="9.5"/><path d="M5 6q7 6 0 12M19 6q-7 6 0 12M6 10l2.7-1M6 14l2.7 1M18 10l-2.7-1M18 14l-2.7 1"/>',
  book: '<path d="M12 6C9 4 6 4 2 4v15q6-1 10 1 4-2 10-1V4q-6-1-10 2v14"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  reset: '<path d="M3 5v6h6M4 10a8.5 8.5 0 1 1 1 7"/>',
  edit: '<path d="m4 15 12-12 5 5-12 12-6 1zM13 6l5 5"/>',
  sliders:
    '<path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/>',
  play: '<path fill="currentColor" d="M6 4v16l13-8z"/>',
  next: '<path d="M4 5v14l10-7zM19 5v14"/>',
  fast: '<path d="M2 5v14l10-7zM12 5v14l10-7z"/>',
  pause: '<path stroke-width="4" d="M8 5v14M16 5v14"/>',
  chart: '<path d="M4 20V12m5 8V4m5 16V8m5 12V15"/>',
  trace: '<path d="M2 13h5l3-8 4 14 3-6h5"/>',
  swap: '<path d="M3 7h17l-4-4m5 14H4l4 4"/>',
  close: '<path d="M5 5l14 14M5 19 19 5"/>',
  rise: '<path d="m3 17 7-7 4 4 7-8m-6 0h6v6"/>',
  drop: '<path d="m3 7 7 7 4-4 7 8m-6 0h6v-6"/>',
  check: '<path d="m5 12 5 5L20 7"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.3"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><path stroke-width="3" d="M8 8h.1M16 16h.1M12 12h.1"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
}
export const icon = (id: string, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${drawings[id]}</svg>`
