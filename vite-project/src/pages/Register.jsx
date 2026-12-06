import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/quanlydangnhap";

const EyeIcon = ({ visible }) =>
  visible ? (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  ) : (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setError("");

    const cleanFullName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const gmailRegex = /^[a-z0-9._%+-]+@gmail\.com$/;

    if (!cleanFullName) {
      setError("Vui lòng nhập họ và tên!");
      return;
    }

    if (!gmailRegex.test(cleanEmail)) {
      setError(
        "Email bắt buộc phải có định dạng @gmail.com (VD: vantai@gmail.com)!",
      );
      return;
    }

    if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
      setError("Mật khẩu phải bao gồm cả ký tự chữ và số (VD: vantai123)!");
      return;
    }

    if (password !== confirmPassword) {
      setError("Mật khẩu nhập lại không khớp!");
      return;
    }

    setLoading(true);
    try {
      const res = await register(cleanFullName, cleanEmail, password);
      if (!res.success) {
        setError(res.message);
        return;
      }

      alert("Đăng ký tài khoản thành công! Vui lòng đăng nhập.");
      navigate("/login");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.wrapper}>
      <form onSubmit={handleSubmit} autoComplete="off" style={styles.card}>
        <h2 style={{ marginTop: 0, textAlign: "center" }}>Đăng ký tài khoản</h2>

        {error && <p style={styles.error}>{error}</p>}

        <input
          type="text"
          name="reg_fullname_clean"
          autoComplete="off"
          placeholder="Họ và tên"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          style={styles.input}
        />

        <input
          type="email"
          name="reg_email_clean"
          autoComplete="off"
          readOnly
          onFocus={(e) => e.target.removeAttribute("readOnly")}
          placeholder="Email (@gmail.com)"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          style={styles.input}
        />

        <div style={styles.passwordWrapper}>
          <input
            type={showPassword ? "text" : "password"}
            name="reg_pass_clean"
            autoComplete="new-password"
            readOnly
            onFocus={(e) => e.target.removeAttribute("readOnly")}
            placeholder="Mật khẩu (gồm cả chữ và số)"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={styles.passwordInput}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            style={styles.eyeBtn}
            title={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          >
            <EyeIcon visible={showPassword} />
          </button>
        </div>

        <div style={styles.passwordWrapper}>
          <input
            type={showConfirmPassword ? "text" : "password"}
            name="reg_confirm_clean"
            autoComplete="new-password"
            readOnly
            onFocus={(e) => e.target.removeAttribute("readOnly")}
            placeholder="Nhập lại mật khẩu"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            style={styles.passwordInput}
          />
          <button
            type="button"
            onClick={() => setShowConfirmPassword((prev) => !prev)}
            style={styles.eyeBtn}
            title={showConfirmPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          >
            <EyeIcon visible={showConfirmPassword} />
          </button>
        </div>

        <button
          type="submit"
          disabled={loading}
          style={{
            ...styles.btn,
            opacity: loading ? 0.7 : 1,
            cursor: loading ? "not-allowed" : "pointer",
          }}
        >
          {loading ? "Đang đăng ký..." : "Đăng ký"}
        </button>

        <p style={{ textAlign: "center", fontSize: "14px", margin: "8px 0 0" }}>
          Đã có tài khoản? <Link to="/login">Đăng nhập</Link>
        </p>
      </form>
    </div>
  );
}

const styles = {
  wrapper: {
    display: "flex",
    justifyContent: "center",
    padding: "40px 16px",
  },
  card: {
    width: "100%",
    maxWidth: "400px",
    padding: "24px",
    border: "1px solid #e5e7eb",
    borderRadius: "10px",
    backgroundColor: "#fff",
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 12px",
    borderRadius: "6px",
    border: "1px solid #d1d5db",
    fontSize: "15px",
    backgroundColor: "#fff",
  },
  passwordWrapper: {
    position: "relative",
    display: "flex",
    alignItems: "center",
  },
  passwordInput: {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 42px 10px 12px",
    borderRadius: "6px",
    border: "1px solid #d1d5db",
    fontSize: "15px",
    backgroundColor: "#fff",
  },
  eyeBtn: {
    position: "absolute",
    right: "8px",
    background: "none",
    border: "none",
    cursor: "pointer",
    color: "#6b7280",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "4px",
  },
  btn: {
    padding: "12px",
    backgroundColor: "#16a34a",
    color: "#fff",
    border: "none",
    borderRadius: "6px",
    fontSize: "15px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  error: {
    color: "#dc2626",
    backgroundColor: "#fee2e2",
    padding: "8px 12px",
    borderRadius: "6px",
    fontSize: "14px",
    margin: 0,
  },
};
