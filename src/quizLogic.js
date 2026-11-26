export function shuffle(items) {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export function filterQuestions(questions, options = {}) {
  let result = [...questions]
  if (options.difficulty && options.difficulty !== 'All') {
    result = result.filter((q) => q.difficulty === options.difficulty)
  }
  if (options.testament && options.testament !== 'All') {
    const target = options.testament === 'Old' ? 'Old Testament' : 'New Testament'
    result = result.filter((q) => q.testament === target || q.testament === options.testament)
  }
  if (options.limit) result = result.slice(0, options.limit)
  return shuffle(result)
}

export function isCorrect(question, answer) {
  if (question.correctAnswer !== undefined) return String(answer) === String(question.correctAnswer)
  if (Array.isArray(question.options) && Number.isInteger(question.correctIndex)) {
    return String(answer) === String(question.options[question.correctIndex])
  }
  return false
}

export function scorePercent(correct, total) {
  return total ? Math.round((correct / total) * 100) : 0
}
