import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/backendApi";
import StudentLayout from "../components/StudentLayout";
import { useToast } from "../components/ToastContext";
import "./ProfileSettings.css";

function readCachedUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

function ProfileSettings() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const cachedUser = readCachedUser();
  const [profile, setProfile] = useState(cachedUser);
  const [form, setForm] = useState({
    firstName: cachedUser?.firstName || "",
    lastName: cachedUser?.lastName || "",
  });
  const [notifications, setNotifications] = useState(cachedUser?.shiftEmailNotifications ?? true);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingNotifications, setSavingNotifications] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [error, setError] = useState("");

  const displayName = useMemo(() =>
    [profile?.firstName, profile?.lastName].filter(Boolean).join(" ") || "Account holder",
  [profile]);
  const roleLabel = profile?.roles?.includes("ADMIN")
    ? "Administrator"
    : profile?.roles?.includes("MANAGER")
      ? "Manager"
      : "Student / Employee";

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      try {
        const response = await api.get("/auth/me");
        if (!active) return;
        setProfile(response.data);
        setForm({ firstName: response.data.firstName || "", lastName: response.data.lastName || "" });
        setNotifications(response.data.shiftEmailNotifications ?? true);
        localStorage.setItem("user", JSON.stringify(response.data));
      } catch (requestError) {
        if (!active) return;
        if (requestError.response?.status === 401) {
          navigate("/login", { replace: true });
          return;
        }
        setError("We could not load your account details.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProfile();
    return () => { active = false; };
  }, [navigate]);

  function updateForm(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function updatePasswordForm(event) {
    setPasswordForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function saveProfile(event) {
    event.preventDefault();
    setError("");
    setSavingProfile(true);
    try {
      const response = await api.patch("/auth/me", form);
      setProfile(response.data);
      localStorage.setItem("user", JSON.stringify(response.data));
      showToast("Profile updated.", "success");
    } catch (requestError) {
      setError(requestError.response?.data === "INVALID_PROFILE_DATA"
        ? "Enter both your first and last name."
        : "Unable to update your profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function saveNotifications(event) {
    const enabled = event.target.checked;
    setNotifications(enabled);
    setSavingNotifications(true);
    try {
      const response = await api.put("/auth/notifications", { shiftEmailNotifications: enabled });
      setProfile(response.data);
      localStorage.setItem("user", JSON.stringify(response.data));
      showToast("Notification settings updated.", "success");
    } catch {
      setNotifications(!enabled);
      setError("Unable to update notification settings.");
    } finally {
      setSavingNotifications(false);
    }
  }

  async function changePassword(event) {
    event.preventDefault();
    setError("");
    if (passwordForm.newPassword.length < 8) {
      setError("Your new password must be at least 8 characters.");
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setError("The new passwords do not match.");
      return;
    }

    setChangingPassword(true);
    try {
      await api.put("/auth/password", {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      showToast("Password changed.", "success");
    } catch (requestError) {
      const message = requestError.response?.data === "CURRENT_PASSWORD_INCORRECT"
        ? "Your current password is incorrect."
        : requestError.response?.data === "INVALID_PASSWORD_DATA"
          ? "Your new password must be at least 8 characters."
          : "Unable to change your password.";
      setError(message);
    } finally {
      setChangingPassword(false);
    }
  }

  return (
    <StudentLayout title="Profile & Settings" subtitle="Manage your account details and preferences.">
      <section className="profile-settings" aria-labelledby="profile-settings-heading">
        <header className="profile-settings__heading">
          <div>
            <p className="profile-settings__eyebrow">ACCOUNT</p>
            <h2 id="profile-settings-heading">Profile & Settings</h2>
            <p>Keep your personal details and account preferences up to date.</p>
          </div>
          <div className="profile-settings__avatar" aria-hidden="true">{displayName.charAt(0).toUpperCase()}</div>
        </header>

        {error && <p className="profile-settings__error" role="alert">{error}</p>}

        <div className="profile-settings__grid">
          <section className="profile-settings__card">
            <div className="profile-settings__card-heading">
              <div>
                <span className="profile-settings__label">PERSONAL DETAILS</span>
                <h3>About you</h3>
              </div>
              <span className="profile-settings__role">{roleLabel}</span>
            </div>

            {loading ? <p className="profile-settings__muted">Loading account details…</p> : (
              <form className="profile-settings__form" onSubmit={saveProfile}>
                <label>
                  First name
                  <input name="firstName" value={form.firstName} onChange={updateForm} autoComplete="given-name" required />
                </label>
                <label>
                  Last name
                  <input name="lastName" value={form.lastName} onChange={updateForm} autoComplete="family-name" required />
                </label>
                <label className="profile-settings__full-field">
                  Email address
                  <input value={profile?.email || ""} readOnly aria-describedby="email-help" />
                  <small id="email-help">Email changes are not available yet.</small>
                </label>
                <button type="submit" disabled={savingProfile}>{savingProfile ? "Saving…" : "Save profile"}</button>
              </form>
            )}
          </section>

          <section className="profile-settings__card profile-settings__preferences">
            <div className="profile-settings__card-heading">
              <div>
                <span className="profile-settings__label">PREFERENCES</span>
                <h3>Notifications</h3>
              </div>
            </div>
            <label className="profile-settings__toggle">
              <input type="checkbox" checked={notifications} onChange={saveNotifications} disabled={savingNotifications} />
              <span>
                <strong>Shift assignment emails</strong>
                <small>Receive an email when you are assigned a new shift.</small>
              </span>
            </label>
          </section>

          <section className="profile-settings__card profile-settings__password-card">
            <div className="profile-settings__card-heading">
              <div>
                <span className="profile-settings__label">SECURITY</span>
                <h3>Change password</h3>
              </div>
            </div>
            <form className="profile-settings__form profile-settings__password-form" onSubmit={changePassword}>
              <label className="profile-settings__full-field">
                Current password
                <input type="password" name="currentPassword" value={passwordForm.currentPassword} onChange={updatePasswordForm} autoComplete="current-password" required />
              </label>
              <label>
                New password
                <input type="password" name="newPassword" value={passwordForm.newPassword} onChange={updatePasswordForm} autoComplete="new-password" minLength="8" required />
              </label>
              <label>
                Confirm new password
                <input type="password" name="confirmPassword" value={passwordForm.confirmPassword} onChange={updatePasswordForm} autoComplete="new-password" minLength="8" required />
              </label>
              <button type="submit" disabled={changingPassword}>{changingPassword ? "Changing…" : "Change password"}</button>
            </form>
          </section>
        </div>
      </section>
    </StudentLayout>
  );
}

export default ProfileSettings;
