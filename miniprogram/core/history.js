function day(t) {
  return new Date(t + 8 * 3600000).toISOString().slice(0, 10);
}
function filter(
  records,
  { kind = "all", start = "", end = "", onlyWrong = false },
) {
  return records
    .filter(
      (a) =>
        (kind === "all" || a.kind === kind) &&
        (!start || day(a.createdAt) >= start) &&
        (!end || day(a.createdAt) <= end) &&
        (!onlyWrong || a.rows.some((r) => !r.correct)),
    )
    .sort((a, b) => b.createdAt - a.createdAt);
}
function activity(state, now) {
  const days = Array.from({ length: 7 }, (_, i) =>
    day(now - (6 - i) * 86400000),
  );
  const events = state.attempts.concat(state.wordEvents || []);
  const counts = days.map((date) => ({
    date,
    count: events.filter((a) => day(a.createdAt) === date).length,
  }));
  const max = Math.max(1, ...counts.map((x) => x.count));
  return counts.map((x) => ({
    ...x,
    width: Math.round((x.count / max) * 100),
  }));
}
module.exports = { day, filter, activity };
