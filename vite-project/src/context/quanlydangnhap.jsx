import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";

const AuthContext = createContext();
const API_URL = "http://localhost:5000/api";
const LOCAL_USERS_KEY = "shoe_users";

const DEFAULT_ADMIN = {
  id: 1,
  fullName: "Quản trị viên",
  name: "Quản trị viên",
  username: "admin",
  email: "admin@shoestore.vn",
  password: "123",
  role: "admin",
};

const normalizeUser = (u) => ({
  id: u.id,
  fullName: u.full_name || u.fullName || u.name || "",
  name: u.full_name || u.name || u.fullName || "",
  username: u.email === "admin@shoestore.vn" ? "admin" : u.email,
  email: u.email,
  role: u.role || "user",
});

const getLocalUsers = () => {
  try {
    const saved = localStorage.getItem(LOCAL_USERS_KEY);
    const parsed = saved ? JSON.parse(saved) : [];
    const list = Array.isArray(parsed) ? parsed : [];
    const hasAdmin = list.some(
      (u) => String(u.email || "").toLowerCase() === DEFAULT_ADMIN.email,
    );
    return hasAdmin ? list : [DEFAULT_ADMIN, ...list];
  } catch {
    return [DEFAULT_ADMIN];
  }
};

export function AuthProvider({ children }) {
  const [users, setUsers] = useState(() => getLocalUsers().map(normalizeUser));

  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem("shoe_current_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Lấy danh sách user từ SQL Server (nếu Backend đang chạy)
  const fetchUsers = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/users`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        setUsers(data.map(normalizeUser));
      }
    } catch {
      // Không có Backend (ví dụ đang mở trên Vercel) -> giữ nguyên localStorage
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem("shoe_current_user", JSON.stringify(currentUser));
    } else {
      localStorage.removeItem("shoe_current_user");
    }
  }, [currentUser]);

  // Đăng ký tài khoản mới (ưu tiên SQL Server, tự dự phòng sang localStorage khi lên Vercel)
  const register = async (dataOrArg1, arg2, arg3) => {
    let fullName = "";
    let email = "";
    let password = "";

    if (typeof dataOrArg1 === "object" && dataOrArg1 !== null) {
      fullName = (dataOrArg1.fullName || dataOrArg1.name || "").trim();
      email = (dataOrArg1.email || dataOrArg1.username || "").trim();
      password = String(dataOrArg1.password || "");
    } else if (arg3 === undefined) {
      email = String(dataOrArg1 || "").trim();
      fullName = email.split("@")[0] || email;
      password = String(arg2 || "");
    } else {
      fullName = String(dataOrArg1 || "").trim();
      email = String(arg2 || "").trim();
      password = String(arg3 || "");
    }

    const cleanEmail = email.toLowerCase();
    const cleanName = fullName || cleanEmail.split("@")[0];

    if (!cleanEmail || !password) {
      return { success: false, message: "Vui lòng nhập đầy đủ thông tin!" };
    }

    if (!cleanEmail.endsWith("@gmail.com")) {
      return {
        success: false,
        message: "Email đăng ký phải có đuôi @gmail.com!",
      };
    }

    if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
      return {
        success: false,
        message: "Mật khẩu phải bao gồm cả ký tự chữ và số (VD: vantai123)!",
      };
    }

    try {
      const res = await fetch(`${API_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: cleanName,
          email: cleanEmail,
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        return {
          success: false,
          message: data.message || "Đăng ký thất bại!",
        };
      }

      const newUser = normalizeUser(data.user);

      // Đồng bộ thêm vào localStorage để dùng dự phòng khi tắt backend
      const localList = getLocalUsers();
      if (
        !localList.some(
          (u) => String(u.email || "").toLowerCase() === cleanEmail,
        )
      ) {
        localStorage.setItem(
          LOCAL_USERS_KEY,
          JSON.stringify([...localList, { ...newUser, password }]),
        );
      }

      await fetchUsers();
      return { success: true, message: "Đăng ký thành công!", user: newUser };
    } catch (err) {
      console.warn(
        "Không kết nối được Backend SQL, chuyển sang lưu localStorage:",
        err,
      );
      const localList = getLocalUsers();
      const exists = localList.some(
        (u) => String(u.email || "").toLowerCase() === cleanEmail,
      );
      if (exists) {
        return { success: false, message: "Email này đã được đăng ký!" };
      }

      const newLocalUser = {
        id: Date.now(),
        fullName: cleanName,
        name: cleanName,
        username: cleanEmail,
        email: cleanEmail,
        password,
        role: "user",
      };

      const updatedList = [...localList, newLocalUser];
      localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(updatedList));
      setUsers(updatedList.map(normalizeUser));

      return {
        success: true,
        message: "Đăng ký thành công (Chế độ Offline)!",
        user: normalizeUser(newLocalUser),
      };
    }
  };

  // Đăng nhập (ưu tiên SQL Server, tự dự phòng sang localStorage khi lên Vercel)
  const login = async (identifier, password) => {
    const cleanId = String(identifier || "")
      .trim()
      .toLowerCase();
    const cleanPass = String(password || "");
    const loginEmail = cleanId === "admin" ? "admin@shoestore.vn" : cleanId;

    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: loginEmail,
          password: cleanPass,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        return {
          success: false,
          message: data.message || "Sai tài khoản hoặc mật khẩu!",
        };
      }

      const loggedUser = normalizeUser(data);
      setCurrentUser(loggedUser);
      localStorage.setItem("shoe_current_user", JSON.stringify(loggedUser));
      return { success: true, user: loggedUser };
    } catch {
      const localList = getLocalUsers();
      const found = localList.find(
        (u) =>
          (String(u.email || "").toLowerCase() === loginEmail ||
            String(u.username || "").toLowerCase() === cleanId) &&
          String(u.password || "") === cleanPass,
      );

      if (!found) {
        return { success: false, message: "Sai tài khoản hoặc mật khẩu!" };
      }

      const loggedUser = normalizeUser(found);
      setCurrentUser(loggedUser);
      localStorage.setItem("shoe_current_user", JSON.stringify(loggedUser));
      return { success: true, user: loggedUser };
    }
  };

  const logout = () => {
    setCurrentUser(null);
    localStorage.removeItem("shoe_current_user");
  };

  return (
    <AuthContext.Provider
      value={{ users, currentUser, register, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
