const cache = new Map()

export async function loadQuestionSet(setNumber) {
  const id = String(setNumber).padStart(3, '0')
  if (cache.has(id)) return cache.get(id)

  try {
    const response = await fetch(`/questions/set-${id}.json`, { cache: 'no-cache' })
    if (!response.ok) throw new Error('Question set unavailable')
    const data = await response.json()
    if (!Array.isArray(data.questions)) throw new Error('Invalid question set')
    cache.set(id, data.questions)
    return data.questions
  } catch {
    cache.set(id, [])
    return []
  }
}
