// Calcul commun des horaires des séances, sans déduire une participation.
window.CFPLearnerSessions = (() => {
  function startInstant(session, timeZone = "Africa/Casablanca") {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(session.date) ||
      !/^\d{2}:\d{2}$/.test(session.startTime)
    )
      return null;
    const [year, month, day] = session.date.split("-").map(Number),
      [hour, minute] = session.startTime.split(":").map(Number);
    const wallTime = Date.UTC(year, month - 1, day, hour, minute);
    const date = new Date(wallTime);
    if (
      hour > 23 ||
      minute > 59 ||
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    )
      return null;
    const formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    const localWallTime = (instant) => {
      const parts = Object.fromEntries(
        formatter
          .formatToParts(new Date(instant))
          .filter((part) => part.type !== "literal")
          .map((part) => [part.type, Number(part.value)]),
      );
      return Date.UTC(
        parts.year,
        parts.month - 1,
        parts.day,
        parts.hour,
        parts.minute,
        parts.second,
      );
    };
    let instant = wallTime;
    for (let pass = 0; pass < 3; pass += 1) {
      const offset = localWallTime(instant) - instant,
        next = wallTime - offset;
      if (next === instant) break;
      instant = next;
    }
    // Une heure locale inexistante lors d’un changement de fuseau n’est pas devinée.
    return localWallTime(instant) === wallTime ? instant : null;
  }
  function sessionWindow(session, timeZone) {
    const start = startInstant(session, timeZone);
    if (
      start === null ||
      !Number.isFinite(session.durationMinutes) ||
      session.durationMinutes <= 0
    )
      return null;
    const end = start + session.durationMinutes * 60000;
    return Number.isFinite(end) ? { start, end } : null;
  }
  function state(session, timeZone, now = Date.now()) {
    const times = sessionWindow(session, timeZone);
    return !times
      ? "unknown"
      : now < times.start
        ? "upcoming"
        : now < times.end
          ? "ongoing"
          : "completed";
  }
  return Object.freeze({ startInstant, sessionWindow, state });
})();
