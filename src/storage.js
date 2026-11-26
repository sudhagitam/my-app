const PREFIX = 'bibleQuiz:'

export function read(key, fallback) {
  try {
    const value = localStorage.getItem(PREFIX + key)
    return value === null ? fallback : JSON.parse(value)
  } catch {
    return fallback
  }
}

export function write(key, value) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)) } catch {}
}

export function remove(key) {
  try { localStorage.removeItem(PREFIX + key) } catch {}
}

export function clearQuizData() {
  Object.keys(localStorage).forEach((key) => {
    if (key.startsWith(PREFIX)) localStorage.removeItem(key)
  })
}
