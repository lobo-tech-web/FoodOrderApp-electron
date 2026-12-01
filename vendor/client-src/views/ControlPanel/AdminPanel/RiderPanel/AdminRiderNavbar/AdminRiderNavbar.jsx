import { useState } from "react";

// ---- Material UI ----
import {
  AppBar,
  Toolbar,
  Box,
  Button,
  IconButton,
  Tooltip,
  Typography,
} from "@mui/material";
// Icons
import { Add, Refresh } from "@mui/icons-material";
// ---------------------

// ---- Components ----
import { ModalCreateEditRider } from "@/components/PanelComponents/ModalCreateEditRider/ModalCreateEditRider.jsx";
// --------------------

export const AdminRiderNavbar = ({ handleRefresh, showAlert }) => {
  const [createRiderOpen, setCreateRiderOpen] = useState(false);

  return (
    <>
      <AppBar
        component="section"
        aria-label="Herramientas de cadetes"
        position="sticky"
        elevation={0}
        sx={{
          width: "100%",
          top: 0,
          zIndex: 10,
          borderRadius: 1,
          mb: 2,
          bgcolor: "background.main",
          backgroundImage: "none",
          color: "text.primary",
          border: "1px solid",
          borderColor: "divider",
        }}
      >
        <Toolbar
          sx={{
            flexWrap: "wrap",
            alignItems: "center",
            gap: 1.5,
            px: { xs: 1, sm: 2 },
            py: 1.5,
          }}
        >
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              width: "100%",
              gap: 2,
            }}
          >
            <Box
              sx={{
                display: "flex",
                flexDirection: "row",
                gap: 1,
                alignItems: "flex-start",
              }}
            >
              <Tooltip title="Actualizar cadetes">
                <IconButton
                  aria-label="Actualizar cadetes"
                  onClick={handleRefresh}
                  color="primary"
                >
                  <Refresh />
                </IconButton>
              </Tooltip>

              <Box sx={{ display: "flex", flexDirection: "column", minWidth: 0, overflowWrap: "anywhere" }}>
                <Typography
                  sx={{
                    fontFamily: "fontFamily.primary",
                    fontSize: "1.2rem",
                    color: "text.primary",
                  }}
                >
                  CADETES DEL LOCAL
                </Typography>

                <Typography
                  variant="body2"
                  sx={{
                    fontFamily: "fontFamily.secondary",
                    color: "text.secondary",
                  }}
                >
                  Administrá los cadetes del local y consultá sus entregas y recaudación.
                </Typography>
              </Box>
            </Box>

            <Box
              sx={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 2,
              }}
            >
              <Button
                startIcon={<Add />}
                variant="contained"
                color="success"
                onClick={() => setCreateRiderOpen(true)}
                sx={{ fontFamily: "fontFamily.primary" }}
              >
                Crear nuevo cadete
              </Button>
            </Box>
          </Box>
        </Toolbar>
      </AppBar>

      {createRiderOpen && (
        <ModalCreateEditRider
          show
          handleClose={() => setCreateRiderOpen(false)}
          showAlert={showAlert}
        />
      )}
    </>
  );
};
