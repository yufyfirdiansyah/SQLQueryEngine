(function () {
  const DRAFT_KEY = "sqlstudio.owner.drafts";

  function readDrafts() {
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  function saveDraft(item) {
    const drafts = readDrafts().filter(function (draft) {
      return draft.slug !== item.slug;
    });
    drafts.unshift(item);
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts));
  }

  function makeButton(label, className) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "admin-btn" + (className ? " " + className : "");
    button.textContent = label;
    return button;
  }

  function closeModal(overlay) {
    overlay.remove();
  }

  function showNotice(message) {
    const overlay = document.createElement("div");
    overlay.className = "admin-modal";
    const card = document.createElement("div");
    card.className = "admin-card";
    const title = document.createElement("h2");
    title.textContent = "Done";
    const text = document.createElement("p");
    text.textContent = message;
    const actions = document.createElement("div");
    actions.className = "admin-actions";
    const ok = document.createElement("button");
    ok.type = "button";
    ok.className = "admin-btn";
    ok.textContent = "OK";
    ok.addEventListener("click", function () {
      window.location.href = "/portfolio";
    });
    actions.append(ok);
    card.append(title, text, actions);
    overlay.append(card);
    document.body.append(overlay);
  }

  function confirmMoveToDraft(slug) {
    const overlay = document.createElement("div");
    overlay.className = "admin-modal";

    const card = document.createElement("div");
    card.className = "admin-card";
    const title = document.createElement("h2");
    title.textContent = "Move this case to drafts?";
    const text = document.createElement("p");
    text.textContent =
      "The case is removed from the public portfolio and stored as a draft in this browser. You can publish or delete it again from Studio.";
    const actions = document.createElement("div");
    actions.className = "admin-actions";

    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "admin-btn";
    cancel.textContent = "Cancel";
    cancel.addEventListener("click", function () {
      closeModal(overlay);
    });

    const confirm = document.createElement("button");
    confirm.type = "button";
    confirm.className = "admin-btn danger";
    confirm.textContent = "Move to drafts";
    confirm.addEventListener("click", function () {
      confirm.disabled = true;
      confirm.textContent = "Moving\u2026";

      fetch("/portfolio/cases.json", { credentials: "same-origin" })
        .then(function (response) {
          if (!response.ok) throw new Error("Could not read cases.");
          return response.json();
        })
        .then(function (list) {
          const item = Array.isArray(list)
            ? list.find(function (entry) {
                return entry.slug === slug;
              })
            : null;
          if (item) saveDraft(item);
          return fetch("/api/publish?slug=" + encodeURIComponent(slug), {
            method: "DELETE",
            credentials: "same-origin",
          });
        })
        .then(function (response) {
          if (!response.ok) throw new Error("Could not move the case.");
          closeModal(overlay);
          showNotice("Case moved to drafts. The public site updates after the next build.");
        })
        .catch(function (error) {
          confirm.disabled = false;
          confirm.textContent = "Move to drafts";
          window.alert(error.message);
        });
    });

    actions.append(cancel, confirm);
    card.append(title, text, actions);
    overlay.append(card);
    document.body.append(overlay);
  }

  fetch("/api/auth", { credentials: "same-origin" })
    .then(function (response) {
      return response.ok ? response.json() : { authenticated: false };
    })
    .then(function (session) {
      if (!session || !session.authenticated) return;

      const bar = document.createElement("div");
      bar.className = "admin-bar";

      const newCase = document.createElement("a");
      newCase.className = "admin-btn";
      newCase.href = "/studio?new=1";
      newCase.textContent = "New case";
      bar.append(newCase);

      const slug = document.body.getAttribute("data-case-slug");
      if (slug) {
        const remove = makeButton("Move to drafts", "danger");
        remove.addEventListener("click", function () {
          confirmMoveToDraft(slug);
        });
        bar.append(remove);
      }

      document.body.append(bar);
    })
    .catch(function () {
      /* silent for visitors */
    });
})();
