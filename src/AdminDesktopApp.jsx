import { useCallback, useEffect, useRef, useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { jwtDecode } from "jwt-decode";

// ---- Material UI ----
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  LinearProgress,
  Snackbar,
  Typography,
  ThemeProvider,
} from "@mui/material";
// Icons
import {
  CloudDone as CloudDoneIcon,
  CloudOff as CloudOffIcon,
  Sync as SyncIcon,
  SystemUpdateAlt as SystemUpdateAltIcon,
} from "@mui/icons-material";
// ---------------------

// ---- Components ----
import { PrinterConfigModal } from "@/components/PanelComponents/ModalEditOrder/PrinterConfig/PrinterConfigModal.jsx";
import { AdminLogin } from "./components/AdminLogin/AdminLogin.jsx";
import { LocalOrders } from "./components/LocalOrders/LocalOrders.jsx";
import { ChangelogDialog } from "./components/ChangelogDialog.jsx";
// --------------------

// ---- Panels ----
import { AdminPanel } from "@/views/ControlPanel/AdminPanel/AdminPanel.jsx";
import { DevPanel } from "@/views/ControlPanel/DevPanel/DevPanel.jsx";
import { StaffPanel } from "@/views/ControlPanel/StaffPanel/StaffPanel.jsx";
import { TotemDevicesPanel } from "./components/TotemDevicesPanel/TotemDevicesPanel.jsx";
// ----------------

// ---- Context ----
import { useLobotechThemeContext } from "@/context/lobotechThemeContext.js";
import { useUser } from "@/context/Users.jsx";
import { useOrders } from "@/context/Orders.jsx";
// -----------------

// ---- Services ----
import { checkBackendHealthService } from "@/services/health.js";
import { refreshDesktopTokenService } from "@/services/users.js";
// ------------------

// ---- Utils ----
import {
  getOfflineStatusSnapshot,
  setBackendReachable,
  setForcedOfflineMode,
  subscribeOfflineStatus,
} from "@/utils/offlineStorage.js";
import { clearDesktopRuntimeSession } from "./utils/desktopSessionCleanup.js";
// ---------------

const DESKTOP_TOKEN_REFRESH_STORAGE_KEY = "lobotech:desktop-token:last-refresh";
const DESKTOP_TOKEN_REFRESH_INTERVAL_MS = 6 * 60 * 60 * 1000;
const DESKTOP_TOKEN_REFRESH_MIN_AGE_MS = 20 * 60 * 60 * 1000;
const DESKTOP_TOKEN_REFRESH_THRESHOLD_MS = 48 * 60 * 60 * 1000;

const getHomePathByRole = (role) => {
  if (role === "dev") return "/dev-control-panel";
  if (role === "admin") return "/control-panel";
  if (role === "staff") return "/staff-panel";
  return "/";
};

const ElectronBridge = ({ onOpenPrinterConfig }) => {
  const navigate = useNavigate();
  const { userState } = useUser();

  useEffect(() => {
    if (!window.electronAPI?.onNavigate) return undefined;

    return window.electronAPI.onNavigate((path) => {
      const user = userState.user || {};

      if (!user.id) {
        navigate("/");
        return;
      }

      const canOpenRequestedPath =
        user.role === "admin" ||
        (user.role === "staff" &&
          ["/staff-panel", "/local-orders"].includes(path));

      if (canOpenRequestedPath) {
        navigate(path);
        return;
      }

      navigate(getHomePathByRole(user.role));
    });
  }, [navigate, userState.user]);

  useEffect(() => {
    if (!window.electronAPI?.onOpenPrinterConfig) return undefined;

    return window.electronAPI.onOpenPrinterConfig(onOpenPrinterConfig);
  }, [onOpenPrinterConfig]);

  return null;
};

const OfflineStatusIndicator = ({
  status,
  onDisableOfflineMode,
  onSyncPendingOrders,
}) => {
  const forcedOffline = status?.forcedOffline;
  const browserOffline = status?.browserOnline === false;
  const backendOffline = status?.backendReachable === false;
  const pendingOrders = Number(status?.pendingOrders || 0);
  const connected = !forcedOffline && !browserOffline && !backendOffline;
  const color =
    forcedOffline || backendOffline || browserOffline
      ? "warning.main"
      : pendingOrders > 0
        ? "info.main"
        : "success.main";
  const title = forcedOffline
    ? "Trabajando sin conexión"
    : backendOffline || browserOffline
      ? "Sin conexión con el backend"
      : pendingOrders > 0
        ? "Pedidos pendientes de sincronizar"
        : "Online";
  const Icon = connected ? CloudDoneIcon : CloudOffIcon;

  return (
    <Box
      sx={{
        position: "fixed",
        top: 8,
        right: 12,
        zIndex: 1500,
        display: "flex",
        alignItems: "center",
        gap: 1,
        px: 1.5,
        py: 0.8,
        borderRadius: 2,
        bgcolor: "background.paper",
        color: "text.primary",
        border: "1px solid",
        borderColor: color,
        boxShadow: 4,
      }}
    >
      <Icon sx={{ color, fontSize: 20 }} />

      <Box>
        <Typography
          sx={{
            fontFamily: "fontFamily.secondary",
            fontSize: 12,
            fontWeight: 900,
            lineHeight: 1.1,
          }}
        >
          {title}
        </Typography>

        {pendingOrders > 0 && (
          <Typography
            sx={{
              fontFamily: "fontFamily.secondary",
              fontSize: 11,
              color: "text.secondary",
              lineHeight: 1.1,
            }}
          >
            {pendingOrders} pedido{pendingOrders === 1 ? "" : "s"} pendiente
            {pendingOrders === 1 ? "" : "s"}
          </Typography>
        )}
      </Box>

      {forcedOffline ? (
        <Button
          size="small"
          variant="outlined"
          onClick={onDisableOfflineMode}
          sx={{ fontSize: 11, py: 0.2 }}
        >
          Conectar
        </Button>
      ) : (
        pendingOrders > 0 &&
        connected && (
          <Button
            size="small"
            variant="outlined"
            startIcon={<SyncIcon />}
            onClick={onSyncPendingOrders}
            sx={{ fontSize: 11, py: 0.2 }}
          >
            Sync
          </Button>
        )
      )}
    </Box>
  );
};

export const AdminDesktopApp = () => {
  const { lobotechTheme } = useLobotechThemeContext();
  const { syncOfflineOrders } = useOrders();

  const reconnectInProgressRef = useRef(false);
  const tokenRefreshInProgressRef = useRef(false);

  const [printerConfigOpen, setPrinterConfigOpen] = useState(false);
  const [updateState, setUpdateState] = useState(null);
  const [changelog, setChangelog] = useState(null);

  useEffect(() => {
    let active = true;
    const show = async (manual = false) => {
      try {
        const data = await window.electronAPI?.getChangelog?.();

        if (!active) return;
        if (data?.entry && (manual || data.shouldShow)) setChangelog(data);
        else if (manual)
          setUpdateMessage({
            status: "not-available",
            message: "No hay novedades publicadas para esta versión.",
          });
      } catch {
        /* Las novedades no deben impedir trabajar. */
      }
    };

    void show();
    const stop = window.electronAPI?.onOpenChangelog?.(() => void show(true));

    return () => {
      active = false;
      stop?.();
    };
  }, []);

  const [updateMessage, setUpdateMessage] = useState(null);
  const [offlineStatus, setOfflineStatus] = useState(() =>
    getOfflineStatusSnapshot(),
  );

  const [syncDialog, setSyncDialog] = useState({
    open: false,
    loading: false,
    severity: "info",
    title: "",
    message: "",
  });

  useEffect(() => {
    const handleClose = () => {
      clearDesktopRuntimeSession();
    };

    window.addEventListener("beforeunload", handleClose);
    window.addEventListener("pagehide", handleClose);

    return () => {
      window.removeEventListener("beforeunload", handleClose);
      window.removeEventListener("pagehide", handleClose);
    };
  }, []);

  useEffect(() => {
    if (!window.electronAPI?.onUpdateStatus) return undefined;

    return window.electronAPI.onUpdateStatus((payload) => {
      if (!payload?.status) return;

      if (payload.status === "idle") {
        setUpdateState(null);
        return;
      }

      if (["not-available", "error"].includes(payload.status)) {
        setUpdateMessage(payload);
        setUpdateState(null);
        return;
      }

      setUpdateState(payload);
    });
  }, []);

  const refreshBackendConnection = useCallback(
    async ({ manual = false, fromForcedOffline = false } = {}) => {
      if (reconnectInProgressRef.current) return false;

      reconnectInProgressRef.current = true;

      if (manual) {
        setSyncDialog({
          open: true,
          loading: true,
          severity: "info",
          title: "Conectando con el backend",
          message: "Verificando conexion con Railway y la base de datos...",
        });
      }

      try {
        await checkBackendHealthService();
        setBackendReachable(true);

        if (fromForcedOffline) {
          setForcedOfflineMode(false);
        }

        const pendingOrders = getOfflineStatusSnapshot().pendingOrders;

        if (pendingOrders > 0) {
          setSyncDialog({
            open: true,
            loading: true,
            severity: "info",
            title: "Sincronizando datos",
            message:
              "Estamos sincronizando los pedidos creados sin conexion. Espera unos segundos antes de seguir trabajando.",
          });

          const syncedOrders = await syncOfflineOrders?.();
          const pendingAfterSync = getOfflineStatusSnapshot().pendingOrders;

          setSyncDialog({
            open: true,
            loading: false,
            severity: pendingAfterSync > 0 ? "warning" : "success",
            title:
              pendingAfterSync > 0
                ? "Sincronizacion incompleta"
                : "Sistema sincronizado",
            message:
              pendingAfterSync > 0
                ? `Quedaron ${pendingAfterSync} pedidos pendientes. Algunos pedidos necesitan revision o el backend rechazo su sincronizacion.`
                : `Se sincronizaron ${syncedOrders?.length || pendingOrders} pedidos correctamente.`,
          });
        } else if (manual) {
          setSyncDialog({
            open: true,
            loading: false,
            severity: "success",
            title: "Conexion restablecida",
            message:
              "Se reestableció la conexión con el servidor correctamente!",
          });
        }

        return true;
      } catch (error) {
        setBackendReachable(false);

        if (fromForcedOffline) {
          setForcedOfflineMode(true);
        }

        if (manual) {
          setSyncDialog({
            open: true,
            loading: false,
            severity: "error",
            title: "No se pudo conectar",
            message:
              error?.message ||
              "No se pudo conectar con el backend o la base de datos.",
          });
        }

        return false;
      } finally {
        reconnectInProgressRef.current = false;
      }
    },
    [syncOfflineOrders],
  );

  const refreshDesktopToken = useCallback(async () => {
    if (!window.electronAPI || tokenRefreshInProgressRef.current) return false;

    const status = getOfflineStatusSnapshot();
    if (
      status.forcedOffline ||
      status.browserOnline === false ||
      status.backendReachable === false
    ) {
      return false;
    }

    const token = window.localStorage.getItem("token");
    if (!token) return false;

    try {
      const decoded = jwtDecode(token);
      const expiresAt = Number(decoded?.exp || 0) * 1000;
      const now = Date.now();

      if (!expiresAt || expiresAt <= now) return false;

      const lastRefreshAt = Number(
        window.localStorage.getItem(DESKTOP_TOKEN_REFRESH_STORAGE_KEY) || 0,
      );
      const shouldRefreshByAge =
        !lastRefreshAt ||
        now - lastRefreshAt >= DESKTOP_TOKEN_REFRESH_MIN_AGE_MS;
      const shouldRefreshByExpiration =
        expiresAt - now <= DESKTOP_TOKEN_REFRESH_THRESHOLD_MS;

      if (!shouldRefreshByAge && !shouldRefreshByExpiration) return false;

      tokenRefreshInProgressRef.current = true;
      const response = await refreshDesktopTokenService();

      if (response?.token) {
        window.localStorage.setItem("token", response.token);
        window.localStorage.setItem(
          DESKTOP_TOKEN_REFRESH_STORAGE_KEY,
          String(now),
        );
        return true;
      }
    } catch (error) {
      if (error?.status !== 401) {
        setBackendReachable(false);
      }
    } finally {
      tokenRefreshInProgressRef.current = false;
    }

    return false;
  }, []);

  useEffect(() => {
    const updateStatus = (nextStatus) => {
      setOfflineStatus(nextStatus);
      window.electronAPI?.setOfflineStatus?.(nextStatus).catch(() => {});
    };

    updateStatus(getOfflineStatusSnapshot());
    return subscribeOfflineStatus(updateStatus);
  }, []);

  useEffect(() => {
    refreshBackendConnection().catch(() => {});

    const intervalId = window.setInterval(() => {
      if (getOfflineStatusSnapshot().forcedOffline) return;
      refreshBackendConnection().catch(() => {});
    }, 30000);

    return () => window.clearInterval(intervalId);
  }, [refreshBackendConnection]);

  useEffect(() => {
    refreshDesktopToken().catch(() => {});

    const intervalId = window.setInterval(() => {
      refreshDesktopToken().catch(() => {});
    }, DESKTOP_TOKEN_REFRESH_INTERVAL_MS);

    return () => window.clearInterval(intervalId);
  }, [refreshDesktopToken]);

  useEffect(() => {
    if (
      offlineStatus.forcedOffline ||
      offlineStatus.browserOnline === false ||
      offlineStatus.backendReachable === false
    ) {
      return;
    }

    refreshDesktopToken().catch(() => {});
  }, [offlineStatus, refreshDesktopToken]);

  useEffect(() => {
    if (
      offlineStatus.forcedOffline ||
      offlineStatus.browserOnline === false ||
      offlineStatus.backendReachable === false ||
      offlineStatus.pendingOrders <= 0
    ) {
      return;
    }

    refreshBackendConnection().catch(() => {});
  }, [offlineStatus, refreshBackendConnection]);

  useEffect(() => {
    if (!window.electronAPI?.onToggleOfflineMode) return undefined;

    return window.electronAPI.onToggleOfflineMode((enabled) => {
      if (enabled) {
        setForcedOfflineMode(true);
        return;
      }

      refreshBackendConnection({
        manual: true,
        fromForcedOffline: true,
      }).catch(() => {});
    });
  }, [refreshBackendConnection]);

  const handleDisableOfflineMode = () => {
    refreshBackendConnection({
      manual: true,
      fromForcedOffline: true,
    }).catch(() => {});
  };

  const handleInstallUpdate = async () => {
    setUpdateState((current) => ({
      ...current,
      status: "installing",
      message: "Instalando actualizacion. La aplicacion se reiniciara...",
    }));
    try {
      const result = await window.electronAPI?.installUpdate?.();

      if (!result?.installing) {
        setUpdateState(null);
        setUpdateMessage({
          status: "error",
          message:
            "La actualizacion no esta lista para instalar. Usa Aplicacion > Buscar actualizaciones para comprobarla nuevamente.",
        });
      }
    } catch {
      setUpdateState(null);
      setUpdateMessage({
        status: "error",
        message:
          "No se pudo solicitar la instalacion, podes volver a intentarlo desde Aplicacion > Buscar actualizaciones.",
      });
    }
  };

  const handleDismissUpdate = () => {
    setUpdateState(null);
  };

  const updateDialogOpen = Boolean(updateState);
  const updateIsReady = updateState?.status === "ready";
  const updateIsInstalling = updateState?.status === "installing";
  const updateIsBusy = ["checking", "downloading", "installing"].includes(
    updateState?.status,
  );

  return (
    <ThemeProvider theme={lobotechTheme}>
      <ElectronBridge onOpenPrinterConfig={() => setPrinterConfigOpen(true)} />
      <OfflineStatusIndicator
        status={offlineStatus}
        onDisableOfflineMode={handleDisableOfflineMode}
        onSyncPendingOrders={() =>
          refreshBackendConnection({ manual: true }).catch(() => {})
        }
      />
      <Routes>
        <Route path="/" element={<AdminLogin />} />
        <Route
          path="/login-staff"
          element={<AdminLogin initialMode="staff" />}
        />
        <Route path="/control-panel" element={<AdminPanel />} />
        <Route path="/dev-control-panel" element={<DevPanel />} />
        <Route path="/staff-panel" element={<StaffPanel />} />
        <Route path="/local-orders" element={<LocalOrders />} />
        <Route path="/totem-devices" element={<TotemDevicesPanel />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <PrinterConfigModal
        open={printerConfigOpen}
        onClose={() => setPrinterConfigOpen(false)}
      />

      <ChangelogDialog
        data={changelog}
        open={Boolean(changelog) && !updateDialogOpen}
        onClose={() => {
          setChangelog(null);
          void window.electronAPI?.markChangelogSeen?.().catch(() => {});
        }}
      />

      <Dialog
        open={updateDialogOpen}
        onClose={updateIsReady ? handleDismissUpdate : undefined}
        maxWidth="xs"
        fullWidth
      >
        <DialogContent
          sx={{
            p: 3,
            bgcolor: "background.paper",
            color: "text.primary",
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 2 }}>
            <SystemUpdateAltIcon color="primary" sx={{ fontSize: 34 }} />
            <Box>
              <Typography
                sx={{
                  fontFamily: "fontFamily.primary",
                  color: "primary.main",
                  fontSize: "1.1rem",
                }}
              >
                {updateIsReady
                  ? "Actualización disponible"
                  : "Actualizando aplicación"}
              </Typography>
              {updateState?.version && (
                <Typography
                  variant="caption"
                  sx={{ fontFamily: "fontFamily.secondary" }}
                >
                  Version {updateState.version}
                </Typography>
              )}
            </Box>
          </Box>

          <Typography sx={{ fontFamily: "fontFamily.secondary", mb: 1.5 }}>
            {updateState?.message || "Preparando actualización..."}
          </Typography>

          {updateState?.detail && (
            <Typography
              variant="body2"
              sx={{
                fontFamily: "fontFamily.secondary",
                color: "text.secondary",
                mb: 1.5,
              }}
            >
              {updateState.detail}
            </Typography>
          )}
          {updateIsBusy && (
            <LinearProgress
              color="primary"
              variant={Number.isFinite(updateState?.percent) ? "determinate" : "indeterminate"}
              value={updateState?.percent}
            />
          )}
        </DialogContent>

        {updateIsReady && (
          <DialogActions sx={{ bgcolor: "background.paper", px: 3, pb: 2 }}>
            <Button onClick={handleDismissUpdate} color="inherit">
              Mas tarde
            </Button>

            <Button variant="contained" onClick={handleInstallUpdate}>
              Actualizar ahora
            </Button>
          </DialogActions>
        )}

        {updateIsInstalling && (
          <DialogActions sx={{ bgcolor: "background.paper", px: 3, pb: 2 }}>
            <Typography
              variant="caption"
              sx={{ fontFamily: "fontFamily.secondary", color: "text.primary" }}
            >
              La app se cerrara y volvera a abrir automaticamente.
            </Typography>
          </DialogActions>
        )}
      </Dialog>

      <Dialog
        open={syncDialog.open}
        onClose={
          syncDialog.loading
            ? undefined
            : () => setSyncDialog((current) => ({ ...current, open: false }))
        }
        maxWidth="xs"
        fullWidth
      >
        <DialogContent
          sx={{
            p: 3,
            bgcolor: "background.paper",
            color: "text.primary",
          }}
        >
          <Alert severity={syncDialog.severity} sx={{ mb: 2 }}>
            {syncDialog.title}
          </Alert>

          <Typography sx={{ fontFamily: "fontFamily.secondary", mb: 2 }}>
            {syncDialog.message}
          </Typography>

          {syncDialog.loading && <LinearProgress color="primary" />}
        </DialogContent>

        {!syncDialog.loading && (
          <DialogActions sx={{ bgcolor: "background.paper", px: 3, pb: 2 }}>
            <Button
              variant="contained"
              onClick={() =>
                setSyncDialog((current) => ({ ...current, open: false }))
              }
            >
              Entendido
            </Button>
          </DialogActions>
        )}
      </Dialog>

      <Snackbar
        open={Boolean(updateMessage)}
        autoHideDuration={6000}
        onClose={() => setUpdateMessage(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          severity={updateMessage?.status === "error" ? "error" : "info"}
          onClose={() => setUpdateMessage(null)}
          sx={{ width: "100%" }}
        >
          {updateMessage?.message}
        </Alert>
      </Snackbar>
    </ThemeProvider>
  );
};
