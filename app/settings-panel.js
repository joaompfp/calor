export function mountSettings(root, { trigger, onSelect, onToggle }) {
  const tabs = [...root.querySelectorAll('[role=tab]')];
  const panes = root.querySelector('#dockPanes');
  let selected = tabs[0], opener;

  function select(tab) {
    selected = tab;
    for (const button of tabs) {
      const active = button === tab;
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
      document.getElementById(button.getAttribute('aria-controls')).hidden = !active;
    }
    panes.scrollTop = 0;
    onSelect(tab.dataset.pane);
  }

  function open(name, from = trigger) {
    opener = root.hidden ? from : opener;
    root.hidden = false;
    trigger.setAttribute('aria-expanded','true');
    onToggle(true);
    select(name ? tabs.find(button => button.dataset.pane === name) : selected);
    selected.focus({ preventScroll:true });
  }

  function close() {
    if (root.hidden) return;
    root.hidden = true;
    trigger.setAttribute('aria-expanded','false');
    onToggle(false);
    (opener?.getClientRects().length ? opener : trigger).focus({ preventScroll:true });
  }

  trigger.addEventListener('click', () => root.hidden ? open() : close());
  root.querySelector('#closeAdjust').addEventListener('click',close);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', event => {
      const next = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i + tabs.length - 1) % tabs.length,
        Home: 0, End: tabs.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      select(tabs[next]);
      tabs[next].focus();
    });
  });

  return { open, close, get active() { return root.hidden ? null : selected.dataset.pane; } };
}