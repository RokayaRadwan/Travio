import Icon from "./Icon.jsx";
import "./Tabs.css";

// Pill tabs with real tablist semantics. A tab with `soon: true` stays
// focusable but does nothing, and shows a "Coming soon" tooltip on hover and focus.
// tabs: [{ id, label, icon?, count?, badge?, soon? }] (badge = a small count bubble, e.g. open
// proposals; the icon shows only where the tabs are a bottom bar, on the trip page on phones)
export default function Tabs({ label, tabs, active, onChange, idPrefix = "tab" }) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {tabs.map((tab) => {
        const selected = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`${idPrefix}-${tab.id}`}
            aria-selected={selected}
            aria-controls={selected ? `${idPrefix}-panel` : undefined}
            aria-disabled={tab.soon || undefined}
            data-tooltip={tab.soon ? "Coming soon" : undefined}
            className={`tabs__tab${selected ? " tabs__tab--active" : ""}${tab.soon ? " tabs__tab--soon" : ""}`}
            onClick={() => !tab.soon && onChange?.(tab.id)}
          >
            {tab.icon && <span className="tabs__icon"><Icon name={tab.icon} size={22} /></span>}
            {tab.label}
            {tab.count !== undefined && <span className="tabs__count"> · {tab.count}</span>}
            {tab.badge > 0 && <span className="tabs__badge">{tab.badge}<span className="sr-only"> open</span></span>}
            {tab.soon && <span className="sr-only"> (coming soon)</span>}
          </button>
        );
      })}
    </div>
  );
}
