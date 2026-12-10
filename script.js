const STORAGE_KEY = "sweetspot-candies-v1";

const candyForm = document.getElementById("candy-form");
const candyList = document.getElementById("candy-list");
const inventoryCount = document.getElementById("inventory-count");
const formTitle = document.getElementById("form-title");
const submitButton = document.getElementById("submit-button");
const cancelEditButton = document.getElementById("cancel-edit");
const refreshButton = document.getElementById("refresh-button");
const statusMessage = document.getElementById("status-message");

let candies = [];
let editingCandyId = null;
let storageReady = false;

const candyEmojis = ["🍬", "🍭", "🍫", "🧁", "🍡", "🍥"];

function setStatus(message, kind = "info") {
  statusMessage.textContent = message;
  statusMessage.dataset.kind = kind;
}

function getStorageErrorMessage(error) {
  if (error && error.name === "QuotaExceededError") {
    return "This browser's storage is full. Remove some saved data and try again.";
  }
  if (error && error.message === "Saved candy data is invalid.") {
    return "Saved candy data is invalid. No changes were made.";
  }
  return "Could not access this browser's local storage. Check your browser settings and try again.";
}

function isValidCandy(candy) {
  return (
    candy &&
    (typeof candy.id === "string" || typeof candy.id === "number") &&
    typeof candy.name === "string" &&
    typeof candy.description === "string" &&
    Number.isFinite(Number(candy.price)) &&
    Number(candy.price) > 0 &&
    Number.isInteger(Number(candy.quantity)) &&
    Number(candy.quantity) >= 0
  );
}

function setEditing(candy) {
  editingCandyId = String(candy.id);
  candyForm.elements.name.value = candy.name;
  candyForm.elements.description.value = candy.description || "";
  candyForm.elements.price.value = candy.price;
  candyForm.elements.quantity.value = candy.quantity;
  formTitle.textContent = "Edit this treat";
  submitButton.innerHTML = "<span aria-hidden=\"true\">✓</span> Save changes";
  cancelEditButton.hidden = false;
  candyForm.elements.name.focus();
}

function resetForm() {
  candyForm.reset();
  editingCandyId = null;
  formTitle.textContent = "Add a sweet treat";
  submitButton.innerHTML = "<span aria-hidden=\"true\">＋</span> Add item";
  cancelEditButton.hidden = true;
}

function createIconButton(label, symbol, action, candyId, className = "") {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `icon-button ${className}`.trim();
  button.setAttribute("aria-label", label);
  button.dataset.action = action;
  button.dataset.id = candyId;
  button.textContent = symbol;
  return button;
}

function renderEmptyState() {
  const empty = document.createElement("div");
  empty.className = "empty-state";

  const icon = document.createElement("div");
  icon.className = "empty-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = "🍬";

  const heading = document.createElement("h3");
  heading.textContent = "Your shelves are waiting";

  const message = document.createElement("p");
  message.textContent = "Add your first candy with the form and it will show up here.";

  empty.append(icon, heading, message);
  candyList.replaceChildren(empty);
}

function renderCandies() {
  inventoryCount.textContent = `${candies.length} ${candies.length === 1 ? "candy" : "candies"}`;
  candyList.replaceChildren();

  if (candies.length === 0) {
    renderEmptyState();
    return;
  }

  candies.forEach((candy, index) => {
    const card = document.createElement("article");
    card.className = "candy-card";

    const main = document.createElement("div");
    main.className = "candy-card-main";

    const titleRow = document.createElement("div");
    titleRow.className = "candy-card-title-row";

    const emoji = document.createElement("span");
    emoji.className = "candy-emoji";
    emoji.setAttribute("aria-hidden", "true");
    emoji.textContent = candyEmojis[index % candyEmojis.length];

    const title = document.createElement("h3");
    title.textContent = candy.name;
    titleRow.append(emoji, title);

    const description = document.createElement("p");
    description.className = "candy-description";
    description.textContent = candy.description || "A delicious little treat.";

    const meta = document.createElement("div");
    meta.className = "candy-meta";

    const price = document.createElement("span");
    price.className = "meta-pill";
    price.textContent = `₹${Number(candy.price).toFixed(2)}`;

    const stock = document.createElement("span");
    stock.className = "meta-pill stock-pill";
    stock.textContent = `${candy.quantity} in stock`;
    if (Number(candy.quantity) === 0) {
      stock.classList.add("is-out");
    } else if (Number(candy.quantity) <= 5) {
      stock.classList.add("is-low");
    }

    meta.append(price, stock);

    const buyActions = document.createElement("div");
    buyActions.className = "buy-actions";
    [1, 2, 3].forEach((amount) => {
      const buyButton = document.createElement("button");
      buyButton.type = "button";
      buyButton.className = "buy-button";
      buyButton.dataset.action = "buy";
      buyButton.dataset.id = candy.id;
      buyButton.dataset.amount = String(amount);
      buyButton.dataset.stockDisabled = String(Number(candy.quantity) < amount);
      buyButton.disabled = Number(candy.quantity) < amount;
      buyButton.textContent = `Buy ${amount}`;
      buyActions.append(buyButton);
    });

    main.append(titleRow, description, meta, buyActions);

    const actions = document.createElement("div");
    actions.className = "candy-card-actions";
    actions.append(
      createIconButton(`Edit ${candy.name}`, "✎", "edit", candy.id),
      createIconButton(`Delete ${candy.name}`, "×", "delete", candy.id, "icon-button-delete"),
    );

    card.append(main, actions);
    candyList.append(card);
  });
}

function loadCandies() {
  try {
    const savedCandies = localStorage.getItem(STORAGE_KEY);
    if (savedCandies === null) {
      candies = [];
    } else {
      const parsedCandies = JSON.parse(savedCandies);
      if (!Array.isArray(parsedCandies) || !parsedCandies.every(isValidCandy)) {
        throw new Error("Saved candy data is invalid.");
      }
      candies = parsedCandies;
    }

    storageReady = true;
    submitButton.disabled = false;
    renderCandies();
    setStatus(
      candies.length
        ? "Inventory loaded from this browser."
        : "Your inventory is ready for its first candy.",
      "success",
    );
  } catch (error) {
    storageReady = false;
    submitButton.disabled = true;
    setStatus(
      error instanceof SyntaxError
        ? "Saved candy data could not be read. It was not overwritten."
        : getStorageErrorMessage(error),
      "error",
    );
  }
}

function saveCandies(nextCandies) {
  if (!storageReady) {
    setStatus("Saved inventory could not be loaded, so changes are disabled to protect your data.", "error");
    return false;
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextCandies));
    candies = nextCandies;
    renderCandies();
    return true;
  } catch (error) {
    setStatus(getStorageErrorMessage(error), "error");
    return false;
  }
}

function createCandyId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function saveCandy(event) {
  event.preventDefault();
  if (!storageReady) {
    setStatus("Saved inventory could not be loaded, so changes are disabled to protect your data.", "error");
    return;
  }

  const formData = new FormData(candyForm);
  const name = String(formData.get("name") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const price = Number(formData.get("price"));
  const quantity = Number(formData.get("quantity"));

  if (!name || !Number.isFinite(price) || price <= 0 || !Number.isInteger(quantity) || quantity < 0) {
    setStatus("Enter a candy name, a price above zero, and a whole-number quantity of zero or more.", "error");
    return;
  }

  const details = { name, description, price, quantity };
  if (editingCandyId !== null) {
    const existingCandy = candies.find((candy) => String(candy.id) === editingCandyId);
    if (!existingCandy) {
      setStatus("That candy is no longer in the inventory. Refresh and try again.", "error");
      return;
    }

    const updatedCandy = { ...details, id: existingCandy.id };
    const nextCandies = candies.map((candy) =>
      String(candy.id) === editingCandyId ? updatedCandy : candy,
    );
    if (!saveCandies(nextCandies)) {
      return;
    }
    setStatus(`${name} was updated and saved in this browser.`, "success");
  } else {
    const newCandy = { ...details, id: createCandyId() };
    if (!saveCandies([newCandy, ...candies])) {
      return;
    }
    setStatus(`${name} was added and saved in this browser.`, "success");
  }

  resetForm();
}

function updateCandy(candy, changes, successMessage) {
  const updatedCandy = { ...candy, ...changes };
  const nextCandies = candies.map((item) =>
    String(item.id) === String(candy.id) ? updatedCandy : item,
  );
  if (saveCandies(nextCandies)) {
    setStatus(successMessage, "success");
  }
}

function removeCandy(candy) {
  const nextCandies = candies.filter((item) => String(item.id) !== String(candy.id));
  if (!saveCandies(nextCandies)) {
    return;
  }
  if (editingCandyId === String(candy.id)) {
    resetForm();
  }
  setStatus(`${candy.name} was removed from your inventory.`, "success");
}

candyForm.addEventListener("submit", saveCandy);
cancelEditButton.addEventListener("click", resetForm);
refreshButton.addEventListener("click", loadCandies);

candyList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button || !storageReady) {
    return;
  }

  const candy = candies.find((item) => String(item.id) === button.dataset.id);
  if (!candy) {
    setStatus("That candy is no longer in the inventory. Refresh and try again.", "error");
    return;
  }

  if (button.dataset.action === "edit") {
    setEditing(candy);
  } else if (button.dataset.action === "delete") {
    if (window.confirm(`Delete "${candy.name}" from your inventory?`)) {
      removeCandy(candy);
    }
  } else if (button.dataset.action === "buy") {
    const amount = Number(button.dataset.amount);
    if (!Number.isInteger(amount) || amount < 1 || Number(candy.quantity) < amount) {
      setStatus("There is not enough stock for that purchase.", "error");
      return;
    }
    updateCandy(
      candy,
      { quantity: Number(candy.quantity) - amount },
      `Sold ${amount} ${amount === 1 ? "item" : "items"} of ${candy.name}.`,
    );
  }
});

loadCandies();
