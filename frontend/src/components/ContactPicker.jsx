import { useState } from "react";
import "./MessagingUI.css";

function ContactPicker({
  contacts,
  value,
  onChange,
  disabled = false,
  id = "contact-picker",
  multiple = false,
  onReportUser,
  showContactRelationship = true,
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [reportMenuContactId, setReportMenuContactId] = useState("");
  const selected = contacts.find((contact) => contact.id === value);
  const selectedContacts = multiple
    ? contacts.filter((contact) => value.includes(contact.id))
    : [];
  const filtered = contacts.filter((contact) => {
    const relationship = showContactRelationship ? contact.relationship : "";
    const text = `${contact.name} ${contact.email || ""} ${relationship || ""}`.toLowerCase();
    return text.includes(query.toLowerCase());
  });

  function choose(contact) {
    setReportMenuContactId("");
    if (multiple) {
      const nextValue = value.includes(contact.id)
        ? value.filter((id) => id !== contact.id)
        : [...value, contact.id];
      onChange(nextValue);
      setQuery("");
      setOpen(true);
      return;
    }
    onChange(contact.id);
    setQuery(contact.name);
    setOpen(false);
  }

  function remove(contactId) {
    onChange(value.filter((id) => id !== contactId));
  }

  function handleBlur(event) {
    const picker = event.currentTarget.closest(".messaging-ui__picker");
    window.setTimeout(() => {
      if (!picker?.contains(document.activeElement)) {
        setOpen(false);
        setReportMenuContactId("");
      }
    }, 120);
  }

  return (
    <div className="messaging-ui__picker">
      <div className={`messaging-ui__picker-input ${open ? "open" : ""} ${multiple ? "multiple" : ""}`}>
        {multiple ? selectedContacts.map((contact) => (
          <button className="messaging-ui__picker-chip" type="button" key={contact.id} onMouseDown={(event) => event.preventDefault()} onClick={() => remove(contact.id)}>
            {contact.name}<span aria-hidden="true">×</span>
          </button>
        )) : selected && <span className="messaging-ui__avatar messaging-ui__avatar--small" aria-hidden="true">{selected.name.charAt(0).toUpperCase()}</span>}
        <input
          id={id}
          type="search"
          value={multiple ? query : query}
          disabled={disabled}
          onFocus={() => setOpen(true)}
          onBlur={handleBlur}
          onChange={(event) => { setQuery(event.target.value); setOpen(true); if (!multiple) onChange(""); }}
          placeholder={multiple && selectedContacts.length ? "Add another person..." : "Search people..."}
        />
        <span aria-hidden="true">⌄</span>
      </div>
      {open && !disabled && (
        <div className="messaging-ui__picker-options" id={`${id}-options`} role="list">
          {filtered.length === 0 ? (
            <p className="messaging-ui__picker-empty">No matching people found.</p>
          ) : filtered.map((contact) => (
            <div className="messaging-ui__picker-result" role="listitem" key={contact.id}>
              <div className="messaging-ui__picker-result-row">
                <button
                  className="messaging-ui__picker-option"
                  type="button"
                  aria-pressed={multiple ? value.includes(contact.id) : contact.id === value}
                  onClick={() => choose(contact)}
                >
                  <span className="messaging-ui__avatar messaging-ui__avatar--small" aria-hidden="true">{contact.name.charAt(0).toUpperCase()}</span>
                  <span className="messaging-ui__picker-copy">
                    <strong>{contact.name}</strong>
                    {showContactRelationship ? (
                      <small>{contact.relationship || "Contact"}{contact.email ? ` · ${contact.email}` : ""}</small>
                    ) : contact.email && <small>{contact.email}</small>}
                  </span>
                  {multiple && value.includes(contact.id) && <span className="messaging-ui__picker-check" aria-label="Selected">✓</span>}
                </button>
                {!multiple && onReportUser && contact.relationship === "Coworker" && (
                  <button
                    className="messaging-ui__picker-report-toggle"
                    type="button"
                    aria-label={`Options for ${contact.name}`}
                    aria-haspopup="menu"
                    aria-expanded={reportMenuContactId === contact.id}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={(event) => {
                      event.stopPropagation();
                      setReportMenuContactId((current) => current === contact.id ? "" : contact.id);
                    }}
                  >
                    •••
                  </button>
                )}
              </div>
              {!multiple && onReportUser && contact.relationship === "Coworker"
                && reportMenuContactId === contact.id && (
                  <div className="messaging-ui__picker-report-menu" role="menu">
                    <button
                      type="button"
                      role="menuitem"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={(event) => {
                        event.stopPropagation();
                        setReportMenuContactId("");
                        onReportUser(contact);
                      }}
                    >
                      Report user
                    </button>
                  </div>
                )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default ContactPicker;
