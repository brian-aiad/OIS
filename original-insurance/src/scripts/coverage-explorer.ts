import { selectionMarker } from './selection-marker';
// A static set of linked coverage panels becomes a keyboard-operable tab interface.
document.querySelectorAll<HTMLElement>('[data-coverage-explorer]').forEach((explorer) => {
  const tablist = explorer.querySelector<HTMLElement>('.explorer-tabs')!;
  const tabs = [...explorer.querySelectorAll<HTMLButtonElement>('[data-coverage-tab]')];
  const panels = [...explorer.querySelectorAll<HTMLElement>('[data-coverage-panel]')];
  tablist.hidden = false;
  tablist.setAttribute('role', 'tablist');
  const mobileTabs = matchMedia('(max-width: 760px)');
  const orient = () =>
    tablist.setAttribute('aria-orientation', mobileTabs.matches ? 'horizontal' : 'vertical');
  orient();
  mobileTabs.addEventListener('change', orient);
  explorer.dataset.enhanced = '';
  const mark = selectionMarker();
  const select = (index: number) => {
    mark(tabs[index]);
    tabs.forEach((tab, i) => {
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].setAttribute('role', 'tabpanel');
      panels[i].setAttribute('aria-labelledby', tab.id);
      panels[i].hidden = i !== index;
      panels[i].classList.toggle('coverage-selected', i === index);
    });
  };
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(index));
    tab.addEventListener('keydown', (event) => {
      const rtl = getComputedStyle(tablist).direction === 'rtl';
      let next: number;
      if (event.key === (rtl ? 'ArrowLeft' : 'ArrowRight') || event.key === 'ArrowDown')
        next = (index + 1) % tabs.length;
      else if (event.key === (rtl ? 'ArrowRight' : 'ArrowLeft') || event.key === 'ArrowUp')
        next = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else return;
      event.preventDefault();
      select(next);
      tabs[next].focus();
    });
  });
  const followTopic = () => {
    const target = document.getElementById(location.hash.slice(1));
    const index = panels.findIndex((panel) => !!target && panel.contains(target));
    if (index >= 0) {
      select(index);
      explorer.scrollIntoView({ block: 'start' });
    }
  };
  select(0);
  if (location.hash) followTopic();
  window.addEventListener('hashchange', followTopic);
});
