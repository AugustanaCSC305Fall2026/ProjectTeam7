const toastIcons = {
  success: "✓",
  error: "!",
  info: "i",
};

function ToastViewport({ toasts, onDismiss }) {
  if (toasts.length === 0) return null;

  return (
    <div className="toast-viewport" aria-label="Notifications">
      {toasts.map((toast) => (
        <div
          className={`toast toast--${toast.type}`}
          key={toast.id}
          role={toast.type === "error" ? "alert" : "status"}
          aria-live={toast.type === "error" ? "assertive" : "polite"}
          aria-atomic="true"
        >
          <span className="toast__icon" aria-hidden="true">
            {toastIcons[toast.type]}
          </span>
          <p className="toast__message">{toast.message}</p>
          <button
            className="toast__close"
            type="button"
            aria-label="Dismiss notification"
            onClick={() => onDismiss(toast.id)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

export default ToastViewport;
