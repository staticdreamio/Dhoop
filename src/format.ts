export function time(minute: number) {
  return [Math.floor(minute / 60), minute % 60].map(v => String(v).padStart(2, '0')).join(':')
}

export function duration(seconds: number) {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return [mins ? mins + 'm' : '', secs || !mins ? secs + 's' : ''].filter(Boolean).join(' ')
}
