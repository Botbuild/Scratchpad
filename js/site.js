const STORAGE_KEY = "avery-idea-scratchpad-v1";

const defaultGroups = ["Inbox", "Maybe Later", "Build Next", "Favorites"];
const categories = ["School", "Creative", "Project", "Life", "Random"];
const starterState = {
  groups: defaultGroups,
  ideas: [
    {
      id: crypto.randomUUID(),
      text: "Tiny app that turns class notes into a quiz game.",
      category: "School",
      tags: ["app", "study"],
      color: "sun",
      group: "Inbox",
      createdAt: Date.now() - 300000
    },
    {
      id: crypto.randomUUID(),
      text: "Story about a city where streetlights remember conversations.",
      category: "Creative",
      tags: ["story"],
      color: "lilac",
      group: "Maybe Later",
      createdAt: Date.now() - 180000
    },
    {
      id: crypto.randomUUID(),
      text: "Locker shelf with fold-out whiteboard for morning reminders.",
      category: "Project",
      tags: ["design", "school"],
      color: "mint",
      group: "Build Next",
      createdAt: Date.now() - 90000
    }
  ]
};

const form = document.querySelector("#ideaForm");
const ideaText = document.querySelector("#ideaText");
const categoryInput = document.querySelector("#categoryInput");
const tagsInput = document.querySelector("#tagsInput");
const board = document.querySelector("#ideaBoard");
const searchInput = document.querySelector("#searchInput");
const categoryFilter = document.querySelector("#categoryFilter");
const tagFilter = document.querySelector("#tagFilter");
const groupForm = document.querySelector("#groupForm");
const groupInput = document.querySelector("#groupInput");
const emptyState = document.querySelector("#emptyState");
const resultCount = document.querySelector("#resultCount");
const clearButton = document.querySelector("#clearButton");
const exportButton = document.querySelector("#exportButton");
const editDialog = document.querySelector("#editDialog");
const editForm = document.querySelector("#editForm");
const closeDialog = document.querySelector("#closeDialog");
const editText = document.querySelector("#editText");
const editCategory = document.querySelector("#editCategory");
const editTags = document.querySelector("#editTags");
const deleteNote = document.querySelector("#deleteNote");

let state = loadState();
let editingId = null;
let pointerDrag = null;

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);

  if (!saved) {
    return structuredClone(starterState);
  }

  try {
    const parsed = JSON.parse(saved);
    return {
      groups: Array.isArray(parsed.groups) && parsed.groups.length ? parsed.groups : defaultGroups,
      ideas: Array.isArray(parsed.ideas) ? parsed.ideas : []
    };
  } catch {
    return structuredClone(starterState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function parseTags(value) {
  return value
    .split(",")
    .map((tag) => tag.trim().replace(/^#/, ""))
    .filter(Boolean)
    .slice(0, 8);
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#039;"
  })[character]);
}

function getColorInput(name) {
  return document.querySelector(`input[name="${name}"]:checked`)?.value || "sun";
}

function setColorInput(name, color) {
  const input = document.querySelector(`input[name="${name}"][value="${color}"]`);
  if (input) {
    input.checked = true;
  }
}

function visibleIdeas() {
  const query = searchInput.value.trim().toLowerCase();
  const selectedCategory = categoryFilter.value;
  const selectedTag = tagFilter.value;

  return state.ideas.filter((idea) => {
    const searchable = [
      idea.text,
      idea.category,
      idea.group,
      ...idea.tags
    ].join(" ").toLowerCase();

    const matchesQuery = !query || searchable.includes(query);
    const matchesCategory = selectedCategory === "all" || idea.category === selectedCategory;
    const matchesTag = selectedTag === "all" || idea.tags.includes(selectedTag);

    return matchesQuery && matchesCategory && matchesTag;
  });
}

function renderFilters() {
  const previousCategory = categoryFilter.value || "all";
  const previousTag = tagFilter.value || "all";
  const tags = [...new Set(state.ideas.flatMap((idea) => idea.tags))].sort((a, b) => a.localeCompare(b));

  categoryFilter.innerHTML = `<option value="all">All categories</option>${categories.map((category) => (
    `<option value="${category}">${category}</option>`
  )).join("")}`;

  tagFilter.innerHTML = `<option value="all">All tags</option>${tags.map((tag) => (
    `<option value="${escapeHtml(tag)}">#${escapeHtml(tag)}</option>`
  )).join("")}`;

  categoryFilter.value = categories.includes(previousCategory) ? previousCategory : "all";
  tagFilter.value = tags.includes(previousTag) ? previousTag : "all";
}

function renderBoard() {
  renderFilters();

  const filtered = visibleIdeas();
  const ideasByGroup = state.groups.map((group) => ({
    group,
    ideas: filtered
      .filter((idea) => idea.group === group)
      .sort((a, b) => b.createdAt - a.createdAt)
  }));

  board.innerHTML = ideasByGroup.map(({ group, ideas }) => `
    <section class="group-column" data-group="${escapeHtml(group)}" aria-label="${escapeHtml(group)} group">
      <div class="group-title">
        <h3>${escapeHtml(group)}</h3>
        <span>${ideas.length}</span>
      </div>
      <div class="note-stack">
        ${ideas.map(renderNote).join("")}
      </div>
    </section>
  `).join("");

  const total = filtered.length;
  resultCount.textContent = `${total} ${total === 1 ? "idea" : "ideas"} showing`;
  emptyState.classList.toggle("visible", state.ideas.length === 0 || total === 0);
  emptyState.textContent = state.ideas.length === 0
    ? "No notes yet. Add one quick thought and the wall wakes up."
    : "No notes match those filters. Try a different search or tag.";
}

function renderNote(idea) {
  const tilt = ((idea.id.charCodeAt(0) % 7) - 3) * 0.7;
  const tags = idea.tags.map((tag) => `<span class="pill">#${escapeHtml(tag)}</span>`).join("");

  return `
    <article class="note ${idea.color}" draggable="true" data-id="${idea.id}" style="--tilt: ${tilt}deg">
      <p>${escapeHtml(idea.text)}</p>
      <div class="note-meta">
        <span class="pill">${escapeHtml(idea.category)}</span>
        ${tags}
      </div>
      <div class="note-actions">
        <button type="button" data-action="edit" data-id="${idea.id}">Edit</button>
        <button type="button" data-action="copy" data-id="${idea.id}">Copy</button>
      </div>
    </article>
  `;
}

function addIdea(event) {
  event.preventDefault();

  const text = ideaText.value.trim();
  if (!text) {
    ideaText.focus();
    return;
  }

  state.ideas.unshift({
    id: crypto.randomUUID(),
    text,
    category: categoryInput.value,
    tags: parseTags(tagsInput.value),
    color: getColorInput("noteColor"),
    group: state.groups[0],
    createdAt: Date.now()
  });

  form.reset();
  setColorInput("noteColor", "sun");
  ideaText.focus();
  saveState();
  renderBoard();
}

function addGroup(event) {
  event.preventDefault();
  const group = groupInput.value.trim();

  if (!group || state.groups.some((item) => item.toLowerCase() === group.toLowerCase())) {
    groupInput.value = "";
    return;
  }

  state.groups.push(group);
  groupInput.value = "";
  saveState();
  renderBoard();
}

function openEditor(id) {
  const idea = state.ideas.find((item) => item.id === id);
  if (!idea) {
    return;
  }

  editingId = id;
  editText.value = idea.text;
  editCategory.value = idea.category;
  editTags.value = idea.tags.join(", ");
  setColorInput("editColor", idea.color);
  editDialog.showModal();
}

function saveEdit(event) {
  event.preventDefault();
  const idea = state.ideas.find((item) => item.id === editingId);

  if (!idea) {
    editDialog.close();
    return;
  }

  idea.text = editText.value.trim();
  idea.category = editCategory.value;
  idea.tags = parseTags(editTags.value);
  idea.color = getColorInput("editColor");

  saveState();
  renderBoard();
  editDialog.close();
}

function deleteEditingNote() {
  state.ideas = state.ideas.filter((idea) => idea.id !== editingId);
  saveState();
  renderBoard();
  editDialog.close();
}

function copyNote(id) {
  const idea = state.ideas.find((item) => item.id === id);
  if (!idea) {
    return;
  }

  state.ideas.unshift({
    ...idea,
    id: crypto.randomUUID(),
    text: `${idea.text} (copy)`,
    createdAt: Date.now()
  });

  saveState();
  renderBoard();
}

function moveIdea(id, group) {
  const idea = state.ideas.find((item) => item.id === id);
  if (!idea || !state.groups.includes(group)) {
    return;
  }

  idea.group = group;
  saveState();
  renderBoard();
}

function startPointerDrag(event) {
  if (event.button !== 0 || event.target.closest("button")) {
    return;
  }

  const note = event.target.closest(".note");
  if (!note) {
    return;
  }

  const rect = note.getBoundingClientRect();
  pointerDrag = {
    id: note.dataset.id,
    note,
    offsetX: event.clientX - rect.left,
    offsetY: event.clientY - rect.top
  };

  note.classList.add("pointer-dragging");
  note.style.position = "fixed";
  note.style.left = `${rect.left}px`;
  note.style.top = `${rect.top}px`;
  note.style.width = `${rect.width}px`;
  note.style.margin = "0";
  event.preventDefault();
}

function movePointerDrag(event) {
  if (!pointerDrag) {
    return;
  }

  const { note, offsetX, offsetY } = pointerDrag;
  note.style.left = `${event.clientX - offsetX}px`;
  note.style.top = `${event.clientY - offsetY}px`;

  document.querySelectorAll(".group-column").forEach((column) => column.classList.remove("drag-over"));
  document.elementFromPoint(event.clientX, event.clientY)?.closest(".group-column")?.classList.add("drag-over");
}

function endPointerDrag(event) {
  if (!pointerDrag) {
    return;
  }

  const dropGroup = document.elementFromPoint(event.clientX, event.clientY)?.closest(".group-column")?.dataset.group;
  const { id, note } = pointerDrag;
  pointerDrag = null;

  document.querySelectorAll(".group-column").forEach((column) => column.classList.remove("drag-over"));

  if (dropGroup) {
    moveIdea(id, dropGroup);
    return;
  }

  note.classList.remove("pointer-dragging");
  note.removeAttribute("style");
}

function clearIdeas() {
  const confirmed = window.confirm("Clear every saved idea from this browser?");
  if (!confirmed) {
    return;
  }

  state = { groups: defaultGroups, ideas: [] };
  saveState();
  renderBoard();
}

async function exportIdeas() {
  const summary = state.ideas
    .map((idea) => `- [${idea.group}] ${idea.text} (${idea.category}${idea.tags.length ? `, #${idea.tags.join(", #")}` : ""})`)
    .join("\n");

  const text = summary || "No ideas saved yet.";

  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(text);
    } else {
      const copyField = document.createElement("textarea");
      copyField.value = text;
      copyField.setAttribute("readonly", "");
      copyField.style.position = "fixed";
      copyField.style.opacity = "0";
      document.body.append(copyField);
      copyField.select();
      document.execCommand("copy");
      copyField.remove();
    }
  } catch {
    const blob = new Blob([text], { type: "text/plain" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "avery-ideas.txt";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  exportButton.textContent = "Copied";
  window.setTimeout(() => {
    exportButton.textContent = "Export";
  }, 1300);
}

form.addEventListener("submit", addIdea);
groupForm.addEventListener("submit", addGroup);
searchInput.addEventListener("input", renderBoard);
categoryFilter.addEventListener("change", renderBoard);
tagFilter.addEventListener("change", renderBoard);
clearButton.addEventListener("click", clearIdeas);
exportButton.addEventListener("click", exportIdeas);
editForm.addEventListener("submit", saveEdit);
deleteNote.addEventListener("click", deleteEditingNote);
closeDialog.addEventListener("click", () => editDialog.close());

board.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) {
    return;
  }

  if (button.dataset.action === "edit") {
    openEditor(button.dataset.id);
  }

  if (button.dataset.action === "copy") {
    copyNote(button.dataset.id);
  }
});

board.addEventListener("dragstart", (event) => {
  const note = event.target.closest(".note");
  if (!note) {
    return;
  }

  note.classList.add("dragging");
  event.dataTransfer.setData("text/plain", note.dataset.id);
  event.dataTransfer.effectAllowed = "move";
});

board.addEventListener("pointerdown", startPointerDrag);
window.addEventListener("pointermove", movePointerDrag);
window.addEventListener("pointerup", endPointerDrag);

board.addEventListener("dragend", (event) => {
  event.target.closest(".note")?.classList.remove("dragging");
  document.querySelectorAll(".group-column").forEach((column) => column.classList.remove("drag-over"));
});

board.addEventListener("dragover", (event) => {
  const column = event.target.closest(".group-column");
  if (!column) {
    return;
  }

  event.preventDefault();
  column.classList.add("drag-over");
});

board.addEventListener("dragleave", (event) => {
  const column = event.target.closest(".group-column");
  if (column && !column.contains(event.relatedTarget)) {
    column.classList.remove("drag-over");
  }
});

board.addEventListener("drop", (event) => {
  const column = event.target.closest(".group-column");
  if (!column) {
    return;
  }

  event.preventDefault();
  moveIdea(event.dataTransfer.getData("text/plain"), column.dataset.group);
});

renderBoard();
