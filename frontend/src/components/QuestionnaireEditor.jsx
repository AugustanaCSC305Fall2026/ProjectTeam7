import { useCallback, useEffect, useRef, useState } from "react";
import api from "../api/backendApi";
import { useToast } from "./ToastContext";

const MAX_QUESTIONS = 10;
const MAX_PROMPT_LENGTH = 250;

function QuestionnaireEditor() {
  const { showToast } = useToast();
  const [revision, setRevision] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [needsReload, setNeedsReload] = useState(false);
  const [error, setError] = useState("");
  const nextDraftKey = useRef(0);

  const loadQuestionnaire = useCallback(async (signal) => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/manager/job/questionnaire", { signal });
      if (signal?.aborted) return;
      setRevision(data.revision);
      setQuestions(data.questions.map((question) => ({ ...question, key: question.id })));
      setNeedsReload(false);
    } catch (requestError) {
      if (signal?.aborted) return;
      setError(requestError.response?.status === 404
        ? "No job is currently assigned to your manager account."
        : "Could not load the questionnaire.");
      setNeedsReload(true);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadQuestionnaire(controller.signal);
    return () => controller.abort();
  }, [loadQuestionnaire]);

  const updateQuestion = (key, changes) => {
    setQuestions((current) => current.map((question) =>
      question.key === key ? { ...question, ...changes } : question
    ));
  };

  const moveQuestion = (index, offset) => {
    setQuestions((current) => {
      const reordered = [...current];
      const [question] = reordered.splice(index, 1);
      reordered.splice(index + offset, 0, question);
      return reordered;
    });
  };

  const addQuestion = () => {
    const key = `draft-${nextDraftKey.current++}`;
    setQuestions((current) => [...current, { key, id: null, prompt: "", required: false }]);
  };

  const saveQuestionnaire = async (event) => {
    event.preventDefault();
    setError("");
    if (questions.some((question) => !question.prompt.trim())) {
      setError("Enter a prompt for every question.");
      return;
    }

    setSaving(true);
    try {
      const { data } = await api.put("/manager/job/questionnaire", {
        revision,
        questions: questions.map(({ id, prompt, required }) => ({ id, prompt, required })),
      });
      setRevision(data.revision);
      setQuestions(data.questions.map((question) => ({ ...question, key: question.id })));
      showToast(
        data.questions.length ? "Questionnaire saved." : "Questionnaire cleared.",
        "success"
      );
    } catch (requestError) {
      const { status, data } = requestError.response ?? {};
      if (status === 409 || status === 404) {
        setNeedsReload(true);
      }
      if (status === 404 || status === 409 || data?.detail) {
        setError(data?.detail || "The questionnaire changed. Reload it before saving.");
      } else {
        showToast("Could not save the questionnaire. Please try again.", "error");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="manager-application-card questionnaire-editor" aria-labelledby="questionnaire-heading">
      <h3 id="questionnaire-heading">Application questionnaire</h3>
      {loading && <p role="status">Loading questionnaire…</p>}
      {error && <p className="manager-applications__error" role="alert">{error}</p>}
      {needsReload && !loading && (
        <button type="button" onClick={() => loadQuestionnaire()}>
          Reload questionnaire
        </button>
      )}
      {revision && (
        <form onSubmit={saveQuestionnaire}>
          <fieldset disabled={loading || saving || needsReload}>
            <legend>Questions</legend>
            {questions.length === 0 && <p>No questions added.</p>}
            {questions.map((question, index) => (
              <div className="questionnaire-editor__question" key={question.key}>
                <label className="questionnaire-editor__prompt">
                  Question {index + 1}
                  <textarea
                    rows={2}
                    maxLength={MAX_PROMPT_LENGTH}
                    required
                    value={question.prompt}
                    onChange={(event) => updateQuestion(question.key, { prompt: event.target.value })}
                  />
                </label>
                <div className="questionnaire-editor__controls">
                  <label className="questionnaire-editor__required">
                    <input
                      type="checkbox"
                      checked={question.required}
                      onChange={(event) => updateQuestion(question.key, { required: event.target.checked })}
                    />
                    Required answer
                  </label>
                  <div className="questionnaire-editor__actions">
                    <button type="button" disabled={index === 0} onClick={() => moveQuestion(index, -1)}>
                      Move up
                    </button>
                    <button
                      type="button"
                      disabled={index === questions.length - 1}
                      onClick={() => moveQuestion(index, 1)}
                    >
                      Move down
                    </button>
                    <button
                      className="questionnaire-editor__remove"
                      type="button"
                      onClick={() => {
                        setQuestions((current) => current.filter((item) => item.key !== question.key));
                      }}
                    >
                      Remove question
                    </button>
                  </div>
                </div>
              </div>
            ))}
            <div className="questionnaire-editor__footer">
              <button type="button" onClick={addQuestion} disabled={questions.length >= MAX_QUESTIONS}>
                Add question
              </button>
              {questions.length > 0 && (
                <button
                  className="questionnaire-editor__remove"
                  type="button"
                  onClick={() => {
                    setQuestions([]);
                  }}
                >
                  Remove all questions
                </button>
              )}
              <button className="questionnaire-editor__save" type="submit">
                {saving ? "Saving…" : "Save questionnaire"}
              </button>
            </div>
            {questions.length === MAX_QUESTIONS && <p>Maximum of {MAX_QUESTIONS} questions reached.</p>}
          </fieldset>
        </form>
      )}
    </section>
  );
}

export default QuestionnaireEditor;
