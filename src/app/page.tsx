"use client";

import { useEffect, useMemo, useState } from "react";

type Candidate = {
  name: string;
  party: string;
  voteShare: number;
};

type ElectionRecord = {
  _id: string;
  constituency: string;
  zone: string;
  confidence: "Clean Sweep" | "Lean" | "Toss-ups" | string;
  winnerParty: string;
  summary: string;
  candidates: Candidate[];
};

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";
const ZONES = ["All 234", "North", "East", "West", "Centre", "South"];
const CHIPS = ["DMK+", "NDA", "TVK", "NTK", "Clean Sweep", "Lean", "Toss-ups"];
const PARTY_COLORS = ["#dc2626", "#16a34a", "#eab308", "#6b7280"];

export default function Home() {
  const [records, setRecords] = useState<ElectionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>("");
  const [selectedZone, setSelectedZone] = useState("All 234");
  const [searchText, setSearchText] = useState("");
  const [selectedChip, setSelectedChip] = useState<string | null>(null);

  const loadRecords = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_BASE_URL}/api/elections`, {
        cache: "no-store",
      });
      if (!response.ok) {
        throw new Error("Unable to load records from server.");
      }
      const data = (await response.json()) as ElectionRecord[];
      setRecords(data);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to load records from server.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadRecords();
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const zoneCounts = useMemo(
    () =>
      ZONES.map((zoneLabel) => {
        if (zoneLabel === "All 234") return records.length;
        return records.filter(
          (record) => record.zone.toLowerCase() === zoneLabel.toLowerCase(),
        ).length;
      }),
    [records],
  );

  const filteredRecords = useMemo(() => {
    let items = [...records];

    if (selectedZone !== "All 234") {
      items = items.filter(
        (record) => record.zone.toLowerCase() === selectedZone.toLowerCase(),
      );
    }

    if (searchText.trim()) {
      const query = searchText.toLowerCase();
      items = items.filter(
        (record) =>
          record.constituency.toLowerCase().includes(query) ||
          record.candidates.some((candidate) =>
            candidate.name.toLowerCase().includes(query),
          ),
      );
    }

    if (selectedChip) {
      if (["Clean Sweep", "Lean", "Toss-ups"].includes(selectedChip)) {
        items = items.filter((record) => record.confidence === selectedChip);
      } else {
        items = items.filter(
          (record) =>
            record.winnerParty === selectedChip ||
            record.candidates.some((candidate) => candidate.party === selectedChip),
        );
      }
    }

    return items;
  }, [records, searchText, selectedChip, selectedZone]);

  const topParties = useMemo(() => {
    const partyMap = new Map<string, number>();
    records.forEach((record) => {
      partyMap.set(record.winnerParty, (partyMap.get(record.winnerParty) ?? 0) + 1);
    });
    return Array.from(partyMap.entries())
      .map(([party, seats]) => ({ party, seats }))
      .sort((a, b) => b.seats - a.seats)
      .slice(0, 4);
  }, [records]);

  const confidenceCounts = useMemo(() => {
    return {
      clean: records.filter((r) => r.confidence === "Clean Sweep").length,
      lean: records.filter((r) => r.confidence === "Lean").length,
      tossups: records.filter((r) => r.confidence === "Toss-ups").length,
    };
  }, [records]);

  const totalVotes = useMemo(
    () =>
      records.reduce(
        (sum, record) =>
          sum + record.candidates.reduce((rowSum, c) => rowSum + c.voteShare, 0),
        0,
      ),
    [records],
  );

  return (
    <main className="min-h-screen bg-white px-5 py-6 text-zinc-900">
      <div className="mx-auto w-full max-w-6xl space-y-4">
        <section className="rounded-xl border border-zinc-200 bg-white p-5">
          <div className="text-center">
            <h1 className="text-4xl font-extrabold">
              <span className="text-blue-700">Vote</span>
              <span className="text-fuchsia-700">Matrix</span>
            </h1>
            <p className="text-[11px] font-semibold tracking-[0.22em] text-zinc-500">
              AI-POWERED ELECTION INTELLIGENCE
            </p>
            <span className="mt-3 inline-flex rounded-full border border-amber-300 bg-amber-50 px-4 py-1 text-xs font-semibold text-amber-900">
              POLLING: APRIL 23, 2026
            </span>
            <h2 className="mt-3 text-5xl font-bold leading-tight">
              <span className="text-red-700">Tamil Nadu </span>
              <span>2026 Assembly Election </span>
              <span className="text-red-700">AI Prediction</span>
            </h2>
            <p className="mt-1 text-zinc-600">
              1 State - {records.length || 234} Seats -{" "}
              {(totalVotes > 0 ? totalVotes / 100 : 5.67).toFixed(2)} Cr Voters
            </p>
          </div>

          <p className="mt-5 text-center text-xs font-semibold tracking-[0.2em] text-zinc-500">
            SEAT PREDICTIONS
          </p>
          <div className="mt-2 grid gap-3 md:grid-cols-4">
            {(topParties.length
              ? topParties
              : [
                  { party: "DMK+", seats: 197 },
                  { party: "NDA", seats: 35 },
                  { party: "TVK", seats: 2 },
                  { party: "NTK", seats: 0 },
                ]
            ).map((item, index) => (
              <article
                key={item.party}
                className="rounded-xl border border-zinc-200 bg-white p-4 text-center"
              >
                <p className="text-4xl font-bold" style={{ color: PARTY_COLORS[index] }}>
                  {item.seats}
                </p>
                <p className="text-xs font-semibold uppercase text-zinc-600">
                  {item.party}
                </p>
                <p className="text-xs text-zinc-500">
                  {Math.max(0, item.seats - 10)} - {item.seats + 3}
                </p>
              </article>
            ))}
          </div>

          <p className="mt-5 text-center text-xs font-semibold tracking-[0.2em] text-zinc-500">
            CONFIDENCE BREAKDOWN
          </p>
          <div className="mt-2 grid gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center text-emerald-800">
              <p className="text-4xl font-bold">{confidenceCounts.clean || 180}</p>
              <p className="text-xs font-semibold uppercase">Clean Sweep</p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-center text-amber-800">
              <p className="text-4xl font-bold">{confidenceCounts.lean || 12}</p>
              <p className="text-xs font-semibold uppercase">Lean</p>
            </div>
            <div className="rounded-xl border border-orange-200 bg-orange-50 p-4 text-center text-orange-800">
              <p className="text-4xl font-bold">{confidenceCounts.tossups || 42}</p>
              <p className="text-xs font-semibold uppercase">Toss-ups</p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
          <div className="flex flex-wrap gap-2">
            {ZONES.map((zone, index) => (
              <button
                key={zone}
                className={`rounded-full px-4 py-2 text-sm ${
                  selectedZone === zone
                    ? "bg-zinc-900 text-white"
                    : "bg-white text-zinc-600"
                }`}
                onClick={() => setSelectedZone(zone)}
              >
                {zone} ({zoneCounts[index] ?? 0})
              </button>
            ))}
          </div>

          <input
            type="text"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="Search candidate or constituency..."
            className="mt-3 w-full rounded-full border border-zinc-300 bg-white px-4 py-2 text-sm outline-none"
          />

          <div className="mt-3 flex flex-wrap gap-2">
            {CHIPS.map((chip) => (
              <button
                key={chip}
                className={`rounded-full border px-3 py-1 text-xs ${
                  selectedChip === chip
                    ? "border-zinc-800 bg-zinc-800 text-white"
                    : "border-zinc-200 bg-white text-zinc-600"
                }`}
                onClick={() => setSelectedChip(selectedChip === chip ? null : chip)}
              >
                {chip}
              </button>
            ))}
          </div>

        </section>

        <p className="text-xs text-zinc-500">
          Showing {filteredRecords.length} of {records.length}
        </p>

        {loading ? <p className="text-sm text-zinc-500">Loading records...</p> : null}
        {error ? <p className="text-sm text-red-600">{error}</p> : null}

        <div className="grid gap-4 md:grid-cols-2">
          {filteredRecords.map((record) => (
            <article
              key={record._id}
              className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-xl font-semibold">{record.constituency}</h2>
                  <p className="text-xs text-zinc-500">
                    {record.zone} TN · {record.winnerParty}
                  </p>
                </div>
                <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-600">
                  {record.winnerParty}
                </span>
              </div>

              <div className="mt-4 space-y-3">
                {record.candidates.slice(0, 3).map((candidate, index) => (
                  <div key={`${record._id}-${candidate.name}-${index}`}>
                    <div className="mb-1 flex justify-between text-sm">
                      <p className="font-medium">{candidate.name}</p>
                      <p>{candidate.voteShare}%</p>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-200">
                      <div
                        className={`h-2 rounded-full ${
                          index === 0
                            ? "bg-red-500"
                            : index === 1
                              ? "bg-green-600"
                              : "bg-yellow-400"
                        }`}
                        style={{ width: `${Math.min(candidate.voteShare, 100)}%` }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-zinc-500">{candidate.party}</p>
                  </div>
                ))}
              </div>

              <p className="mt-4 rounded-xl bg-zinc-50 p-3 text-xs text-zinc-600">
                {record.summary}
              </p>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
