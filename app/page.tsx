"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { listTopics } from "../src/lib/content";

type Level = "beginner" | "intermediate" | "advanced" | "legendary";
const LEVELS: Level[] = ["beginner", "intermediate", "advanced", "legendary"];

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

function isUnlocked(subject: string, topicId: string, level: Level): boolean {
  if (level === "beginner") return true;

  const prev: Record<Exclude<Level, "beginner">, Level> = {
    intermediate: "beginner",
    advanced: "intermediate",
    legendary: "advanced",
  };

  const prevLevel = prev[level];
  const prevProg = readProgress(subject, topicId, prevLevel);
  return !!prevProg?.passed;
}

function levelLabel(level: Level) {
  switch (level) {
    case "beginner":
      return "Beginner";
    case "intermediate":
      return "Intermediate";
    case "advanced":
      return "Advanced";
    case "legendary":
      return "Legendary";
  }
}

function clearAllProgressAndXP() {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k) continue;
    if (k.startsWith("progress:") || k === "totalXP") keys.push(k);
  }
  keys.forEach((k) => localStorage.removeItem(k));
}

function getBadges(xp: number) {
  return [
    { name: "🥉 Bronze Scholar", threshold: 100, unlocked: xp >= 100 },
    { name: "🥈 Silver Scholar", threshold: 300, unlocked: xp >= 300 },
    { name: "🥇 Gold Scholar", threshold: 700, unlocked: xp >= 700 },
    { name: "👑 11+ Master", threshold: 1500, unlocked: xp >= 1500 },
  ];
}

export default function Home() {
  const topics = useMemo(() => listTopics(), []);

  const [mounted, setMounted] = useState(false);
  const [tick, setTick] = useState(0);
  const [xp, setXP] = useState(0);

  // Mark mounted (prevents SSR/CSR mismatch)
  useEffect(() => setMounted(true), []);

  // Read XP only after mount (and after resets)
  useEffect(() => {
    if (!mounted) return;
    const storedXP = Number(localStorage.getItem("totalXP") ?? 0);
    setXP(storedXP);
  }, [mounted, tick]);

  function onResetAll() {
    const ok = window.confirm("Reset ALL progress and XP? This will lock levels again.");
    if (!ok) return;
    clearAllProgressAndXP();
    setTick((t) => t + 1);
  }

  function onResetTopic(subject: string, topicId: string, topicTitle: string) {
    const ok = window.confirm(`Reset progress for "${topicTitle}"?`);
    if (!ok) return;
    LEVELS.forEach((lvl) => localStorage.removeItem(progressKey(subject, topicId, lvl)));
    setTick((t) => t + 1);
  }

  const badges = getBadges(xp);
  const nextBadge = badges.find((b) => !b.unlocked);
  const progressToNext = nextBadge ? Math.min(100, Math.round((xp / nextBadge.threshold) * 100)) : 100;

  // ✅ Hydration-safe: render stable UI until mounted
  if (!mounted) {
    return (
      <main style={{ maxWidth: 1000, margin: "0 auto", padding: 24, fontFamily: "system-ui" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800 }}>11+ Practice</h1>
            <div style={{ marginTop: 6, opacity: 0.8 }}>Loading your progress…</div>
          </div>
          <button
            disabled
            style={{
              padding: "10px 12px",
              borderRadius: 10,
              border: "1px solid #ccc",
              background: "#fff",
              opacity: 0.6,
            }}
          >
            Reset All
          </button>
        </div>

        <section
          style={{
            marginTop: 16,
            padding: 16,
            border: "1px solid #ddd",
            borderRadius: 14,
            background: "#f9fafc",
          }}
        >
          <div style={{ fontSize: 22, fontWeight: 900 }}>XP: …</div>
          <div style={{ marginTop: 8, opacity: 0.7 }}>Badges loading…</div>
        </section>

        <div style={{ marginTop: 20, display: "grid", gap: 14 }}>
          {topics.map((t) => (
            <div
              key={`${t.subject}:${t.topicId}`}
              style={{
                border: "1px solid #ddd",
                borderRadius: 14,
                padding: 16,
                background: "#fff",
                opacity: 0.9,
              }}
            >
              <div style={{ fontSize: 12, opacity: 0.7, textTransform: "uppercase" }}>{t.subject}</div>
              <div style={{ fontSize: 18, fontWeight: 800, marginTop: 2 }}>{t.topicTitle}</div>

              <div style={{ marginTop: 10, display: "flex", gap: 10, flexWrap: "wrap" }}>
                {LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    disabled
                    style={{
                      padding: "8px 12px",
                      borderRadius: 10,
                      border: "1px solid #ccc",
                      background: "#f3f3f3",
                      opacity: 0.7,
                      cursor: "not-allowed",
                    }}
                  >
                    {levelLabel(lvl)}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 1000, margin: "0 auto", padding: 24, fontFamily: "system-ui" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800 }}>11+ Practice</h1>
          <div style={{ marginTop: 6, opacity: 0.8 }}>Pass tests (≥ 80%) to unlock levels and earn XP.</div>
        </div>

        <button
          onClick={onResetAll}
          style={{
            padding: "10px 12px",
            borderRadius: 10,
            border: "1px solid #ccc",
            background: "#fff",
            cursor: "pointer",
            whiteSpace: "nowrap",
          }}
        >
          Reset All
        </button>
      </div>

      {/* XP + Badges */}
      <section
        style={{
          marginTop: 16,
          padding: 16,
          border: "1px solid #ddd",
          borderRadius: 14,
          background: "#f9fafc",
        }}
      >
        <div style={{ fontSize: 22, fontWeight: 900 }}>XP: {xp}</div>

        {nextBadge ? (
          <div style={{ marginTop: 8 }}>
            <div style={{ fontSize: 14 }}>
              Next badge: <b>{nextBadge.name}</b> at {nextBadge.threshold} XP
            </div>

            <div
              style={{
                marginTop: 6,
                height: 10,
                background: "#e5e7eb",
                borderRadius: 6,
                overflow: "hidden",
              }}
            >
              <div style={{ width: `${progressToNext}%`, height: "100%", background: "#4f46e5" }} />
            </div>
          </div>
        ) : (
          <div style={{ marginTop: 8, fontWeight: 700 }}>All badges unlocked! 🎉</div>
        )}

        <div style={{ marginTop: 12, display: "flex", gap: 12, flexWrap: "wrap" }}>
          {badges.map((b) => (
            <div
              key={b.name}
              style={{
                padding: "6px 10px",
                borderRadius: 10,
                border: "1px solid #ccc",
                background: b.unlocked ? "#fff" : "#f3f4f6",
                opacity: b.unlocked ? 1 : 0.6,
              }}
            >
              {b.name}
            </div>
          ))}
        </div>
      </section>

      {/* Topics */}
      <div style={{ marginTop: 20, display: "grid", gap: 14 }}>
        {topics.map((t) => (
          <div
            key={`${t.subject}:${t.topicId}`}
            style={{
              border: "1px solid #ddd",
              borderRadius: 14,
              padding: 16,
              background: "#fff",
            }}
          >
            <div style={{ fontSize: 12, opacity: 0.7, textTransform: "uppercase" }}>{t.subject}</div>
            <div style={{ fontSize: 18, fontWeight: 800, marginTop: 2 }}>{t.topicTitle}</div>

            <div style={{ marginTop: 10, display: "flex", gap: 10, flexWrap: "wrap" }}>
              {LEVELS.map((lvl) => {
                const unlocked = isUnlocked(t.subject, t.topicId, lvl);

                const href = `/learn?subject=${encodeURIComponent(t.subject)}&topicId=${encodeURIComponent(
                  t.topicId
                )}&level=${encodeURIComponent(lvl)}&mode=training`;

                if (!unlocked) {
                  return (
                    <button
                      key={lvl}
                      disabled
                      title="Locked — pass the previous level to unlock"
                      style={{
                        padding: "8px 12px",
                        borderRadius: 10,
                        border: "1px solid #ccc",
                        background: "#f3f3f3",
                        opacity: 0.7,
                        cursor: "not-allowed",
                      }}
                    >
                      🔒 {levelLabel(lvl)}
                    </button>
                  );
                }

                return (
                  <Link
                    key={lvl}
                    href={href}
                    style={{
                      padding: "8px 12px",
                      borderRadius: 10,
                      border: "1px solid #ccc",
                      textDecoration: "none",
                      color: "inherit",
                      background: "#fff",
                    }}
                  >
                    {levelLabel(lvl)}
                  </Link>
                );
              })}
            </div>

            <div style={{ marginTop: 12 }}>
              <button
                onClick={() => onResetTopic(t.subject, t.topicId, t.topicTitle)}
                style={{
                  padding: "6px 10px",
                  borderRadius: 10,
                  border: "1px solid #ccc",
                  background: "#fff",
                  cursor: "pointer",
                }}
              >
                Reset Topic
              </button>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}