// ---- MATERIAL UI ----
import {
  AppBar,
  Toolbar,
  Box,
  Button,
  Typography,
  Tooltip,
  IconButton,
  TextField,
  InputAdornment,
} from "@mui/material";
// Icons
import {
  Search as SearchIcon,
  Close as CloseIcon,
  Add as AddIcon,
  Refresh as RefreshIcon,
} from "@mui/icons-material";
// <--------------------

// ---- STYLES ----
const buttonStyle = {
  bgcolor: "primary.main",
  color: "text.terciary",
  fontFamily: "fontFamily.primary",
  borderRadius: "8px",
  px: 3,
  py: 1,
  boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
  "&:hover": {
    bgcolor: "background.paper",
    color: "primary.main",
    boxShadow: "0 4px 8px rgba(0,0,0,0.15)",
  },
};
// ----------------

export const AdminCustomOptionNavbar = ({
  handleRefresh,
  addCustom,
  searchTerm,
  onSearchChange,
}) => {
  return (
    <AppBar
      component="section"
      aria-label="Herramientas de personalizaciones"
      position="sticky"
      elevation={0}
      sx={{
        width: "100%",
        top: 0,
        zIndex: 10,
        borderRadius: "8px",
        border: "1px solid",
        borderColor: "divider",
        backgroundImage: "none",
        color: "text.primary",
        mb: 2,
        bgcolor: "background.main",
      }}
    >
      <Toolbar
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          px: { xs: 1, sm: 2 },
          py: 1,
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
            <Tooltip title="Actualizar personalizaciones">
              <IconButton
                aria-label="Actualizar personalizaciones"
                onClick={handleRefresh}
                color="primary"
              >
                <RefreshIcon />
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
                PERSONALIZACIONES DE PRODUCTOS
              </Typography>

              <Typography
                variant="body2"
                sx={{
                  fontFamily: "fontFamily.secondary",
                  color: "text.secondary",
                }}
              >
                Creá y organizá opciones de personalización en tus productos
                para que tus clientes puedan armar su pedido a su gusto.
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
                BUSCAR PERSONALIZACIÓN
              </Typography>

              <TextField
                placeholder="Buscar opción, ítem o producto..."
                size="small"
                value={searchTerm}
                onChange={(event) => onSearchChange(event.target.value)}
                sx={{
                  width: { xs: "100%", sm: 360 },
                  maxWidth: "100%",
                  "& .MuiInputBase-root": {
                    fontFamily: "fontFamily.secondary",
                  },
                }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon color="primary" />
                    </InputAdornment>
                  ),
                  endAdornment: searchTerm ? (
                    <InputAdornment position="end">
                      <IconButton
                        aria-label="Limpiar búsqueda de personalizaciones"
                        size="small"
                        edge="end"
                        onClick={() => onSearchChange("")}
                      >
                        <CloseIcon fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ) : null,
                }}
              />
            </Box>

            <Button
              startIcon={<AddIcon />}
              onClick={addCustom}
              variant="contained"
              sx={{ ...buttonStyle, bgcolor: "success.main" }}
            >
              Nueva personalización
            </Button>
          </Box>
        </Box>
      </Toolbar>
    </AppBar>
  );
};
