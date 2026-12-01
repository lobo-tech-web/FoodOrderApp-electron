import "@fontsource/roboto";
import { Route, Routes } from "react-router-dom";

// ---- VIEWS ----
import { AdminPanel } from "@/views/ControlPanel/AdminPanel/AdminPanel.jsx";
import { DevPanel } from "@/views/ControlPanel/DevPanel/DevPanel.jsx";
import { StaffPanel } from "@/views/ControlPanel/StaffPanel/StaffPanel.jsx";
import { ContactUs } from "@/views/LoboTech/ContactUs/ContactUs.jsx";
import { MainPage } from "@/views/LoboTech/MainPage/MainPage.jsx";
import { MenuPage } from "@/views/LoboTech/MenuPage/MenuPage.jsx";
import { PlansPage } from "@/views/LoboTech/PlansPage/PlansPage.jsx";
import { UserProfile } from "@/views/UserProfile/UserProfile.jsx";
// ---------------

// ---- COMPONENTS ----
import { Login } from "@/components/Login/Login.jsx";
import { Register } from "@/components/Register/Register.jsx";
import { LoginStaff } from "./components/LoginStaff/LoginStaff.jsx";
// --------------------

// ---- CONTEXT ----
import { useLoginModal } from "@/context/LoginContext.jsx";
import { useRegisterModal } from "@/context/RegisterContext.jsx";
// -----------------

function App() {
  // ---- HOOKS ----
  const { openLogin, closeLoginModal } = useLoginModal();
  const { openRegister, closeRegisterModal } = useRegisterModal();

  return (
    <div className="App">
      <div className="content">
        <Routes>
          <Route path="/" element={<MainPage />}></Route>
          <Route path="/menu-digital" element={<MenuPage />}></Route>
          <Route path="/contact-us" element={<ContactUs />}></Route>
          <Route path="/pricing-plan" element={<PlansPage />}></Route>
          <Route path="/control-panel" element={<AdminPanel />}></Route>
          <Route path="/dev-control-panel" element={<DevPanel />}></Route>
          <Route path="/login-staff" element={<LoginStaff />} />
          <Route path="/staff-panel" element={<StaffPanel />} />
          <Route path="/account" element={<UserProfile />}></Route>
        </Routes>
        {/* MODAL DE LOGIN / REGISTER */}
        <Login open={openLogin} onClose={closeLoginModal} />
        <Register open={openRegister} onClose={closeRegisterModal} />
      </div>
    </div>
  );
}
export default App;
