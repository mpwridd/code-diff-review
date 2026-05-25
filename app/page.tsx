'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { diffLines, Change } from 'diff';

// ─── Types ───────────────────────────────────────────────────────────────────

type Language = 'javascript' | 'typescript' | 'python' | 'rust' | 'go' | 'java' | 'cpp' | 'sql';
type RiskLevel = 'low' | 'medium' | 'high' | 'critical';
type ReviewCategory = 'security' | 'performance' | 'bugs' | 'style' | 'testing';

interface DiffLine {
  type: 'added' | 'removed' | 'unchanged' | 'modified';
  leftNum: number | null;
  rightNum: number | null;
  leftContent: string;
  rightContent: string;
}

interface ReviewItem {
  title: string;
  description: string;
  severity: RiskLevel;
  lineRef?: string;
}

interface ReviewCategoryData {
  category: ReviewCategory;
  icon: string;
  label: string;
  items: ReviewItem[];
}

interface ReviewResult {
  riskScore: RiskLevel;
  summary: string;
  categories: ReviewCategoryData[];
}

// ─── Examples ────────────────────────────────────────────────────────────────

const EXAMPLES: Record<string, { left: string; right: string; lang: Language; leftFile: string; rightFile: string }> = {
  'Bug fix': {
    lang: 'typescript',
    leftFile: 'user-service.ts',
    rightFile: 'user-service.ts',
    left: `import { db } from './database';

export async function getUser(id: string) {
  const user = await db.query('SELECT * FROM users WHERE id = ?', [id]);
  return user;
}

export async function updateUser(id: string, data: any) {
  const result = await db.query(
    'UPDATE users SET ? WHERE id = ?',
    [data, id]
  );
  return result;
}

export async function deleteUser(id: string) {
  await db.query('DELETE FROM users WHERE id = ?', [id]);
  return { success: true };
}`,
    right: `import { db } from './database';
import { validateId, sanitizeInput } from './utils';

export async function getUser(id: string) {
  const validId = validateId(id);
  if (!validId) throw new Error('Invalid user ID');
  
  const user = await db.query(
    'SELECT * FROM users WHERE id = ?',
    [validId]
  );
  return user[0] ?? null;
}

export async function updateUser(id: string, data: Record<string, unknown>) {
  const validId = validateId(id);
  if (!validId) throw new Error('Invalid user ID');
  
  const sanitized = sanitizeInput(data);
  const result = await db.query(
    'UPDATE users SET ? WHERE id = ?',
    [sanitized, validId]
  );
  return { ...result, updated: true };
}

export async function deleteUser(id: string) {
  const validId = validateId(id);
  if (!validId) throw new Error('Invalid user ID');
  
  await db.query('DELETE FROM users WHERE id = ?', [validId]);
  return { success: true };
}`,
  },
  'Feature addition': {
    lang: 'python',
    leftFile: 'cache.py',
    rightFile: 'cache.py',
    left: `class Cache:
    def __init__(self):
        self._store = {}

    def get(self, key):
        return self._store.get(key)

    def set(self, key, value):
        self._store[key] = value

    def delete(self, key):
        if key in self._store:
            del self._store[key]
            return True
        return False`,
    right: `import time
from typing import Any, Optional
from dataclasses import dataclass

@dataclass
class CacheEntry:
    value: Any
    expires_at: Optional[float] = None

class Cache:
    def __init__(self, max_size: int = 1000, default_ttl: int = 3600):
        self._store: dict[str, CacheEntry] = {}
        self._max_size = max_size
        self._default_ttl = default_ttl
        self._hits = 0
        self._misses = 0

    def get(self, key: str) -> Optional[Any]:
        entry = self._store.get(key)
        if entry is None:
            self._misses += 1
            return None
        if entry.expires_at and time.time() > entry.expires_at:
            del self._store[key]
            self._misses += 1
            return None
        self._hits += 1
        return entry.value

    def set(self, key: str, value: Any, ttl: Optional[int] = None) -> None:
        if len(self._store) >= self._max_size:
            self._evict()
        expires_at = time.time() + (ttl or self._default_ttl)
        self._store[key] = CacheEntry(value=value, expires_at=expires_at)

    def delete(self, key: str) -> bool:
        if key in self._store:
            del self._store[key]
            return True
        return False

    def _evict(self) -> None:
        now = time.time()
        expired = [k for k, v in self._store.items()
                   if v.expires_at and v.expires_at < now]
        for k in expired:
            del self._store[k]
        if len(self._store) >= self._max_size:
            oldest = next(iter(self._store))
            del self._store[oldest]

    @property
    def stats(self) -> dict:
        total = self._hits + self._misses
        return {
            "size": len(self._store),
            "hits": self._hits,
            "misses": self._misses,
            "hit_rate": self._hits / total if total > 0 else 0
        }`,
  },
  'Refactor': {
    lang: 'typescript',
    leftFile: 'auth.ts',
    rightFile: 'auth.ts',
    left: `function authenticate(req) {
  const token = req.headers.authorization;
  if (!token) {
    return { error: 'No token' };
  }
  try {
    const decoded = jwt.verify(token, SECRET);
    return { user: decoded };
  } catch (e) {
    return { error: 'Invalid token' };
  }
}

function authorize(user, roles) {
  if (!user) return false;
  return roles.includes(user.role);
}`,
    right: `interface AuthResult {
  success: boolean;
  user?: JWTPayload;
  error?: string;
  statusCode: number;
}

function authenticate(req: Request): AuthResult {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return { success: false, error: 'Missing or malformed token', statusCode: 401 };
  }

  const token = authHeader.slice(7);
  
  try {
    const decoded = verifyJWT(token);
    return { success: true, user: decoded, statusCode: 200 };
  } catch (error) {
    const message = error instanceof TokenExpiredError
      ? 'Token has expired'
      : 'Invalid authentication token';
    return { success: false, error: message, statusCode: 401 };
  }
}

function authorize(user: JWTPayload | undefined, ...roles: Role[]): boolean {
  if (!user) return false;
  return roles.some(role => user.roles.includes(role));
}`,
  },
  'Security fix': {
    lang: 'javascript',
    leftFile: 'api.js',
    rightFile: 'api.js',
    left: `const express = require('express');
const app = express();

app.get('/api/users/:id', (req, res) => {
  const userId = req.params.id;
  const query = \`SELECT * FROM users WHERE id = '\${userId}'\`;
  db.query(query, (err, results) => {
    res.json(results);
  });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  if (password === 'admin123') {
    res.json({ token: 'hardcoded-token' });
  }
});

app.get('/api/files/:path', (req, res) => {
  const filePath = '/uploads/' + req.params.path;
  res.sendFile(filePath);
});`,
    right: `const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { body, param, validationResult } = require('express-validator');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const path = require('path');

const app = express();
app.use(helmet());
app.use(express.json({ limit: '10kb' }));

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });
app.use('/api/', limiter);

app.get('/api/users/:id',
  param('id').isUUID(),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    
    const [results] = await db.promise().query(
      'SELECT id, username, email FROM users WHERE id = ?',
      [req.params.id]
    );
    res.json(results[0] ?? null);
  }
);

app.post('/api/login',
  body('username').trim().escape(),
  body('password').isLength({ min: 8 }),
  async (req, res) => {
    const { username, password } = req.body;
    const [user] = await db.promise().query(
      'SELECT * FROM users WHERE username = ?', [username]
    );
    if (!user[0] || !await bcrypt.compare(password, user[0].password_hash)) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const token = jwt.sign({ sub: user[0].id }, process.env.JWT_SECRET, { expiresIn: '1h' });
    res.json({ token });
  }
);

app.get('/api/files/:path',
  param('path').matches(/^[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/),
  (req, res) => {
    const filePath = path.join('/uploads', path.basename(req.params.path));
    res.sendFile(filePath);
  }
);`,
  },
  'Performance optimization': {
    lang: 'typescript',
    leftFile: 'search.ts',
    rightFile: 'search.ts',
    left: `export function searchUsers(users: User[], query: string): User[] {
  const results: User[] = [];
  for (const user of users) {
    if (
      user.name.toLowerCase().includes(query.toLowerCase()) ||
      user.email.toLowerCase().includes(query.toLowerCase())
    ) {
      results.push(user);
    }
  }
  return results;
}

export function sortUsers(users: User[]): User[] {
  return [...users].sort((a, b) => a.name.localeCompare(b.name));
}

export function groupByRole(users: User[]): Record<string, User[]> {
  const groups: Record<string, User[]> = {};
  for (const user of users) {
    if (!groups[user.role]) groups[user.role] = [];
    groups[user.role].push(user);
  }
  return groups;
}`,
    right: `const searchIndex = new Map<string, Set<number>>();

export function buildIndex(users: User[]): void {
  searchIndex.clear();
  for (let i = 0; i < users.length; i++) {
    const tokens = tokenize(users[i].name + ' ' + users[i].email);
    for (const token of tokens) {
      if (!searchIndex.has(token)) searchIndex.set(token, new Set());
      searchIndex.get(token)!.add(i);
    }
  }
}

export function searchUsers(users: User[], query: string): User[] {
  const tokens = tokenize(query);
  if (tokens.length === 0) return [];
  
  let matches: Set<number> | null = null;
  for (const token of tokens) {
    const indices = searchIndex.get(token) ?? new Set<number>();
    matches = matches === null ? new Set(indices) : new Set([...matches].filter(i => indices.has(i)));
  }
  return [...(matches ?? [])].map(i => users[i]);
}

export function sortUsers(users: User[]): User[] {
  // Pre-compute sort keys for better cache locality
  const indexed = users.map((u, i) => ({ key: u.name.toLowerCase(), idx: i }));
  indexed.sort((a, b) => a.key.localeCompare(b.key));
  return indexed.map(({ idx }) => users[idx]);
}

export function groupByRole(users: User[]): Map<string, User[]> {
  const groups = new Map<string, User[]>();
  for (const user of users) {
    let group = groups.get(user.role);
    if (!group) {
      group = [];
      groups.set(user.role, group);
    }
    group.push(user);
  }
  return groups;
}

function tokenize(text: string): string[] {
  return text.toLowerCase().split(/\\s+/).filter(t => t.length > 0);
}`,
  },
};

const LANGUAGES: { value: Language; label: string }[] = [
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'python', label: 'Python' },
  { value: 'rust', label: 'Rust' },
  { value: 'go', label: 'Go' },
  { value: 'java', label: 'Java' },
  { value: 'cpp', label: 'C++' },
  { value: 'sql', label: 'SQL' },
];

const REVIEW_CATEGORIES: { key: ReviewCategory; icon: string; label: string }[] = [
  { key: 'security', icon: '🔒', label: 'Security' },
  { key: 'performance', icon: '⚡', label: 'Performance' },
  { key: 'bugs', icon: '🐛', label: 'Bugs' },
  { key: 'style', icon: '📝', label: 'Style' },
  { key: 'testing', icon: '🧪', label: 'Testing' },
];

// ─── Component ───────────────────────────────────────────────────────────────

export default function Home() {
  // State
  const [leftCode, setLeftCode] = useState('');
  const [rightCode, setRightCode] = useState('');
  const [language, setLanguage] = useState<Language>('typescript');
  const [leftFile, setLeftFile] = useState('original.ts');
  const [rightFile, setRightFile] = useState('modified.ts');
  const [diffResult, setDiffResult] = useState<DiffLine[]>([]);
  const [diffStats, setDiffStats] = useState({ added: 0, removed: 0, modified: 0 });
  const [review, setReview] = useState<ReviewResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [showUnchanged, setShowUnchanged] = useState(true);
  const [contextLines, setContextLines] = useState(3);
  const [editorMode, setEditorMode] = useState<'edit' | 'diff'>('edit');
  const [expandedCategories, setExpandedCategories] = useState<Set<ReviewCategory>>(new Set(REVIEW_CATEGORIES.map(c => c.key)));

  // Refs
  const leftPanelRef = useRef<HTMLDivElement>(null);
  const rightPanelRef = useRef<HTMLDivElement>(null);
  const leftTextareaRef = useRef<HTMLTextAreaElement>(null);
  const rightTextareaRef = useRef<HTMLTextAreaElement>(null);
  const isSyncingScroll = useRef(false);

  // ── Sync Scroll ──────────────────────────────────────────────────────────

  const syncScroll = useCallback((source: 'left' | 'right') => {
    if (isSyncingScroll.current) return;
    isSyncingScroll.current = true;

    const sourceRef = source === 'left' ? leftPanelRef : rightPanelRef;
    const targetRef = source === 'left' ? rightPanelRef : leftPanelRef;

    if (sourceRef.current && targetRef.current) {
      targetRef.current.scrollTop = sourceRef.current.scrollTop;
      targetRef.current.scrollLeft = sourceRef.current.scrollLeft;
    }

    requestAnimationFrame(() => {
      isSyncingScroll.current = false;
    });
  }, []);

  // ── Compute Diff ─────────────────────────────────────────────────────────

  const computeDiff = useCallback(() => {
    if (!leftCode && !rightCode) return;

    const changes: Change[] = diffLines(leftCode, rightCode);
    const lines: DiffLine[] = [];
    let leftNum = 1;
    let rightNum = 1;
    let added = 0;
    let removed = 0;
    let modified = 0;

    for (const change of changes) {
      const changeLines = change.value.split('\n');
      // Remove trailing empty string from split
      if (changeLines[changeLines.length - 1] === '') changeLines.pop();

      if (change.added) {
        for (const line of changeLines) {
          lines.push({
            type: 'added',
            leftNum: null,
            rightNum: rightNum++,
            leftContent: '',
            rightContent: line,
          });
          added++;
        }
      } else if (change.removed) {
        for (const line of changeLines) {
          lines.push({
            type: 'removed',
            leftNum: leftNum++,
            rightNum: null,
            leftContent: line,
            rightContent: '',
          });
          removed++;
        }
      } else {
        for (const line of changeLines) {
          lines.push({
            type: 'unchanged',
            leftNum: leftNum++,
            rightNum: rightNum++,
            leftContent: line,
            rightContent: line,
          });
        }
      }
    }

    setDiffResult(lines);
    setDiffStats({ added, removed, modified });
    setEditorMode('diff');
  }, [leftCode, rightCode]);

  // ── Collapse Unchanged ───────────────────────────────────────────────────

  const getFilteredDiff = useCallback((): (DiffLine | { type: 'collapse'; startLine: number; endLine: number })[] => {
    if (showUnchanged) return diffResult;

    const result: (DiffLine | { type: 'collapse'; startLine: number; endLine: number })[] = [];
    let lastShown = -1;
    const changedIndices = new Set<number>();

    // Find indices of changed lines
    diffResult.forEach((line, i) => {
      if (line.type !== 'unchanged') {
        for (let j = Math.max(0, i - contextLines); j <= Math.min(diffResult.length - 1, i + contextLines); j++) {
          changedIndices.add(j);
        }
      }
    });

    let collapseStart = -1;
    diffResult.forEach((line, i) => {
      if (changedIndices.has(i)) {
        if (collapseStart !== -1) {
          result.push({ type: 'collapse', startLine: collapseStart + 1, endLine: i });
          collapseStart = -1;
        }
        result.push(line);
      } else {
        if (collapseStart === -1) collapseStart = i;
      }
    });

    if (collapseStart !== -1) {
      result.push({ type: 'collapse', startLine: collapseStart + 1, endLine: diffResult.length });
    }

    return result;
  }, [diffResult, showUnchanged, contextLines]);

  // ── Load Example ─────────────────────────────────────────────────────────

  const loadExample = useCallback((name: string) => {
    const example = EXAMPLES[name];
    if (!example) return;
    setLeftCode(example.left);
    setRightCode(example.right);
    setLanguage(example.lang);
    setLeftFile(example.leftFile);
    setRightFile(example.rightFile);
    setReview(null);
    setStreamingText('');
  }, []);

  // ── Review Code with AI ──────────────────────────────────────────────────

  const reviewCode = useCallback(async () => {
    if (!leftCode && !rightCode) return;

    setReviewLoading(true);
    setReview(null);
    setStreamingText('');

    try {
      const response = await fetch('/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          originalCode: leftCode,
          modifiedCode: rightCode,
          language,
          diffStats,
        }),
      });

      if (!response.ok) throw new Error('Review failed');

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let fullText = '';

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          fullText += chunk;
          setStreamingText(fullText);
        }
      }

      // Parse the final review
      try {
        const parsed = JSON.parse(fullText);
        setReview(parsed);
      } catch {
        // If not valid JSON, create a basic review from the text
        setReview({
          riskScore: 'medium',
          summary: fullText,
          categories: [],
        });
      }
    } catch (error) {
      console.error('Review error:', error);
      setReview({
        riskScore: 'medium',
        summary: 'Failed to generate review. Please check your API key and try again.',
        categories: [],
      });
    } finally {
      setReviewLoading(false);
    }
  }, [leftCode, rightCode, language, diffStats]);

  // ── Keyboard Shortcut ────────────────────────────────────────────────────

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        computeDiff();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [computeDiff]);

  // ── Render Helpers ───────────────────────────────────────────────────────

  const getRiskColor = (level: RiskLevel): string => {
    switch (level) {
      case 'low': return 'risk-low';
      case 'medium': return 'risk-medium';
      case 'high': return 'risk-high';
      case 'critical': return 'risk-critical';
    }
  };

  const getRiskEmoji = (level: RiskLevel): string => {
    switch (level) {
      case 'low': return '🟢';
      case 'medium': return '🟡';
      case 'high': return '🔴';
      case 'critical': return '🟣';
    }
  };

  const toggleCategory = (cat: ReviewCategory) => {
    setExpandedCategories(prev => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  // ── Render ───────────────────────────────────────────────────────────────

  const filteredDiff = getFilteredDiff();
  const hasDiff = diffResult.length > 0;

  return (
    <div className="min-h-screen flex flex-col bg-github-bg">
      {/* Header */}
      <header className="glass-strong border-b border-github-border px-6 py-4">
        <div className="max-w-[1800px] mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-green-500 to-blue-500 flex items-center justify-center text-lg font-bold">
              {'⟨/⟩'}
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Code Diff Review</h1>
              <p className="text-xs text-github-text-secondary">AI-Powered Code Review with Risk Analysis</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-github-text-secondary px-3 py-1 rounded-full bg-github-bg-tertiary border border-github-border">
              Ctrl + Enter to compare
            </span>
          </div>
        </div>
      </header>

      {/* Toolbar */}
      <div className="glass border-b border-github-border px-6 py-3">
        <div className="max-w-[1800px] mx-auto flex flex-wrap items-center gap-3">
          {/* Language selector */}
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as Language)}
            className="bg-github-bg-secondary border border-github-border rounded-md px-3 py-1.5 text-sm text-github-text focus:border-github-accent focus:outline-none"
          >
            {LANGUAGES.map(l => (
              <option key={l.value} value={l.value}>{l.label}</option>
            ))}
          </select>

          {/* Divider */}
          <div className="w-px h-6 bg-github-border" />

          {/* Example buttons */}
          <span className="text-xs text-github-text-secondary">Examples:</span>
          {Object.keys(EXAMPLES).map(name => (
            <button
              key={name}
              onClick={() => loadExample(name)}
              className="px-3 py-1.5 text-xs rounded-md bg-github-bg-tertiary border border-github-border text-github-text hover:border-github-accent hover:text-white transition-all"
            >
              {name}
            </button>
          ))}

          <div className="flex-1" />

          {/* File name inputs */}
          <input
            value={leftFile}
            onChange={e => setLeftFile(e.target.value)}
            placeholder="Original file"
            className="bg-github-bg-secondary border border-github-border rounded-md px-3 py-1.5 text-xs text-github-text w-36 focus:border-github-accent focus:outline-none font-mono"
          />
          <span className="text-github-text-secondary text-xs">→</span>
          <input
            value={rightFile}
            onChange={e => setRightFile(e.target.value)}
            placeholder="Modified file"
            className="bg-github-bg-secondary border border-github-border rounded-md px-3 py-1.5 text-xs text-github-text w-36 focus:border-github-accent focus:outline-none font-mono"
          />

          {/* Compare button */}
          <button
            onClick={computeDiff}
            className="px-4 py-1.5 text-sm font-medium rounded-md bg-github-accent text-white hover:brightness-110 transition-all shadow-lg shadow-blue-500/20"
          >
            Compare
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col max-w-[1800px] mx-auto w-full">
        {editorMode === 'edit' ? (
          /* Editor Mode */
          <div className="flex-1 flex gap-4 p-4">
            <div className="flex-1 flex flex-col glass rounded-lg overflow-hidden">
              <div className="px-4 py-2 border-b border-github-border flex items-center justify-between">
                <span className="text-xs font-medium text-github-text-secondary font-mono">{leftFile}</span>
                <span className="text-xs text-github-text-secondary">Original</span>
              </div>
              <textarea
                ref={leftTextareaRef}
                value={leftCode}
                onChange={e => setLeftCode(e.target.value)}
                placeholder="Paste original code here..."
                className="code-textarea flex-1"
                spellCheck={false}
              />
            </div>
            <div className="flex-1 flex flex-col glass rounded-lg overflow-hidden">
              <div className="px-4 py-2 border-b border-github-border flex items-center justify-between">
                <span className="text-xs font-medium text-github-text-secondary font-mono">{rightFile}</span>
                <span className="text-xs text-github-text-secondary">Modified</span>
              </div>
              <textarea
                ref={rightTextareaRef}
                value={rightCode}
                onChange={e => setRightCode(e.target.value)}
                placeholder="Paste modified code here..."
                className="code-textarea flex-1"
                spellCheck={false}
              />
            </div>
          </div>
        ) : (
          /* Diff Mode */
          <div className="flex-1 flex flex-col">
            {/* Diff Stats Bar */}
            <div className="px-6 py-2 flex items-center gap-4 border-b border-github-border bg-github-bg-secondary">
              <button
                onClick={() => setEditorMode('edit')}
                className="text-xs text-github-accent hover:underline"
              >
                ← Back to editor
              </button>
              <div className="w-px h-4 bg-github-border" />
              <div className="flex items-center gap-3 text-xs">
                <span className="text-diff-added-text font-mono font-bold">+{diffStats.added} additions</span>
                <span className="text-diff-removed-text font-mono font-bold">-{diffStats.removed} deletions</span>
                <span className="text-diff-modified-text font-mono font-bold">~{diffStats.modified} modifications</span>
              </div>
              <div className="flex-1" />
              <label className="flex items-center gap-2 text-xs text-github-text-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={!showUnchanged}
                  onChange={() => setShowUnchanged(prev => !prev)}
                  className="rounded"
                />
                Collapse unchanged
              </label>
              {!showUnchanged && (
                <select
                  value={contextLines}
                  onChange={e => setContextLines(Number(e.target.value))}
                  className="bg-github-bg border border-github-border rounded px-2 py-1 text-xs text-github-text"
                >
                  <option value={1}>1 line context</option>
                  <option value={3}>3 lines context</option>
                  <option value={5}>5 lines context</option>
                  <option value={10}>10 lines context</option>
                </select>
              )}
            </div>

            {/* Side-by-side Diff */}
            <div className="flex-1 flex overflow-hidden">
              {/* Left Panel */}
              <div className="flex-1 flex flex-col border-r border-github-border">
                <div className="px-4 py-1.5 border-b border-github-border bg-github-bg-secondary flex items-center">
                  <span className="text-xs font-mono text-github-text-secondary">{leftFile}</span>
                  <span className="ml-auto text-xs text-github-text-secondary">Original</span>
                </div>
                <div
                  ref={leftPanelRef}
                  className="diff-panel-content overflow-auto"
                  onScroll={() => syncScroll('left')}
                >
                  {filteredDiff.map((line, i) => {
                    if ('type' in line && line.type === 'collapse') {
                      return (
                        <div key={`collapse-${i}`} className="collapse-divider">
                          ⋯ {line.endLine - line.startLine} hidden lines ⋯
                        </div>
                      );
                    }
                    const dLine = line as DiffLine;
                    const lineClass = `diff-line diff-line-${dLine.type}`;
                    return (
                      <div key={i} className="flex">
                        <span className="line-number">
                          {dLine.leftNum ?? ''}
                        </span>
                        <span className={lineClass}>
                          {dLine.type === 'added' ? '' : dLine.leftContent}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Panel */}
              <div className="flex-1 flex flex-col">
                <div className="px-4 py-1.5 border-b border-github-border bg-github-bg-secondary flex items-center">
                  <span className="text-xs font-mono text-github-text-secondary">{rightFile}</span>
                  <span className="ml-auto text-xs text-github-text-secondary">Modified</span>
                </div>
                <div
                  ref={rightPanelRef}
                  className="diff-panel-content overflow-auto"
                  onScroll={() => syncScroll('right')}
                >
                  {filteredDiff.map((line, i) => {
                    if ('type' in line && line.type === 'collapse') {
                      return (
                        <div key={`collapse-${i}`} className="collapse-divider">
                          ⋯ {line.endLine - line.startLine} hidden lines ⋯
                        </div>
                      );
                    }
                    const dLine = line as DiffLine;
                    const lineClass = `diff-line diff-line-${dLine.type}`;
                    return (
                      <div key={i} className="flex">
                        <span className="line-number">
                          {dLine.rightNum ?? ''}
                        </span>
                        <span className={lineClass}>
                          {dLine.type === 'removed' ? '' : dLine.rightContent}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Panel - AI Review */}
      <div className="glass-strong border-t border-github-border">
        <div className="max-w-[1800px] mx-auto px-6 py-4">
          {/* Review Header */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-semibold text-white">AI Code Review</h2>
              {review && (
                <span className={`risk-badge ${getRiskColor(review.riskScore)}`}>
                  {getRiskEmoji(review.riskScore)} {review.riskScore} risk
                </span>
              )}
            </div>
            <button
              onClick={reviewCode}
              disabled={reviewLoading || (!leftCode && !rightCode)}
              className="px-4 py-2 text-sm font-medium rounded-md bg-gradient-to-r from-purple-600 to-blue-600 text-white hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-purple-500/20"
            >
              {reviewLoading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Analyzing...
                </span>
              ) : (
                '✨ Review with AI'
              )}
            </button>
          </div>

          {/* Streaming response */}
          {reviewLoading && streamingText && (
            <div className="mb-4 p-4 rounded-lg bg-github-bg-secondary border border-github-border">
              <pre className="text-sm text-github-text whitespace-pre-wrap font-mono streaming-cursor">
                {streamingText}
              </pre>
            </div>
          )}

          {/* Review Content */}
          {review && !reviewLoading && (
            <div className="animate-fade-in">
              {/* Summary */}
              <div className="mb-4 p-4 rounded-lg bg-github-bg-secondary border border-github-border">
                <p className="text-sm text-github-text leading-relaxed">{review.summary}</p>
              </div>

              {/* Categories */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
                {REVIEW_CATEGORIES.map(catDef => {
                  const catData = review.categories?.find(c => c.category === catDef.key);
                  const count = catData?.items?.length ?? 0;
                  const isExpanded = expandedCategories.has(catDef.key);

                  return (
                    <div key={catDef.key} className="review-category bg-github-bg-secondary">
                      <button
                        onClick={() => toggleCategory(catDef.key)}
                        className="w-full px-4 py-3 flex items-center justify-between hover:bg-github-bg-tertiary transition-colors"
                      >
                        <span className="flex items-center gap-2 text-sm font-medium">
                          <span>{catDef.icon}</span>
                          <span>{catDef.label}</span>
                        </span>
                        <span className="flex items-center gap-2">
                          {count > 0 && (
                            <span className="text-xs bg-github-bg rounded-full px-2 py-0.5 text-github-text-secondary">
                              {count}
                            </span>
                          )}
                          <span className="text-github-text-secondary text-xs">
                            {isExpanded ? '▲' : '▼'}
                          </span>
                        </span>
                      </button>
                      {isExpanded && catData?.items && catData.items.length > 0 && (
                        <div className="border-t border-github-border">
                          {catData.items.map((item, idx) => (
                            <div key={idx} className="review-item">
                              <div className="flex items-start gap-2">
                                <span className={`risk-badge text-[10px] py-0 ${getRiskColor(item.severity)}`}>
                                  {item.severity}
                                </span>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium text-white">{item.title}</p>
                                  <p className="text-xs text-github-text-secondary mt-1">{item.description}</p>
                                  {item.lineRef && (
                                    <span className="text-xs text-github-accent mt-1 font-mono">📍 {item.lineRef}</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      {isExpanded && (!catData?.items || catData.items.length === 0) && (
                        <div className="px-4 py-3 text-xs text-github-text-secondary border-t border-github-border">
                          No issues found ✅
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Empty state */}
          {!review && !reviewLoading && (
            <div className="text-center py-6 text-github-text-secondary text-sm">
              Run &quot;Compare&quot; first, then click &quot;✨ Review with AI&quot; to get an intelligent code review.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
