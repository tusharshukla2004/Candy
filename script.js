const API_URL = "https://ca827f7d9ee0046037c9.free.beeceptor.com/api/users";
const API_URL_PLACEHOLDER = "https://ca827f7d9ee0046037c9.free.beeceptor.com/api/users";

const candyForm = document.getElementById("candy-form");
const candyList = document.getElementById("candy-list");
const inventoryCount = document.getElementById("inventory-count");
const formTitle = document.getElementById("form-title");
const submitButton = document.getElementById("submit-button");
const cancelEditButton = document.getElementById("cancel-edit");
const refreshButton = document.getElementById("refresh-button");
const statusMessage = document.getElementById("status-message");
const apiNotice = document.getElementById("api-notice");

let candies = [];
let editingCandyId = null;
let requestInProgress = false;

const candyEmojis = ["🍬", "🍭", "🍫", "🧁", "🍡", "🍥"];

function isApiConfigured() {
  return API_URL !== API_URL_PLACEHOLDER && /^https?:\/\//i.test(API_URL);
}

function setStatus(message, kind = "info") {
  statusMessage.textContent = message;
  statusMessage.dataset.kind = kind;
}

function getCandyId(candy) {
  if (candy && candy.id !== undefined && candy.id !== null) {
    return candy.id;
  }
  return candy && candy._id !== undefined && candy._id !== null ? candy._id : undefined;
}

function getApiErrorMessage(error) {
  if (error.response) {
    return `API returned ${error.response.status}. Check the API URL and endpoint format.`;
  }
  if (error.request) {
    return "Could not reach the API. Check your internet connection and API service.";
  }
  return error.message || "Something went wrong while contacting the API.";
}

function normalizeCandies(data) {
  if (!Array.isArray(data)) {
    throw new Error("The API must return a list of candies.");
  }

  return data.map((candy) => {
    if (
      !candy ||
      getCandyId(candy) === undefined ||
      typeof candy.name !== "string" ||
      !Number.isFinite(Number(candy.price)) ||
      Number(candy.price) <= 0 ||
      !Number.isInteger(Number(candy.quantity)) ||
      Number(candy.quantity) < 0
    ) {
      throw new Error("Each API candy needs an id, name, positive price, and whole-number quantity.");
    }

    return {
      ...candy,
      description: typeof candy.description === "string" ? candy.description : "",
      price: Number(candy.price),
      quantity: Number(candy.quantity),
    };
  });
}

function setBusy(isBusy) {
  requestInProgress = isBusy;
  submitButton.disabled = isBusy || !isApiConfigured();
  refreshButton.disabled = isBusy || !isApiConfigured();

  candyList.querySelectorAll("button").forEach((button) => {
    button.disabled = isBusy || button.dataset.stockDisabled === "true";
  });
}

function setEditing(candy) {
  editingCandyId = String(getCandyId(candy));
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
  icon.textContent = isApiConfigured() ? "🍬" : "🔌";

  const heading = document.createElement("h3");
  heading.textContent = isApiConfigured() ? "Your shelves are waiting" : "Connect your candy API";

  const message = document.createElement("p");
  message.textContent = isApiConfigured()
    ? "Add your first candy with the form and it will show up here."
    : "Add your API collection URL in script.js to load and save candies here.";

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
    const candyId = String(getCandyId(candy));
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
      buyButton.dataset.id = candyId;
      buyButton.dataset.amount = String(amount);
      buyButton.dataset.stockDisabled = String(Number(candy.quantity) < amount);
      buyButton.disabled = requestInProgress || Number(candy.quantity) < amount;
      buyButton.textContent = `Buy ${amount}`;
      buyActions.append(buyButton);
    });

    main.append(titleRow, description, meta, buyActions);

    const actions = document.createElement("div");
    actions.className = "candy-card-actions";
    actions.append(
      createIconButton(`Edit ${candy.name}`, "✎", "edit", candyId),
      createIconButton(`Delete ${candy.name}`, "×", "delete", candyId, "icon-button-delete"),
    );

    card.append(main, actions);
    candyList.append(card);
  });
}

async function fetchCandies() {
  const response = await axios.get(API_URL);
  return normalizeCandies(response.data);
}

async function loadCandies() {
  if (!isApiConfigured()) {
    candies = [];
    renderCandies();
    submitButton.disabled = true;
    refreshButton.disabled = true;
    setStatus("Add your API collection URL in script.js to enable the inventory.", "info");
    return;
  }

  if (!window.axios) {
    submitButton.disabled = true;
    refreshButton.disabled = true;
    setStatus("Axios did not load. Check your internet connection and reload the page.", "error");
    return;
  }

  setBusy(true);
  setStatus("Loading candies...");

  try {
    candies = await fetchCandies();
    renderCandies();
    setStatus(
      candies.length ? "Inventory is up to date." : "Your inventory is ready for its first candy.",
      "success",
    );
  } catch (error) {
    setStatus(getApiErrorMessage(error), "error");
  } finally {
    setBusy(false);
  }
}

async function saveCandy(event) {
  event.preventDefault();

  if (!isApiConfigured()) {
    setStatus("Add your API collection URL in script.js before saving candies.", "error");
    return;
  }
  if (!window.axios) {
    submitButton.disabled = true;
    refreshButton.disabled = true;
    setStatus("Axios did not load. Check your internet connection and reload the page.", "error");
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

  const payload = { name, description, price, quantity };
  setBusy(true);

  try {
    if (editingCandyId !== null) {
      const candyBeingEdited = candies.find(
        (candy) => String(getCandyId(candy)) === editingCandyId,
      );
      if (!candyBeingEdited) {
        setStatus("That candy is no longer in the inventory. Refresh and try again.", "error");
        return;
      }

      const candyId = getCandyId(candyBeingEdited);
      await axios.put(`${API_URL}/${encodeURIComponent(candyId)}`, payload);
      candies = candies.map((candy) =>
        String(getCandyId(candy)) === editingCandyId ? { ...candy, ...payload } : candy,
      );
      setStatus(`${name} was updated.`, "success");
    } else {
      const response = await axios.post(API_URL, payload);
      const createdCandy = response.data;
      if (!createdCandy || getCandyId(createdCandy) === undefined) {
        candies = await fetchCandies();
      } else {
        candies.unshift({ ...payload, ...createdCandy });
      }
      setStatus(`${name} was added to your inventory.`, "success");
    }

    resetForm();
    renderCandies();
  } catch (error) {
    setStatus(getApiErrorMessage(error), "error");
  } finally {
    setBusy(false);
  }
}

async function updateCandy(candy, changes, successMessage) {
  if (!isApiConfigured()) {
    setStatus("Add your API collection URL in script.js before updating candies.", "error");
    return;
  }

  const candyId = getCandyId(candy);
  const payload = {
    name: candy.name,
    description: candy.description || "",
    price: Number(candy.price),
    quantity: Number(candy.quantity),
    ...changes,
  };

  setBusy(true);
  try {
    await axios.put(`${API_URL}/${encodeURIComponent(candyId)}`, payload);
    candies = candies.map((item) =>
      String(getCandyId(item)) === String(candyId) ? { ...item, ...payload } : item,
    );
    renderCandies();
    setStatus(successMessage, "success");
  } catch (error) {
    setStatus(getApiErrorMessage(error), "error");
  } finally {
    setBusy(false);
  }
}

async function removeCandy(candy) {
  if (!isApiConfigured()) {
    setStatus("Add your API collection URL in script.js before deleting candies.", "error");
    return;
  }

  const candyId = getCandyId(candy);
  setBusy(true);
  try {
    await axios.delete(`${API_URL}/${encodeURIComponent(candyId)}`);
    candies = candies.filter((item) => String(getCandyId(item)) !== String(candyId));
    renderCandies();
    if (editingCandyId === String(candyId)) {
      resetForm();
    }
    setStatus(`${candy.name} was removed from your inventory.`, "success");
  } catch (error) {
    setStatus(getApiErrorMessage(error), "error");
  } finally {
    setBusy(false);
  }
}

candyForm.addEventListener("submit", saveCandy);
cancelEditButton.addEventListener("click", resetForm);
refreshButton.addEventListener("click", loadCandies);

candyList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button || requestInProgress) {
    return;
  }

  const candy = candies.find(
    (item) => String(getCandyId(item)) === button.dataset.id,
  );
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

if (!isApiConfigured()) {
  apiNotice.hidden = false;
  apiNotice.textContent =
    "Setup needed: replace PASTE_YOUR_API_COLLECTION_URL_HERE in script.js with your API's candies collection URL.";
}

loadCandies();
