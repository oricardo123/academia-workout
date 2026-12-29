// The static page contains all six areas. Only enhance it once the controls are ready.
(() => {
  const root = document.querySelector(".svc-zones");
  if (!root) return;
  const panels = Array.from(root.querySelectorAll("article"));
  const language = document.querySelector(".language-switch a");
  const list = document.createElement("div");
  list.setAttribute("role", "tablist");
  list.setAttribute("aria-label", root.dataset.label);
  const tabs = panels.map((panel, i) => {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.id = "tab-" + panel.id;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panel.id);
    tab.textContent = panel.querySelector("h3").textContent;
    list.append(tab);
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    panel.tabIndex = 0;
    return tab;
  });
  const switchTo = (index, userAction = false) => {
    tabs.forEach((tab, i) => {
      tab.setAttribute("aria-selected", String(index === i));
      tab.tabIndex = index === i ? 0 : -1;
      panels[i].hidden = index !== i;
    });
    if (userAction) {
      const fragment = "#" + panels[index].id;
      if (language) language.hash = fragment;
      history.replaceState(history.state, "", fragment);
    }
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => switchTo(i, true));
    tab.addEventListener("keydown", event => {
      const dest = {ArrowRight:i+1, ArrowLeft:i-1, ArrowDown:i+1, ArrowUp:i-1, Home:0, End:tabs.length-1}[event.key];
      if (dest === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      const next = (dest + tabs.length) % tabs.length;
      switchTo(next, true);
      tabs[next].focus();
    });
  });
  root.prepend(list);
  const readHash = () => {
    const index = panels.findIndex(panel => panel.id === location.hash.slice(1));
    if (index < 0) return;
    const wasHidden = panels[index].hidden;
    switchTo(index);
    // Native fragment scrolling cannot find a panel while it is hidden.
    if (wasHidden) {
      panels[index].scrollIntoView({block: "start"});
      panels[index].focus({preventScroll: true});
    }
  };
  root.classList.add("interactive");
  switchTo(0);
  readHash();
  window.addEventListener("hashchange", readHash);
})();
