# Code Diff Review

AI-Powered Code Review with Risk Analysis. A stunning side-by-side diff viewer with intelligent code review capabilities.

## Features

- **Side-by-side diff viewer** with synchronized scrolling
- **Line-level diff highlighting** (green=added, red=removed, yellow=modified)
- **Collapsible unchanged sections** with configurable context lines
- **AI-powered code review** with structured risk analysis
- **Risk scoring** (Low → Medium → High → Critical)
- **Review categories**: Security, Performance, Bugs, Style, Testing
- **Built-in examples**: Bug fix, Feature addition, Refactor, Security fix, Performance optimization
- **Dark theme** inspired by GitHub's design system
- **Responsive layout** that works on any screen size

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment Variables

Create a `.env.local` file:

```env
OPENAI_API_KEY=your-api-key-here
OPENAI_API_BASE=https://api.openai.com/v1  # optional
AI_MODEL=mimo-v2.5-pro                      # optional
```

## Deploy to Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/import/git)

1. Push to GitHub
2. Import in Vercel
3. Add environment variables
4. Deploy!

## Tech Stack

- Next.js 14 (App Router)
- React 18
- TypeScript
- Tailwind CSS
- `diff` npm package for line-by-line comparison
- OpenAI-compatible API for AI reviews

## License

MIT
