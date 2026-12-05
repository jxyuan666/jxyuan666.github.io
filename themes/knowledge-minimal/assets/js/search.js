(function () {
  "use strict";

  var form = document.querySelector(".site-search");
  if (!form) return;

  var input = form.querySelector(".site-search-input");
  var button = form.querySelector(".site-search-button");
  var knowledge = document.querySelector("#knowledge");
  var summary = null;
  var empty = null;
  var categories = [];

  if (knowledge) {
    var eyebrow = knowledge.querySelector(".eyebrow");
    summary = document.createElement("p");
    summary.className = "search-summary";
    summary.setAttribute("aria-live", "polite");
    summary.hidden = true;
    if (eyebrow) eyebrow.insertAdjacentElement("afterend", summary);

    empty = document.createElement("p");
    empty.className = "search-empty";
    empty.textContent = "没有找到匹配的笔记。";
    empty.setAttribute("role", "status");
    empty.hidden = true;
    knowledge.appendChild(empty);

    categories = Array.prototype.slice.call(knowledge.querySelectorAll(".category"));
    categories.forEach(function (category) {
      category.querySelectorAll(".article-list a").forEach(function (link) {
        link.dataset.searchTitle = link.textContent.trim();
      });
    });
  }

  function setOpen(open) {
    form.classList.toggle("is-open", open);
    button.setAttribute("aria-expanded", String(open));
    button.setAttribute("aria-label", open ? "执行搜索" : "打开搜索");
    input.tabIndex = open ? 0 : -1;
    if (open) input.focus();
  }

  function updateAddress(query) {
    var url = new URL(window.location.href);
    if (query) url.searchParams.set("q", query);
    else url.searchParams.delete("q");
    window.history.replaceState({}, "", url.pathname + url.search + url.hash);
  }

  function renderTitle(link, title, query) {
    link.replaceChildren();
    if (!query) {
      link.textContent = title;
      return;
    }

    var lowerTitle = title.toLocaleLowerCase();
    var lowerQuery = query.toLocaleLowerCase();
    var cursor = 0;
    var index = lowerTitle.indexOf(lowerQuery, cursor);

    while (index !== -1) {
      if (index > cursor) {
        link.appendChild(document.createTextNode(title.slice(cursor, index)));
      }
      var hit = document.createElement("mark");
      hit.className = "search-hit";
      hit.textContent = title.slice(index, index + query.length);
      link.appendChild(hit);
      cursor = index + query.length;
      index = lowerTitle.indexOf(lowerQuery, cursor);
    }

    if (cursor === 0) {
      link.textContent = title;
    } else if (cursor < title.length) {
      link.appendChild(document.createTextNode(title.slice(cursor)));
    }
  }

  function runSearch(query) {
    if (!knowledge) return;

    var normalizedQuery = query.toLocaleLowerCase();
    var total = 0;

    categories.forEach(function (category) {
      var rows = Array.prototype.slice.call(category.querySelectorAll(".article-list li"));
      var matchesInCategory = 0;

      rows.forEach(function (row) {
        var link = row.querySelector("a");
        if (!link) return;

        var title = link.dataset.searchTitle || link.textContent.trim();
        var matched = !query || title.toLocaleLowerCase().includes(normalizedQuery);
        row.hidden = !matched;
        renderTitle(link, title, matched ? query : "");

        if (matched) {
          matchesInCategory += 1;
          total += 1;
        }
      });

      category.hidden = Boolean(query) && matchesInCategory === 0;
    });

    summary.hidden = !query;
    summary.textContent = query ? "“" + query + "” · 找到 " + total + " 篇笔记" : "";
    empty.hidden = !query || total > 0;
  }

  form.addEventListener("submit", function (event) {
    if (!knowledge) return;
    event.preventDefault();
    var query = input.value.trim();
    runSearch(query);
    updateAddress(query);
  });

  button.addEventListener("click", function () {
    var isOpen = form.classList.contains("is-open");
    if (!isOpen) {
      setOpen(true);
      return;
    }

    if (input.value.trim()) {
      form.requestSubmit();
      return;
    }

    input.value = "";
    if (knowledge) {
      runSearch("");
      updateAddress("");
    }
    setOpen(false);
  });

  input.addEventListener("input", function () {
    if (knowledge && !input.value.trim()) {
      runSearch("");
      updateAddress("");
    }
  });

  input.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      input.value = "";
      if (knowledge) {
        runSearch("");
        updateAddress("");
      }
      setOpen(false);
    }
  });

  var initialQuery = new URLSearchParams(window.location.search).get("q") || "";
  if (initialQuery) {
    input.value = initialQuery;
    setOpen(true);
    if (knowledge) runSearch(initialQuery);
  }
})();