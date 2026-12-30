// Dépôt temporaire de démonstration, même mécanisme que les résultats QCM.
// Une note n'est pas une donnée d'authentification ; ce dépôt ne fait pas autorité.
window.CFPLearnerEvaluations = (() => {
  const key = "cfp.learner-evaluations.demo.v1";
  let memory = [],
    warning = "",
    readable = true;
  function normalize(record) {
    if (
      !record ||
      typeof record.learnerId !== "string" ||
      !record.learnerId ||
      typeof record.sessionId !== "string" ||
      !record.sessionId ||
      !Number.isInteger(record.rating) ||
      record.rating < 1 ||
      record.rating > 5
    )
      return null;
    return {
      id: typeof record.id === "string" ? record.id : "",
      learnerId: record.learnerId,
      sessionId: record.sessionId,
      rating: record.rating,
      comment: typeof record.comment === "string" ? record.comment : "",
      submittedAt: Number.isFinite(Date.parse(record.submittedAt))
        ? record.submittedAt
        : null,
    };
  }
  function unique(records) {
    const seen = new Set();
    return records.map(normalize).filter((record) => {
      if (!record) return false;
      const id = JSON.stringify([record.learnerId, record.sessionId]);
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }
  function read() {
    readable = true;
    try {
      const raw = sessionStorage.getItem(key);
      if (raw) {
        const data = JSON.parse(raw);
        if (data.version !== 1 || !Array.isArray(data.records))
          throw new Error("invalid-history");
        memory = unique(data.records);
      }
    } catch {
      readable = false;
      warning =
        "Le navigateur ne permet pas de lire l’historique temporaire. L’envoi est indisponible pour éviter un doublon.";
    }
    return memory.map(normalize);
  }
  function append(record) {
    const current = read(),
      value = normalize(record);
    if (!readable) throw new Error("storage-unreadable");
    if (!value) throw new Error("invalid-rating");
    if (
      current.some(
        (item) =>
          item.learnerId === value.learnerId &&
          item.sessionId === value.sessionId,
      )
    )
      throw new Error("duplicate-evaluation");
    memory = [...current, value];
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify({ version: 1, records: memory }),
      );
      warning = "";
      return { record: value, persisted: true };
    } catch {
      warning =
        "Évaluation ajoutée à cette page, mais le navigateur empêche sa conservation entre les pages.";
      return { record: value, persisted: false };
    }
  }
  return Object.freeze({
    normalize,
    unique,
    read,
    append,
    getWarning: () => warning,
  });
})();
