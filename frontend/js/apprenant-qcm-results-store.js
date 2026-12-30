// Historique de démonstration partagé. Le backend fournira ultérieurement ces résultats.
// Aucun secret ni identifiant de connexion n'est enregistré. Ce stockage ne fait pas autorité.
window.CFPLearnerQcmResults = (() => {
  const key = "cfp.learner-qcm-results.demo.v1";
  let memory = [],
    warning = "";
  const text = (value) => (typeof value === "string" ? value : "");
  function normalizeRecord(source) {
    if (
      !source ||
      !text(source.id) ||
      !text(source.learnerId) ||
      !text(source.moduleId) ||
      !text(source.qcmTitle) ||
      !Number.isFinite(Date.parse(source.submittedAt)) ||
      !Number.isFinite(source.score) ||
      !Number.isFinite(source.totalPoints) ||
      source.totalPoints <= 0 ||
      source.score < 0 ||
      source.score > source.totalPoints
    )
      return null;
    const record = {};
    for (const field of [
      "id",
      "learnerId",
      "enrollmentId",
      "qcmId",
      "sessionId",
      "moduleId",
      "moduleName",
      "qcmTitle",
      "submittedAt",
    ])
      record[field] = text(source[field]);
    record.score = source.score;
    record.totalPoints = source.totalPoints;
    record.questions = Array.isArray(source.questions)
      ? source.questions
          .filter(
            (q) =>
              q &&
              typeof q.prompt === "string" &&
              typeof q.correctAnswer === "string" &&
              (q.selectedAnswer === null ||
                typeof q.selectedAnswer === "string") &&
              Number.isFinite(q.points) &&
              q.points > 0 &&
              Number.isFinite(q.pointsEarned) &&
              q.pointsEarned >= 0 &&
              q.pointsEarned <= q.points,
          )
          .map((q) => ({
            id: text(q.id),
            prompt: q.prompt,
            selectedAnswer: q.selectedAnswer,
            correctAnswer: q.correctAnswer,
            points: q.points,
            pointsEarned: q.pointsEarned,
            isCorrect: q.selectedAnswer === null ? null : q.isCorrect === true,
          }))
      : [];
    return record;
  }
  function readAll() {
    try {
      const raw = sessionStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.version !== 1 || !Array.isArray(parsed.records))
          throw new Error("invalid-history");
        memory = parsed.records.map(normalizeRecord).filter(Boolean);
      }
    } catch {
      warning =
        "L’historique temporaire ne peut pas être lu dans ce navigateur.";
    }
    return memory;
  }
  function appendDemo(source) {
    const record = normalizeRecord(source);
    if (!record) return false;
    const records = readAll();
    if (!records.some((item) => item.id === record.id)) records.push(record);
    memory = records;
    try {
      sessionStorage.setItem(key, JSON.stringify({ version: 1, records }));
      warning = "";
      return true;
    } catch {
      warning =
        "Le résultat reste visible ici, mais le navigateur empêche sa conservation entre les pages.";
      return false;
    }
  }
  return Object.freeze({
    normalizeRecord,
    appendDemo,
    read: (learnerId) =>
      readAll()
        .filter((r) => r.learnerId === learnerId)
        .map(normalizeRecord),
    getWarning: () => warning,
    newAttemptId: () =>
      typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `attempt-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  });
})();
