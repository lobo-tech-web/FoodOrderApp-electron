import { useState } from "react";

// ---- Material UI ----
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
// Icons
import {
  Settings as SettingsIcon,
  Monitor as MonitorIcon,
  UploadFile as UploadFileIcon,
  Cancel as CancelIcon,
} from "@mui/icons-material";
// ---------------------

// ---- Theme ----
import { availableThemeOptions } from "@/theme/themeRegistry.js";
// ---------------

// ---- Context ----
import { useLobotechThemeContext } from "@/context/lobotechThemeContext.js";
// -----------------

export const OrderDisplaySettings = ({
  logoUrl,
  onLogoChange,
  initialError,
}) => {
  const { currentTheme, setTheme } = useLobotechThemeContext();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const changeLogo = async (action) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const saved = await window.orderDisplayAPI[action]();
      onLogoChange(saved.imageUrl || "");
    } catch (failure) {
      setError(failure.message || "No se pudo guardar el logo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Tooltip title="Personalizar pantalla">
        <IconButton
          aria-label="Personalizar pantalla"
          onClick={() => setOpen(true)}
          sx={{
            position: "fixed",
            right: 12,
            top: 12,
            zIndex: 10,
            bgcolor: "background.paper",
            color: "primary.main",
          }}
        >
          <SettingsIcon />
        </IconButton>
      </Tooltip>

      <Dialog
        open={open}
        onClose={busy ? undefined : () => setOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ bgcolor: "background.main" }}>
          <Stack direction="row" alignItems="center" spacing={2}>
            <MonitorIcon color="primary" />

            <Typography
              sx={{ fontFamily: "fontFamily.primary", fontSize: "1.4rem" }}
            >
              PERSONALIZAR PANTALLA DE PEDIDOS
            </Typography>
          </Stack>
        </DialogTitle>

        <DialogContent dividers>
          <Stack spacing={2}>
            <Typography
              sx={{ fontFamily: "fontFamily.secondary", fontSize: "0.85rem" }}
            >
              Estos ajustes se guardan en esta PC y solo afectan a la pantalla
              de pedidos.
            </Typography>

            {(error || initialError) && (
              <Alert severity="warning">{error || initialError}</Alert>
            )}

            <TextField
              id="order-display-theme"
              select
              label="Tema de esta pantalla"
              value={currentTheme}
              onChange={(event) => setTheme(event.target.value)}
              fullWidth
              sx={{ fontFamily: "fontFamily.secondary" }}
            >
              {availableThemeOptions.map((option) => (
                <MenuItem
                  key={option.value}
                  value={option.value}
                  sx={{ fontFamily: "fontFamily.secondary" }}
                >
                  {option.label}
                </MenuItem>
              ))}
            </TextField>

            <Button
              startIcon={<UploadFileIcon />}
              variant="outlined"
              disabled={busy}
              onClick={() => changeLogo("importLogo")}
              sx={{ fontFamily: "fontFamily.primary" }}
            >
              {logoUrl ? "Cambiar logo" : "Cargar logo"}
            </Button>

            {logoUrl && (
              <Button
                startIcon={<CancelIcon />}
                variant="contained"
                disabled={busy}
                onClick={() => changeLogo("clearLogo")}
                sx={{ fontFamily: "fontFamily.primary" }}
              >
                Remover logo
              </Button>
            )}

            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ fontFamily: "fontFamily.secondary" }}
            >
              PNG o JPG, hasta 10 MB, sin logo se muestra “PANTALLA DE PEDIDOS”.
            </Typography>
          </Stack>
        </DialogContent>

        <DialogActions>
          <Button
            fullWidth
            variant="contained"
            disabled={busy}
            onClick={() => setOpen(false)}
            sx={{ fontFamily: "fontFamily.primary" }}
          >
            Cerrar
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};
