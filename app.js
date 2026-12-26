const questionCount = 10;
const config = window.SUPABASE_CONFIG || {};
const configured = Boolean(
  window.supabase &&
  config.url &&
  config.anonKey &&
  !config.url.includes("YOUR_PROJECT_ID") &&
  !config.anonKey.includes("YOUR_SUPABASE")
);
const client = configured
  ? window.supabase.createClient(config.url, config.anonKey)
  : null;

let session = null;
let challenge = null;
let answers = [];
let questionIndex = 0;
let signupMode = false;
let leaderboardRequest = 0;

const byId = id => document.getElementById(id);
const challengeIntro = byId("challenge-intro");
const challengeLive = byId("challenge-live");
const challengeResults = byId("challenge-results");
const answerGrid = byId("answer-grid");
const questionVisual = byId("question-visual");
const nextButton = byId("next-question");
const authDialog = byId("auth-dialog");

function utcDate() {
  return new Date().toISOString().slice(0, 10);
}

function utcLabel(date) {
  return new Intl.DateTimeFormat("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC"
  }).format(new Date(`${date}T12:00:00Z`));
}

function updateDateDisplay(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
  const label = utcLabel(date);
  byId("header-date").textContent = `${label} · UTC`;
  byId("challenge-date").textContent = label;
}

function setMessage(element, message, isError = false) {
  element.textContent = message;
  element.classList.toggle("error", isError);
}

function updateAccount() {
  const signedIn = Boolean(session?.user);
  byId("open-auth").hidden = signedIn;
  byId("account-user").hidden = !signedIn;
  if (signedIn) {
    const user = session.user;
    byId("account-name").textContent =
      user.user_metadata?.display_name || user.email || "Player";
    byId("start-challenge").textContent = "Start today's challenge →";
  } else {
    byId("start-challenge").textContent = "Sign in to begin →";
  }
}

function createShapeTile(item, className = "sequence-item") {
  const tile = document.createElement("span");
  tile.className = className;

  if (!item || item.missing) {
    tile.classList.add("missing-cell");
    tile.textContent = "?";
    tile.setAttribute("aria-label", "Missing item");
    return tile;
  }

  const validShapes = new Set(["circle", "square", "triangle", "diamond", "ring", "star", "cross"]);
  const shape = validShapes.has(item.shape) ? item.shape : "circle";
  const color = /^#[0-9a-f]{6}$/i.test(item.color || "") ? item.color : "#397554";
  const count = Math.max(1, Math.min(Number(item.count) || 1, 12));
  if (className === "sequence-item" && count > 6) tile.classList.add("dense");
  const dots = document.createElement("span");
  dots.className = "tile-dots";

  for (let index = 0; index < count; index++) {
    const symbol = document.createElement("span");
    symbol.className = `symbol ${shape}`;
    symbol.style.setProperty("--tone", color);
    symbol.setAttribute("aria-hidden", "true");
    dots.append(symbol);
  }

  tile.append(dots);
  tile.setAttribute("aria-label", `${count} ${shape}${count === 1 ? "" : "s"}`);
  return tile;
}

function createSequence(items, visualClass = "sequence") {
  const container = document.createElement("div");
  container.className = visualClass;
  items.forEach((item, index) => {
    if (index > 0) {
      const divider = document.createElement("span");
      divider.className = "sequence-divider";
      divider.setAttribute("aria-hidden", "true");
      divider.textContent = "·";
      container.append(divider);
    }
    container.append(createShapeTile(item));
  });
  const divider = document.createElement("span");
  divider.className = "sequence-divider";
  divider.setAttribute("aria-hidden", "true");
  divider.textContent = "·";
  container.append(divider, createShapeTile({ missing: true }));
  return container;
}

function renderQuestionVisual(question) {
  questionVisual.replaceChildren();

  if (question.type === "matrix") {
    const grid = document.createElement("div");
    grid.className = "matrix-grid";
    for (let index = 0; index < 9; index++) {
      const item = question.items[index];
      grid.append(createShapeTile(item || { missing: true }, "matrix-cell"));
    }
    questionVisual.append(grid);
    return;
  }

  if (question.type === "sequence") {
    questionVisual.append(createSequence(question.items));
    return;
  }

  if (question.type === "number") {
    const row = document.createElement("div");
    row.className = "number-sequence";
    question.items.forEach((item, index) => {
      if (index > 0) {
        const divider = document.createElement("span");
        divider.className = "sequence-divider";
        divider.textContent = "·";
        divider.setAttribute("aria-hidden", "true");
        row.append(divider);
      }
      const value = document.createElement("span");
      value.className = "number-item";
      value.textContent = String(item);
      row.append(value);
    });
    const missing = document.createElement("span");
    missing.className = "number-item missing-cell";
    missing.textContent = "?";
    row.append(missing);
    questionVisual.append(row);
    return;
  }

  if (question.type === "spatial" && question.items?.length) {
    const row = document.createElement("div");
    row.className = "spatial-sequence";
    question.items.forEach(item => {
      const symbol = document.createElement("span");
      symbol.textContent = item;
      row.append(symbol);
    });
    const missing = document.createElement("span");
    missing.textContent = "?";
    row.append(missing);
    questionVisual.append(row);
    return;
  }

  const prompt = document.createElement("div");
  prompt.className = "word-prompt";
  prompt.textContent = question.visual || "Complete the relationship.";
  questionVisual.append(prompt);
}

function choiceNode(choice) {
  if (typeof choice === "object" && choice !== null) {
    return createShapeTile(choice);
  }
  const text = document.createElement("span");
  text.className = "answer-text";
  text.textContent = String(choice);
  if (typeof choice === "string" && /[↑→↓←↗↘↙↖▲▶▼◀]/u.test(choice)) {
    text.style.fontSize = "28px";
    text.style.color = "#245c43";
  }
  return text;
}

function persistAnswers() {
  if (!challenge || !session?.user) return;
  const key = `daily-run:${session.user.id}:${challenge.date}`;
  try {
    localStorage.setItem(key, JSON.stringify(answers));
  } catch {
    setMessage(byId("answer-status"), "Progress could not be saved in this browser. Keep this tab open until you submit.");
  }
}

function restoreAnswers() {
  const key = `daily-run:${session.user.id}:${challenge.date}`;
  try {
    const stored = JSON.parse(localStorage.getItem(key) || "null");
    if (Array.isArray(stored) && stored.length === questionCount &&
        stored.every((value, index) => value === null ||
          (Number.isInteger(value) && value >= 0 && value < challenge.questions[index].choices.length))) {
      return stored;
    }
  } catch {
    return Array(questionCount).fill(null);
  }
  return Array(questionCount).fill(null);
}

function renderQuestion() {
  const question = challenge.questions[questionIndex];
  byId("question-number").textContent = String(questionIndex + 1).padStart(2, "0");
  byId("progress-count").textContent = `${questionIndex} / ${questionCount}`;
  byId("progress-fill").style.width = `${(questionIndex / questionCount) * 100}%`;
  const progress = document.querySelector(".progress-track");
  progress.setAttribute("aria-valuenow", questionIndex);
  byId("question-category").textContent = `${question.category} · Question ${questionIndex + 1}`;
  byId("question-prompt").textContent = question.prompt;
  renderQuestionVisual(question);

  answerGrid.replaceChildren();
  question.choices.forEach((choice, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "answer";
    button.setAttribute("aria-label", `Answer ${index + 1}: ${describeChoice(choice)}`);
    button.setAttribute("aria-pressed", String(answers[questionIndex] === index));
    if (answers[questionIndex] === index) button.classList.add("selected");
    button.append(choiceNode(choice));
    const key = document.createElement("span");
    key.className = "answer-key";
    key.textContent = String(index + 1);
    button.append(key);
    button.addEventListener("click", () => {
      answers[questionIndex] = index;
      persistAnswers();
      renderQuestion();
    });
    answerGrid.append(button);
  });

  const selected = answers[questionIndex] !== null;
  byId("answer-status").textContent = selected
    ? "Answer saved. Your result and explanations appear after the final question."
    : "Select an answer to continue.";
  byId("previous-question").disabled = questionIndex === 0;
  nextButton.disabled = !selected;
  nextButton.innerHTML = questionIndex === questionCount - 1
    ? "Submit answers <span aria-hidden=\"true\">→</span>"
    : "Next question <span aria-hidden=\"true\">→</span>";
  byId("progress-count").textContent = `${questionIndex + 1} / ${questionCount}`;
}

function showChallenge() {
  challengeIntro.hidden = true;
  challengeResults.hidden = true;
  challengeLive.hidden = false;
  questionIndex = 0;
  renderQuestion();
}

function describeChoice(choice) {
  if (typeof choice !== "object" || choice === null) return String(choice);
  const colorNames = {
    "#397554": "green",
    "#df905e": "orange",
    "#61809b": "blue",
    "#87739d": "purple"
  };
  const count = Number(choice.count) || 1;
  const amount = count > 1 ? ` × ${count}` : "";
  return `${colorNames[choice.color] || "colored"} ${choice.shape}${amount}`;
}

function showResults(result, questions) {
  challengeLive.hidden = true;
  challengeIntro.hidden = true;
  challengeResults.hidden = false;
  challengeResults.replaceChildren();

  const summary = document.createElement("div");
  summary.className = "result-summary";
  const score = document.createElement("div");
  score.className = "result-score";
  score.textContent = `${result.score} / ${questionCount}`;
  const message = document.createElement("p");
  message.textContent = result.alreadyCompleted
    ? "You already completed today's challenge. Your saved score is shown below."
    : "Today's result is saved to the global leaderboard.";
  summary.append(score, message);
  challengeResults.append(summary);

  const reviewTitle = document.createElement("h3");
  reviewTitle.className = "review-title";
  reviewTitle.textContent = "Review the patterns";
  challengeResults.append(reviewTitle);

  result.review.forEach((item, index) => {
    const question = questions.find(entry => entry.id === item.id);
    if (!question) return;
    const card = document.createElement("article");
    card.className = "review-item";
    const status = document.createElement("div");
    status.className = `review-status${item.correct ? "" : " incorrect"}`;
    status.textContent = `${String(index + 1).padStart(2, "0")} · ${item.correct ? "Correct" : "Answer review"}`;
    const prompt = document.createElement("p");
    prompt.className = "review-prompt";
    prompt.textContent = question.prompt;
    const explanation = document.createElement("p");
    explanation.className = "review-explanation";
    explanation.textContent = item.explanation;
    const answer = document.createElement("p");
    answer.className = "review-answer";
    answer.textContent = `Your answer: ${describeChoice(question.choices[item.selectedIndex])} · Correct answer: ${describeChoice(question.choices[item.correctIndex])}`;
    card.append(status, prompt, explanation, answer);
    challengeResults.append(card);
  });

  byId("progress-count").textContent = `${questionCount} / ${questionCount}`;
  byId("progress-fill").style.width = "100%";
  document.querySelector(".progress-track").setAttribute("aria-valuenow", questionCount);
}

function reportActionError(error, element) {
  const message = error instanceof Error ? error.message : "Something went wrong. Please try again.";
  setMessage(element, message, true);
}

async function invoke(action, values = {}) {
  const { data, error } = await client.functions.invoke("daily-challenge", {
    body: { action, ...values }
  });
  if (error) throw new Error(error.message || "Could not reach the daily challenge service.");
  if (data?.error) throw new Error(data.error);
  return data;
}

async function startChallenge() {
  if (!session?.user) {
    openAuth();
    return;
  }
  const button = byId("start-challenge");
  button.disabled = true;
  button.textContent = "Loading today's challenge…";
  setMessage(byId("attempt-note"), "");
  try {
    const data = await invoke("start");
    challenge = data;
    updateDateDisplay(data.date);
    if (data.completed) {
      showResults(data.result, data.questions);
    } else {
      answers = restoreAnswers();
      showChallenge();
    }
  } catch (error) {
    reportActionError(error, byId("attempt-note"));
  } finally {
    button.disabled = false;
    updateAccount();
  }
}

async function submitChallenge() {
  if (answers.length !== questionCount || answers.some(value => !Number.isInteger(value))) return;
  nextButton.disabled = true;
  nextButton.textContent = "Checking answers…";
  setMessage(byId("answer-status"), "");
  try {
    const result = await invoke("submit", { date: challenge.date, answers });
    try {
      localStorage.removeItem(`daily-run:${session.user.id}:${challenge.date}`);
    } catch {
      // Results are already saved on the server; local progress is only a convenience.
    }
    showResults(result, challenge.questions);
    await loadLeaderboard();
  } catch (error) {
    reportActionError(error, byId("answer-status"));
    nextButton.disabled = false;
    renderQuestion();
  }
}

async function loadLeaderboard() {
  const requestId = ++leaderboardRequest;
  const state = byId("leaderboard-state");
  const list = byId("leaderboard-list");
  list.replaceChildren();
  if (!client) {
    state.textContent = "Add your Supabase project URL and publishable key to enable the global leaderboard.";
    return;
  }
  state.classList.remove("error");
  state.textContent = "Loading today's scores…";
  try {
    const result = await invoke("leaderboard");
    if (requestId !== leaderboardRequest) return;
    updateDateDisplay(result.date);
    if (!result.entries.length) {
      state.textContent = "No scores yet today. Be the first to play.";
      return;
    }
    state.textContent = "";
    result.entries.forEach(entry => {
      const row = document.createElement("li");
      row.className = "leaderboard-row";
      const rank = document.createElement("span");
      rank.className = "leaderboard-rank";
      rank.textContent = String(entry.rank).padStart(2, "0");
      const player = document.createElement("span");
      player.className = "leaderboard-player";
      player.textContent = entry.display_name;
      const score = document.createElement("span");
      score.className = "leaderboard-score";
      score.textContent = `${entry.score} / ${questionCount}`;
      row.append(rank, player, score);
      list.append(row);
    });
  } catch (error) {
    if (requestId !== leaderboardRequest) return;
    reportActionError(error, state);
  }
}

function openAuth() {
  setMessage(byId("auth-message"), "");
  if (!client) {
    setMessage(byId("auth-message"), "Add your Supabase URL and publishable key first. See README.md.", true);
  }
  authDialog.showModal();
}

function setAuthMode(signup) {
  signupMode = signup;
  byId("auth-title").textContent = signup ? "Create your account" : "Welcome back";
  byId("auth-copy").textContent = signup
    ? "Choose a display name for the daily leaderboard."
    : "Sign in to enter today's challenge and join the leaderboard.";
  byId("display-name-label").hidden = !signup;
  byId("display-name").required = signup;
  byId("password").autocomplete = signup ? "new-password" : "current-password";
  byId("auth-submit").innerHTML = signup
    ? "Create account <span aria-hidden=\"true\">→</span>"
    : "Sign in <span aria-hidden=\"true\">→</span>";
  byId("toggle-auth-mode").textContent = signup
    ? "Already have an account? Sign in"
    : "New here? Create an account";
  setMessage(byId("auth-message"), "");
}

async function submitAuth(event) {
  event.preventDefault();
  if (!client) {
    setMessage(byId("auth-message"), "Configure Supabase first. See README.md for setup.", true);
    return;
  }
  const button = byId("auth-submit");
  button.disabled = true;
  setMessage(byId("auth-message"), signupMode ? "Creating your account…" : "Signing in…");
  const email = byId("email").value.trim();
  const password = byId("password").value;
  try {
    if (signupMode) {
      const displayName = byId("display-name").value.trim();
      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: { data: { display_name: displayName } }
      });
      if (error) throw error;
      if (!data.session) {
        setMessage(byId("auth-message"), "Check your email to confirm your account, then sign in.");
      } else {
        authDialog.close();
      }
    } else {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      authDialog.close();
    }
  } catch (error) {
    reportActionError(error, byId("auth-message"));
  } finally {
    button.disabled = false;
  }
}

function initialize() {
  const today = utcDate();
  byId("header-date").textContent = `${utcLabel(today)} · UTC`;
  byId("challenge-date").textContent = utcLabel(today);
  if (!client) {
    const notice = byId("setup-notice");
    notice.hidden = false;
    notice.textContent = "Supabase is not configured yet. Add the project URL and publishable key in supabase-config.js, then deploy the Edge Function to enable accounts, daily submissions, and shared scores.";
    byId("start-challenge").disabled = true;
  } else {
    client.auth.getSession().then(({ data, error }) => {
      if (error) {
        setMessage(byId("attempt-note"), error.message, true);
        return;
      }
      session = data.session;
      updateAccount();
      loadLeaderboard();
    });
    client.auth.onAuthStateChange((_event, nextSession) => {
      session = nextSession;
      updateAccount();
      loadLeaderboard();
    });
  }

  byId("open-auth").addEventListener("click", openAuth);
  byId("close-auth").addEventListener("click", () => authDialog.close());
  byId("toggle-auth-mode").addEventListener("click", () => setAuthMode(!signupMode));
  byId("auth-form").addEventListener("submit", submitAuth);
  byId("sign-out").addEventListener("click", async () => {
    const { error } = await client.auth.signOut();
    if (error) setMessage(byId("attempt-note"), error.message, true);
  });
  byId("start-challenge").addEventListener("click", startChallenge);
  byId("refresh-leaderboard").addEventListener("click", loadLeaderboard);
  byId("previous-question").addEventListener("click", () => {
    if (questionIndex > 0) {
      questionIndex--;
      renderQuestion();
    }
  });
  nextButton.addEventListener("click", () => {
    if (questionIndex < questionCount - 1) {
      questionIndex++;
      renderQuestion();
    } else {
      submitChallenge();
    }
  });
  setAuthMode(false);
  updateAccount();
}

initialize();
