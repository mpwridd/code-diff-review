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
  param('path').matches(/^[a-zA-Z0-9_-]+\\.[a-zA-Z0-9]+$/),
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

const EXAMPLE_ICONS: Record<string, string> = {
  'Bug fix': '🔧',
  'Feature addition': '✨',
  'Refactor': '♻️',
  'Security fix': '🛡️',
  'Performance optimization': '🚀',
};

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
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="glass-strong border-b border-github-border" style={{ animation: 'slideDown 0.5s cubic-bezier(0.16,1,0.3,1)' }}>
        <div className="max-w-[1800px] mx-auto flex items-center justify-between px-6 py-4">
          <div className="flex items-center gap-4">
            <div className="relative group">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-500 via-purple-500 to-blue-500 flex items-center justify-center text-white font-bold text-lg shadow-lg shadow-purple-500/20 transition-all group-hover:shadow-purple-500/30 group-hover:scale-105" style={{ transition: 'all 0.3s cubic-bezier(0.16,1,0.3,1)' }}>
                {'⟨/⟩'}
              </div>
              <div className="absolute -inset-1 rounded-xl bg-gradient-to-br from-indigo-500 via-purple-500 to-blue-500 opacity-20 blur-md -z-10 animate-glow-pulse" />
            </div>
            <div>
              <h1 className="text-xl font-bold gradient-text">Code Diff Review</h1>
              <p className="text-xs text-txt-muted mt-0.5 tracking-wide">AI-Powered Code Review with Risk Analysis</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="kbd">
              <span className="mr-1.5 opacity-60">⌘</span> Ctrl + Enter to compare
            </span>
          </div>
        </div>
      </header>

      {/* Toolbar */}
      <div className="glass border-b border-github-border" style={{ animation: 'slideDown 0.5s cubic-bezier(0.16,1,0.3,1) 0.1s both' }}>
        <div className="max-w-[1800px] mx-auto px-6 py-3 flex flex-wrap items-center gap-3">
          {/* Language selector */}
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as Language)}
            className="input-premium text-sm font-mono"
          >
            {LANGUAGES.map(l => (
              <option key={l.value} value={l.value}>{l.label}</option>
            ))}
          </select>

          {/* Divider */}
          <div className="w-px h-6 bg-border-default" />

          {/* Example buttons */}
          <span className="text-xs text-txt-muted font-medium tracking-wide uppercase">Examples</span>
          {Object.keys(EXAMPLES).map((name, idx) => (
            <button
              key={name}
              onClick={() => loadExample(name)}
              className="btn-premium btn-ghost text-xs"
            >
              <span className="mr-1">{EXAMPLE_ICONS[name]}</span>
              {name}
            </button>
          ))}

          <div className="flex-1" />

          {/* File name inputs */}
          <div className="flex items-center gap-2">
            <input
              value={leftFile}
              onChange={e => setLeftFile(e.target.value)}
              placeholder="Original file"
              className="input-premium text-xs font-mono w-36"
            />
            <span className="text-txt-muted text-xs">→</span>
            <input
              value={rightFile}
              onChange={e => setRightFile(e.target.value)}
              placeholder="Modified file"
              className="input-premium text-xs font-mono w-36"
            />
          </div>

          {/* Compare button */}
          <button
            onClick={computeDiff}
            className="btn-premium btn-primary"
          >
            <span className="mr-1.5">⚡</span>
            Compare
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col max-w-[1800px] mx-auto w-full">
        {editorMode === 'edit' ? (
          /* Editor Mode */
          <div className="flex-1 flex gap-4 p-4 animate-fade-in">
            <div className="flex-1 flex flex-col glass rounded-xl overflow-hidden transition-all hover:border-border-hover" style={{ animation: 'slideUp 0.5s cubic-bezier(0.16,1,0.3,1) 0.15s both' }}>
              <div className="file-tab rounded-t-xl">
                <span className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-green-500/60" />
                  <span className="font-medium text-txt-secondary">{leftFile}</span>
                </span>
                <span className="text-xs text-txt-muted px-2 py-0.5 rounded-full bg-white/[0.03]">Original</span>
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
            <div className="flex-1 flex flex-col glass rounded-xl overflow-hidden transition-all hover:border-border-hover" style={{ animation: 'slideUp 0.5s cubic-bezier(0.16,1,0.3,1) 0.25s both' }}>
              <div className="file-tab rounded-t-xl">
                <span className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-blue-500/60" />
                  <span className="font-medium text-txt-secondary">{rightFile}</span>
                </span>
                <span className="text-xs text-txt-muted px-2 py-0.5 rounded-full bg-white/[0.03]">Modified</span>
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
          <div className="flex-1 flex flex-col animate-fade-in">
            {/* Diff Stats Bar */}
            <div className="px-6 py-2.5 flex items-center gap-4 border-b border-github-border bg-surface-1/50">
              <button
                onClick={() => setEditorMode('edit')}
                className="btn-premium btn-ghost text-xs"
              >
                <span className="mr-1">←</span> Back to editor
              </button>
              <div className="w-px h-4 bg-border-default" />
              <div className="flex items-center gap-2">
                <span className="stat-chip stat-added">
                  <span className="text-[10px]">+</span>{diffStats.added}
                </span>
                <span className="stat-chip stat-removed">
                  <span className="text-[10px]">−</span>{diffStats.removed}
                </span>
                <span className="stat-chip stat-modified">
                  <span className="text-[10px]">~</span>{diffStats.modified}
                </span>
              </div>
              <div className="flex-1" />
              <label className="flex items-center gap-2 text-xs text-txt-secondary cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={!showUnchanged}
                  onChange={() => setShowUnchanged(prev => !prev)}
                />
                Collapse unchanged
              </label>
              {!showUnchanged && (
                <select
                  value={contextLines}
                  onChange={e => setContextLines(Number(e.target.value))}
                  className="input-premium text-xs py-1"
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
                <div className="file-tab">
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-green-500/60" />
                    <span className="font-medium">{leftFile}</span>
                  </span>
                  <span className="text-xs text-txt-muted px-2 py-0.5 rounded-full bg-white/[0.03]">Original</span>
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
                <div className="file-tab">
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-blue-500/60" />
                    <span className="font-medium">{rightFile}</span>
                  </span>
                  <span className="text-xs text-txt-muted px-2 py-0.5 rounded-full bg-white/[0.03]">Modified</span>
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
      <div className="glass-strong border-t border-github-border" style={{ animation: 'slideUp 0.5s cubic-bezier(0.16,1,0.3,1) 0.2s both' }}>
        <div className="max-w-[1800px] mx-auto px-6 py-5">
          {/* Review Header */}
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500/20 to-indigo-500/20 border border-purple-500/20 flex items-center justify-center text-sm">
                  🤖
                </div>
                <h2 className="text-sm font-bold text-txt-primary tracking-wide">AI Code Review</h2>
              </div>
              {review && (
                <span className={`risk-badge ${getRiskColor(review.riskScore)}`}>
                  {getRiskEmoji(review.riskScore)} {review.riskScore} risk
                </span>
              )}
            </div>
            <button
              onClick={reviewCode}
              disabled={reviewLoading || (!leftCode && !rightCode)}
              className="btn-premium btn-ai"
            >
              {reviewLoading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Analyzing...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  ✨ Review with AI
                </span>
              )}
            </button>
          </div>

          {/* Streaming response */}
          {reviewLoading && streamingText && (
            <div className="mb-5 p-5 rounded-xl glass-card">
              <pre className="text-sm text-txt-primary whitespace-pre-wrap font-mono leading-relaxed streaming-cursor">
                {streamingText}
              </pre>
            </div>
          )}

          {/* Review Content */}
          {review && !reviewLoading && (
            <div className="animate-fade-in">
              {/* Summary */}
              <div className="mb-5 p-5 rounded-xl glass-card">
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-accent-glow border border-accent/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-xs">📋</span>
                  </div>
                  <p className="text-sm text-txt-primary leading-relaxed">{review.summary}</p>
                </div>
              </div>

              {/* Categories */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
                {REVIEW_CATEGORIES.map((catDef, catIdx) => {
                  const catData = review.categories?.find(c => c.category === catDef.key);
                  const count = catData?.items?.length ?? 0;
                  const isExpanded = expandedCategories.has(catDef.key);

                  return (
                    <div
                      key={catDef.key}
                      className="review-category"
                      style={{ animation: `slideUp 0.4s cubic-bezier(0.16,1,0.3,1) ${0.05 * catIdx}s both` }}
                    >
                      <button
                        onClick={() => toggleCategory(catDef.key)}
                        className="w-full px-4 py-3 flex items-center justify-between transition-colors hover:bg-white/[0.02]"
                      >
                        <span className="flex items-center gap-2.5 text-sm font-medium text-txt-primary">
                          <span className="text-base">{catDef.icon}</span>
                          <span>{catDef.label}</span>
                        </span>
                        <span className="flex items-center gap-2">
                          {count > 0 && (
                            <span className="text-[11px] font-bold bg-accent/10 text-accent-light border border-accent/20 rounded-full px-2 py-0.5">
                              {count}
                            </span>
                          )}
                          <span className="text-txt-muted text-[10px] transition-transform" style={{ transform: isExpanded ? 'rotate(0deg)' : 'rotate(0deg)' }}>
                            {isExpanded ? '▲' : '▼'}
                          </span>
                        </span>
                      </button>
                      {isExpanded && catData?.items && catData.items.length > 0 && (
                        <div className="border-t border-github-border">
                          {catData.items.map((item, idx) => (
                            <div key={idx} className="review-item">
                              <div className="flex items-start gap-3">
                                <span className={`risk-badge text-[10px] py-0 flex-shrink-0 mt-0.5 ${getRiskColor(item.severity)}`}>
                                  {item.severity}
                                </span>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-semibold text-txt-primary">{item.title}</p>
                                  <p className="text-xs text-txt-secondary mt-1.5 leading-relaxed">{item.description}</p>
                                  {item.lineRef && (
                                    <span className="inline-flex items-center gap-1 text-xs text-accent mt-2 font-mono">
                                      <span>📍</span> {item.lineRef}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      {isExpanded && (!catData?.items || catData.items.length === 0) && (
                        <div className="px-4 py-3 text-xs text-txt-muted border-t border-github-border flex items-center gap-2">
                          <span className="text-green-400">✓</span> No issues found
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
            <div className="text-center py-8">
              <div className="inline-flex items-center gap-3 px-6 py-3 rounded-xl bg-white/[0.02] border border-border-subtle">
                <span className="text-lg">💡</span>
                <span className="text-sm text-txt-muted">
                  Run <span className="text-txt-secondary font-medium">Compare</span> first, then click <span className="text-txt-secondary font-medium">✨ Review with AI</span> to get an intelligent code review.
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
