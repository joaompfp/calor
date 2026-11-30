export function mountSettings(root, onSelect) {
  const tabs = [...root.querySelectorAll('[role=tab]')];
  const panes = root.querySelector('#dockPanes');

  function select(tab) {
    for (const button of tabs) {
      const active = button === tab;
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
      document.getElementById(button.getAttribute('aria-controls')).hidden = !active;
    }
    panes.scrollTop = 0;
    onSelect(tab.dataset.pane);
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', (event) => {
      const next = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i + tabs.length - 1) % tabs.length,
        Home: 0, End: tabs.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      select(tabs[next]);
      tabs[next].focus();
    });
  });

  return {
    focus(name) {
      const tab = tabs.find((button) => button.dataset.pane === name);
      select(tab);
      tab.focus();
    },
  };
}
