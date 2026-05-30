const PROGRESS_KEY = "mln-learning-progress-v2";
const MAX_STATION = 4;

function getProgress() {
  const saved = Number(localStorage.getItem(PROGRESS_KEY) || "1");
  return Number.isFinite(saved) && saved >= 1 ? Math.min(MAX_STATION + 1, saved) : 1;
}

function setProgress(step) {
  localStorage.setItem(PROGRESS_KEY, String(step));
}

function renderSection(section) {
  return `
    <article class="lesson-card ${section.emphasis ? "lesson-card--emphasis" : ""}">
      <h3>${section.title}</h3>
      ${section.paragraphs.map((paragraph) => `<p>${paragraph}</p>`).join("")}
      ${section.bullets && section.bullets.length ? `<ul>${section.bullets.map((bullet) => `<li>${bullet}</li>`).join("")}</ul>` : ""}
      ${section.callout ? `<div class="lesson-callout"><strong>Ghi nhớ:</strong><span>${section.callout}</span></div>` : ""}
    </article>
  `;
}

function renderQuiz(stationId, quizItems) {
  const quizMarkup = quizItems
    .map(
      (item, index) => `
        <article class="quiz-item" data-question="${index}">
          <div class="quiz-question">${index + 1}. ${item.question}</div>
          <div class="quiz-options">
            ${item.options
              .map(
                (option, optionIndex) => `
                  <label class="quiz-option">
                    <input type="radio" name="${stationId}-question-${index}" value="${optionIndex}">
                    <span>${option}</span>
                  </label>
                `
              )
              .join("")}
          </div>
          <div class="quiz-feedback" aria-live="polite"></div>
        </article>
      `
    )
    .join("");

  return `
    ${quizMarkup}
    <div class="quiz-footer">
      <button type="button" class="quiz-check quiz-check--final" data-quiz-submit>Kiểm tra kết quả</button>
    </div>
  `;
}

function renderStationPage() {
  const data = window.STATION_PAGE_DATA;
  if (!data) {
    return;
  }

  const progress = getProgress();
  const unlocked = data.step <= progress;
  const page = document.querySelector("[data-page]");
  const quizContainer = document.querySelector("[data-quiz-container]");
  const lessonGrid = document.querySelector("[data-lesson-grid]");
  const lockBanner = document.querySelector("[data-lock-banner]");
  const completedBanner = document.querySelector("[data-complete-banner]");
  const nextLink = document.querySelector("[data-next-link]");
  const prevLink = document.querySelector("[data-prev-link]");
  const quizHeader = document.querySelector("[data-quiz-header]");

  document.title = data.pageTitle;
  document.querySelector("meta[name='description']")?.setAttribute("content", data.description);
  document.querySelector("[data-station-title]").textContent = data.title;
  document.querySelector("[data-station-summary]").textContent = data.summary;
  document.querySelector("[data-station-label]").textContent = `TRẠM KIẾN THỨC ${data.step}`;
  document.querySelector("[data-station-progress]").textContent = `Đã mở: Trạm ${Math.min(progress, MAX_STATION)}${progress > MAX_STATION ? " (đã hoàn tất)" : ""}`;

  prevLink.href = data.prevUrl;
  nextLink.href = data.nextUrl;

  if (!data.prevUrl) {
    prevLink.hidden = true;
  }
  if (!data.nextUrl) {
    nextLink.hidden = true;
  }

  lessonGrid.innerHTML = data.sections.map(renderSection).join("");
  quizHeader.innerHTML = `
    <h3>10 câu hỏi trắc nghiệm ôn tập</h3>
    <p>Chọn xong toàn bộ đáp án rồi bấm nút kiểm tra ở cuối phần trắc nghiệm để xem kết quả và giải thích.</p>
  `;
  quizContainer.innerHTML = renderQuiz(`station-${data.step}`, data.quiz);

  if (!unlocked) {
    page.dataset.locked = "true";
    lockBanner.textContent = `Trạm ${data.step} đang bị khóa. Bạn cần hoàn thành trạm trước để mở khóa.`;
    lockBanner.hidden = false;
    lessonGrid.inert = true;
    quizContainer.inert = true;
    nextLink.hidden = true;
    return;
  }

  page.dataset.locked = "false";
  lockBanner.hidden = true;
  lessonGrid.inert = false;
  quizContainer.inert = false;

  function markComplete() {
    if (progress < data.step + 1) {
      setProgress(Math.min(MAX_STATION + 1, data.step + 1));
    }
    completedBanner.hidden = false;
    completedBanner.textContent = data.nextUrl
      ? `Bạn đã hoàn thành trạm ${data.step}. Trạm ${data.step + 1} đã được mở khóa.`
      : "Bạn đã hoàn thành toàn bộ 4 trạm. Bạn có thể ôn lại bất kỳ trạm nào hoặc quay lại trang chủ.";
    if (data.nextUrl) {
      nextLink.hidden = false;
      nextLink.classList.add("is-unlocked");
    }
  }

  const quizItems = Array.from(quizContainer.querySelectorAll(".quiz-item"));
  const submitButton = quizContainer.querySelector("[data-quiz-submit]");

  function updateSubmitButtonState() {
    const allAnswered = quizItems.every((quizItem) => quizItem.querySelector('input[type="radio"]:checked'));
    submitButton.disabled = !allAnswered;
    submitButton.textContent = allAnswered ? "Kiểm tra kết quả" : "Hãy chọn đủ đáp án trước khi kiểm tra";
  }

  function showFeedback(quizItem, currentQuiz, selectedIndex) {
    const feedback = quizItem.querySelector(".quiz-feedback");
    const isCorrect = selectedIndex === currentQuiz.answer;
    const answerLabel = currentQuiz.options[currentQuiz.answer];

    feedback.className = `quiz-feedback is-visible ${isCorrect ? "correct" : "wrong"}`;
    feedback.innerHTML = `
      <strong>${isCorrect ? "Đúng" : "Chưa đúng"}</strong>
      <div>Đáp án đúng: ${answerLabel}</div>
      <div>${currentQuiz.explanation}</div>
    `;

    if (isCorrect) {
      quizItem.classList.add("is-correct");
      quizItem.querySelectorAll("input").forEach((input) => {
        input.disabled = true;
      });
    }

    return isCorrect;
  }

  quizContainer.addEventListener("change", (event) => {
    if (event.target.matches('input[type="radio"]')) {
      updateSubmitButtonState();
    }
  });

  submitButton.addEventListener("click", () => {
    const allAnswered = quizItems.every((quizItem) => quizItem.querySelector('input[type="radio"]:checked'));
    if (!allAnswered) {
      return;
    }

    let allCorrect = true;

    quizItems.forEach((quizItem) => {
      const questionIndex = Number(quizItem.dataset.question);
      const currentQuiz = data.quiz[questionIndex];
      const selected = quizItem.querySelector('input[type="radio"]:checked');

      if (!selected) {
        allCorrect = false;
        return;
      }

      const isCorrect = showFeedback(quizItem, currentQuiz, Number(selected.value));
      if (!isCorrect) {
        allCorrect = false;
      }
    });

    if (allCorrect) {
      submitButton.disabled = true;
      submitButton.textContent = "Đã hoàn thành";
      markComplete();
    }
  });

  updateSubmitButtonState();

  completedBanner.hidden = true;
}

renderStationPage();