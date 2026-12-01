import { useState } from "react";

// ---- Material UI ----
import {
  AppBar,
  Toolbar,
  Box,
  Button,
  Stack,
  IconButton,
  Tooltip,
  Typography,
} from "@mui/material";
// Icons
import { People, Add, Remove, Refresh } from "@mui/icons-material";
// ---------------------

// ---- Components ----
import { SearchBox } from "@/components/PanelComponents/SearchBox/SearchBox.jsx";
import { ModalModifyUserPoints } from "@/components/PanelComponents/ModalModifyUserPoints/ModalModifyUserPoints.jsx";
// --------------------

export const AdminUserPointsNavbar = ({
  handleRefresh,
  countAllUserPoints,
  showAlert,
}) => {
  const [pointsAction, setPointsAction] = useState(null);

  return (
    <>
      <AppBar
        component="section"
        aria-label="Herramientas de puntos de clientes"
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
              <Tooltip title="Actualizar puntos de clientes">
                <IconButton
                  aria-label="Actualizar puntos de clientes"
                  onClick={handleRefresh}
                  color="primary"
                >
                  <Refresh />
                </IconButton>
              </Tooltip>

              <Box
                sx={{
                  display: "flex",
                  flexDirection: "column",
                  minWidth: 0,
                  overflowWrap: "anywhere",
                }}
              >
                <Typography
                  sx={{
                    fontFamily: "fontFamily.primary",
                    fontSize: "1.2rem",
                    color: "text.primary",
                  }}
                >
                  FIDELIZACIÓN DE CLIENTES
                </Typography>

                <Typography
                  variant="body2"
                  sx={{
                    fontFamily: "fontFamily.secondary",
                    color: "text.secondary",
                  }}
                >
                  Consultá y ajustá los puntos de los clientes registrados en tu
                  local.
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
              <Box
                sx={{
                  display: "flex",
                  flexDirection: { xs: "column", sm: "row" },
                  alignItems: { xs: "stretch", sm: "center" },
                  gap: 1.5,
                  width: { xs: "100%", md: "auto" },
                  minWidth: 0,
                }}
              >
                <Typography
                  sx={{ fontFamily: "fontFamily.primary", flexShrink: 0 }}
                >
                  BUSCAR CLIENTES
                </Typography>
                <Box
                  sx={{
                    width: { xs: "100%", sm: 300 },
                    minWidth: 0,
                    "& > .MuiBox-root": { width: "100%" },
                    "& .MuiTextField-root": { minWidth: 0, width: "100%" },
                  }}
                >
                  <SearchBox
                    isUserPointsPanel
                    placeholder="Nombre / Teléfono"
                  />
                </Box>
              </Box>

              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1.5}
                sx={{ width: { xs: "100%", sm: "auto" } }}
              >
                <Button
                  startIcon={<Add />}
                  variant="contained"
                  color="success"
                  onClick={() => setPointsAction("add")}
                  sx={{ fontFamily: "fontFamily.primary" }}
                >
                  Agregar puntos
                </Button>

                <Button
                  startIcon={<Remove />}
                  variant="contained"
                  color="error"
                  onClick={() => setPointsAction("remove")}
                  sx={{ fontFamily: "fontFamily.primary" }}
                >
                  Remover puntos
                </Button>
              </Stack>

              <Stack
                direction="row"
                alignItems="center"
                spacing={1}
                sx={{ ml: "auto" }}
              >
                <People color="primary" />

                <Typography
                  variant="body2"
                  sx={{
                    fontFamily: "fontFamily.secondary",
                    color: "primary.main",
                  }}
                >
                  Clientes registrados: {countAllUserPoints}
                </Typography>
              </Stack>
            </Box>
          </Box>
        </Toolbar>
      </AppBar>

      {pointsAction && (
        <ModalModifyUserPoints
          show
          handleClose={() => setPointsAction(null)}
          refreshUserPoints={handleRefresh}
          isAddingPoints={pointsAction === "add"}
          showAlert={showAlert}
        />
      )}
    </>
  );
};
