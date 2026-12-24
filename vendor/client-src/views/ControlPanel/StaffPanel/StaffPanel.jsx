import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";

// ---- Material UI ----
import {
  AppBar,
  Box,
  CssBaseline,
  Drawer,
  IconButton,
  Toolbar,
  Typography,
  ThemeProvider,
} from "@mui/material";
// Icons
import { Menu as MenuIcon } from "@mui/icons-material";
// ---------------------

// ---- Hooks ----
import { useAlert } from "@/hooks/Alert.jsx";
// ---------------

// ---- Context ----
import { useLobotechThemeContext } from "@/context/lobotechThemeContext.js";
import { useUser } from "@/context/Users.jsx";
import { useProducts } from "@/context/Products.jsx";
import { useOrders } from "@/context/Orders.jsx";
// -----------------

// ---- Components ----
import { LoadingComponent } from "@/components/LoadingComponent/LoadingComponent.jsx";
import { StaffDrawer } from "./StaffDrawer/StaffDrawer.jsx";
import { CashRegisterGate } from "./CashRegisterGate/CashRegisterGate.jsx";
import { StaffOrderPanel } from "./StaffOrderPanel/StaffOrderPanel.jsx";
import { StaffOrderAuditPanel } from "./StaffOrderAuditPanel/StaffOrderAuditPanel.jsx";
import { getStaffNavigation } from "@/utils/staffNavigation.js";
import { canStaffUse } from "@/utils/staffPanelPermissions.js";
import { StaffProductsPanel } from "./StaffProductsPanel/StaffProductsPanel.jsx";
import { StaffCategoriesPanel } from "./StaffCategoriesPanel/StaffCategoriesPanel.jsx";
import { StaffCustomOptionsPanel } from "./StaffCustomOptionsPanel/StaffCustomOptionsPanel.jsx";
import { StaffClientsPanel } from "./StaffClientsPanel/StaffClientsPanel.jsx";
import { StaffRidersPanel } from "./StaffRidersPanel/StaffRidersPanel.jsx";
// --------------------

// ---- STYLES ----
const drawerWidth = 260;

const STAFF_PANEL_TITLES = {
  1: "PEDIDOS",
  11: "AUDITORÍAS DE PEDIDOS",
  2: "CATEGORÍAS",
  21: "PRODUCTOS",
  22: "PERSONALIZACIONES",
  3: "FIDELIZACIÓN DE CLIENTES",
  4: "CADETES",
  41: "CIERRE DE TURNO DE CADETES",
  42: "HISTORIAL DE CIERRES DE CADETES",
};
// ----------------

const getStoredSessionToken = () => {
  return (
    window.secureStorage?.getItem?.("token") ||
    window.localStorage.getItem("token")
  );
};

export const StaffPanel = () => {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState(1);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleDrawerToggle = useCallback(() => {
    setMobileOpen((prev) => !prev);
  }, []);

  const { AlertComponent, showAlert } = useAlert();

  const { lobotechTheme } = useLobotechThemeContext();
  const { userState, userLogOut } = useUser();
  const { getAllProducts, getAllCategorys } = useProducts();
  const { getRidersByRestaurant } = useOrders();

  const staffUser = userState.user;
  const navigation = getStaffNavigation(staffUser);
  const visibleTab = navigation.allowedTabs.includes(activeTab)
    ? activeTab
    : navigation.allowedTabs[0];

  const [selectedCashRegisterId, setSelectedCashRegisterId] = useState(null);
  const [cashSession, setCashSession] = useState(null);

  const initialLoadKeyRef = useRef("");

  const handleCashSessionChange = useCallback((nextSession) => {
    setCashSession((currentSession) => {
      const currentKey = currentSession
        ? `${currentSession.id || ""}:${currentSession.status || ""}`
        : "";
      const nextKey = nextSession
        ? `${nextSession.id || ""}:${nextSession.status || ""}`
        : "";

      return currentKey === nextKey ? currentSession : nextSession;
    });
  }, []);

  useEffect(() => {
    const token = getStoredSessionToken();

    if (!token || !staffUser?.id) {
      navigate("/login-staff");
      return;
    }

    if (staffUser.role !== "staff") {
      navigate("/");
      return;
    }

    const staffLoadKey = `${staffUser.id || ""}:${staffUser.restaurantId || ""}:${staffUser.staffRole || ""}`;

    if (initialLoadKeyRef.current === staffLoadKey) return;
    initialLoadKeyRef.current = staffLoadKey;

    const fetchData = async () => {
      setLoading(true);
      try {
        await Promise.all([
          ...(canStaffUse(staffUser, "products")
            ? [getAllProducts(staffUser.restaurantId)]
            : []),
          ...(canStaffUse(staffUser, "categories")
            ? [getAllCategorys(staffUser.restaurantId)]
            : []),
          ...(getStaffNavigation(staffUser).manager
            ? [getRidersByRestaurant(staffUser.restaurantId)]
            : []),
        ]);
      } catch (error) {
        console.error("Error al obtener productos y categorías:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [
    navigate,
    staffUser?.id,
    staffUser?.role,
    staffUser?.restaurantId,
    staffUser?.staffRole,
    getAllProducts,
    getAllCategorys,
    getRidersByRestaurant,
  ]);

  const handleLogout = () => {
    userLogOut();
    navigate("/login-staff");
  };

  const panelTitle = useMemo(() => {
    return STAFF_PANEL_TITLES[visibleTab] || "PANEL DEL LOCAL";
  }, [visibleTab]);

  if (!staffUser?.id || staffUser.role !== "staff") return null;

  if (loading) return <LoadingComponent message="Cargando panel..." />;

  return (
    <ThemeProvider theme={lobotechTheme}>
      <Box
        sx={{
          display: "flex",
          minHeight: "100vh",
        }}
      >
        <CssBaseline />

        {/* NAVBAR SUPERIOR: Ahora mucho más limpia, solo título y botón menú */}
        <AppBar
          position="fixed"
          elevation={0}
          sx={{
            width: { md: `calc(100% - ${drawerWidth}px)` },
            ml: { md: `${drawerWidth}px` },
            bgcolor: "background.paper",
            borderBottom: "1px solid",
            borderColor: "divider",
          }}
        >
          <Toolbar>
            <IconButton
              color="inherit"
              edge="start"
              onClick={handleDrawerToggle}
              sx={{ mr: 2, display: { md: "none" }, color: "primary.main" }}
            >
              <MenuIcon />
            </IconButton>

            <Typography
              variant="h6"
              noWrap
              sx={{ fontFamily: "fontFamily.primary", color: "text.primary" }}
            >
              {panelTitle}
            </Typography>
          </Toolbar>
        </AppBar>

        <Box
          component="nav"
          sx={{ width: { md: drawerWidth }, flexShrink: { md: 0 } }}
        >
          {/* Móvil */}
          <Drawer
            variant="temporary"
            open={mobileOpen}
            onClose={handleDrawerToggle}
            ModalProps={{ keepMounted: true }}
            sx={{
              display: { xs: "block", md: "none" },
              "& .MuiDrawer-paper": {
                width: drawerWidth,
                bgcolor: "background.paper",
              },
            }}
          >
            <StaffDrawer
              user={staffUser}
              activeTab={visibleTab}
              setActiveTab={setActiveTab}
              onLogout={handleLogout}
              onCloseMobile={() => setMobileOpen(false)}
            />
          </Drawer>

          {/* Desktop */}
          <Drawer
            variant="permanent"
            sx={{
              display: { xs: "none", md: "block" },
              "& .MuiDrawer-paper": {
                width: drawerWidth,
                boxSizing: "border-box",
                bgcolor: "background.paper",
                borderRight: "1px solid",
                borderColor: "divider",
              },
            }}
            open
          >
            <StaffDrawer
              user={staffUser}
              activeTab={visibleTab}
              setActiveTab={setActiveTab}
              onLogout={handleLogout}
            />
          </Drawer>
        </Box>

        {/* CONTENIDO PRINCIPAL CENTRAL */}
        <Box
          component="main"
          sx={{
            flexGrow: 1,
            width: { xs: "100%", md: `calc(100% - ${drawerWidth}px)` },
            minHeight: "100vh",
            bgcolor: "background.default",
            p: { xs: 1.5, sm: 2, md: 3 },
          }}
        >
          <Toolbar />

          <CashRegisterGate
            user={staffUser}
            cashSession={cashSession}
            selectedCashRegisterId={selectedCashRegisterId}
            onCashRegisterChange={(cashRegisterId) => {
              setSelectedCashRegisterId(cashRegisterId || null);
            }}
            onCashSessionChange={handleCashSessionChange}
            showPrompt={visibleTab === 1}
            showAlert={showAlert}
            variant="compact"
          />

          {visibleTab === 1 && (
            <StaffOrderPanel
              user={staffUser}
              showAlert={showAlert}
              cashSession={cashSession}
              cashRegisterId={selectedCashRegisterId}
            />
          )}
          {visibleTab === 11 && <StaffOrderAuditPanel user={staffUser} />}
          {visibleTab === 2 && <StaffCategoriesPanel user={staffUser} />}
          {visibleTab === 21 && <StaffProductsPanel user={staffUser} />}
          {visibleTab === 22 && <StaffCustomOptionsPanel user={staffUser} />}
          {visibleTab === 3 && <StaffClientsPanel user={staffUser} />}
          {[4, 41, 42].includes(visibleTab) && (
            <StaffRidersPanel
              key={visibleTab}
              user={staffUser}
              view={
                visibleTab === 41
                  ? "pending"
                  : visibleTab === 42
                    ? "history"
                    : "riders"
              }
            />
          )}
        </Box>

        {AlertComponent}
      </Box>
    </ThemeProvider>
  );
};
