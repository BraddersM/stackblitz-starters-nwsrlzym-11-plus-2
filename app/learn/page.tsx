"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getPack } from "../../src/lib/content";
import type { TopicPack } from "../../src/types/content";

type Level = "beginner" | "intermediate" | "advanced" | "legendary";
type Mode = "training" | "practice" | "test";

type ProgressRecord = { bestScore: number; passed: boolean };

function progressKey(subject: string, topicId: string, level: Level) {
  return `progress:${subject}:${topicId}:${level}`;
}

function readProgress(subject: string, topicId: string, level: Level): ProgressRecord | null {
  try {
    const raw = localStorage.getItem(progressKey(subject, topicId, level));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.bestScore !== "number" || typeof parsed?.passed !== "boolean") return null;
    return parsed as ProgressRecord;
  } catch {
    return null;
  }
}

function writeProgress(subject: string, topicId: string, level: Level, update: ProgressRecord) {
  try {
    localStorage.setItem(progressKey(subject, topicId, level), JSON.stringify(update));
  } catch {
    // ignore
  }
}

function clampMode(m: string | null | undefined): Mode {
  if (m === "practice" || m === "test") return m;
  return "training";
}

function clampLevel(l: string | null | undefined): Level {
  if (l === "beginner" || l === "intermediate" || l === "advanced" || l === "legendary") return l;
  return "beginner";
}

function percent(correct: number, total: number) {
  if (total <= 0) return 0;
  return Math.round((correct / total) * 100);
}

function isMCQ(q: any): q is { choices: string[]; correctAnswer: string } {
  return Array.isArray(q?.choices);
}

function normalize(s: string) {
  return String(s ?? "").trim().toLowerCase();
}

function xpForLevel(level: Level) {
  const map: Record<Level, number> = {
    beginner: 50,
    intermediate: 100,
    advanced: 150,
    legendary: 250,
  };
  return map[level];
}

/** Deterministic shuffle to avoid randomness during render */
function hashStringToUint32(input: string) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(arr: T[], seedStr: string): T[] {
  const seed = hashStringToUint32(seedStr);
  const rand = mulberry32(seed);
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Timer helpers */
function secondsForLevel(level: Level) {
  // You can tweak these any time
  switch (level) {
    case "beginner":
      return 15 * 60;
    case "intermediate":
      return 12 * 60;
    case "advanced":
      return 10 * 60;
    case "legendary":
      return 8 * 60;
  }
}

function fmtTime(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${mm}:${String(ss).padStart(2, "0")}`;
}

export default function LearnPage() {
  const sp = useSearchParams();

  // Hydration-safe: don’t render real UI until mounted
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const subject = (sp.get("subject") ?? "maths").toString();
  const topicId = (sp.get("topicId") ?? "").toString();
  const level = clampLevel(sp.get("level"));
  const mode = clampMode(sp.get("mode"));

  const pack = useMemo<TopicPack | null>(() => getPack(subject, topicId, level), [subject, topicId, level]);

  // Step 3: 10–15 test questions, deterministic shuffle, unique ids for repeats
  const questions = useMemo(() => {
    if (!pack) return [];

    if (mode !== "test") return pack.practice ?? [];

    const base = pack.test ?? [];
    if (base.length === 0) return [];

    const MIN = 10;
    const MAX = 15;
    const seedStr = `${subject}:${topicId}:${level}:test`;

    if (base.length >= MIN) {
      return seededShuffle(base, seedStr).slice(0, MAX);
    }

    const expanded: typeof base = [];
    let counter = 0;

    while (expanded.length < MIN) {
      const shuffled = seededShuffle(base, `${seedStr}:round:${counter}`);
      for (const q of shuffled) {
        expanded.push({
          ...(q as any),
          id: `${(q as any).id}_copy_${counter++}`,
        });
        if (expanded.length >= MIN) break;
      }
    }

    return seededShuffle(expanded, `${seedStr}:expanded`).slice(0, MAX);
  }, [pack, mode, subject, topicId, level]);

  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);

  const [finished, setFinished] = useState(false);
  const [result, setResult] = useState<{ correct: number; total: number; pct: number; passed: boolean } | null>(null);
  const [xpAwarded, setXpAwarded] = useState<number>(0);

  /** ✅ Timer state (only used for test mode) */
  const initialSeconds = secondsForLevel(level);
  const [timeLeft, setTimeLeft] = useState<number>(initialSeconds);

  const intervalRef = useRef<number | null>(null);

  // Reset timer when (subject/topic/level/mode) changes OR when you restart
  useEffect(() => {
    setTimeLeft(secondsForLevel(level));
    // Clear interval when changing screen
    if (intervalRef.current) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, [subject, topicId, level, mode]);

  // Start/stop timer based on mode + finished
  useEffect(() => {
    if (!mounted) return;

    // Only run timer in test mode while not finished and there are questions
    if (mode !== "test" || finished || questions.length === 0) {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    // Ensure only one interval
    if (intervalRef.current) return;

    intervalRef.current = window.setInterval(() => {
      setTimeLeft((t) => t - 1);
    }, 1000);

    return () => {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [mounted, mode, finished, questions.length]);

  // Auto-submit when timer hits 0
  useEffect(() => {
    if (!mounted) return;
    if (mode !== "test") return;
    if (finished) return;
    if (questions.length === 0) return;

    if (timeLeft <= 0) {
      // stop interval
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      // finish
      setFinished(true);
      finalizeAndSaveIfTest();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, mounted, mode, finished, questions.length]);

  // During SSR + first hydration, return stable markup
  if (!mounted) {
    return (
      <main style={{ maxWidth: 980, margin: "0 auto", padding: 24, fontFamily: "system-ui" }}>
        <div style={{ opacity: 0.7 }}>Loading…</div>
      </main>
    );
  }

  const current = questions[idx];
  const total = questions.length;

  if (!pack) {
    return (
      <main style={{ maxWidth: 900, margin: "0 auto", padding: 24, fontFamily: "system-ui" }}>
        <p style={{ fontWeight: 700 }}>Pack not found for: {subject}/{topicId}/{level}</p>
        <Link href="/" style={{ textDecoration: "none" }}>
          ← Back
        </Link>
      </main>
    );
  }

  function setAnswer(val: string) {
    if (!current?.id) return;
    setAnswers((prev) => ({ ...prev, [current.id]: val }));
  }

  function computeScore() {
    let correct = 0;
    for (const q of questions) {
      const a = answers[q.id] ?? "";
      const expected = String((q as any).correctAnswer ?? "");
      if (normalize(a) === normalize(expected)) correct += 1;
    }
    return { correct, total: questions.length, pct: percent(correct, questions.length) };
  }

  function finalizeAndSaveIfTest() {
    const { correct, total, pct } = computeScore();
    const passed = mode === "test" ? pct >= 80 : false;

    setResult({ correct, total, pct, passed });

    if (mode !== "test") return;

    const existing = readProgress(subject, topicId, level);
    const bestScore = Math.max(existing?.bestScore ?? 0, pct);
    const wasPassedBefore = !!existing?.passed;

    writeProgress(subject, topicId, level, { bestScore, passed: wasPassedBefore ? true : passed });

    if (passed && !wasPassedBefore) {
      const reward = xpForLevel(level);
      const currentXP = Number(localStorage.getItem("totalXP") ?? 0);
      localStorage.setItem("totalXP", String(currentXP + reward));
      setXpAwarded(reward);
    } else {
      setXpAwarded(0);
    }
  }

  function next() {
    setShowHint(false);
    setShowSolution(false);

    if (idx + 1 >= total) {
      // stop timer if any
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      setFinished(true);
      finalizeAndSaveIfTest();
      return;
    }
    setIdx((n) => n + 1);
  }

  function prev() {
    setShowHint(false);
    setShowSolution(false);
    setIdx((n) => Math.max(0, n - 1));
  }

  function restart() {
    // stop timer if any
    if (intervalRef.current) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setIdx(0);
    setAnswers({});
    setFinished(false);
    setResult(null);
    setXpAwarded(0);
    setShowHint(false);
    setShowSolution(false);
    setTimeLeft(secondsForLevel(level));
  }

  const answerValue = current?.id ? answers[current.id] ?? "" : "";
  const progressText = total > 0 ? `Question ${idx + 1} of ${total}` : "No questions";

  const trainingHref = `/learn?subject=${encodeURIComponent(subject)}&topicId=${encodeURIComponent(
    topicId
  )}&level=${encodeURIComponent(level)}&mode=training`;
  const practiceHref = `/learn?subject=${encodeURIComponent(subject)}&topicId=${encodeURIComponent(
    topicId
  )}&level=${encodeURIComponent(level)}&mode=practice`;
  const testHref = `/learn?subject=${encodeURIComponent(subject)}&topicId=${encodeURIComponent(
    topicId
  )}&level=${encodeURIComponent(level)}&mode=test`;

  const lowTime = mode === "test" && !finished && timeLeft <= 120; // last 2 minutes

  return (
    <main style={{ maxWidth: 980, margin: "0 auto", padding: 24, fontFamily: "system-ui" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
        <div>
          <div style={{ fontSize: 12, opacity: 0.7, textTransform: "uppercase" }}>
            {pack.subject} · {pack.level}
          </div>
          <h1 style={{ fontSize: 24, fontWeight: 800, margin: "4px 0 0" }}>{pack.topicTitle}</h1>
          <div style={{ marginTop: 6, opacity: 0.85 }}>
            Mode: <b>{mode}</b>
          </div>
        </div>

        <Link href="/" style={{ textDecoration: "none" }}>
          ← Back
        </Link>
      </div>

      {/* ✅ Timer display (Test mode only) */}
      {mode === "test" ? (
        <section
          style={{
            marginTop: 12,
            padding: 12,
            borderRadius: 14,
            border: "1px solid #ddd",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div style={{ fontWeight: 800 }}>⏱ Time left</div>
          <div style={{ fontSize: 18, fontWeight: 900, color: lowTime ? "#b91c1c" : "inherit" }}>
            {fmtTime(timeLeft)}
          </div>
        </section>
      ) : null}

      {mode === "training" && (
        <section style={{ marginTop: 14, border: "1px solid #ddd", borderRadius: 14, padding: 16 }}>
          <div style={{ fontWeight: 800 }}>Training</div>
          <div style={{ marginTop: 6, opacity: 0.9 }}>{pack.intro?.keyRule ?? ""}</div>

          {pack.intro?.whatYouWillLearn?.length ? (
            <ul style={{ marginTop: 10 }}>
              {pack.intro.whatYouWillLearn.map((x: string) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          ) : null}

          {pack.workedExamples?.length ? (
            <div style={{ marginTop: 10 }}>
              <div style={{ fontWeight: 750, marginBottom: 6 }}>Worked examples</div>
              <div style={{ display: "grid", gap: 10 }}>
                {pack.workedExamples.slice(0, 2).map((ex: any) => (
                  <div key={ex.title} style={{ border: "1px solid #eee", borderRadius: 12, padding: 12 }}>
                    <div style={{ fontWeight: 700 }}>{ex.title}</div>
                    <div style={{ marginTop: 6 }}>{ex.prompt}</div>
                    {Array.isArray(ex.steps) ? (
                      <ol style={{ marginTop: 8 }}>
                        {ex.steps.map((s: string, i: number) => (
                          <li key={`${ex.title}-${i}`}>{s}</li>
                        ))}
                      </ol>
                    ) : null}
                    <div style={{ marginTop: 6, fontWeight: 700 }}>Answer: {ex.answer}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12 }}>
            <Link
              href={practiceHref}
              style={{
                padding: "10px 12px",
                borderRadius: 10,
                border: "1px solid #ccc",
                textDecoration: "none",
                color: "inherit",
              }}
            >
              Go to Practice →
            </Link>

            <Link
              href={testHref}
              style={{
                padding: "10px 12px",
                borderRadius: 10,
                border: "1px solid #ccc",
                textDecoration: "none",
                color: "inherit",
              }}
            >
              Go to Test →
            </Link>
          </div>
        </section>
      )}

      <section style={{ marginTop: 14, border: "1px solid #ddd", borderRadius: 14, padding: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <div style={{ fontWeight: 800 }}>{mode === "test" ? "Test" : "Practice"}</div>
          <div style={{ fontSize: 12, opacity: 0.75 }}>{progressText}</div>
        </div>

        {total === 0 ? (
          <p style={{ marginTop: 10 }}>No questions found in this pack.</p>
        ) : finished ? (
          <div style={{ marginTop: 12 }}>
            <div style={{ fontSize: 18, fontWeight: 800 }}>
              Score: {result?.pct ?? 0}% ({result?.correct ?? 0}/{result?.total ?? 0})
            </div>

            {mode === "test" ? (
              <div style={{ marginTop: 8, fontWeight: 700 }}>
                {result?.passed ? "✅ Passed! Next level unlocked." : "❌ Not passed yet — try again."}
                <div style={{ marginTop: 6, opacity: 0.85 }}>
                  You need <b>80%</b> to unlock the next level.
                </div>
              </div>
            ) : (
              <div style={{ marginTop: 8, opacity: 0.85 }}>Practice complete — ready for the test?</div>
            )}

            {mode === "test" && xpAwarded > 0 ? (
              <div
                style={{
                  marginTop: 14,
                  padding: 14,
                  borderRadius: 14,
                  border: "1px solid #f2d38b",
                  background: "#fff6d9",
                  fontWeight: 900,
                  fontSize: 18,
                  animation: "pop 250ms ease-out",
                }}
              >
                🎉 Level Up! +{xpAwarded} XP
              </div>
            ) : null}

            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 12 }}>
              <button
                onClick={restart}
                style={{ padding: "10px 12px", borderRadius: 10, border: "1px solid #ccc", background: "#fff" }}
              >
                Restart {mode === "test" ? "test" : "practice"}
              </button>

              <Link
                href={trainingHref}
                style={{
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: "1px solid #ccc",
                  textDecoration: "none",
                  color: "inherit",
                  background: "#fff",
                }}
              >
                Back to Training
              </Link>

              {mode !== "test" ? (
                <Link
                  href={testHref}
                  style={{
                    padding: "10px 12px",
                    borderRadius: 10,
                    border: "1px solid #ccc",
                    textDecoration: "none",
                    color: "inherit",
                    background: "#fff",
                  }}
                >
                  Take the Test →
                </Link>
              ) : null}

              <Link href="/" style={{ padding: "10px 12px", borderRadius: 10, textDecoration: "none" }}>
                Home →
              </Link>
            </div>

            <style>{`
              @keyframes pop {
                from { transform: scale(0.95); opacity: 0; }
                to { transform: scale(1); opacity: 1; }
              }
            `}</style>
          </div>
        ) : (
          <div style={{ marginTop: 12 }}>
            <div style={{ fontSize: 16, fontWeight: 750 }}>{(current as any).prompt}</div>

            <div style={{ marginTop: 12 }}>
              {isMCQ(current) ? (
                <div style={{ display: "grid", gap: 8 }}>
                  {(current as any).choices.map((c: string) => {
                    const selected = answerValue === c;
                    return (
                      <button
                        key={c}
                        onClick={() => setAnswer(c)}
                        style={{
                          textAlign: "left",
                          padding: "10px 12px",
                          borderRadius: 10,
                          border: "1px solid #ccc",
                          background: selected ? "#eef6ff" : "#fff",
                        }}
                      >
                        {c}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <input
                    value={answerValue}
                    onChange={(e) => setAnswer(e.target.value)}
                    placeholder="Type your answer…"
                    style={{
                      flex: 1,
                      padding: "10px 12px",
                      borderRadius: 10,
                      border: "1px solid #ccc",
                    }}
                  />
                  <button
                    onClick={() => setAnswer("")}
                    style={{ padding: "10px 12px", borderRadius: 10, border: "1px solid #ccc", background: "#fff" }}
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>

            {mode !== "test" ? (
              <div style={{ marginTop: 12, display: "flex", flexWrap: "wrap", gap: 10 }}>
                <button
                  onClick={() => setShowHint((v) => !v)}
                  style={{ padding: "10px 12px", borderRadius: 10, border: "1px solid #ccc", background: "#fff" }}
                >
                  {showHint ? "Hide hint" : "Show hint"}
                </button>

                <button
                  onClick={() => setShowSolution((v) => !v)}
                  style={{ padding: "10px 12px", borderRadius: 10, border: "1px solid #ccc", background: "#fff" }}
                >
                  {showSolution ? "Hide steps" : "Show steps"}
                </button>
              </div>
            ) : null}

            {showHint && Array.isArray((current as any).hints) ? (
              <div style={{ marginTop: 10, border: "1px dashed #ccc", borderRadius: 12, padding: 12 }}>
                <div style={{ fontWeight: 750 }}>Hint</div>
                <ul style={{ marginTop: 6 }}>
                  {(current as any).hints.map((h: string, i: number) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {showSolution && Array.isArray((current as any).solutionSteps) ? (
              <div style={{ marginTop: 10, border: "1px dashed #ccc", borderRadius: 12, padding: 12 }}>
                <div style={{ fontWeight: 750 }}>Worked steps</div>
                <ol style={{ marginTop: 6 }}>
                  {(current as any).solutionSteps.map((s: string, i: number) => (
                    <li key={i}>{s}</li>
                  ))}
                </ol>
                <div style={{ marginTop: 6, fontWeight: 750 }}>Answer: {(current as any).correctAnswer}</div>
              </div>
            ) : null}

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
              <button
                onClick={prev}
                disabled={idx === 0}
                style={{
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: "1px solid #ccc",
                  background: "#fff",
                  opacity: idx === 0 ? 0.6 : 1,
                }}
              >
                ← Previous
              </button>

              <button
                onClick={next}
                style={{ padding: "10px 12px", borderRadius: 10, border: "1px solid #ccc", background: "#fff" }}
              >
                {idx + 1 >= total ? "Finish" : "Next →"}
              </button>
            </div>

            {mode === "test" ? (
              <div style={{ marginTop: 10, fontSize: 12, opacity: 0.7 }}>
                Tip: In Test mode there are no hints. Pass (≥ 80%) to unlock the next level and earn XP.
              </div>
            ) : null}
          </div>
        )}
      </section>

      <section style={{ marginTop: 14, display: "flex", gap: 10, flexWrap: "wrap" }}>
        <Link
          href={trainingHref}
          style={{
            padding: "10px 12px",
            borderRadius: 10,
            border: "1px solid #ccc",
            textDecoration: "none",
            color: "inherit",
            background: mode === "training" ? "#eef6ff" : "#fff",
          }}
        >
          Training
        </Link>

        <Link
          href={practiceHref}
          style={{
            padding: "10px 12px",
            borderRadius: 10,
            border: "1px solid #ccc",
            textDecoration: "none",
            color: "inherit",
            background: mode === "practice" ? "#eef6ff" : "#fff",
          }}
        >
          Practice
        </Link>

        <Link
          href={testHref}
          style={{
            padding: "10px 12px",
            borderRadius: 10,
            border: "1px solid #ccc",
            textDecoration: "none",
            color: "inherit",
            background: mode === "test" ? "#eef6ff" : "#fff",
          }}
        >
          Test
        </Link>
      </section>
    </main>
  );
}