
const subjects = [
  "Информатика",
  "Химия",
  "Русский язык",
  "Биология",
  "Математика",
  "Иностранный язык",
  "История",
  "Физика",
  "География",
  "Литература",
  "Физическая культура",
  "Обществознание",
  "Основы безопасности и защиты Родины",
  "Инженерный проект"
];

const STORAGE_KEY = "gradetrack_grades";

let grades = [];
let currentPeriod = "week";
let editingGradeId = null;
let gradesChart = null;
let chartLibraryPromise = null;

// Загружаем сохранённые оценки
try {
  grades = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");

  if (!Array.isArray(grades)) {
    grades = [];
  }
} catch (error) {
  grades = [];
}

// Добавляем ID старым оценкам, если их ещё нет
grades.forEach(function(item) {
  if (!item.id) {
    item.id = createGradeId();
  }
});

function createGradeId() {
  return Date.now().toString(36) +
    Math.random().toString(36).slice(2);
}

function saveGrades() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(grades));
}

// Получение среднего балла
function getAverage(list) {
  if (list.length === 0) return "—";

  let sum = 0;

  list.forEach(function(item) {
    sum += Number(item.value);
  });

  return (sum / list.length).toFixed(2);
}

// Получение даты без проблем с часовыми поясами
function parseGradeDate(date) {
  const parts = date.split("-");

  return new Date(
    Number(parts[0]),
    Number(parts[1]) - 1,
    Number(parts[2])
  );
}

// Фильтрация оценок по выбранному периоду
function getFilteredGrades() {
  const now = new Date();

  const today = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );

  let start;
  let end;

  if (currentPeriod === "week") {
    const day = today.getDay();
    const difference = day === 0 ? 6 : day - 1;

    start = new Date(today);
    start.setDate(today.getDate() - difference);

    end = new Date(start);
    end.setDate(start.getDate() + 6);
  }

  if (currentPeriod === "month") {
    start = new Date(
      today.getFullYear(),
      today.getMonth(),
      1
    );

    end = new Date(
      today.getFullYear(),
      today.getMonth() + 1,
      0
    );
  }

  if (currentPeriod === "semester1") {
    let year = today.getFullYear();

    if (today.getMonth() < 8) {
      year--;
    }

    start = new Date(year, 8, 1);
    end = new Date(year + 1, 0, 31);
  }

  if (currentPeriod === "semester2") {
    let year = today.getFullYear();

    if (today.getMonth() >= 8) {
      year++;
    }

    start = new Date(year, 1, 1);
    end = new Date(year, 5, 30);
  }

  return grades.filter(function(item) {
    if (!item.date) return false;

    const gradeDate = parseGradeDate(item.date);

    return gradeDate >= start && gradeDate <= end;
  });
}

// Подключение библиотеки графиков
function loadChartLibrary() {
  if (window.Chart) {
    return Promise.resolve();
  }

  if (chartLibraryPromise) {
    return chartLibraryPromise;
  }

  chartLibraryPromise = new Promise(function(resolve, reject) {
    const script = document.createElement("script");

    script.src = "https://cdn.jsdelivr.net/npm/chart.js";
    script.onload = resolve;

    script.onerror = function() {
      chartLibraryPromise = null;
      reject(new Error("Не удалось загрузить Chart.js"));
    };

    document.head.appendChild(script);
  });

  return chartLibraryPromise;
}

// Подготовка данных для графика
function getChartData() {
  const filteredGrades = getFilteredGrades();
  const grouped = {};

  filteredGrades.forEach(function(item) {
    if (!grouped[item.date]) {
      grouped[item.date] = [];
    }

    grouped[item.date].push(Number(item.value));
  });

  const dates = Object.keys(grouped).sort();

  const labels = dates.map(function(date) {
    return parseGradeDate(date).toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "short"
    });
  });

  const averages = dates.map(function(date) {
    const values = grouped[date];

    const sum = values.reduce(function(total, value) {
      return total + value;
    }, 0);

    return Number((sum / values.length).toFixed(2));
  });

  return {
    labels: labels,
    averages: averages
  };
}

// Отрисовка графика
async function renderChart() {
  const canvas = document.getElementById("gradesChart");
  const emptyMessage = document.getElementById("chartEmpty");

  if (!canvas) return;

  const data = getChartData();

  if (data.labels.length === 0) {
    if (gradesChart) {
      gradesChart.destroy();
      gradesChart = null;
    }

    emptyMessage.hidden = false;
    canvas.hidden = true;
    return;
  }

  emptyMessage.hidden = true;
  canvas.hidden = false;

  try {
    await loadChartLibrary();
  } catch (error) {
    console.error(error);
    emptyMessage.textContent =
      "Не удалось загрузить график. Проверь подключение к интернету.";
    emptyMessage.hidden = false;
    canvas.hidden = true;
    return;
  }

  // Проверяем актуальные данные после загрузки библиотеки
  const updatedData = getChartData();

  if (gradesChart) {
    gradesChart.destroy();
  }

  gradesChart = new window.Chart(canvas, {
    type: "line",

    data: {
      labels: updatedData.labels,

      datasets: [{
        label: "Средний балл",

        data: updatedData.averages,

        borderColor: "#35baff",
        backgroundColor: "rgba(53, 186, 255, 0.15)",

        borderWidth: 3,

        pointRadius: 5,
        pointHoverRadius: 8,

        pointBackgroundColor: "#35baff",
        pointBorderColor: "#ffffff",
        pointBorderWidth: 2,

        tension: 0.35,
        fill: true
      }]
    },

    options: {
      responsive: true,
      maintainAspectRatio: false,

      plugins: {
        legend: {
          labels: {
            color: "#dceaff"
          }
        }
      },

      scales: {
        y: {
          min: 2,
          max: 5,

          ticks: {
            stepSize: 0.5,
            color: "#a9bad0"
          },

          grid: {
            color: "rgba(150, 180, 210, 0.12)"
          }
        },

        x: {
          ticks: {
            color: "#a9bad0"
          },

          grid: {
            color: "rgba(150, 180, 210, 0.08)"
          }
        }
      }
    }
  });
}

// Статистика количества оценок
function renderGradeStatistics() {
  const filteredGrades = getFilteredGrades();

  const counts = {
    5: 0,
    4: 0,
    3: 0,
    2: 0
  };

  filteredGrades.forEach(function(item) {
    const value = Number(item.value);

    if (counts[value] !== undefined) {
      counts[value]++;
    }
  });

  document.getElementById("count5").textContent = counts[5];
  document.getElementById("count4").textContent = counts[4];
  document.getElementById("count3").textContent = counts[3];
  document.getElementById("count2").textContent = counts[2];

  document.getElementById("totalGrades").textContent =
    filteredGrades.length;
}

// Заполнение списка предметов
function fillSubjectSelect(selectId, placeholder) {
  const select = document.getElementById(selectId);

  select.innerHTML = "";

  if (placeholder) {
    const firstOption = document.createElement("option");

    firstOption.value = "";
    firstOption.textContent = placeholder;

    select.appendChild(firstOption);
  }

  subjects.forEach(function(subject) {
    const option = document.createElement("option");

    option.value = subject;
    option.textContent = subject;

    select.appendChild(option);
  });
}

// Настройка формы и переключателей
function setupForm() {
  fillSubjectSelect("gradeSubject", "Выбери предмет");
  fillSubjectSelect("editGradeSubject");

  const today = new Date();

  const localDate = new Date(
    today.getTime() - today.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 10);

  document.getElementById("gradeDate").value = localDate;

  document.getElementById("saveGradeBtn")
    .addEventListener("click", addGrade);

  document.getElementById("updateGradeBtn")
    .addEventListener("click", updateGrade);

  document.getElementById("cancelEditBtn")
    .addEventListener("click", cancelEdit);

  document.querySelectorAll(".tabs button").forEach(function(button) {
    button.addEventListener("click", function() {
      document.querySelectorAll(".tabs button").forEach(function(item) {
        item.classList.remove("active");
      });

      button.classList.add("active");

      currentPeriod = button.dataset.period;

      renderAll();
    });
  });
}

// Добавление оценки
function addGrade() {
  const subject = document.getElementById("gradeSubject").value;
  const value = Number(document.getElementById("gradeValue").value);
  const date = document.getElementById("gradeDate").value;
  const comment = document.getElementById("gradeComment").value.trim();

  if (!subject || !date) {
    alert("Выбери предмет и укажи дату.");
    return;
  }

  grades.push({
    id: createGradeId(),
    subject: subject,
    value: value,
    date: date,
    comment: comment
  });

  saveGrades();
  renderAll();

  document.getElementById("gradeSubject").value = "";
  document.getElementById("gradeValue").value = "5";
  document.getElementById("gradeComment").value = "";

  alert("Оценка успешно сохранена!");
}

// Редактирование оценки
function editGrade(id) {
  const item = grades.find(function(grade) {
    return grade.id === id;
  });

  if (!item) return;

  editingGradeId = id;

  document.getElementById("editGradeSubject").value = item.subject;
  document.getElementById("editGradeValue").value = String(item.value);
  document.getElementById("editGradeDate").value = item.date;
  document.getElementById("editGradeComment").value =
    item.comment || "";

  const section = document.getElementById("editGradeSection");

  section.hidden = false;

  section.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
}

// Сохранение изменений
function updateGrade() {
  if (!editingGradeId) return;

  const item = grades.find(function(grade) {
    return grade.id === editingGradeId;
  });

  if (!item) return;

  const subject = document.getElementById("editGradeSubject").value;
  const value = Number(document.getElementById("editGradeValue").value);
  const date = document.getElementById("editGradeDate").value;
  const comment = document.getElementById("editGradeComment").value.trim();

  if (!subject || !date) {
    alert("Выбери предмет и укажи дату.");
    return;
  }

  item.subject = subject;
  item.value = value;
  item.date = date;
  item.comment = comment;

  saveGrades();

  cancelEdit();
  renderAll();

  alert("Изменения сохранены!");
}

// Отмена редактирования
function cancelEdit() {
  editingGradeId = null;

  document.getElementById("editGradeSection").hidden = true;
}

// Удаление оценки
function deleteGrade(id) {
  const confirmed = confirm("Точно удалить эту оценку?");

  if (!confirmed) return;

  grades = grades.filter(function(item) {
    return item.id !== id;
  });

  if (editingGradeId === id) {
    cancelEdit();
  }

  saveGrades();
  renderAll();
}

// Карточки предметов
function renderSubjects() {
  const container = document.getElementById("subjectsList");
  const filteredGrades = getFilteredGrades();

  container.innerHTML = "";

  subjects.forEach(function(subject, index) {
    const subjectGrades = filteredGrades.filter(function(item) {
      return item.subject === subject;
    });

    const card = document.createElement("div");
    card.className = "subject-card";

    const title = document.createElement("h3");
    title.textContent = (index + 1) + ". " + subject;

    const average = document.createElement("p");
    average.textContent =
      "Средний балл: " + getAverage(subjectGrades);

    const marks = document.createElement("div");
    marks.className = "subject-marks";

    if (subjectGrades.length > 0) {
      const label = document.createElement("p");
      label.textContent = "Оценки:";

      marks.appendChild(label);

      subjectGrades.forEach(function(item) {
        const mark = document.createElement("span");

        mark.className =
          "grade-" + item.value + " grade-badge";

        mark.textContent = item.value;

        marks.appendChild(mark);
      });
    } else {
      const empty = document.createElement("p");

      empty.textContent = "Оценок пока нет";

      marks.appendChild(empty);
    }

    card.appendChild(title);
    card.appendChild(average);
    card.appendChild(marks);

    container.appendChild(card);
  });
}

// Последние оценки
function renderLatestGrades() {
  const container = document.getElementById("gradesList");

  container.innerHTML = "";

  const latest = getFilteredGrades()
    .slice()
    .sort(function(a, b) {
      return b.date.localeCompare(a.date);
    })
    .slice(0, 10);

  if (latest.length === 0) {
    const empty = document.createElement("p");

    empty.className = "empty-message";
    empty.textContent = "За выбранный период оценок пока нет.";

    container.appendChild(empty);
    return;
  }

  latest.forEach(function(item) {
    const row = document.createElement("div");
    row.className = "grade-row";

    const date = parseGradeDate(item.date)
      .toLocaleDateString("ru-RU");

    const text = document.createElement("span");

    text.textContent =
      date + " · " + item.subject + " — ";

    const mark = document.createElement("strong");

    mark.textContent = item.value;
    mark.className = "grade-" + item.value;

    row.appendChild(text);
    row.appendChild(mark);

    if (item.comment) {
      const comment = document.createElement("span");

      comment.textContent = " · " + item.comment;

      row.appendChild(comment);
    }

    const actions = document.createElement("div");
    actions.className = "grade-actions";

    const editButton = document.createElement("button");

    editButton.type = "button";
    editButton.textContent = "Изменить";

    editButton.addEventListener("click", function() {
      editGrade(item.id);
    });

    const deleteButton = document.createElement("button");

    deleteButton.type = "button";
    deleteButton.textContent = "Удалить";

    deleteButton.addEventListener("click", function() {
      deleteGrade(item.id);
    });

    actions.appendChild(editButton);
    actions.appendChild(deleteButton);

    row.appendChild(actions);

    container.appendChild(row);
  });
}

// Общий средний балл
function renderOverallAverage() {
  document.getElementById("overallAverage").textContent =
    getAverage(getFilteredGrades());
}

// Обновление всех разделов
function renderAll() {
  renderSubjects();
  renderLatestGrades();
  renderOverallAverage();
  renderGradeStatistics();
  renderChart();
}

// Запуск сайта
saveGrades();
setupForm();
renderAll();
