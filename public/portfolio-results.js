(function () {
  function buildTable(columns, rows) {
    const wrap = document.createElement("div");
    wrap.className = "result-wrap";

    const table = document.createElement("table");
    table.className = "result-table";

    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    columns.forEach(function (column) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = column;
      headRow.append(th);
    });
    thead.append(headRow);

    const tbody = document.createElement("tbody");
    rows.forEach(function (row) {
      const tr = document.createElement("tr");
      columns.forEach(function (column) {
        const value = row[column];
        const td = document.createElement("td");
        if (typeof value === "number") td.className = "num";
        td.textContent = value === null || value === undefined ? "\u2014" : String(value);
        tr.append(td);
      });
      tbody.append(tr);
    });

    table.append(thead, tbody);
    wrap.append(table);
    return wrap;
  }

  document.addEventListener("click", function (event) {
    const button = event.target.closest("[data-show-all]");
    if (!button) return;
    event.preventDefault();

    const url = button.getAttribute("data-show-all");
    if (!url) return;
    button.disabled = true;
    button.textContent = "Loading\u2026";

    fetch(url, { credentials: "same-origin" })
      .then(function (response) {
        if (!response.ok) throw new Error("Could not load the full results.");
        return response.json();
      })
      .then(function (payload) {
        const block = button.closest(".result-block");
        const existing = block.querySelector(".result-wrap");
        if (existing) existing.remove();
        block.append(buildTable(payload.columns || [], payload.rows || []));
        const meta = block.querySelector(".result-meta");
        if (meta) meta.innerHTML = "";
        meta.appendChild(document.createTextNode(String((payload.rows || []).length) + " rows (full result)"));
      })
      .catch(function (error) {
        button.disabled = false;
        button.textContent = "Show all results";
        window.alert(error.message);
      });
  });
})();
