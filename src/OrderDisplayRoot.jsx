import { useEffect, useState } from "react";

// ---- Material UI ----
import { Alert, Box, CssBaseline, ThemeProvider } from "@mui/material";
// ---------------------

// ---- Context ----
import { UserContext } from "@/context/Users.jsx";
import { OrderProvider } from "@/context/Orders.jsx";
import { LobotechThemeProvider } from "@/context/ThemeContext.jsx";
import { useLobotechThemeContext } from "@/context/lobotechThemeContext.js";
// -----------------

// ---- Components ----
import { OrderDisplaySettings } from "./components/OrderStatusDisplay/OrderDisplaySettings.jsx";
import { OrderStatusDisplay } from "./components/OrderStatusDisplay/OrderStatusDisplay.jsx";
// --------------------

// ---- Utils ----
import { hasOrderPermission } from "@/utils/orderEditRules.js";
// ---------------

const readSession = () => {
  try {
    return {
      user: JSON.parse(window.secureStorage?.getItem("user") || "{}"),
      token: window.secureStorage?.getItem("token"),
      theme:
        localStorage.getItem("orderDisplayTheme") ||
        localStorage.getItem("lobotechAppTheme"),
    };
  } catch {
    return { user: {}, token: null };
  }
};

const DisplayContent = ({ session }) => {
  const { lobotechTheme } = useLobotechThemeContext();

  const [logoUrl, setLogoUrl] = useState("");
  const [appearanceError, setAppearanceError] = useState("");

  useEffect(() => {
    let active = true;
    window.orderDisplayAPI
      ?.getAppearance?.()
      .then((saved) => {
        if (active) setLogoUrl(saved.imageUrl || "");
      })
      .catch(() => {
        if (active) setAppearanceError("No se pudo cargar el logo local.");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <ThemeProvider theme={lobotechTheme}>
      <CssBaseline />

      {session.token && hasOrderPermission(session.user, "read") ? (
        <UserContext.Provider value={{ userState: { user: session.user } }}>
          <OrderProvider
            key={`${session.user.id}:${session.user.restaurantId || ""}`}
          >
            <OrderStatusDisplay logoUrl={logoUrl} />
            <OrderDisplaySettings
              logoUrl={logoUrl}
              onLogoChange={(value) => {
                setLogoUrl(value);
                setAppearanceError("");
              }}
              initialError={appearanceError}
            />
          </OrderProvider>
        </UserContext.Provider>
      ) : (
        <Box sx={{ p: 4, height: "100dvh", bgcolor: "background.main" }}>
          <Alert severity="info">
            Iniciá sesión en la ventana principal con permiso para consultar
            pedidos.
          </Alert>
        </Box>
      )}
    </ThemeProvider>
  );
};

export default function OrderDisplayRoot() {
  const [session, setSession] = useState(readSession);

  useEffect(() => {
    const update = (event) => {
      if (
        !event.key ||
        ["user", "token", "lobotechAppTheme"].includes(event.key)
      ) {
        setSession(readSession());
      }
    };

    const unsubscribe = window.orderDisplayAPI?.onSessionChanged?.(() =>
      setSession(readSession()),
    );

    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener("storage", update);
      unsubscribe?.();
    };
  }, []);

  return (
    <LobotechThemeProvider
      storageKey="orderDisplayTheme"
      initialTheme={session.theme}
    >
      <DisplayContent session={session} />
    </LobotechThemeProvider>
  );
}
