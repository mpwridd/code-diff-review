import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'edge';

export async function POST(req: NextRequest) {
  try {
    const { originalCode, modifiedCode, language, diffStats } = await req.json();

    const apiKey = process.env.OPENAI_API_KEY;
    const apiBase = process.env.OPENAI_API_BASE || 'https://api.openai.com/v1';
    const model = process.env.AI_MODEL || 'mimo-v2.5-pro';

    if (!apiKey) {
      return NextResponse.json(
        { error: 'OPENAI_API_KEY not configured' },
        { status: 500 }
      );
    }

    const systemPrompt = `You are an expert code reviewer. Analyze the code diff and provide a structured review.

You MUST respond with valid JSON in this exact format:
{
  "riskScore": "low" | "medium" | "high" | "critical",
  "summary": "2-3 sentence overall summary of the changes and their quality",
  "categories": [
    {
      "category": "security",
      "icon": "🔒",
      "label": "Security",
      "items": [
        {
          "title": "Short issue title",
          "description": "Detailed description of the issue",
          "severity": "low" | "medium" | "high" | "critical",
          "lineRef": "optional line reference"
        }
      ]
    },
    {
      "category": "performance",
      "icon": "⚡",
      "label": "Performance",
      "items": []
    },
    {
      "category": "bugs",
      "icon": "🐛",
      "label": "Bugs",
      "items": []
    },
    {
      "category": "style",
      "icon": "📝",
      "label": "Style",
      "items": []
    },
    {
      "category": "testing",
      "icon": "🧪",
      "label": "Testing",
      "items": []
    }
  ]
}

Rules:
- Always include ALL 5 categories even if empty (use empty items array)
- riskScore should reflect the MOST SEVERE issue found
- Be specific and actionable in descriptions
- Reference line numbers when possible
- Only flag real issues, not nitpicks
- Respond ONLY with the JSON object, no markdown fences`;

    const userPrompt = `Review this ${language} code change:

**Stats:** +${diffStats.added} additions, -${diffStats.removed} deletions

**Original code:**
\`\`\`${language}
${originalCode || '(empty)'}
\`\`\`

**Modified code:**
\`\`\`${language}
${modifiedCode || '(empty)'}
\`\`\`

Provide your structured JSON review.`;

    const response = await fetch(`${apiBase}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.3,
        max_tokens: 2000,
        stream: true,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      console.error('AI API error:', err);
      return NextResponse.json(
        { error: 'AI API request failed', details: err },
        { status: response.status }
      );
    }

    // Stream the response
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const reader = response.body?.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        if (!reader) {
          controller.close();
          return;
        }

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
              if (line.startsWith('data: ')) {
                const data = line.slice(6).trim();
                if (data === '[DONE]') continue;
                try {
                  const parsed = JSON.parse(data);
                  const content = parsed.choices?.[0]?.delta?.content;
                  if (content) {
                    controller.enqueue(encoder.encode(content));
                  }
                } catch {
                  // Skip malformed chunks
                }
              }
            }
          }
        } catch (err) {
          console.error('Stream error:', err);
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Transfer-Encoding': 'chunked',
      },
    });
  } catch (error) {
    console.error('Review API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
