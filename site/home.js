// The home screen's clock: the visitor's own time, with the place their
// browser reports. It ticks only while the home is on screen and the tab is
// visible. (The home is white: the animated colour field it had before was
// removed with the design system.)

export function startHome({ home, clock, place }) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ""
  place.textContent = tz.split("/").pop()?.replace(/_/g, " ") ?? ""
  const fmt = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
  let timer = 0, running = false
  const tick = () => {
    const now = new Date()
    clock.textContent = fmt.format(now)
    clock.dateTime = now.toISOString()
    timer = setTimeout(tick, 1000 - (now.getMilliseconds() % 1000) + 5)
  }
  const start = () => { if (!running) { running = true; tick() } }
  const stop = () => { running = false; clearTimeout(timer) }
  const sync = () => (!home.hidden && !document.hidden ? start() : stop())
  document.addEventListener("visibilitychange", sync)
  new MutationObserver(sync).observe(home, { attributes: true, attributeFilter: ["hidden"] })
  sync()
  return { start, stop }
}
