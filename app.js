const STORAGE_KEY = "life.items";
const MAX_LENGTH = 40;

const promptText = document.getElementById("prompt-text");
const fieldError = document.getElementById("field-error");
const summary = document.getElementById("summary");
const list = document.getElementById("list");
const empty = document.getElementById("empty");
const input = document.getElementById("item-input");
const charCount = document.getElementById("char-count");
const dialog = document.getElementById("confirm");
const confirmBody = document.getElementById("confirm-body");
const confirmOk = document.getElementById("confirm-ok");
const form = document.getElementById("add-form");

let items = loadItems();

function loadItems() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) => item && typeof item.id === "string" && typeof item.text === "string" && typeof item.done === "boolean",
    );
  } catch {
    return [];
  }
}

function saveItems(next) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return true;
  } catch {
    setPrompt("无法保存，请检查浏览器是否允许本地存储。");
    return false;
  }
}

function setPrompt(message) {
  promptText.textContent = message;
}

function showError(message) {
  fieldError.hidden = false;
  fieldError.textContent = message;
  setPrompt(message);
}

function clearError() {
  fieldError.hidden = true;
  fieldError.textContent = "";
}

function remainingCount() {
  return items.filter((item) => !item.done).length;
}

function updateSummary() {
  const left = remainingCount();
  if (items.length === 0) {
    summary.textContent = "还没有事项";
    return;
  }
  summary.textContent = left === 0 ? "今天的事都完成了" : `还有 ${left} 件未完成`;
}

function updateCount() {
  charCount.textContent = `已输入 ${input.value.length}/${MAX_LENGTH} 个字`;
}

function render() {
  list.replaceChildren();
  empty.hidden = items.length !== 0;

  for (const item of items) {
    const li = document.createElement("li");
    li.className = item.done ? "item done" : "item";

    const text = document.createElement("span");
    text.className = "item-text";
    text.textContent = item.text;

    const actions = document.createElement("div");
    actions.className = "item-actions";

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "ghost";
    toggle.textContent = item.done ? "标为未完成" : "完成";
    toggle.setAttribute(
      "aria-label",
      item.done ? `把「${item.text}」标为未完成` : `把「${item.text}」标为完成`,
    );
    toggle.addEventListener("click", () => toggleItem(item));

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "ghost danger-text";
    remove.textContent = "删除";
    remove.setAttribute("aria-label", `删除「${item.text}」`);
    remove.addEventListener("click", () => deleteItem(item));

    actions.append(toggle, remove);
    li.append(text, actions);
    list.append(li);
  }

  updateSummary();
}

function toggleItem(item) {
  const previous = item.done;
  item.done = !item.done;
  if (!saveItems(items)) {
    item.done = previous;
    return;
  }
  clearError();
  render();
  const message = item.done ? `「${item.text}」已完成。` : `「${item.text}」已标为未完成。`;
  setPrompt(message);
}

function askConfirm(message, okLabel) {
  confirmBody.textContent = message;
  confirmOk.textContent = okLabel;
  dialog.returnValue = "";
  setPrompt(message);
  dialog.showModal();
  return new Promise((resolve) => {
    dialog.addEventListener(
      "close",
      () => {
        resolve(dialog.returnValue === "ok");
      },
      { once: true },
    );
  });
}

async function deleteItem(item) {
  clearError();
  const ok = await askConfirm(`确定删除「${item.text}」吗？删除后无法恢复。`, "删除");
  if (!ok) {
    setPrompt("已取消删除。");
    return;
  }
  const next = items.filter((entry) => entry.id !== item.id);
  if (!saveItems(next)) return;
  items = next;
  render();
  setPrompt("已删除。");
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) {
    showError("请先填写事项内容。");
    input.focus();
    return;
  }
  if ([...text].length > MAX_LENGTH) {
    showError("最多只能输入 40 个字。");
    input.focus();
    return;
  }
  if (items.some((item) => item.text === text)) {
    showError("这条事项已经在列表里了。");
    input.focus();
    input.select();
    return;
  }

  const next = [{ id: crypto.randomUUID(), text, done: false }, ...items];
  if (!saveItems(next)) return;
  items = next;
  input.value = "";
  updateCount();
  clearError();
  render();
  setPrompt("已添加到今日事项。");
});

input.addEventListener("input", () => {
  updateCount();
  if (!fieldError.hidden) {
    clearError();
    setPrompt("写下一件今天要做的事，最多 40 个字。");
  }
});

document.getElementById("clear-done").addEventListener("click", async () => {
  const doneCount = items.filter((item) => item.done).length;
  if (doneCount === 0) {
    clearError();
    setPrompt("没有已完成的事项。");
    return;
  }
  clearError();
  const ok = await askConfirm(`确定清除 ${doneCount} 件已完成事项吗？清除后无法恢复。`, "清除");
  if (!ok) {
    setPrompt("已取消清除。");
    return;
  }
  const next = items.filter((item) => !item.done);
  if (!saveItems(next)) return;
  items = next;
  render();
  setPrompt("已清除完成的事项。");
});

document.getElementById("today").textContent = new Intl.DateTimeFormat("zh-CN", {
  month: "long",
  day: "numeric",
  weekday: "long",
}).format(new Date());

render();
if (items.length === 0) {
  setPrompt("写下一件今天要做的事，最多 40 个字。");
} else if (remainingCount() === 0) {
  setPrompt("今天的事都完成了。");
} else {
  setPrompt(`还有 ${remainingCount()} 件未完成。`);
}
