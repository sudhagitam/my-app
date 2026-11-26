# Family Bible Quiz

A complete mobile-first, offline-ready React + Vite KJV Bible quiz PWA. It includes 100 sets containing exactly 1,000 unique questions, with 300 Easy, 400 Medium, and 300 Hard.

## Run locally

```sh
npm install
npm run dev
```

## Build

```sh
npm run build
npm run preview
```

## Question sets

Question JSON files are loaded from `/questions/set-###.json`. The expected shape is:

```json
{
  "questions": [
    {
      "id": "unique-id",
      "prompt": "Question text",
      "options": ["A", "B", "C", "D"],
      "correctAnswer": "A",
      "reference": "John 3:16",
      "difficulty": "Easy",
      "testament": "New"
    }
  ]
}
```

Use set numbers padded to three digits, for example `/questions/set-001.json`. Missing or invalid files produce a graceful unavailable-set state. Progress, bookmarks, and settings are stored locally in the browser.
